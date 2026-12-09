import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { lockMovesTx } from "../llm/index.ts";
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
import { registerConfirmationRoutes } from "./llm-confirmation-routes.ts";
import { registerModelRoutes } from "./model-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const BASE_URL = "http://127.0.0.1:8080";
const MODELS = "/api/v1/models";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";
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

interface ErrorBody {
  error?: { code?: string; details?: unknown };
}

interface Affected {
  flowId: string;
  flags: string[];
  needsConfirmation: boolean;
  diffHash: string;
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

async function makeRig(): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    const ledger = await db.ownerPool.query<{ name: string }>(
      "SELECT name FROM ursitoare.schema_migration WHERE version = 675",
    );
    assert.equal(ledger.rows[0]?.name, "llm_confirmation");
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
    const deps = {
      pool: db.appPool,
      clock: CLOCK,
      engineKey: KEY,
      catalogueFor: async () => editingCatalogue(),
    };
    registerModelRoutes(server, deps);
    registerConfirmationRoutes(server, deps);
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
  rig: Rig,
  method: "POST" | "PUT",
  url: string,
  who: string,
  payload: object,
): Promise<Injected> {
  const actor = session(rig, who);
  return rig.server.inject({
    method,
    url,
    headers: { cookie: actor.cookie, "x-csrf-token": actor.csrfToken },
    payload,
  }) as unknown as Promise<Injected>;
}

function move(rig: Rig, version: number): Promise<Injected> {
  return send(rig, "PUT", `${MODELS}/haiku-fast/current`, "carol", { version });
}

function confirm(rig: Rig, to: number): Promise<Injected> {
  return send(rig, "POST", "/api/v1/flows/rf-1-core/llm-confirmations", "alice", {
    kind: "model_alias",
    ref: "haiku-fast",
    to,
  });
}

function codeOf(body: unknown): string {
  return (body as ErrorBody | null)?.error?.code ?? "<none>";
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

async function headOf(rig: Rig): Promise<number> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<{ current_version: number }>(
      "SELECT current_version FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = 'haiku-fast'",
      [rig.a.tenantId],
    );
    return Number(result.rows[0]?.current_version ?? -1);
  });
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

function af(flowId: string): Affected {
  return { flowId, flags: ["widens_residency"], needsConfirmation: true, diffHash: D12 };
}

test("C-f49e63ab X1 a move waits on the advisory lock the test holds and answers as T1 after release", async () => {
  await withRig(async (rig) => {
    const held = await holdLock(rig);
    let pending: Promise<Injected> | undefined;
    let waiting: number | undefined;
    let answered = false;
    try {
      pending = move(rig, 2);
      void pending.then(() => {
        answered = true;
      });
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
    const body = response.json() as { affectedFlows: Affected[]; from: number; to: number };
    assert.equal(body.from, 1);
    assert.equal(body.to, 2);
    assert.deepEqual(body.affectedFlows, [af("rf-1-core"), af("triage-reads")]);
    assert.deepEqual(
      (await heldRows(rig)).map((row) => [row.flow_id, row.held_version, row.diff_hash]),
      [
        ["rf-1-core", 1, D12],
        ["triage-reads", 1, D12],
      ],
    );
    assert.deepEqual(
      (await moveEvents(rig)).filter(
        (type) =>
          type !== "llm.model_alias_created" &&
          type !== "llm.model_alias_version_added" &&
          type !== "llm.profile_version_created" &&
          type !== "llm.profile_alias_moved",
      ),
      ["llm.model_alias_moved", "llm.confirmation_held", "llm.confirmation_held"],
    );
  });
});

test("C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times", async () => {
  for (let run = 0; run < 5; run += 1) {
    await withRig(async (rig) => {
      assert.equal((await move(rig, 2)).statusCode, 200);
      const held = await holdLock(rig);
      let both: [Injected, Injected] | undefined;
      let waiting: number | undefined;
      try {
        const confirmation = confirm(rig, 2);
        const moveBack = move(rig, 1);
        waiting = await waitForWaiting(rig, 2);
        await held.release();
        both = [await confirmation, await moveBack];
      } finally {
        await held.release().catch(() => undefined);
      }
      assert.equal(waiting, 2, "both writes wait on the advisory lock");
      assert.ok(both !== undefined);
      const [confirmation, moveBack] = both;
      assert.equal(moveBack.statusCode, 200);
      const rows = await heldRows(rig);
      assert.equal(await headOf(rig), 1);
      assert.equal(
        rows.some((row) => row.flow_id === "triage-reads"),
        false,
        "triage-reads has no row",
      );
      if (confirmation.statusCode === 200) {
        assert.deepEqual(confirmation.json(), {
          kind: "model_alias",
          ref: "haiku-fast",
          from: 1,
          to: 2,
        });
        assert.deepEqual(
          rows.map((row) => [row.flow_id, row.kind, row.ref, row.held_version]),
          [["rf-1-core", "model_alias", "haiku-fast", 2]],
        );
      } else {
        assert.equal(confirmation.statusCode, 422);
        assert.equal(codeOf(confirmation.json()), "OPERATION_REFUSED");
        assert.deepEqual(rows, []);
      }
    });
  }
});
