import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerModelRoutes } from "./model-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const BASE_URL = "http://127.0.0.1:8080";
const MODELS = "/api/v1/models";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const P1 = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" } as const;

const FORBIDDEN_NAMES = new Set([
  "prompt",
  "value",
  "serviceId",
  "secret",
  "token",
  "key",
  "ref",
  "reference",
]);
const silentDestination: LogDestination = { write(): void {} };

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Injected {
  statusCode: number;
  headers: Record<string, unknown>;
  json: () => unknown;
}

interface ErrorBody {
  error: { code: string; message: string; details?: Record<string, unknown> };
}

interface Field {
  field: string;
  message: string;
}

interface Case {
  body: unknown;
  status: number;
  code: string;
  details?: unknown;
  fields?: Field[];
  field?: string;
}

interface Rig {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  server: FastifyInstance;
  ids: Record<string, string>;
  sessions: Record<string, Session>;
}

async function assertLedger(db: TestDatabase): Promise<void> {
  const result = await db.ownerPool.query<{ version: number; name: string }>(
    "SELECT version, name FROM ursitoare.schema_migration WHERE version = 675",
  );
  const entry = result.rows[0];
  assert.ok(entry !== undefined, "the ledger holds version 675");
  assert.equal(entry.version, 675);
  assert.equal(entry.name, "llm_confirmation");
}

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a, b } = await seedTwoTenants(db);
    const ids = await seedEditingWorld(db, a, CLOCK);
    await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], CLOCK);
    const sessions: Record<string, Session> = {};
    for (const who of ["carol", "alice", "bob", "walt", "ada"]) {
      sessions[who] = await createTestSession(db, a, who, CLOCK);
    }
    sessions["mallory"] = await createTestSession(db, b, "mallory", CLOCK);
    const engine = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      clock: CLOCK,
      ids: sequentialIds(1000),
      logger: silentLogger(),
    });
    const server = await buildServer({
      version: "0.0.0",
      ids: sequentialIds(100),
      logger: silentLogger(),
      tracer: noopTracer,
    });
    installPep(server, { pool: db.appPool, engine, clock: CLOCK, publicBaseUrl: BASE_URL });
    assert.doesNotThrow(() => {
      registerModelRoutes(server, {
        pool: db.appPool,
        clock: CLOCK,
        engineKey: KEY,
        catalogueFor: async () => editingCatalogue(),
      });
    }, "registerModelRoutes");
    return { db, a, b, server, ids, sessions };
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function withRig(run: (rig: Rig) => Promise<void>): Promise<void> {
  const rig = await makeRig();
  try {
    await run(rig);
  } finally {
    await rig.server.close();
    await rig.db.close();
  }
}

function session(rig: Rig, who: string): Session {
  const found = rig.sessions[who];
  if (found === undefined) throw new Error(`no session for ${who}`);
  return found;
}

function send(
  server: FastifyInstance,
  method: "GET" | "POST",
  url: string,
  who: Session | null,
  payload?: unknown,
  key?: string,
): Promise<Injected> {
  const headers: Record<string, string> = {};
  if (who !== null) {
    headers["cookie"] = who.cookie;
    if (method !== "GET") headers["x-csrf-token"] = who.csrfToken;
  }
  if (key !== undefined) headers["idempotency-key"] = key;
  const options: {
    method: "GET" | "POST";
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers };
  if (payload !== undefined) options.payload = payload as object;
  return server.inject(options) as unknown as Promise<Injected>;
}

function codeOf(body: unknown): string {
  return (body as ErrorBody).error.code;
}

function detailsOf(body: unknown): Record<string, unknown> | undefined {
  return (body as ErrorBody).error.details;
}

function fieldsOf(body: unknown): Field[] {
  const fields = detailsOf(body)?.["fields"];
  return (fields ?? []) as Field[];
}

function assertNoLeaks(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) assertNoLeaks(item);
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const [name, item] of Object.entries(value as Record<string, unknown>)) {
      assert.equal(FORBIDDEN_NAMES.has(name), false, `no ${name} in a body`);
      assertNoLeaks(item);
    }
  }
}

async function events(rig: Rig, pattern: string): Promise<{ type: string; payload: unknown }[]> {
  const result = await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
    tx.query<{ type: string; payload: unknown }>(
      `SELECT event_type AS type, payload FROM ursitoare.audit_event
        WHERE tenant_id = $1 AND event_type LIKE $2 ORDER BY seq`,
      [rig.a.tenantId, pattern],
    ),
  );
  return result.rows;
}

async function aliasCount(rig: Rig): Promise<number> {
  const result = await withTenantTx(rig.db.appPool, rig.a, (tx) =>
    tx.query<{ n: string }>("SELECT count(*) AS n FROM ursitoare.model_alias WHERE tenant_id = $1", [
      rig.a.tenantId,
    ]),
  );
  return Number(result.rows[0]?.n ?? -1);
}

const SONNET = {
  alias: "sonnet-big",
  providerId: "fake_llm",
  model: "fake-sonnet",
  snapshot: "fake-sonnet-2026-12-01",
  price: P1,
  retireOn: "2027-03-01",
};

const HAIKU_VIEW = {
  alias: "haiku-fast",
  currentVersion: 1,
  providerId: "fake_llm",
  region: "eu",
  model: "fake-haiku",
  snapshot: "fake-haiku-2026-12-01",
  price: P1,
  retireOn: null,
  versions: 5,
  updatedAt: U0,
};

test("C-3e51c617 A1 the model list is scoped by action and by tenant", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const expected = { ...HAIKU_VIEW, updatedBy: session(rig, "carol").userId };
    for (const who of ["carol", "alice", "walt"]) {
      const response = await send(rig.server, "GET", MODELS, session(rig, who));
      assert.equal(response.statusCode, 200, `${who} reads the registry`);
      assert.deepEqual(response.json(), { items: [expected], next_cursor: null }, `${who} sees the head`);
      assertNoLeaks(response.json());
    }
    const denied = await send(rig.server, "GET", MODELS, session(rig, "ada"));
    assert.equal(denied.statusCode, 403);
    assert.equal(codeOf(denied.json()), "FORBIDDEN");
    assert.equal((await events(rig, "authz.denied")).length, 1, "one authz.denied event");
    const other = await send(rig.server, "GET", MODELS, session(rig, "mallory"));
    assert.equal(other.statusCode, 200);
    assert.deepEqual(other.json(), { items: [], next_cursor: null });
  });
});

test("C-3e51c617 A2 an author creates a version one alias with the provider region", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const beforeAliases = await aliasCount(rig);
    const beforeEvents = (await events(rig, "llm.model_alias_created")).length;
    const created = await send(rig.server, "POST", MODELS, session(rig, "alice"), SONNET);
    assert.equal(created.statusCode, 201);
    assert.deepEqual(created.json(), {
      alias: "sonnet-big",
      currentVersion: 1,
      providerId: "fake_llm",
      region: "eu",
      model: "fake-sonnet",
      snapshot: "fake-sonnet-2026-12-01",
      price: P1,
      retireOn: "2027-03-01",
      versions: 1,
      updatedBy: session(rig, "alice").userId,
      updatedAt: U0,
      firstBinding: [],
    });
    assertNoLeaks(created.json());
    assert.equal(await aliasCount(rig), beforeAliases + 1);
    assert.equal(
      (await events(rig, "llm.model_alias_created")).length,
      beforeEvents + 1,
      "one creation event",
    );
  });
});

test("C-3e51c617 A3 refusals map to api errors and write nothing", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    await withTenantTx(rig.db.ownerPool, rig.a, (tx) =>
      tx.query("UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'us_llm'"),
    );
    const cases: Case[] = [
      {
        body: { ...SONNET, region: "us" },
        status: 400,
        code: "VALIDATION_FAILED",
        fields: [{ field: "body/region", message: "must NOT have additional properties" }],
      },
      {
        body: { ...SONNET, alias: "haiku-fast" },
        status: 409,
        code: "ALREADY_EXISTS",
        details: { kind: "model_alias", name: "haiku-fast" },
      },
      {
        body: { ...SONNET, providerId: "nope" },
        status: 404,
        code: "NOT_FOUND",
        details: { providerId: "nope", reason: "missing" },
      },
      {
        body: { ...SONNET, providerId: "us_llm" },
        status: 422,
        code: "OPERATION_REFUSED",
        details: { reason: "provider_disabled", providerId: "us_llm" },
      },
      { body: { ...SONNET, alias: "Bad" }, status: 400, code: "VALIDATION_FAILED", field: "body/alias" },
      {
        body: { ...SONNET, price: { ...P1, currency: "usd" } },
        status: 400,
        code: "VALIDATION_FAILED",
        field: "body/price/currency",
      },
      {
        body: { ...SONNET, retireOn: "2026-02-30" },
        status: 400,
        code: "VALIDATION_FAILED",
        fields: [{ field: "body/retireOn", message: "bad_value" }],
      },
    ];
    const beforeAliases = await aliasCount(rig);
    const beforeEvents = (await events(rig, "llm%")).length;
    for (const item of cases) {
      const response = await send(rig.server, "POST", MODELS, session(rig, "alice"), item.body);
      assert.equal(response.statusCode, item.status, `${item.code} status`);
      assert.equal(codeOf(response.json()), item.code);
      if (item.details !== undefined) assert.deepEqual(detailsOf(response.json()), item.details);
      if (item.fields !== undefined) assert.deepEqual(fieldsOf(response.json()), item.fields);
      if (item.field !== undefined) {
        assert.ok(fieldsOf(response.json()).some((entry) => entry.field === item.field), item.field);
      }
      assert.equal(await aliasCount(rig), beforeAliases, "no alias written");
      assert.equal((await events(rig, "llm%")).length, beforeEvents, "no event written");
    }
  });
});

test("C-3e51c617 A4 a version is added without moving the head and an unknown alias is 404", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const body = {
      providerId: "us_llm",
      model: "fake-haiku",
      snapshot: "us-haiku-2026-12-20",
      price: P1,
    };
    const beforeEvents = (await events(rig, "llm.model_alias_version_added")).length;
    const added = await send(rig.server, "POST", `${MODELS}/haiku-fast/versions`, session(rig, "alice"), body);
    assert.equal(added.statusCode, 201);
    assert.deepEqual(added.json(), { alias: "haiku-fast", version: 6 });
    assert.equal(
      (await events(rig, "llm.model_alias_version_added")).length,
      beforeEvents + 1,
      "one version event",
    );
    const list = await send(rig.server, "GET", MODELS, session(rig, "alice"));
    assert.equal(list.statusCode, 200);
    const item = (list.json() as { items: { currentVersion: number; versions: number }[] }).items[0];
    assert.equal(item?.currentVersion, 1, "the head stays at version 1");
    assert.equal(item?.versions, 6, "the sixth version is present");
    const nope = await send(rig.server, "POST", `${MODELS}/nope/versions`, session(rig, "alice"), body);
    assert.equal(nope.statusCode, 404);
    assert.equal(codeOf(nope.json()), "NOT_FOUND");
    assert.deepEqual(detailsOf(nope.json()), { modelAlias: "nope" });
  });
});

test("C-3e51c617 A5 an idempotent create replays and a changed body reuses the key", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const beforeEvents = (await events(rig, "llm.model_alias_created")).length;
    const first = await send(rig.server, "POST", MODELS, session(rig, "alice"), SONNET, "k1");
    assert.equal(first.statusCode, 201);
    const replay = await send(rig.server, "POST", MODELS, session(rig, "alice"), SONNET, "k1");
    assert.equal(replay.statusCode, 201);
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.deepEqual(replay.json(), first.json());
    assert.equal(await aliasCount(rig), 2, "one alias created");
    assert.equal(
      (await events(rig, "llm.model_alias_created")).length,
      beforeEvents + 1,
      "one creation event",
    );
    const reused = await send(rig.server, "POST", MODELS, session(rig, "alice"), {
      ...SONNET,
      snapshot: "another-snapshot",
    }, "k1");
    assert.equal(reused.statusCode, 422);
    assert.equal(codeOf(reused.json()), "IDEMPOTENCY_KEY_REUSED");
  });
});

test("C-3e51c617 A6 the list pages two aliases with a cursor", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const created = await send(rig.server, "POST", MODELS, session(rig, "alice"), SONNET);
    assert.equal(created.statusCode, 201);
    const first = await send(rig.server, "GET", `${MODELS}?limit=1`, session(rig, "alice"));
    assert.equal(first.statusCode, 200);
    const page1 = first.json() as { items: { alias: string }[]; next_cursor: string | null };
    assert.deepEqual(
      page1.items.map((item) => item.alias),
      ["haiku-fast"],
    );
    const cursor = page1.next_cursor;
    assert.ok(typeof cursor === "string" && cursor.length > 0, "the first page carries a cursor");
    const second = await send(
      rig.server,
      "GET",
      `${MODELS}?limit=1&cursor=${encodeURIComponent(cursor)}`,
      session(rig, "alice"),
    );
    assert.equal(second.statusCode, 200);
    const page2 = second.json() as { items: { alias: string }[]; next_cursor: string | null };
    assert.deepEqual(
      page2.items.map((item) => item.alias),
      ["sonnet-big"],
    );
    assert.equal(page2.next_cursor, null);
  });
});
