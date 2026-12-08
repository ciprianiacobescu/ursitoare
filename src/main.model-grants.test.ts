import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listAuditEvents } from "./audit/index.ts";
import { unregisteredRouteErrors } from "./api/error-codes.ts";
import { listDefinedRoutes } from "./api/route.ts";
import type { AppConfig } from "./config/index.ts";
import { fixedClock, systemClock } from "./core/index.ts";
import type { Database } from "./db/index.ts";
import { createModelAliasTx, registerLlmProviderTx } from "./llm/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { withTenantTx } from "./tenancy/index.ts";
import { createTestSession } from "../test/support/api-session.ts";
import { seedFlowActors } from "../test/support/flow-actors.ts";
import { OPENAPI_FILE } from "../test/support/openapi-docs.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface Reply {
  statusCode: number;
  body: string;
  json(): unknown;
}

interface GrantView {
  id: string;
  deployed: boolean;
}

interface PoliciesBody {
  current: { version: string } | null;
  pendingGrants: number;
}

type OperationMap = Record<string, Record<string, unknown> | undefined>;

const SILENT: LogDestination = { write(): void {} };
const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL = { kind: "user", id: "u_carol" } as const;
const PREFIX = "/api/v1/model-grants";

function appConfig(database: AppConfig["database"]): AppConfig {
  return {
    role: "api",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database,
  };
}

test("C-81f2dd38 A1 main without a database defines the model-grant routes and refuses them with AUTHZ_UNAVAILABLE", async () => {
  const kept: { servers?: KeptServers } = {};
  let running: RunningServer | null = null;
  try {
    running = await main({
      loadConfig: () => appConfig({ app: null, owner: null }),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      inspectServers: (servers: KeptServers): void => {
        kept.servers = servers;
      },
    });
    assert.ok(running !== null, "main resolves a running server without a database");
    const servers = kept.servers;
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const routes = listDefinedRoutes(servers.public);
    const defined = routes
      .filter((route) => route.url.startsWith(PREFIX))
      .map((route) => [route.method, route.url, route.auth.kind, route.action])
      .sort((x, y) => `${String(x[1])} ${String(x[0])}`.localeCompare(`${String(y[1])} ${String(y[0])}`));
    assert.deepEqual(defined, [
      ["GET", PREFIX, "session", "read_registry"],
      ["POST", PREFIX, "session", "deploy_policy"],
      ["POST", `${PREFIX}/:id/revoke`, "session", "deploy_policy"],
    ]);
    assert.deepEqual(unregisteredRouteErrors(routes), [], "every route error code is registered");

    const calls: [string, string][] = [
      ["GET", PREFIX],
      ["POST", PREFIX],
      ["POST", `${PREFIX}/alias_grant_000000000001/revoke`],
    ];
    for (const [method, url] of calls) {
      const response: Reply = await servers.public.inject({ method: method as "GET" | "POST", url });
      assert.equal(response.statusCode, 503, `${method} ${url} answers 503`);
      const body = response.json() as { error?: { code?: string } };
      assert.equal(body.error?.code, "AUTHZ_UNAVAILABLE", `${method} ${url} names the code`);
    }
  } finally {
    await running?.close().catch(() => undefined);
  }
});

test("C-7ac0e95a A2 the committed OpenAPI document lists the model-grant operations", async () => {
  const document = JSON.parse(await readFile(OPENAPI_FILE, "utf8")) as {
    paths?: Record<string, OperationMap>;
  };
  const paths = document.paths ?? {};
  const own = Object.keys(paths)
    .filter((path) => path.startsWith(PREFIX))
    .sort();
  assert.deepEqual(own, [PREFIX, `${PREFIX}/{id}/revoke`]);

  const list = paths[PREFIX]?.["get"];
  const create = paths[PREFIX]?.["post"];
  const revoke = paths[`${PREFIX}/{id}/revoke`]?.["post"];
  assert.ok(list !== undefined && create !== undefined && revoke !== undefined, "three operations");
  assert.deepEqual(Object.keys(paths[PREFIX] ?? {}).sort(), ["get", "post"]);
  assert.deepEqual(Object.keys(paths[`${PREFIX}/{id}/revoke`] ?? {}), ["post"]);

  assert.equal(list["operationId"], "get_api_v1_model_grants");
  assert.equal(list["x-ursitoare-action"], "read_registry");
  assert.equal(create["operationId"], "post_api_v1_model_grants");
  assert.equal(create["x-ursitoare-action"], "deploy_policy");
  assert.equal(revoke["operationId"], "post_api_v1_model_grants_id_revoke");
  assert.equal(revoke["x-ursitoare-action"], "deploy_policy");

  assert.deepEqual(list["x-ursitoare-errors"], [
    "AUTHZ_UNAVAILABLE",
    "CURSOR_INVALID",
    "ENGINE_KEY_REQUIRED",
    "FORBIDDEN",
    "UNAUTHENTICATED",
    "VALIDATION_FAILED",
  ]);
  assert.deepEqual(create["x-ursitoare-errors"], [
    "AUTHZ_UNAVAILABLE",
    "CSRF_INVALID",
    "FORBIDDEN",
    "IDEMPOTENCY_IN_PROGRESS",
    "IDEMPOTENCY_KEY_REUSED",
    "NOT_FOUND",
    "OPERATION_REFUSED",
    "UNAUTHENTICATED",
    "VALIDATION_FAILED",
  ]);
  assert.deepEqual(revoke["x-ursitoare-errors"], [
    "AUTHZ_UNAVAILABLE",
    "CSRF_INVALID",
    "FORBIDDEN",
    "NOT_FOUND",
    "UNAUTHENTICATED",
    "VALIDATION_FAILED",
  ]);

  const responses = create["responses"] as Record<string, unknown>;
  const created = responses["201"] as {
    content?: Record<string, { schema?: { properties?: Record<string, unknown>; required?: string[] } }>;
  };
  const schema = created.content?.["application/json"]?.schema;
  assert.ok(schema !== undefined, "the 201 response has a JSON schema");
  const names = [
    "createdAt",
    "createdBy",
    "deployed",
    "id",
    "modelAlias",
    "revokedAt",
    "state",
    "subject",
  ];
  assert.deepEqual(Object.keys(schema.properties ?? {}).sort(), names);
  assert.deepEqual([...(schema.required ?? [])].sort(), names);
});

test("C-81f2dd38 A3 main over the database creates, deploys and lists a grant with its pending count", async () => {
  const db = await withTestDatabase();
  const kept: { servers?: KeptServers } = {};
  let running: RunningServer | null = null;
  try {
    const { a } = await seedTwoTenants(db);
    await seedFlowActors(
      db,
      a,
      [{ subject: "carol", roles: ["tenant_admin"], teams: [] }],
      CLOCK,
    );
    const carol = await createTestSession(db, a, "carol", systemClock);
    await withTenantTx(db.appPool, a, async (tx) => {
      await registerLlmProviderTx(
        tx,
        a,
        { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "eu" },
        CAROL,
        { clock: CLOCK },
      );
      await createModelAliasTx(
        tx,
        a,
        "haiku-fast",
        {
          providerId: "claude",
          model: "claude-haiku",
          snapshot: "haiku-2026-12-01",
          price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
        },
        CAROL,
        { clock: CLOCK },
      );
    });

    const database: Database = { appPool: db.appPool, close: async (): Promise<void> => {} };
    const deps: Partial<MainDeps> = {
      loadConfig: () => appConfig({ app: null, owner: null }),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      openDatabase: async (): Promise<Database> => database,
      inspectServers: (servers: KeptServers): void => {
        kept.servers = servers;
      },
    };
    running = await main(deps);
    assert.ok(running !== null, "main resolves a running server with a database");
    const servers = kept.servers;
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const headers = { cookie: carol.cookie, "x-csrf-token": carol.csrfToken };
    const policies = async (): Promise<PoliciesBody> => {
      const reply: Reply = await servers.public.inject({
        method: "GET",
        url: "/api/v1/policies",
        headers,
      });
      assert.equal(reply.statusCode, 200, reply.body);
      return reply.json() as PoliciesBody;
    };

    assert.deepEqual(await policies(), { current: null, pendingGrants: 0 });

    const created: Reply = await servers.public.inject({
      method: "POST",
      url: PREFIX,
      headers,
      payload: { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" },
    });
    assert.equal(created.statusCode, 201, created.body);
    const view = created.json() as GrantView;
    assert.match(view.id, /^alias_grant_[0-9a-f]{12}$/);
    assert.equal(view.deployed, false, "a created grant is not deployed");

    assert.deepEqual(await policies(), { current: null, pendingGrants: 1 });

    const deployed: Reply = await servers.public.inject({
      method: "POST",
      url: "/api/v1/policies/deploy",
      headers,
      payload: { source: "" },
    });
    assert.equal(deployed.statusCode, 201, deployed.body);
    const record = deployed.json() as { version: string };

    const after = await policies();
    assert.equal(after.pendingGrants, 0);
    assert.equal(after.current?.version, record.version);

    const listed: Reply = await servers.public.inject({ method: "GET", url: PREFIX, headers });
    assert.equal(listed.statusCode, 200, listed.body);
    const page = listed.json() as { items: GrantView[] };
    assert.deepEqual(
      page.items.map((item) => [item.id, item.deployed]),
      [[view.id, true]],
    );

    const events = await listAuditEvents(db.appPool, a, {
      filter: { eventType: "policy.deployed" },
      order: "asc",
      limit: 50,
    });
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.payload, {
      version: record.version,
      grantIds: [],
      extraIds: [view.id],
    });
  } finally {
    await running?.close().catch(() => undefined);
    await db.close();
  }
});
