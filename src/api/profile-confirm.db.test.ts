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
import { installPep } from "./pep.ts";
import { registerProfileRoutes } from "./profile-routes.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const BASE_URL = "http://127.0.0.1:8080";
const PROFILES = "/api/v1/profiles";
const CONFIRMATIONS = "/api/v1/flows/rf-1-core/llm-confirmations";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const DP = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";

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
    assert.doesNotThrow(() => {
      registerProfileRoutes(server, deps);
    }, "registerProfileRoutes");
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

async function pinProfileOf(
  rig: Rig,
  ref: ProfileRefCopy,
  flowId: string,
): Promise<[number, { temperature?: number; max_tokens?: number }]> {
  const pin = await resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    ref,
    flowId,
  );
  return [pin.profileVersion, pin.params];
}

test("C-60eb21ba K1 the owner team lists and confirms a held profile row", async () => {
  assert.equal(typeof registerProfileRoutes, "function");
  await withRig(async (rig) => {
    const moved = await send(
      rig.server,
      "PUT",
      `${PROFILES}/default/aliases/production`,
      session(rig, "carol"),
      { version: 2 },
    );
    assert.equal(moved.statusCode, 200, "P5 builds the row");

    const list = await send(rig.server, "GET", CONFIRMATIONS, session(rig, "alice"));
    assert.equal(list.statusCode, 200);
    assert.deepEqual(list.json(), {
      items: [
        {
          kind: "profile",
          ref: "default@production",
          heldVersion: 1,
          headVersion: 2,
          flags: ["guards_consequential"],
          heldBy: session(rig, "carol").userId,
          heldAt: U0,
        },
      ],
    });

    const confirmed = await send(rig.server, "POST", CONFIRMATIONS, session(rig, "alice"), {
      kind: "profile",
      ref: "default@production",
      to: 2,
    });
    assert.equal(confirmed.statusCode, 200);
    assert.deepEqual(confirmed.json(), { kind: "profile", ref: "default@production", from: 1, to: 2 });

    const events = await eventsOf(rig, "llm.confirmed");
    assert.equal(events.length, 1);
    assert.equal((events[0]?.actor as { id?: string }).id, session(rig, "alice").userId);
    assert.deepEqual(events[0]?.target, { kind: "flow", id: "rf-1-core" });
    assert.deepEqual(events[0]?.payload, {
      kind: "profile",
      ref: "default@production",
      from: 1,
      to: 2,
      diffHash: DP,
    });
    assert.deepEqual(await heldRows(rig), [], "the row is gone");

    const after = await send(rig.server, "GET", CONFIRMATIONS, session(rig, "alice"));
    assert.equal(after.statusCode, 200);
    assert.deepEqual(after.json(), { items: [] });
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "rf-1-core"), [2, { temperature: 0.2 }]);
  });
});
