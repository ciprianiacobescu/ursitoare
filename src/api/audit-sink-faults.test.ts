import assert from "node:assert/strict";
import { test } from "node:test";
import type { TestContext } from "node:test";

import type { FastifyInstance } from "fastify";
import type { QueryResultRow } from "pg";

import type { AuditEventRecord } from "../audit/index.ts";
import { listAuditEvents, verifyChain } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { mintkeyTenantId } from "../gateway/index.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PolicySource } from "../pdp/index.ts";
import { bindSinkTokens, withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { installAuditSink } from "./audit-sink-routes.ts";
import type { AuditSinkDeps } from "./audit-sink-routes.ts";
import { buildInternalServer } from "./internal.ts";

assert.equal(typeof installAuditSink, "function");

const HEADER = "x-mintkey-service-token";
const PATH = "/v1/internal/audit/emit";
const BASE_URL = "http://127.0.0.1";
const T0 = "2026-11-25T10:00:00.000Z";

const BT = "b".repeat(64);
const PT = "c".repeat(64);
const BT2 = "d".repeat(64);
const PT2 = "e".repeat(64);

const UA = mintkeyTenantId("tenant_a");

const GOOD: Record<string, unknown> = {
  event_type: "token.issued",
  tenant_id: UA,
  actor_type: "agent",
  actor_id: "agent-1",
  target_type: "service",
  target_id: "svc-1",
  payload: { jti: "jti_1", scope: "call", exp_ts: 1 },
};

const FORBID = '@id("t-forbid") forbid (principal, action == Action::"emit_audit", resource);';

interface CountedPool extends TenantPool {
  reset(failFrom?: number | null): void;
  calls(): number;
}

function countingPool(base: TenantPool): CountedPool {
  let calls = 0;
  let failFrom: number | null = null;
  const wrapped = {
    async connect() {
      calls += 1;
      if (failFrom !== null && calls >= failFrom) {
        throw new Error("connect refused by the test pool");
      }
      return base.connect();
    },
    reset(next: number | null = null): void {
      calls = 0;
      failFrom = next;
    },
    calls(): number {
      return calls;
    },
  };
  return wrapped as unknown as CountedPool;
}

interface CapturedLog {
  code?: unknown;
  reason?: unknown;
}

function parseLog(line: string): CapturedLog | null {
  try {
    const value: unknown = JSON.parse(line);
    return typeof value === "object" && value !== null ? (value as CapturedLog) : null;
  } catch {
    return null;
  }
}

interface CodeLog {
  code: string;
  reason?: string;
}

function codeLogs(logs: readonly string[]): CodeLog[] {
  const coded: CodeLog[] = [];
  for (const line of logs) {
    const entry = parseLog(line);
    if (entry === null || typeof entry.code !== "string") {
      continue;
    }
    const item: CodeLog = { code: entry.code };
    if (typeof entry.reason === "string") {
      item.reason = entry.reason;
    }
    coded.push(item);
  }
  return coded;
}

interface SinkHarness {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  server: FastifyInstance;
  pool: CountedPool;
  logs: string[];
}

async function createHarness(
  t: TestContext,
  tenantPolicies: readonly PolicySource[] = [],
): Promise<SinkHarness> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  await bindSinkTokens(db.ownerPool, a, { broker: BT, proxy: PT });
  await bindSinkTokens(db.ownerPool, b, { broker: BT2, proxy: PT2 });

  const logs: string[] = [];
  const destination: LogDestination = {
    write(line: string): void {
      logs.push(line);
    },
  };
  const logger = createLogger({ level: "warn", destination });
  const clock = fixedClock(T0);
  const engine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies,
    clock,
    ids: sequentialIds(),
    logger,
  });
  const pool = countingPool(db.appPool);
  const server = await buildInternalServer({
    version: "0.0.0",
    ids: sequentialIds(5000),
    logger,
    tracer: noopTracer,
    pep: { pool, engine, clock, publicBaseUrl: BASE_URL },
  });

  t.after(async () => {
    await server.close();
    await db.close();
  });

  const deps: AuditSinkDeps = { pool, clock, mintkeyTenantId };
  assert.doesNotThrow(() => {
    installAuditSink(server, deps);
  }, "installAuditSink defines the emit route");

  return { db, a, b, server, pool, logs };
}

async function post(server: FastifyInstance, token: string, body: unknown) {
  return server.inject({
    method: "POST",
    url: PATH,
    headers: { "content-type": "application/json", [HEADER]: token },
    payload: JSON.stringify(body),
  });
}

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  principal: string;
  decision: string;
  action: string;
  reasons: string[];
}

async function decisions(db: TestDatabase, ctx: TenantContext): Promise<DecisionRow[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      "SELECT decision_id, principal, decision, action, reasons FROM ursitoare.policy_decision WHERE tenant_id = $1 ORDER BY decision_id",
      [ctx.tenantId],
    );
    return result.rows;
  });
}

async function auditRows(
  db: TestDatabase,
  ctx: TenantContext,
): Promise<AuditEventRecord[]> {
  return listAuditEvents(db.appPool, ctx, { order: "asc", limit: 100 });
}

interface RowView {
  seq: string;
  at: string;
  eventType: string;
  actor: AuditEventRecord["actor"];
  target: AuditEventRecord["target"];
  payload: Record<string, unknown>;
  origin: AuditEventRecord["origin"];
  mk: AuditEventRecord["mk"];
}

function view(row: AuditEventRecord): RowView {
  return {
    seq: row.seq,
    at: row.at,
    eventType: row.eventType,
    actor: row.actor,
    target: row.target,
    payload: row.payload,
    origin: row.origin,
    mk: row.mk,
  };
}

function withoutSeq(row: AuditEventRecord): Omit<RowView, "seq"> {
  const { seq: _seq, ...rest } = view(row);
  return rest;
}

test("C-91d895cc A failing database answers 503 and a repeat is a second row", async (t) => {
  const harness = await createHarness(t);
  const { db, a, server, pool, logs } = harness;

  const unavailable = {
    error: { code: "AUTHZ_UNAVAILABLE", message: "Authorization is unavailable" },
  };

  pool.reset(1);
  const lookup = await post(server, BT, GOOD);
  assert.equal(lookup.statusCode, 503, lookup.body);
  assert.deepEqual(lookup.json(), unavailable);

  pool.reset(2);
  const record = await post(server, BT, GOOD);
  assert.equal(record.statusCode, 503, record.body);
  assert.deepEqual(record.json(), unavailable);

  pool.reset(3);
  const append = await post(server, BT, GOOD);
  assert.equal(append.statusCode, 503, append.body);
  assert.deepEqual(append.json(), unavailable);

  assert.deepEqual(codeLogs(logs), [
    { code: "AUTHZ_UNAVAILABLE", reason: "verifier_failed" },
    { code: "AUTHZ_UNAVAILABLE", reason: "record_failed" },
    { code: "AUDIT_SINK_STORE_FAILED" },
  ]);

  assert.deepEqual(await auditRows(db, a), [], "the three failures write no audit row");
  const recorded = await decisions(db, a);
  assert.equal(recorded.length, 1, "only the third failure commits its allow decision");
  assert.equal(recorded[0]?.decision, "allow");
  assert.equal(recorded[0]?.action, "emit_audit");

  pool.reset();
  const first = await post(server, BT, GOOD);
  const second = await post(server, BT, GOOD);
  assert.equal(first.statusCode, 202, first.body);
  assert.equal(second.statusCode, 202, second.body);
  assert.deepEqual(first.json(), { accepted: true });
  assert.deepEqual(second.json(), { accepted: true });

  const rows = await auditRows(db, a);
  assert.equal(rows.length, 2, "the two repeats leave two rows");
  const rowOne = rows[0];
  const rowTwo = rows[1];
  assert.ok(rowOne !== undefined && rowTwo !== undefined, "both rows exist");
  assert.equal(rowOne.seq, "1");
  assert.equal(rowTwo.seq, "2");
  assert.equal(rowOne.eventType, "token.issued");
  assert.equal(rowTwo.eventType, "token.issued");
  assert.equal(rowOne.mk?.jti, "jti_1");
  assert.equal(rowTwo.mk?.jti, "jti_1");
  assert.deepEqual(
    withoutSeq(rowOne),
    withoutSeq(rowTwo),
    "the repeats differ only in seq, prev_hash and hash",
  );

  const report = await verifyChain(db.appPool, a);
  assert.equal(report.ok, true, "the chain verifies");
  assert.equal(report.checked, 2, "the chain holds two rows");
});

test("C-4cbae683 A tenant policy denial is one decision and one audit row", async (t) => {
  const harness = await createHarness(t, [{ id: "t-forbid", layer: "tenant", text: FORBID }]);
  const { db, a, server } = harness;

  const broker = await post(server, BT, GOOD);
  assert.equal(broker.statusCode, 403, broker.body);
  assert.deepEqual(broker.json(), {
    error: {
      code: "FORBIDDEN",
      message: "Action not permitted",
      details: { decisionId: "dec_00000000-0000-7000-8000-000000000000" },
    },
  });

  const proxy = await post(server, PT, GOOD);
  assert.equal(proxy.statusCode, 403, proxy.body);
  assert.deepEqual(proxy.json(), {
    error: {
      code: "FORBIDDEN",
      message: "Action not permitted",
      details: { decisionId: "dec_00000000-0000-7000-8000-000000000001" },
    },
  });

  const rows = await auditRows(db, a);
  assert.equal(rows.length, 2, "the chain holds exactly the two refusals");
  assert.deepEqual(
    rows.map((row) => ({
      eventType: row.eventType,
      actor: row.actor,
      target: row.target,
      payload: row.payload,
      origin: row.origin,
      mk: row.mk,
    })),
    [
      {
        eventType: "authz.denied",
        actor: { kind: "service", id: "mintkey-broker" },
        target: { kind: "action", id: "emit_audit" },
        payload: {
          decisionId: "dec_00000000-0000-7000-8000-000000000000",
          method: "POST",
          route: PATH,
          resourceType: "Tenant",
        },
        origin: "ursitoare",
        mk: null,
      },
      {
        eventType: "authz.denied",
        actor: { kind: "service", id: "mintkey-proxy" },
        target: { kind: "action", id: "emit_audit" },
        payload: {
          decisionId: "dec_00000000-0000-7000-8000-000000000001",
          method: "POST",
          route: PATH,
          resourceType: "Tenant",
        },
        origin: "ursitoare",
        mk: null,
      },
    ],
  );

  const recorded = await decisions(db, a);
  assert.deepEqual(
    recorded.map((row) => ({
      principal: row.principal,
      decision: row.decision,
      action: row.action,
      reasons: row.reasons,
    })),
    [
      {
        principal: 'User::"tenant_a/mintkey-broker"',
        decision: "deny",
        action: "emit_audit",
        reasons: ["t-forbid"],
      },
      {
        principal: 'User::"tenant_a/mintkey-proxy"',
        decision: "deny",
        action: "emit_audit",
        reasons: ["t-forbid"],
      },
    ],
  );

  assert.equal(
    rows.some((row) => row.eventType === "token.issued"),
    false,
    "no token.issued row exists",
  );
});
