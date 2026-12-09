import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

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
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerConfirmationRoutes } from "./llm-confirmation-routes.ts";
import { registerModelRoutes } from "./model-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const BASE_URL = "http://127.0.0.1:8080";
const MODELS = "/api/v1/models";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";
const D13 = "adh1_9e6a92b04d3a396282039cac2eb14c433adc6e9844a9db0fcfd644cb5943934e";
const D23 = "adh1_b5a81dc82131f08a86eb2f5f181ae1f97319c8f29620827369cfa90d6ee7348d";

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

interface HeldRow {
  flow_id: string;
  kind: string;
  ref: string;
  held_version: number;
  diff_hash: string | null;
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

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a, b } = await seedTwoTenants(db);
    await seedEditingWorld(db, a, CLOCK);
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
    const deps = {
      pool: db.appPool,
      clock: CLOCK,
      engineKey: KEY,
      catalogueFor: async () => editingCatalogue(),
    };
    registerModelRoutes(server, deps);
    assert.doesNotThrow(() => {
      registerConfirmationRoutes(server, deps);
    }, "registerConfirmationRoutes");
    return { db, a, server, sessions };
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
  method: "GET" | "POST" | "PUT",
  url: string,
  who: Session,
  payload?: unknown,
): Promise<Injected> {
  const options: {
    method: "GET" | "POST" | "PUT";
    url: string;
    headers: Record<string, string>;
    payload?: object;
  } = { method, url, headers: { cookie: who.cookie, "x-csrf-token": who.csrfToken } };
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

async function heldRows(rig: Rig): Promise<HeldRow[]> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<HeldRow>(
      `SELECT flow_id, kind, ref, held_version, diff_hash
         FROM ursitoare.llm_flow_confirmation ORDER BY flow_id, kind, ref`,
    );
    return result.rows;
  });
}

async function eventsOf(rig: Rig, pattern: string): Promise<AuditRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.a, async (tx) => {
    const result = await tx.query<AuditRow>(
      `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event
        WHERE tenant_id = $1 AND event_type LIKE $2 ORDER BY seq`,
      [rig.a.tenantId, pattern],
    );
    return result.rows;
  });
}

async function pinOf(rig: Rig, flowId: string): Promise<[number, string, string]> {
  const pin = await resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    DEFAULT,
    flowId,
  );
  return [pin.modelVersion, pin.providerId, pin.region];
}

function move(rig: Rig, version: number): Promise<Injected> {
  return send(rig.server, "PUT", `${MODELS}/haiku-fast/current`, session(rig, "carol"), { version });
}

function confirm(rig: Rig, who: string, flowId: string, body: unknown): Promise<Injected> {
  return send(rig.server, "POST", `/api/v1/flows/${flowId}/llm-confirmations`, session(rig, who), body);
}

function listFor(rig: Rig, who: string, flowId: string): Promise<Injected> {
  return send(rig.server, "GET", `/api/v1/flows/${flowId}/llm-confirmations`, session(rig, who));
}

function haiku(to: number): { kind: string; ref: string; to: number } {
  return { kind: "model_alias", ref: "haiku-fast", to };
}

test("C-c281ebd1 U1 the owner team confirms a held move and one row and one event follow", async () => {
  assert.equal(typeof registerConfirmationRoutes, "function");
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    const response = await confirm(rig, "alice", "rf-1-core", haiku(2));
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { kind: "model_alias", ref: "haiku-fast", from: 1, to: 2 });
    assert.deepEqual(await heldRows(rig), [
      { flow_id: "triage-reads", kind: "model_alias", ref: "haiku-fast", held_version: 1, diff_hash: D12 },
    ]);
    const events = await eventsOf(rig, "llm.confirmed");
    assert.equal(events.length, 1);
    assert.equal((events[0]?.actor as { id?: string }).id, session(rig, "alice").userId);
    assert.deepEqual(events[0]?.target, { kind: "flow", id: "rf-1-core" });
    assert.deepEqual(events[0]?.payload, {
      kind: "model_alias",
      ref: "haiku-fast",
      from: 1,
      to: 2,
      diffHash: D12,
    });
  });
});

test("C-c281ebd1 U2 after a confirmation the flow pins the head and the other keeps the held version", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    assert.equal((await confirm(rig, "alice", "rf-1-core", haiku(2))).statusCode, 200);
    assert.deepEqual(await pinOf(rig, "rf-1-core"), [2, "us_llm", "us"]);
    assert.deepEqual(await pinOf(rig, "triage-reads"), [1, "fake_llm", "eu"]);
  });
});

test("C-c281ebd1 U3 a later move after a confirmation is held only for the unconfirmed flow", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    assert.equal((await confirm(rig, "alice", "rf-1-core", haiku(2))).statusCode, 200);
    const response = await move(rig, 3);
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "haiku-fast",
      alias: "haiku-fast",
      kind: "model_alias",
      from: 2,
      to: 3,
      authorityChange: true,
      guardsConsequential: false,
      affectedFlows: [
        { flowId: "rf-1-core", flags: [], needsConfirmation: false, diffHash: D23 },
        { flowId: "triage-reads", flags: ["widens_residency"], needsConfirmation: true, diffHash: D23 },
      ],
    });
    assert.deepEqual(await heldRows(rig), [
      { flow_id: "triage-reads", kind: "model_alias", ref: "haiku-fast", held_version: 1, diff_hash: D12 },
    ]);
    assert.deepEqual(await pinOf(rig, "rf-1-core"), [3, "us_llm", "us"]);
    assert.deepEqual(await pinOf(rig, "triage-reads"), [1, "fake_llm", "eu"]);
  });
});

test("C-c281ebd1 U4 a principal outside the owner team is refused and the row is kept", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    for (const who of ["bob", "walt"]) {
      const before = (await eventsOf(rig, "authz.denied")).length;
      const response = await confirm(rig, who, "triage-reads", haiku(2));
      assert.equal(response.statusCode, 403, `${who} is refused`);
      assert.equal(codeOf(response.json()), "FORBIDDEN");
      assert.equal((await eventsOf(rig, "authz.denied")).length, before + 1, "one authz.denied event");
    }
    assert.equal((await heldRows(rig)).length, 2, "both rows are kept");
  });
});

test("C-c281ebd1 U5 a missing hold, an unknown flow and bad bodies are refused", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    assert.equal((await confirm(rig, "alice", "rf-1-core", haiku(2))).statusCode, 200);
    const again = await confirm(rig, "alice", "rf-1-core", haiku(2));
    assert.equal(again.statusCode, 422);
    assert.equal(codeOf(again.json()), "OPERATION_REFUSED");
    assert.deepEqual(detailsOf(again.json()), { reason: "nothing_pending" });
    const unknown = await confirm(rig, "alice", "nope", haiku(2));
    assert.equal(unknown.statusCode, 404);
    assert.equal(codeOf(unknown.json()), "NOT_FOUND");
    const bad: [unknown, string][] = [
      [{ kind: "alias", ref: "haiku-fast", to: 2 }, "body/kind"],
      [{ kind: "model_alias", ref: "Bad ref", to: 2 }, "body/ref"],
      [{ kind: "model_alias", ref: "haiku-fast" }, "body"],
    ];
    for (const [body, field] of bad) {
      const response = await confirm(rig, "alice", "rf-1-core", body);
      assert.equal(response.statusCode, 400, field);
      assert.equal(codeOf(response.json()), "VALIDATION_FAILED");
      assert.ok(fieldsOf(response.json()).some((entry) => entry.field === field), field);
    }
    assert.equal((await eventsOf(rig, "llm.confirmed")).length, 1, "no event for a refusal");
  });
});

test("C-c281ebd1 U6 a stale head is refused and the current head confirms", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    assert.equal((await move(rig, 3)).statusCode, 200);
    const stale = await confirm(rig, "alice", "rf-1-core", haiku(2));
    assert.equal(stale.statusCode, 409);
    assert.equal(codeOf(stale.json()), "IN_USE");
    assert.deepEqual(detailsOf(stale.json()), { reason: "head_moved" });
    assert.equal((await heldRows(rig)).length, 2, "both rows are kept");
    assert.equal((await eventsOf(rig, "llm.confirmed")).length, 0, "no event");
    const response = await confirm(rig, "alice", "rf-1-core", haiku(3));
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { kind: "model_alias", ref: "haiku-fast", from: 1, to: 3 });
    assert.deepEqual(
      (await heldRows(rig)).map((row) => row.flow_id),
      ["triage-reads"],
    );
    const events = await eventsOf(rig, "llm.confirmed");
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.payload, {
      kind: "model_alias",
      ref: "haiku-fast",
      from: 1,
      to: 3,
      diffHash: D13,
    });
  });
});

test("C-bc6f616e N1 the list shows the held change with its flags", async () => {
  assert.equal(typeof registerConfirmationRoutes, "function");
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    const response = await listFor(rig, "alice", "rf-1-core");
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      items: [
        {
          kind: "model_alias",
          ref: "haiku-fast",
          heldVersion: 1,
          headVersion: 2,
          flags: ["widens_residency"],
          heldBy: session(rig, "carol").userId,
          heldAt: U0,
        },
      ],
    });
  });
});

test("C-bc6f616e N2 the list is empty after the confirmation", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    assert.equal((await listFor(rig, "alice", "rf-1-core")).statusCode, 200);
    assert.equal((await confirm(rig, "alice", "rf-1-core", haiku(2))).statusCode, 200);
    const response = await listFor(rig, "alice", "rf-1-core");
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), { items: [] });
    const other = await listFor(rig, "alice", "triage-reads");
    assert.equal((other.json() as { items: unknown[] }).items.length, 1);
  });
});

test("C-bc6f616e N3 an unknown flow and another tenant answer 404", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    const unknown = await listFor(rig, "alice", "nope");
    assert.equal(unknown.statusCode, 404);
    assert.equal(codeOf(unknown.json()), "NOT_FOUND");
    const other = await listFor(rig, "mallory", "rf-1-core");
    assert.equal(other.statusCode, 404);
    assert.equal(codeOf(other.json()), "NOT_FOUND");
    assert.equal((await listFor(rig, "alice", "rf-1-core")).statusCode, 200);
  });
});

test("C-bc6f616e N4 a principal outside the owner team is refused the list", async () => {
  await withRig(async (rig) => {
    assert.equal((await move(rig, 2)).statusCode, 200);
    for (const who of ["bob", "carol"]) {
      const response = await listFor(rig, who, "rf-1-core");
      assert.equal(response.statusCode, 403, `${who} is refused`);
      assert.equal(codeOf(response.json()), "FORBIDDEN");
    }
    assert.equal((await listFor(rig, "alice", "rf-1-core")).statusCode, 200);
  });
});
