import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createConfirmationReader, lockMovesTx, resolveProfile } from "../llm/index.ts";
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
import { installPep } from "./pep.ts";
import { registerProfileRoutes } from "./profile-routes.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const BASE_URL = "http://127.0.0.1:8080";
const PROFILES = "/api/v1/profiles";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const DP = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";
const WAIT_LIMIT_MS = 20_000;
const WAIT_STEP_MS = 50;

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
  json: () => unknown;
}

interface HeldRow {
  flow_id: string;
  kind: string;
  ref: string;
  held_version: number;
  diff_hash: string | null;
}

interface Rig {
  db: TestDatabase;
  a: TenantContext;
  server: FastifyInstance;
  sessions: Record<string, Session>;
}

async function assertLedger(db: TestDatabase): Promise<void> {
  const result = await db.ownerPool.query<{ name: string }>(
    "SELECT name FROM ursitoare.schema_migration WHERE version = 675",
  );
  assert.equal(result.rows[0]?.name, "llm_confirmation");
}

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a } = await seedTwoTenants(db);
    await seedEditingWorld(db, a, CLOCK);
    const sessions: Record<string, Session> = {};
    for (const who of ["carol", "alice"]) {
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
      registerProfileRoutes(server, {
        pool: db.appPool,
        clock: CLOCK,
        engineKey: KEY,
        catalogueFor: async () => editingCatalogue(),
      });
    }, "registerProfileRoutes");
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

function send(rig: Rig, method: "POST" | "PUT", url: string, who: string, payload: object): Promise<Injected> {
  const actor = session(rig, who);
  return rig.server.inject({
    method,
    url,
    headers: { cookie: actor.cookie, "x-csrf-token": actor.csrfToken },
    payload,
  }) as unknown as Promise<Injected>;
}

function move(rig: Rig): Promise<Injected> {
  return send(rig, "PUT", `${PROFILES}/default/aliases/production`, "carol", { version: 2 });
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

async function moveEvents(rig: Rig): Promise<string[]> {
  return withTenantTx(rig.db.ownerPool, rig.a, async (tx) => {
    const result = await tx.query<{ type: string }>(
      `SELECT event_type AS type FROM ursitoare.audit_event
        WHERE tenant_id = $1 AND event_type LIKE 'llm.%' ORDER BY seq`,
      [rig.a.tenantId],
    );
    return result.rows.map((row) => row.type);
  });
}

async function pinProfileOf(
  rig: Rig,
  ref: ProfileRefCopy,
  flowId: string,
): Promise<[number, { temperature?: number; max_tokens?: number }]> {
  const pin = (await resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    ref,
    flowId,
  )) as { profileVersion: number; params: { temperature?: number; max_tokens?: number } };
  return [pin.profileVersion, pin.params];
}

async function waitingLocks(rig: Rig): Promise<number> {
  const result = await rig.db.ownerPool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM pg_locks WHERE locktype = 'advisory' AND NOT granted",
  );
  return Number(result.rows[0]?.n ?? 0);
}

async function waitForWaiting(rig: Rig, count: number): Promise<number> {
  const deadline = Date.now() + WAIT_LIMIT_MS;
  let seen = await waitingLocks(rig);
  while (seen < count && Date.now() < deadline) {
    await new Promise<void>((resolve) => setTimeout(resolve, WAIT_STEP_MS));
    seen = await waitingLocks(rig);
  }
  return seen;
}

interface Held {
  release: () => Promise<void>;
}

async function holdLock(rig: Rig): Promise<Held> {
  let open!: () => void;
  const gate = new Promise<void>((resolve) => {
    open = resolve;
  });
  let ready!: () => void;
  const locked = new Promise<void>((resolve) => {
    ready = resolve;
  });
  const done = withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    await lockMovesTx(tx, rig.a);
    ready();
    await gate;
  });
  await Promise.race([locked, done]);
  return {
    release: async () => {
      open();
      await done;
    },
  };
}

test("C-cae958ad X3 a profile alias move waits on the tenant move lock and answers as P5 after release", async () => {
  await withRig(async (rig) => {
    const held = await holdLock(rig);
    const eventsBefore = await moveEvents(rig);
    let pending: Promise<Injected> | undefined;
    let waiting: number | undefined;
    let answered = false;
    try {
      pending = move(rig);
      void pending.then(
        () => {
          answered = true;
        },
        () => {
          answered = true;
        },
      );
      waiting = await waitForWaiting(rig, 1);
    } finally {
      const beforeRelease = answered;
      await held.release();
      assert.equal(beforeRelease, false, "no answer while the lock is held");
    }
    assert.ok((waiting ?? 0) >= 1, "the move waits on a not-granted advisory lock");
    assert.ok(pending !== undefined);
    const response = await pending;
    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.json(), {
      name: "default",
      alias: "production",
      kind: "profile",
      from: 1,
      to: 2,
      authorityChange: false,
      guardsConsequential: true,
      affectedFlows: [
        { flowId: "rf-1-core", flags: ["guards_consequential"], needsConfirmation: true, diffHash: DP },
        { flowId: "triage-reads", flags: [], needsConfirmation: false, diffHash: DP },
      ],
    });
    assert.deepEqual(await heldRows(rig), [
      {
        flow_id: "rf-1-core",
        kind: "profile",
        ref: "default@production",
        held_version: 1,
        diff_hash: DP,
      },
    ]);
    assert.deepEqual((await moveEvents(rig)).slice(eventsBefore.length), [
      "llm.profile_alias_moved",
      "llm.confirmation_held",
    ]);
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "rf-1-core"), [1, {}]);
    assert.deepEqual(await pinProfileOf(rig, DEFAULT, "triage-reads"), [2, { temperature: 0.2 }]);
  });
});
