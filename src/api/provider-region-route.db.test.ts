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
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { installPep } from "./pep.ts";
import { registerModelRoutes } from "./model-routes.ts";
import { registerProviderRegionRoute } from "./provider-region-route.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerProviderRegionRoute, "function");

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const BASE_URL = "http://127.0.0.1:8080";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const REGION_URL = "/api/v1/llm-providers/fake_llm/region";
const US_REGION_URL = "/api/v1/llm-providers/us_llm/region";
const DEFAULT: ProfileRefCopy = { kind: "profile_alias", name: "default", alias: "production" };
const DR = "adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db";
const WAIT_LIMIT_MS = 20_000;
const WAIT_STEP_MS = 50;

const AFFECTED = [
  { flowId: "rf-1-core", flags: ["widens_residency"], diffHash: DR },
  { flowId: "triage-reads", flags: ["widens_residency"], diffHash: DR },
];

const R1_ANSWER = {
  providerId: "fake_llm",
  from: "eu",
  to: "us",
  authorityChange: true,
  affectedFlows: AFFECTED,
};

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
  body: string;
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

async function makeRig(noPool = false): Promise<Rig> {
  const db = await withTestDatabase();
  try {
    await assertLedger(db);
    const { a, b } = await seedTwoTenants(db);
    const ids = await seedEditingWorld(db, a, CLOCK);
    await seedFlowActors(db, b, [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }], CLOCK);
    const sessions: Record<string, Session> = {};
    for (const who of ["carol", "alice", "walt"]) {
      const userId = ids[who as keyof typeof ids];
      assert.ok(userId !== undefined, `seeded ${who}`);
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
      pool: noPool ? null : db.appPool,
      clock: CLOCK,
      engineKey: KEY,
      catalogueFor: async () => editingCatalogue(),
    };
    registerModelRoutes(server, deps);
    assert.doesNotThrow(() => {
      registerProviderRegionRoute(server, deps);
    }, "registerProviderRegionRoute");
    return { db, a, server, sessions };
  } catch (error) {
    await db.close();
    throw error;
  }
}

async function withRig(run: (rig: Rig) => Promise<void>, noPool = false): Promise<void> {
  const rig = await makeRig(noPool);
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
  method: "PUT",
  url: string,
  who: Session,
  payload: unknown,
  key?: string,
): Promise<Injected> {
  const headers: Record<string, string> = {
    cookie: who.cookie,
    "x-csrf-token": who.csrfToken,
  };
  if (key !== undefined) headers["idempotency-key"] = key;
  return server.inject({
    method,
    url,
    headers,
    payload: payload as object,
  }) as unknown as Promise<Injected>;
}

function codeOf(body: unknown): string {
  return (body as ErrorBody | null)?.error?.code ?? "<none>";
}

function fieldsOf(body: unknown): Field[] {
  const details = (body as ErrorBody | null)?.error?.details as { fields?: Field[] } | undefined;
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

async function regionOf(rig: Rig, providerId: string): Promise<string | undefined> {
  return withTenantTx(rig.db.appPool, rig.a, async (tx) => {
    const result = await tx.query<{ region: string }>(
      `SELECT region FROM ursitoare.llm_provider
        WHERE tenant_id = $1 AND llm_provider_id = $2`,
      [rig.a.tenantId, providerId],
    );
    return result.rows[0]?.region;
  });
}

async function pinOf(rig: Rig, ref: ProfileRefCopy, flowId: string): Promise<[number, string, string]> {
  const pin = (await resolveProfile(
    { pool: rig.db.appPool, confirmations: createConfirmationReader(rig.db.appPool) },
    rig.a,
    ref,
    flowId,
  )) as { modelVersion: number; providerId: string; region: string };
  return [pin.modelVersion, pin.providerId, pin.region];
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

async function holdLock(rig: Rig): Promise<{ release: () => Promise<void> }> {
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

test("C-9749317f R1 a region change answers its flows and writes one event and no confirmation", async () => {
  await withRig(async (rig) => {
    assert.deepEqual(await eventsOf(rig, "llm_provider.region_changed"), []);
    const response = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    });
    assert.equal(response.statusCode, 200, response.body);
    assert.deepEqual(response.json(), R1_ANSWER);
    assert.deepEqual(await heldRows(rig), [], "no confirmation row is written");
    const events = await eventsOf(rig, "llm_provider.region_changed");
    assert.equal(events.length, 1, "one event");
    assert.deepEqual(events[0]?.actor, { kind: "user", id: session(rig, "carol").userId });
    assert.deepEqual(events[0]?.target, { kind: "llm_provider", id: "fake_llm" });
    assert.deepEqual(events[0]?.payload, {
      from: "eu",
      to: "us",
      flows: AFFECTED,
      count: 2,
    });
  });
});

test("C-9749317f R2 a later run pins the new region and an earlier one keeps the old", async () => {
  await withRig(async (rig) => {
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
    const response = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    });
    assert.equal(response.statusCode, 200, response.body);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "us"]);
  });
});

test("C-9749317f R3 the same region lists no flow and a provider no flow uses lists none", async () => {
  await withRig(async (rig) => {
    const first = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    });
    assert.equal(first.statusCode, 200, first.body);
    const again = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    });
    assert.equal(again.statusCode, 200, again.body);
    assert.deepEqual(again.json(), {
      providerId: "fake_llm",
      from: "us",
      to: "us",
      authorityChange: false,
      affectedFlows: [],
    });
    assert.deepEqual(await heldRows(rig), []);
    const events = await eventsOf(rig, "llm_provider.region_changed");
    assert.equal(events.length, 1, "no second event");
  });

  await withRig(async (rig) => {
    const moved = await send(rig.server, "PUT", "/api/v1/models/haiku-fast/current", session(rig, "carol"), {
      version: 2,
    });
    assert.equal(moved.statusCode, 200, moved.body);
    assert.deepEqual((await heldRows(rig)).map((row) => [row.flow_id, row.held_version]), [
      ["rf-1-core", 1],
      ["triage-reads", 1],
    ]);
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);

    const response = await send(rig.server, "PUT", US_REGION_URL, session(rig, "carol"), {
      region: "ca",
    });
    assert.equal(response.statusCode, 200, response.body);
    assert.deepEqual(response.json(), {
      providerId: "us_llm",
      from: "us",
      to: "ca",
      authorityChange: false,
      affectedFlows: [],
    });
    assert.deepEqual(await pinOf(rig, DEFAULT, "rf-1-core"), [1, "fake_llm", "eu"]);
    const events = await eventsOf(rig, "llm_provider.region_changed");
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.payload, { from: "us", to: "ca", flows: [], count: 0 });
  });
});

test("C-9749317f R4 an unknown provider and another tenant are not found", async () => {
  await withRig(async (rig) => {
    const missing = await send(
      rig.server,
      "PUT",
      "/api/v1/llm-providers/nope/region",
      session(rig, "carol"),
      { region: "us" },
    );
    assert.equal(missing.statusCode, 404, missing.body);
    assert.equal(codeOf(missing.json()), "NOT_FOUND");
    const foreign = await send(rig.server, "PUT", REGION_URL, session(rig, "mallory"), {
      region: "us",
    });
    assert.equal(foreign.statusCode, 404, foreign.body);
    assert.equal(codeOf(foreign.json()), "NOT_FOUND");
    assert.deepEqual(await eventsOf(rig, "llm_provider.region_changed"), []);
    assert.equal(await regionOf(rig, "fake_llm"), "eu");
  });
});

test("C-9749317f R5 bad bodies are refused with their field and write nothing", async () => {
  await withRig(async (rig) => {
    const rows: { body: unknown; field: string }[] = [
      { body: { region: "US" }, field: "body/region" },
      { body: { region: "a_b" }, field: "body/region" },
      { body: { region: "us", x: 1 }, field: "body/x" },
    ];
    for (const row of rows) {
      const response = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), row.body);
      assert.equal(response.statusCode, 400, response.body);
      assert.equal(codeOf(response.json()), "VALIDATION_FAILED");
      const fields = fieldsOf(response.json());
      assert.equal(fields.length, 1);
      assert.equal(fields[0]?.field, row.field);
      assert.equal(typeof fields[0]?.message, "string");
    }
    assert.equal(await regionOf(rig, "fake_llm"), "eu");
    assert.deepEqual(await eventsOf(rig, "llm_provider.region_changed"), []);
  });
});

test("C-9749317f R6 principals without the action are refused with one denial each", async () => {
  await withRig(async (rig) => {
    const before = (await eventsOf(rig, "authz.denied")).length;
    for (const who of ["alice", "walt"]) {
      const response = await send(rig.server, "PUT", REGION_URL, session(rig, who), {
        region: "us",
      });
      assert.equal(response.statusCode, 403, who);
      assert.equal(codeOf(response.json()), "FORBIDDEN", who);
    }
    assert.equal((await eventsOf(rig, "authz.denied")).length, before + 2, "one denial each");
    assert.deepEqual(await eventsOf(rig, "llm_provider.region_changed"), []);
    assert.equal(await regionOf(rig, "fake_llm"), "eu");
  });
});

test("C-9749317f R7 the request waits on the advisory lock and answers as R1 after release", async () => {
  await withRig(async (rig) => {
    const held = await holdLock(rig);
    let answered = false;
    let waiting: number | undefined;
    let pending: Promise<Injected> | undefined;
    try {
      pending = send(rig.server, "PUT", REGION_URL, session(rig, "carol"), { region: "us" });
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
    assert.ok((waiting ?? 0) >= 1, "the request waits on a not-granted advisory lock");
    assert.ok(pending !== undefined);
    const response = await pending;
    assert.equal(response.statusCode, 200, response.body);
    assert.deepEqual(response.json(), R1_ANSWER);
    assert.deepEqual(await heldRows(rig), []);
    const events = await eventsOf(rig, "llm_provider.region_changed");
    assert.equal(events.length, 1);
    assert.deepEqual(events[0]?.payload, { from: "eu", to: "us", flows: AFFECTED, count: 2 });
  });
});

test("C-9749317f R8 an idempotency key replays the answer and refuses a changed body", async () => {
  await withRig(async (rig) => {
    const first = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    }, "k9");
    assert.equal(first.statusCode, 200, first.body);
    assert.deepEqual(first.json(), R1_ANSWER);
    const replay = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    }, "k9");
    assert.equal(replay.statusCode, 200, replay.body);
    assert.equal(replay.headers["idempotent-replayed"], "true");
    assert.deepEqual(replay.json(), R1_ANSWER);
    assert.equal((await eventsOf(rig, "llm_provider.region_changed")).length, 1);
    const changed = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "ca",
    }, "k9");
    assert.equal(changed.statusCode, 422, changed.body);
    assert.equal(codeOf(changed.json()), "IDEMPOTENCY_KEY_REUSED");
    assert.equal(await regionOf(rig, "fake_llm"), "us");
    assert.equal((await eventsOf(rig, "llm_provider.region_changed")).length, 1);
  });
});

test("C-9749317f R9 a server without a pool answers unavailable", async () => {
  await withRig(async (rig) => {
    const response = await send(rig.server, "PUT", REGION_URL, session(rig, "carol"), {
      region: "us",
    });
    assert.equal(response.statusCode, 503, response.body);
    assert.equal(codeOf(response.json()), "AUTHZ_UNAVAILABLE");
    assert.equal(await regionOf(rig, "fake_llm"), "eu");
    assert.deepEqual(await eventsOf(rig, "llm_provider.region_changed"), []);
  }, true);
});
