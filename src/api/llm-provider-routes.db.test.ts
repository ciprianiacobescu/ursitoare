import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import type { VaultWriter } from "../gateway/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmProviderRoutes } from "./llm-provider-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerLlmProviderRoutes, "function");

const silentDestination: LogDestination = { write(): void {} };
const BASE_URL = "http://127.0.0.1:8080";
const NOW = "2026-12-01T10:00:00Z";
const REGISTERED_AT = "2026-12-01T10:00:00.000000Z";
const PROVIDERS_URL = "/api/v1/llm-providers";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };

const P1: ProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "us",
};

const P3: ProviderInput = {
  id: "gpt",
  kind: "openai_chat",
  origin: "https://api.openai.com/",
  region: "eu",
};

const ROLES_CEDAR = join(import.meta.dirname, "..", "identity", "policy", "roles.cedar");
const CREDENTIALS_CEDAR = join(
  import.meta.dirname,
  "..",
  "credentials",
  "policy",
  "credentials.cedar",
);
const BLOCKS_CEDAR = join(import.meta.dirname, "..", "registry", "policy", "blocks.cedar");

interface ProviderInput {
  id: string;
  kind: string;
  origin: string;
  local?: boolean;
  region: string;
  noKeyNeeded?: boolean;
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Base {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  clock: Clock;
  carol: Session;
  alice: Session;
  ada: Session;
  mallory: Session;
}

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

interface ServerOptions {
  pepPool?: TenantPool | null;
  depsPool?: TenantPool | null;
  vault?: VaultWriter | null;
  engineKey?: KeyMaterial | null;
  ids?: IdSource;
}

const engineDirs: string[] = [];

after(async () => {
  for (const dir of engineDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

async function copyFragment(srcDir: string, relative: string, source: string): Promise<void> {
  const text = await readFile(source, "utf8").catch(() => "");
  if (text === "") return;
  const target = join(srcDir, relative);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, text, "utf8");
}

async function engineFor(clock: Clock): Promise<PolicyEngine> {
  const srcDir = await mkdtemp(join(tmpdir(), "api-llm-provider-routes-src-"));
  engineDirs.push(srcDir);
  await copyFragment(srcDir, join("identity", "policy", "roles.cedar"), ROLES_CEDAR);
  await copyFragment(srcDir, join("credentials", "policy", "credentials.cedar"), CREDENTIALS_CEDAR);
  await copyFragment(srcDir, join("registry", "policy", "blocks.cedar"), BLOCKS_CEDAR);
  return createPolicyEngine({
    srcDir,
    clock,
    ids: sequentialIds(200),
    logger: silentLogger(),
  });
}

async function seedBase(): Promise<Base> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  const clock = fixedClock(NOW);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
      { subject: "alice", roles: ["author"], teams: [] },
      { subject: "ada", roles: ["auditor"], teams: [] },
    ],
    clock,
  );
  await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], clock);
  return {
    db,
    a,
    b,
    clock,
    carol: await createTestSession(db, a, "carol", clock),
    alice: await createTestSession(db, a, "alice", clock),
    ada: await createTestSession(db, a, "ada", clock),
    mallory: await createTestSession(db, b, "mallory", clock),
  };
}

async function startServer(base: Base, opts: ServerOptions = {}): Promise<FastifyInstance> {
  const engine = await engineFor(base.clock);
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: silentLogger(),
    tracer: noopTracer,
  });
  installPep(server, {
    pool: opts.pepPool === undefined ? base.db.appPool : opts.pepPool,
    engine,
    clock: base.clock,
    publicBaseUrl: BASE_URL,
  });
  const deps = {
    pool: opts.depsPool === undefined ? base.db.appPool : opts.depsPool,
    vault: opts.vault === undefined ? null : opts.vault,
    ids: opts.ids ?? sequentialIds(1),
    clock: base.clock,
    engineKey: opts.engineKey === undefined ? KEY : opts.engineKey,
  };
  try {
    assert.doesNotThrow(() => {
      registerLlmProviderRoutes(server, deps);
    }, "registerLlmProviderRoutes");
  } catch (error) {
    await server.close();
    throw error;
  }
  return server;
}

function send(
  server: FastifyInstance,
  method: "GET" | "POST",
  url: string,
  session: Session | null,
  payload?: unknown,
  key?: string,
) {
  const headers: Record<string, string> = {};
  if (session !== null) {
    headers.cookie = session.cookie;
    if (method !== "GET") headers["x-csrf-token"] = session.csrfToken;
  }
  if (key !== undefined) headers["idempotency-key"] = key;
  return server.inject({ method, url, headers, payload: payload as never });
}

function codeOf(body: unknown): string {
  return (body as ErrorBody).error.code;
}

function detailsOf(body: unknown): Record<string, unknown> | undefined {
  return (body as ErrorBody).error.details;
}

function fieldsOf(body: unknown): unknown {
  return detailsOf(body)?.["fields"];
}

function normalisedOrigin(origin: string): string {
  return origin.endsWith("/") ? origin.slice(0, -1) : origin;
}

function viewOf(input: ProviderInput, registeredBy: string) {
  return {
    id: input.id,
    kind: input.kind,
    origin: normalisedOrigin(input.origin),
    local: input.local ?? false,
    region: input.region,
    state: "active",
    noKeyNeeded: input.noKeyNeeded ?? false,
    registeredBy,
    registeredAt: REGISTERED_AT,
    credential: null,
  };
}

async function deniedEvents(base: Base): Promise<
  { target: unknown; payload: Record<string, unknown> }[]
> {
  const result = await withTenantTx(base.db.ownerPool, base.a, (tx) =>
    tx.query<{ target: unknown; payload: Record<string, unknown> }>(
      `SELECT target, payload FROM ursitoare.audit_event
       WHERE tenant_id = $1 AND event_type = 'authz.denied' ORDER BY seq`,
      [base.a.tenantId],
    ),
  );
  return result.rows;
}

test("C-d413e109 Carol registers and reads and the answers are exact", async () => {
  const base = await seedBase();
  let server: FastifyInstance | undefined;
  let nullServer: FastifyInstance | undefined;
  try {
    server = await startServer(base);

    const h1 = await send(server, "POST", PROVIDERS_URL, base.carol, P1, "k1");
    assert.equal(h1.statusCode, 201);
    assert.deepEqual(h1.json(), viewOf(P1, base.carol.userId));

    const h2 = await send(server, "POST", PROVIDERS_URL, base.carol, P1, "k1");
    assert.equal(h2.statusCode, 201);
    assert.deepEqual(h2.json(), viewOf(P1, base.carol.userId));
    assert.equal(h2.headers["idempotent-replayed"], "true");

    const h3 = await send(server, "POST", PROVIDERS_URL, base.carol, { ...P1, region: "eu" }, "k1");
    assert.equal(h3.statusCode, 422);
    assert.equal(codeOf(h3.json()), "IDEMPOTENCY_KEY_REUSED");

    const h4 = await send(server, "POST", PROVIDERS_URL, base.carol, P1, "k2");
    assert.equal(h4.statusCode, 409);
    assert.equal(codeOf(h4.json()), "ALREADY_EXISTS");
    assert.deepEqual(detailsOf(h4.json()), { id: "claude" });

    const refusals: { body: ProviderInput; reason: string }[] = [
      {
        body: { id: "g1", kind: "anthropic", origin: "http://localhost:11434", region: "us" },
        reason: "scheme",
      },
      {
        body: { id: "g2", kind: "anthropic", origin: "https://x/y", region: "us" },
        reason: "path",
      },
      {
        body: {
          id: "g3",
          kind: "anthropic",
          origin: "http://localhost:11434",
          local: true,
          region: "us",
        },
        reason: "loopback",
      },
      {
        body: {
          id: "g4",
          kind: "anthropic",
          origin: "https://api.anthropic.com",
          region: "us",
          noKeyNeeded: true,
        },
        reason: "no_key_needs_ollama",
      },
    ];
    for (const row of refusals) {
      const response = await send(server, "POST", PROVIDERS_URL, base.carol, row.body);
      assert.equal(response.statusCode, 422, row.body.id);
      assert.equal(codeOf(response.json()), "OPERATION_REFUSED", row.body.id);
      assert.deepEqual(detailsOf(response.json()), { reason: row.reason }, row.body.id);
    }

    const badRows: { body: Record<string, unknown>; field: string; message: string }[] = [
      { body: { ...P1, id: "Bad" }, field: "body/id", message: "bad_value" },
      {
        body: { ...P1, kind: "gemini" },
        field: "body/kind",
        message: "must be equal to one of the allowed values",
      },
      { body: { ...P1, region: "EU" }, field: "body/region", message: "bad_value" },
      {
        body: { ...P1, extra: true },
        field: "body/extra",
        message: "must NOT have additional properties",
      },
      {
        body: { id: P1.id, kind: P1.kind, origin: P1.origin },
        field: "body/region",
        message: "must have required property 'region'",
      },
    ];
    for (const row of badRows) {
      const response = await send(server, "POST", PROVIDERS_URL, base.carol, row.body);
      assert.equal(response.statusCode, 400, row.field);
      assert.equal(codeOf(response.json()), "VALIDATION_FAILED", row.field);
      assert.deepEqual(
        fieldsOf(response.json()),
        [{ field: row.field, message: row.message }],
        row.field,
      );
    }

    const h10 = await send(server, "POST", PROVIDERS_URL, base.alice, P3);
    assert.equal(h10.statusCode, 403);
    assert.equal(codeOf(h10.json()), "FORBIDDEN");
    assert.equal(typeof detailsOf(h10.json())?.["decisionId"], "string");
    const denied = await deniedEvents(base);
    assert.equal(denied.length, 1);
    assert.deepEqual(denied[0]?.target, { kind: "action", id: "manage_credentials" });
    assert.equal(denied[0]?.payload["route"], PROVIDERS_URL);
    assert.equal(denied[0]?.payload["method"], "POST");
    assert.equal(denied[0]?.payload["resourceType"], "Tenant");

    const h11Ada = await send(server, "GET", PROVIDERS_URL, base.ada);
    assert.equal(h11Ada.statusCode, 403);
    assert.equal(codeOf(h11Ada.json()), "FORBIDDEN");

    const anonymous = await send(server, "GET", PROVIDERS_URL, null);
    assert.equal(anonymous.statusCode, 401);
    assert.equal(codeOf(anonymous.json()), "UNAUTHENTICATED");

    nullServer = await startServer(base, { pepPool: null, depsPool: null });
    const unavailableRows: [("GET" | "POST"), unknown][] = [
      ["GET", undefined],
      ["POST", P3],
    ];
    for (const [method, payload] of unavailableRows) {
      const response = await send(nullServer, method, PROVIDERS_URL, base.carol, payload);
      assert.equal(response.statusCode, 503, method);
      assert.equal(codeOf(response.json()), "AUTHZ_UNAVAILABLE", method);
    }

    const h12 = await send(server, "POST", PROVIDERS_URL, base.carol, P3);
    assert.equal(h12.statusCode, 201);
    assert.deepEqual(h12.json(), viewOf(P3, base.carol.userId));

    for (const session of [base.carol, base.alice]) {
      const list = await send(server, "GET", PROVIDERS_URL, session);
      assert.equal(list.statusCode, 200);
      assert.deepEqual(list.json(), {
        items: [viewOf(P1, base.carol.userId), viewOf(P3, base.carol.userId)],
        next_cursor: null,
      });
    }

    const page1 = await send(server, "GET", `${PROVIDERS_URL}?limit=1`, base.carol);
    assert.equal(page1.statusCode, 200);
    const body1 = page1.json() as { items: unknown[]; next_cursor: string | null };
    assert.deepEqual(body1.items, [viewOf(P1, base.carol.userId)]);
    assert.equal(typeof body1.next_cursor, "string");
    const cursor = encodeURIComponent(body1.next_cursor ?? "");
    const page2 = await send(server, "GET", `${PROVIDERS_URL}?limit=1&cursor=${cursor}`, base.carol);
    assert.equal(page2.statusCode, 200);
    assert.deepEqual(page2.json(), {
      items: [viewOf(P3, base.carol.userId)],
      next_cursor: null,
    });

    const malloryList = await send(server, "GET", PROVIDERS_URL, base.mallory);
    assert.equal(malloryList.statusCode, 200);
    assert.deepEqual(malloryList.json(), { items: [], next_cursor: null });
    const malloryRead = await send(server, "GET", `${PROVIDERS_URL}/claude`, base.mallory);
    assert.equal(malloryRead.statusCode, 404);
    assert.equal(codeOf(malloryRead.json()), "NOT_FOUND");

    const readClaude = await send(server, "GET", `${PROVIDERS_URL}/claude`, base.carol);
    assert.equal(readClaude.statusCode, 200);
    assert.deepEqual(readClaude.json(), viewOf(P1, base.carol.userId));
    const readNope = await send(server, "GET", `${PROVIDERS_URL}/nope`, base.carol);
    assert.equal(readNope.statusCode, 404);
    assert.equal(codeOf(readNope.json()), "NOT_FOUND");
    const readBad = await send(server, "GET", `${PROVIDERS_URL}/Bad`, base.carol);
    assert.equal(readBad.statusCode, 400);
    assert.equal(codeOf(readBad.json()), "VALIDATION_FAILED");
    assert.deepEqual(fieldsOf(readBad.json()), [
      { field: "params/id", message: 'must match pattern "^[a-z][a-z0-9_]{0,31}$"' },
    ]);
  } finally {
    await server?.close();
    await nullServer?.close();
    await base.db.close();
  }
});
