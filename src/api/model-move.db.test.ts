import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { Catalogue } from "../authoring/index.ts";
import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createConfirmationReader, resolveProfile } from "../llm/index.ts";
import type { ProfileRefCopy } from "../llm/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerModelRoutes } from "./model-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const BASE_URL = "http://127.0.0.1:8080";
const MODELS = "/api/v1/models";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";
const D14 = "adh1_80c2e328249e0130f94a9661d3cd4c7df659744ef02d32923bff4501b7a4d8b4";
const D15 = "adh1_38db0865dbe3c32ecd79818f29f22af5cdac6dd739f5fd4cd18da0d40c2e4b1b";
const D21 = "adh1_8465e41cb0397ce18fcc3fe6c0c30363457d1bba00a9ad606eb82df5f89cc714";
const D23 = "adh1_b5a81dc82131f08a86eb2f5f181ae1f97319c8f29620827369cfa90d6ee7348d";
const D24 = "adh1_0d504b724c642a72d14e8eb3c7a2e0288b46cdf034371b164727f3ac4edc0467";
const FORBIDDEN_NAMES = new Set(["prompt", "value", "serviceId", "secret", "token"]);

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
  error?: { code?: string; details?: unknown };
}

interface Field {
  field: string;
  message: string;
}

interface Affected {
  flowId: string;
  flags: string[];
  needsConfirmation: boolean;
  diffHash: string;
}

interface MoveResult {
  name: string;
  alias: string;
  kind: string;
  from: number;
  to: number;
  authorityChange: boolean;
  guardsConsequential: boolean;
  affectedFlows: Affected[];
}

interface HeldRow {
  flow_id: string;
  kind: string;
  ref: string;
  held_version: number;
  diff_hash: string | null;
  held_by: string;
}

interface AuditRow {
  type: string;
  actor: unknown;
  target: unknown;
  payload: unknown;
}

interface Rig {
  db: TestDatabase;
  a: TenantContext;
  server: FastifyInstance;
  sessions: Record<string, Session>;
}

async function assertLedger(db: TestDatabase): Promise<void> {
  const result = await db.ownerPool.query<{ version: number; name: string }>(
    "SELECT version, name FROM ursitoare.schema_migration WHERE version = 675",
  );
  const entry = result.rows[0];
  assert.ok(entry !== undefined, "the ledger holds version 675");
  assert.equal(entry.name, "llm_confirmation");
}

async function makeRig(
  catalogueFor: ((ctx: TenantContext) => Promise<Catalogue>) | undefined = undefined,
): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a } = await seedTwoTenants(db);
    await seedEditingWorld(db, a, CLOCK);
    const sessions: Record<string, Session> = {};
    for (const who of ["carol", "alice", "bob", "walt", "ada"]) {
      sessions[who] = await createTestSession(db, a, who, CLOCK);
    }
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
        catalogueFor: catalogueFor ?? (async () => editingCatalogue()),
      });
    }, "registerModelRoutes");
    return { db, a, server, sessions };
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function withRig(
  run: (rig: Rig) => Promise<void>,
  catalogueFor?: (ctx: TenantContext) => Promise<Catalogue>,
): Promise<void> {
  const rig = await makeRig(catalogueFor);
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
  method: "GET" | "POST" | "PUT",
  url: string,
  who: Session,
  payload?: unknown,
  key?: string,
): Promise<Injected> {
  const headers: Record<string, string> = {
    cookie: who.cookie,
    "x-csrf-token": who.csrfToken,
  };
  if (key !== undefined) headers["idempotency-key"] = key;
  const options: {
    method: "GET" | "POST" | "PUT";
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers };
  if (payload !== undefined) options.payload = payload as object;
  return server.inject(options) as unknown as Promise<Injected>;
}

function codeOf(body: unknown): string {
  return (body as ErrorBody | null)?.error?.code ?? "<none>";
}

function detailsOf(body: unknown): unknown {
  return (body as ErrorBody | null)?.error?.details;
}

function fieldsOf(body: unknown): Field[] {
  const details = detailsOf(body) as { fields?: Field[] } | undefined;
  return details?.fields ?? [];
}

function af(flowId: string, flags: string[], needs: boolean, hash: string): Affected {
  return { flowId, flags, needsConfirmation: needs, diffHash: hash };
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

async function heldRows(rig: Rig): Promise<HeldRow[]> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<HeldRow>(
      `SELECT flow_id, kind, ref, held_version, diff_hash, held_by
         FROM ursitoare.llm_flow_confirmation ORDER BY flow_id, kind, ref`,
    );
    return result.rows;
  });
}

async function llmEvents(rig: Rig): Promise<AuditRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.a, async (tx) => {
    const result = await tx.query<AuditRow>(
      `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event
        WHERE tenant_id = $1 AND event_type LIKE 'llm%' ORDER BY seq`,
      [rig.a.tenantId],
    );
    return result.rows;
  });
}

async function headOf(rig: Rig): Promise<number> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<{ current_version: number }>(
      "SELECT current_version FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = 'haiku-fast'",
      [rig.a.tenantId],
    );
    return Number(result.rows[0]?.current_version ?? -1);
  });
}

async function pinOf(
  rig: Rig,
  ref: ProfileRefCopy,
  flowId: string | null,
): Promise<[number, string, string]> {
  const pin = await resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    ref,
    flowId,
  );
  return [pin.modelVersion, pin.providerId, pin.region];
}

async function put(rig: Rig, version: number, key?: string): Promise<Injected> {
  return send(
    rig.server,
    "PUT",
    `${MODELS}/haiku-fast/current`,
    session(rig, "carol"),
    { version },
    key,
  );
}

test("C-9f0011de T1 a residency-widening move holds both flows and pins the held version", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const baseline = await llmEvents(rig);
    const response = await put(rig, 2);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "haiku-fast",
      alias: "haiku-fast",
      kind: "model_alias",
      from: 1,
      to: 2,
      authorityChange: true,
      guardsConsequential: false,
      affectedFlows: [
        af("rf-1-core", ["widens_residency"], true, D12),
        af("triage-reads", ["widens_residency"], true, D12),
      ],
    });
    assertNoLeaks(response.json());
    assert.deepEqual(await heldRows(rig), [
      {
        flow_id: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        held_version: 1,
        diff_hash: D12,
        held_by: session(rig, "carol").userId,
      },
      {
        flow_id: "triage-reads",
        kind: "model_alias",
        ref: "haiku-fast",
        held_version: 1,
        diff_hash: D12,
        held_by: session(rig, "carol").userId,
      },
    ]);
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.deepEqual(added.map((item) => item.type), [
      "llm.model_alias_moved",
      "llm.confirmation_held",
      "llm.confirmation_held",
    ]);
    assert.deepEqual(added[0]?.payload, { alias: "haiku-fast", from: 1, to: 2 });
    assert.deepEqual(added[1]?.payload, {
      kind: "model_alias",
      ref: "haiku-fast",
      version: 1,
      diffHash: D12,
    });
    assert.deepEqual(added[1]?.target, { kind: "flow", id: "rf-1-core" });
    assert.deepEqual(added[2]?.payload, {
      kind: "model_alias",
      ref: "haiku-fast",
      version: 1,
      diffHash: D12,
    });
    assert.deepEqual(added[2]?.target, { kind: "flow", id: "triage-reads" });
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "triage-reads"), [1, "fake_llm", "eu"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "pay-once"), [2, "us_llm", "us"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, null), [2, "us_llm", "us"]);
  });
});

test("C-9f0011de T2 a snapshot and price move writes no hold", async () => {
  assert.equal(typeof registerModelRoutes, "function");
  await withRig(async (rig) => {
    const baseline = await llmEvents(rig);
    const response = await put(rig, 4);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "haiku-fast",
      alias: "haiku-fast",
      kind: "model_alias",
      from: 1,
      to: 4,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [af("rf-1-core", [], false, D14), af("triage-reads", [], false, D14)],
    });
    assert.deepEqual(await heldRows(rig), []);
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.deepEqual(added.map((item) => item.type), ["llm.model_alias_moved"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [4, "fake_llm", "eu"]);
  });
});

test("C-9f0011de T3 a model change holds only the flow whose decision guards a payment", async () => {
  await withRig(async (rig) => {
    const response = await put(rig, 5);
    assert.equal(response.statusCode, 200);
    const result = response.json() as MoveResult;
    assert.equal(result.from, 1);
    assert.equal(result.to, 5);
    assert.equal(result.authorityChange, false);
    assert.equal(result.guardsConsequential, true);
    assert.deepEqual(result.affectedFlows, [
      af("rf-1-core", ["guards_consequential"], true, D15),
      af("triage-reads", [], false, D15),
    ]);
    assert.deepEqual(await heldRows(rig), [
      {
        flow_id: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        held_version: 1,
        diff_hash: D15,
        held_by: session(rig, "carol").userId,
      },
    ]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "triage-reads"), [5, "fake_llm", "eu"]);
  });
});

test("C-9f0011de T4 moving back to the held version releases both rows", async () => {
  await withRig(async (rig) => {
    assert.equal((await put(rig, 2)).statusCode, 200);
    const baseline = await llmEvents(rig);
    const response = await put(rig, 1);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "haiku-fast",
      alias: "haiku-fast",
      kind: "model_alias",
      from: 2,
      to: 1,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [af("rf-1-core", [], false, D21), af("triage-reads", [], false, D21)],
    });
    assert.deepEqual(await heldRows(rig), []);
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.deepEqual(added.map((item) => item.type), [
      "llm.model_alias_moved",
      "llm.confirmation_released",
      "llm.confirmation_released",
    ]);
    for (const item of added.slice(1)) {
      assert.deepEqual(item.actor, { kind: "system", id: "profile-editing" });
      assert.deepEqual(item.payload, { kind: "model_alias", ref: "haiku-fast", version: 1 });
    }
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
  });
});

test("C-9f0011de T5 a benign move judged from the held version releases both rows", async () => {
  await withRig(async (rig) => {
    assert.equal((await put(rig, 2)).statusCode, 200);
    const baseline = await llmEvents(rig);
    const response = await put(rig, 4);
    assert.equal(response.statusCode, 200);
    const result = response.json() as MoveResult;
    assert.equal(result.from, 2);
    assert.equal(result.to, 4);
    assert.equal(result.authorityChange, false);
    assert.equal(result.guardsConsequential, false);
    assert.deepEqual(result.affectedFlows, [
      af("rf-1-core", [], false, D24),
      af("triage-reads", [], false, D24),
    ]);
    assert.deepEqual(await heldRows(rig), []);
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.deepEqual(added.map((item) => item.type), [
      "llm.model_alias_moved",
      "llm.confirmation_released",
      "llm.confirmation_released",
    ]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [4, "fake_llm", "eu"]);
  });
});

test("C-9f0011de T6 a second widening move keeps both held rows", async () => {
  await withRig(async (rig) => {
    assert.equal((await put(rig, 2)).statusCode, 200);
    const before = await heldRows(rig);
    const baseline = await llmEvents(rig);
    const response = await put(rig, 3);
    assert.equal(response.statusCode, 200);
    const result = response.json() as MoveResult;
    assert.equal(result.from, 2);
    assert.equal(result.to, 3);
    assert.deepEqual(result.affectedFlows, [
      af("rf-1-core", ["widens_residency"], true, D23),
      af("triage-reads", ["widens_residency"], true, D23),
    ]);
    assert.deepEqual(await heldRows(rig), before);
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.deepEqual(added.map((item) => item.type), ["llm.model_alias_moved"]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
  });
});

test("C-9f0011de T7 a move to the current head lists nothing and writes nothing", async () => {
  await withRig(async (rig) => {
    const baseline = await llmEvents(rig);
    const response = await put(rig, 1);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "haiku-fast",
      alias: "haiku-fast",
      kind: "model_alias",
      from: 1,
      to: 1,
      authorityChange: false,
      guardsConsequential: false,
      affectedFlows: [],
    });
    assert.deepEqual(await heldRows(rig), []);
    assert.deepEqual(await llmEvents(rig), baseline);
  });
});

test("C-9f0011de T8 four refused bodies change no head, row or event", async () => {
  await withRig(async (rig) => {
    const baselineEvents = await llmEvents(rig);
    const cases: { version: number; alias?: string; extra?: object; status: number; code: string; details?: unknown; field?: string }[] = [
      { version: 9, status: 404, code: "NOT_FOUND", details: { modelAlias: "haiku-fast", reason: "version" } },
      { version: 0, status: 400, code: "VALIDATION_FAILED" },
      { version: 2, alias: "nope", status: 404, code: "NOT_FOUND", details: { modelAlias: "nope" } },
      { version: 2, extra: { x: 1 }, status: 400, code: "VALIDATION_FAILED", field: "body/x" },
    ];
    for (const item of cases) {
      const alias = item.alias ?? "haiku-fast";
      const payload = { version: item.version, ...(item.extra ?? {}) };
      const response = await send(
        rig.server,
        "PUT",
        `${MODELS}/${alias}/current`,
        session(rig, "carol"),
        payload,
      );
      assert.equal(response.statusCode, item.status, `${item.code} status`);
      assert.equal(codeOf(response.json()), item.code);
      if (item.details !== undefined) assert.deepEqual(detailsOf(response.json()), item.details);
      if (item.field !== undefined) {
        assert.ok(fieldsOf(response.json()).some((entry) => entry.field === item.field), item.field);
      }
      assert.equal(await headOf(rig), 1, "the head is unchanged");
      assert.deepEqual(await heldRows(rig), [], "no row written");
      assert.deepEqual(await llmEvents(rig), baselineEvents, "no event written");
    }
  });
});

test("C-9f0011de T9 an idempotent move replays the answer and holds once", async () => {
  await withRig(async (rig) => {
    const baseline = await llmEvents(rig);
    const first = await put(rig, 2, "k2");
    assert.equal(first.statusCode, 200);
    const replay = await put(rig, 2, "k2");
    assert.equal(replay.statusCode, 200);
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.deepEqual(replay.json(), first.json());
    assert.equal((await heldRows(rig)).length, 2, "two rows held once");
    const added = (await llmEvents(rig)).slice(baseline.length);
    assert.equal(
      added.filter((item) => item.type === "llm.model_alias_moved").length,
      1,
      "one move event",
    );
  });
});

test("C-9f0011de T10 a failing catalogue answers 500 and changes nothing", async () => {
  await withRig(async (rig) => {
    const baseline = await llmEvents(rig);
    const response = await put(rig, 2);
    assert.equal(response.statusCode, 500);
    assert.equal(codeOf(response.json()), "INTERNAL");
    assert.equal(await headOf(rig), 1, "the head is unchanged");
    assert.deepEqual(await heldRows(rig), [], "no row written");
    assert.deepEqual(await llmEvents(rig), baseline, "no event written");
  }, async () => {
    throw new Error("catalogue down");
  });
});
