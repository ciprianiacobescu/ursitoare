import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listDefinedRoutes } from "./api/index.ts";
import type { AppConfig, DatabaseEndpoint, EgressConfig } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import { systemClock } from "./core/index.ts";
import type { EndpointLike } from "./db/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import type { LogDestination } from "./observability/index.ts";
import { createTestSession } from "../test/support/api-session.ts";
import { startFakeEgress } from "../test/support/fake-egress/index.ts";
import type { FakeEgress } from "../test/support/fake-egress/index.ts";
import { seedFlowActors } from "../test/support/flow-actors.ts";
import { OPENAPI_FILE, servedOpenApiText } from "../test/support/openapi-docs.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Schema {
  type?: unknown;
  properties?: Record<string, unknown>;
}

interface Operation {
  operationId?: string;
  "x-ursitoare-action"?: string;
  "x-ursitoare-errors"?: string[];
  requestBody?: { content?: { "application/json"?: { schema?: Schema } } };
}

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

const SILENT: LogDestination = { write(): void {} };
const BASE = "/api/v1/llm-providers";
const PLACEHOLDER_BODY = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  local: true,
  region: "local",
  noKeyNeeded: true,
};
const VALUE_SCHEMA = { type: "string", minLength: 1, maxLength: 4096, writeOnly: true };

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function appConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    role: "api",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database: { app: null, owner: null },
    ...overrides,
  };
}

function egressOf(fake: FakeEgress): EgressConfig {
  return {
    brokerUrl: fake.brokerUrl,
    proxyUrl: fake.proxyUrl,
    brokerToken: new Secret(fake.brokerServiceToken),
    agentId: "ursitoare-engine",
    vault: {
      url: fake.vaultUrl,
      identity: fake.vaultAdmin.identity,
      token: new Secret(fake.vaultAdmin.token),
    },
  };
}

async function resolveMain(deps: Partial<MainDeps>): Promise<RunningServer | null> {
  const results: (RunningServer | null)[] = [];
  await assert.doesNotReject(async () => {
    results.push(await main(deps));
  }, "main must resolve");
  const result = results[0];
  assert.ok(result !== undefined, "main resolved a value");
  return result;
}

async function post(
  baseUrl: string,
  session: Session,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${baseUrl}${BASE}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: session.cookie,
      "x-csrf-token": session.csrfToken,
    },
    body: JSON.stringify(body),
  });
}

test("C-558d642d main defines the five provider routes with their actions", async () => {
  const kept: FastifyInstance[] = [];
  let running: RunningServer | null = null;
  try {
    running = await resolveMain({
      loadConfig: () => appConfig(),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      inspectServers: (servers: { public: FastifyInstance }) => {
        kept.push(servers.public);
      },
    } as Partial<MainDeps>);
    assert.ok(running !== null, "main resolves a running server");
    const server = kept[0];
    assert.ok(server !== undefined, "inspectServers kept the public server");
    const routes = listDefinedRoutes(server);

    const expected: readonly { method: string; url: string; action: string }[] = [
      { method: "POST", url: BASE, action: "manage_credentials" },
      { method: "POST", url: `${BASE}/:id/credential`, action: "manage_credentials" },
      { method: "POST", url: `${BASE}/:id/credential/rotate`, action: "manage_credentials" },
      { method: "GET", url: BASE, action: "read_registry" },
      { method: "GET", url: `${BASE}/:id`, action: "read_registry" },
    ];
    for (const wanted of expected) {
      const route = routes.find((r) => r.method === wanted.method && r.url === wanted.url);
      assert.ok(route !== undefined, `the public server defines ${wanted.method} ${wanted.url}`);
      assert.equal(route.action, wanted.action, `${wanted.method} ${wanted.url} action`);
    }
  } finally {
    await running?.close().catch(() => undefined);
  }
});

test("C-558d642d the OpenAPI document lists the provider operations and equals the served text", async () => {
  const committed = await readFile(OPENAPI_FILE, "utf8");
  let served = "not run";
  await assert.doesNotReject(async () => {
    served = await servedOpenApiText();
  }, "servedOpenApiText answers the rendered document");
  assert.equal(committed, served, "the committed document equals the served text");

  const document = JSON.parse(committed) as { paths?: Record<string, Record<string, Operation>> };
  const paths = document.paths ?? {};
  const wanted: readonly { path: string; methods: string[]; ids: string[]; action: string }[] = [
    {
      path: BASE,
      methods: ["get", "post"],
      ids: ["get_api_v1_llm_providers", "post_api_v1_llm_providers"],
      action: "",
    },
    { path: `${BASE}/{id}`, methods: ["get"], ids: ["get_api_v1_llm_providers_id"], action: "" },
    {
      path: `${BASE}/{id}/credential`,
      methods: ["post"],
      ids: ["post_api_v1_llm_providers_id_credential"],
      action: "",
    },
    {
      path: `${BASE}/{id}/credential/rotate`,
      methods: ["post"],
      ids: ["post_api_v1_llm_providers_id_credential_rotate"],
      action: "",
    },
  ];
  for (const entry of wanted) {
    const item = paths[entry.path];
    assert.ok(item !== undefined, `the document lists ${entry.path}`);
    const methods = Object.keys(item).sort();
    assert.deepEqual(methods, entry.methods, `${entry.path} methods`);
    entry.methods.forEach((method, index) => {
      assert.equal(item[method]?.operationId, entry.ids[index], `${entry.path} ${method} id`);
    });
  }
  const collection = paths[BASE];
  assert.equal(collection?.["post"]?.["x-ursitoare-action"], "manage_credentials");
  assert.equal(collection?.["get"]?.["x-ursitoare-action"], "read_registry");
  assert.equal(paths[`${BASE}/{id}`]?.["get"]?.["x-ursitoare-action"], "read_registry");
  const errors = collection?.["post"]?.["x-ursitoare-errors"] ?? [];
  assert.ok(errors.includes("EGRESS_UNAVAILABLE"), "register lists EGRESS_UNAVAILABLE");
  assert.ok(errors.includes("OPERATION_REFUSED"), "register lists OPERATION_REFUSED");

  for (const path of [`${BASE}/{id}/credential`, `${BASE}/{id}/credential/rotate`]) {
    const operation = paths[path]?.["post"];
    assert.equal(operation?.["x-ursitoare-action"], "manage_credentials");
    const body = operation?.requestBody?.content?.["application/json"]?.schema;
    assert.deepEqual(body?.properties?.["value"], VALUE_SCHEMA, `${path} value is write only`);
  }
});

test("C-558d642d main registers a placeholder provider over a database with and without a vault", async () => {
  const db = await withTestDatabase();
  const { a } = await seedTwoTenants(db);
  const clock = systemClock;
  const fake = await startFakeEgress();
  let running: RunningServer | null = null;

  try {
    await seedFlowActors(db, a, [{ subject: "carol", roles: ["tenant_admin"], teams: [] }], clock);
    const carol: Session = await createTestSession(db, a, "carol", clock);
    const egress = egressOf(fake);
    const database = {
      app: endpointOf(db.appEndpoint),
      owner: endpointOf(db.ownerEndpoint),
    };
    const engineKey = new Secret("k".repeat(64));
    const deps = (config: AppConfig): Partial<MainDeps> => ({
      loadConfig: () => config,
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      checkEgress: async () => ({ broker: "closed" as const }),
    });

    running = await resolveMain(deps(appConfig({ database, engineKey, egress })));
    assert.ok(running !== null, "main resolves a running server");
    const created = await post(running.url, carol, PLACEHOLDER_BODY);
    assert.equal(created.status, 201, await created.clone().text());
    const view = (await created.json()) as { credential: { id: string } | null };
    assert.match(view.credential?.id ?? "", /^cred_(?!00000000)[0-9a-f-]{36}$/);
    const stored = fake.credentials();
    assert.equal(stored.length, 1, "the vault holds one entry");
    const entry = stored[0];
    assert.equal(entry?.targetUrl, "http://ollama:11434");
    assert.equal(entry?.callerActorId, carol.userId);
    const page = await fetch(`${running.url}${BASE}?limit=1`, { headers: { cookie: carol.cookie } });
    assert.equal(page.status, 200, await page.clone().text());

    await running.close();
    running = null;

    for (const withEgress of [true, false]) {
      const config = withEgress
        ? appConfig({ database, engineKey, egress: { ...egress, vault: null } })
        : appConfig({ database, engineKey });
      running = await resolveMain(deps(config));
      assert.ok(running !== null, "main starts");
      const id = withEgress ? "ollama_two" : "ollama_three";
      const refused = await post(running.url, carol, { ...PLACEHOLDER_BODY, id });
      assert.equal(refused.status, 503, await refused.clone().text());
      const body = (await refused.json()) as ErrorBody;
      assert.equal(body.error.code, "EGRESS_UNAVAILABLE");
      assert.deepEqual(body.error.details, { reason: "vault_not_configured" });
      assert.equal(fake.credentials().length, 1, "the vault is unchanged");
      const plain = await post(running.url, carol, {
        id: withEgress ? "claude" : "gpt",
        kind: "anthropic",
        origin: "https://api.anthropic.com",
        region: "us",
      });
      assert.equal(plain.status, 201, await plain.clone().text());
      await running.close();
      running = null;
    }
  } finally {
    await running?.close().catch(() => undefined);
    await fake.close();
    await db.close();
  }
});
