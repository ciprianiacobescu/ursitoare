import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import { recordContextAssembly } from "../registry/context-store.ts";
import type { ContextActor, ContextAssemblyEntry } from "../registry/context-store.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { registerAuditRoutes } from "./audit-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

const CLOCK: Clock = fixedClock("2026-12-10T09:00:00Z");
const BASE_URL = "http://127.0.0.1:8080";
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };
const ALICE: ContextActor = { kind: "user", id: "u_alice" };
const E1: ContextAssemblyEntry = {
  uri: "resource://policies/ap-limits",
  version: 2,
  digest: "sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca",
  estimate: 15,
  status: "included",
};
const E2: ContextAssemblyEntry = {
  uri: "resource://policies/other",
  version: 1,
  digest: `sha256:${"b".repeat(64)}`,
  estimate: 4,
  status: "absent",
};

const silentDestination: LogDestination = { write(): void {} };

function silentLogger() {
  return createLogger({ level: "silent", destination: silentDestination });
}

interface AuditItem {
  eventType: string;
  actor: unknown;
  target: unknown;
  payload: Record<string, unknown>;
}

interface PageBody {
  items: AuditItem[];
  next_cursor: string | null;
}

interface ErrorBody {
  error: { code: string; message: string; details?: unknown };
}

test("C-a495869a the audit route serves the assembly event to carol and denies alice", async () => {
  assert.equal(typeof recordContextAssembly, "function");
  assert.equal(typeof registerAuditRoutes, "function");
  const db = await withTestDatabase();
  let server: FastifyInstance | undefined;
  try {
    const { a, b } = await seedTwoTenants(db);
    await seedFlowActors(
      db,
      a,
      [
        { subject: "alice", roles: ["author"], teams: ["finance"] },
        { subject: "carol", roles: ["tenant_admin"], teams: [] },
      ],
      CLOCK,
    );
    await seedFlowActors(
      db,
      b,
      [{ subject: "mallory", roles: ["tenant_admin"], teams: [] }],
      CLOCK,
    );
    const alice = await createTestSession(db, a, "alice", CLOCK);
    const carol = await createTestSession(db, a, "carol", CLOCK);

    const engine = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      clock: CLOCK,
      ids: sequentialIds(1000),
      logger: silentLogger(),
    });
    server = await buildServer({
      version: "0.0.0",
      ids: sequentialIds(100),
      logger: silentLogger(),
      tracer: noopTracer,
    });
    installPep(server, { pool: db.appPool, engine, clock: CLOCK, publicBaseUrl: BASE_URL });
    registerAuditRoutes(server, { pool: db.appPool, clock: CLOCK, engineKey: KEY });

    await assert.doesNotReject(async () => {
      await recordContextAssembly(db.appPool, a, {
        runId: "r_1",
        nodeId: "ex",
        actor: ALICE,
        entries: [E1, E2],
      });
    });

    const url = "/api/v1/audit?event_type=context.assembled&target_id=r_1";

    const carolResponse = await server.inject({
      method: "GET",
      url,
      headers: { cookie: carol.cookie },
    });
    assert.equal(carolResponse.statusCode, 200, "carol reads the audit event");
    const page = carolResponse.json() as PageBody;
    assert.equal(page.items.length, 1, "one assembled event is listed");
    const item = page.items[0];
    if (item === undefined) assert.fail("the assembled event is listed");
    assert.equal(item.eventType, "context.assembled");
    assert.deepEqual(item.actor, ALICE);
    assert.deepEqual(item.target, { kind: "run", id: "r_1" });
    assert.deepEqual(item.payload, { nodeId: "ex", entries: [E1, E2] });

    const aliceResponse = await server.inject({
      method: "GET",
      url,
      headers: { cookie: alice.cookie },
    });
    assert.equal(aliceResponse.statusCode, 403, "alice may not read the audit");
    const error = (aliceResponse.json() as ErrorBody).error;
    assert.equal(error.code, "FORBIDDEN");
  } finally {
    if (server !== undefined) await server.close();
    await db.close();
  }
});
