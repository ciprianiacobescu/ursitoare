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
const AT = "2026-11-25T10:00:00.000000Z";

const BT = "b".repeat(64);
const PT = "c".repeat(64);
const BT2 = "d".repeat(64);
const PT2 = "e".repeat(64);
const XT = "x".repeat(64);

const UA = mintkeyTenantId("tenant_a");
const UB = mintkeyTenantId("tenant_b");

const GOOD: Record<string, unknown> = {
  event_type: "token.issued",
  tenant_id: UA,
  actor_type: "agent",
  actor_id: "agent-1",
  target_type: "service",
  target_id: "svc-1",
  payload: { jti: "jti_1", scope: "call", exp_ts: 1 },
};

const GOOD2: Record<string, unknown> = {
  ...GOOD,
  event_type: "proxy.hit",
  payload: { jti: "jti_2", upstream_status: 200 },
};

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

async function post(
  server: FastifyInstance,
  token: string | null,
  body: unknown,
) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) {
    headers[HEADER] = token;
  }
  const payload = typeof body === "string" ? body : JSON.stringify(body);
  return server.inject({ method: "POST", url: PATH, headers, payload });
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

function firstRow(rows: readonly AuditEventRecord[]): AuditEventRecord {
  const row = rows[0];
  assert.ok(row !== undefined, "the tenant has an audit row");
  return row;
}

function expectedReasons(body: Record<string, unknown>, reason: string): Record<string, unknown> {
  const payload: Record<string, unknown> = { reason, emitter: "broker" };
  const eventType = body["event_type"];
  if (typeof eventType === "string" && /^[a-z][a-z0-9_.]{0,63}$/.test(eventType)) {
    payload["event_type"] = eventType;
  }
  return payload;
}

test("C-1ecd8eed Bound, unbound and malformed tokens", async (t) => {
  const harness = await createHarness(t);
  const { db, a, b, server, pool, logs } = harness;

  pool.reset();
  const broker = await post(server, BT, GOOD);
  assert.equal(broker.statusCode, 202, broker.body);
  assert.deepEqual(broker.json(), { accepted: true });
  assert.equal(pool.calls(), 3, "a broker token costs the lookup, the decision and the append");
  const brokerDecisions = await decisions(db, a);
  assert.equal(brokerDecisions.length, 1, "the broker request records one decision");
  assert.equal(brokerDecisions[0]?.principal, 'User::"tenant_a/mintkey-broker"');
  assert.equal(brokerDecisions[0]?.decision, "allow");
  assert.equal(brokerDecisions[0]?.action, "emit_audit");

  pool.reset();
  const proxy = await post(server, PT, GOOD);
  assert.equal(proxy.statusCode, 202, proxy.body);
  assert.deepEqual(proxy.json(), { accepted: true });
  assert.equal(pool.calls(), 4, "a proxy token costs two lookups, the decision and the append");
  const proxyDecisions = await decisions(db, a);
  assert.equal(proxyDecisions.length, 2, "the proxy request records one decision");
  assert.equal(proxyDecisions[1]?.principal, 'User::"tenant_a/mintkey-proxy"');
  assert.equal(proxyDecisions[1]?.decision, "allow");
  assert.equal(proxyDecisions[1]?.action, "emit_audit");

  pool.reset();
  const other = await post(server, BT2, GOOD);
  assert.equal(other.statusCode, 202, other.body);
  assert.deepEqual(other.json(), { accepted: false, reason: "tenant_mismatch" });
  const otherDecisions = await decisions(db, b);
  assert.equal(otherDecisions.length, 1, "the tenant_b request records one decision");
  assert.equal(otherDecisions[0]?.principal, 'User::"tenant_b/mintkey-broker"');
  assert.equal(otherDecisions[0]?.decision, "allow");

  const unauthenticated = {
    error: { code: "UNAUTHENTICATED", message: "Authentication required" },
  };
  const responses = [broker, proxy, other];
  for (const [label, token] of [
    ["absent", null],
    ["empty", ""],
    ["malformed", "tok en"],
  ] as const) {
    pool.reset();
    const response = await post(server, token, GOOD);
    responses.push(response);
    assert.equal(response.statusCode, 401, `${label} header: ${response.body}`);
    assert.deepEqual(response.json(), unauthenticated, `${label} header body`);
    assert.equal(pool.calls(), 0, `${label} header: the token is checked before the database`);
  }

  for (const body of [GOOD, {}]) {
    pool.reset();
    const response = await post(server, XT, body);
    responses.push(response);
    assert.equal(response.statusCode, 401, "an unbound token is refused");
    assert.deepEqual(response.json(), unauthenticated, "an unbound token body");
    assert.equal(pool.calls(), 2, "an unbound token costs both lookups");
  }

  const unbound = logs
    .map(parseLog)
    .filter((entry): entry is CapturedLog => entry !== null && entry.code === "AUDIT_SINK_UNBOUND");
  assert.equal(unbound.length, 2, "one AUDIT_SINK_UNBOUND log for each unbound token request");

  const tokenText = [BT, PT, BT2, PT2, XT];
  const rowText = JSON.stringify([
    await auditRows(db, a),
    await auditRows(db, b),
  ]);
  const logText = logs.join("\n");
  for (const token of tokenText) {
    assert.equal(logText.includes(token), false, "no log line holds a token");
    assert.equal(rowText.includes(token), false, "no audit row holds a token");
  }
  for (const response of responses) {
    for (const token of tokenText) {
      assert.equal(response.body.includes(token), false, "no response body holds a token");
    }
  }
});

test("C-1a4d0235 Accepted events from both emitters", async (t) => {
  const harness = await createHarness(t);
  const { db, a, server } = harness;

  const accepted = [
    await post(server, BT, GOOD),
    await post(server, PT, GOOD2),
    await post(server, BT, { ...GOOD, payload: null }),
    await post(server, BT, { event_type: "token.issued", tenant_id: UA, actor_type: "agent" }),
    await post(server, BT, { ...GOOD, actor_id: null, target_id: null, target_type: null }),
  ];
  for (const response of accepted) {
    assert.equal(response.statusCode, 202, response.body);
    assert.deepEqual(response.json(), { accepted: true });
  }

  const rows = await auditRows(db, a);
  assert.deepEqual(rows.map((row) => view(row)), [
    {
      seq: "1",
      at: AT,
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        jti: "jti_1",
        scope: "call",
        exp_ts: 1,
        emitter: "broker",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { traceId: null, requestId: null, jti: "jti_1" },
    },
    {
      seq: "2",
      at: AT,
      eventType: "proxy.hit",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: {
        jti: "jti_2",
        upstream_status: 200,
        emitter: "proxy",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { traceId: null, requestId: null, jti: "jti_2" },
    },
    {
      seq: "3",
      at: AT,
      eventType: "token.issued",
      actor: { kind: "service", id: "agent-1" },
      target: { kind: "service", id: "svc-1" },
      payload: { emitter: "broker", mintkey_actor_type: "agent" },
      origin: "mintkey",
      mk: { traceId: null, requestId: null, jti: null },
    },
    {
      seq: "4",
      at: AT,
      eventType: "token.issued",
      actor: { kind: "service", id: "mintkey-broker" },
      target: null,
      payload: { emitter: "broker", mintkey_actor_type: "agent" },
      origin: "mintkey",
      mk: { traceId: null, requestId: null, jti: null },
    },
    {
      seq: "5",
      at: AT,
      eventType: "token.issued",
      actor: { kind: "service", id: "mintkey-broker" },
      target: null,
      payload: {
        jti: "jti_1",
        scope: "call",
        exp_ts: 1,
        emitter: "broker",
        mintkey_actor_type: "agent",
      },
      origin: "mintkey",
      mk: { traceId: null, requestId: null, jti: "jti_1" },
    },
  ]);

  const report = await verifyChain(db.appPool, a);
  assert.equal(report.ok, true, "the chain verifies");
  assert.equal(report.checked, 5, "the chain holds five rows");
});

test("C-bcfb29a1 Secret-like keys are redacted and the event is kept", async (t) => {
  const harness = await createHarness(t);
  const { db, a, server, pool } = harness;

  pool.reset();
  const response = await post(server, BT, {
    ...GOOD,
    payload: {
      jti: "jti_1",
      access_token: "TOPSECRET1",
      nested: { client_secret: "TOPSECRET2", ok: 1 },
      list: [{ password: "TOPSECRET3", n: 2 }, 3],
    },
  });
  assert.equal(response.statusCode, 202, response.body);
  assert.deepEqual(response.json(), { accepted: true });
  assert.equal(pool.calls(), 3, "the redacted event costs the usual three connects");

  const rows = await auditRows(db, a);
  assert.equal(rows.length, 1, "the event is kept as one row");
  const row = firstRow(rows);
  assert.deepEqual(view(row), {
    seq: "1",
    at: AT,
    eventType: "token.issued",
    actor: { kind: "service", id: "agent-1" },
    target: { kind: "service", id: "svc-1" },
    payload: {
      jti: "jti_1",
      list: [{ n: 2 }, 3],
      nested: { ok: 1 },
      emitter: "broker",
      redacted_keys: ["access_token", "client_secret", "password"],
      mintkey_actor_type: "agent",
    },
    origin: "mintkey",
    mk: { traceId: null, requestId: null, jti: "jti_1" },
  });
  assert.equal(JSON.stringify(rows).includes("TOPSECRET"), false, "no row holds a secret");

  const report = await verifyChain(db.appPool, a);
  assert.equal(report.ok, true, "the chain verifies");
  assert.equal(report.checked, 1, "the chain holds one row");
});

test("C-2e1e590c Refused events are recorded and answered 202", async (t) => {
  const harness = await createHarness(t);
  const { db, a, b, server } = harness;

  const nested = (): Record<string, unknown> => {
    let value: Record<string, unknown> = { v: 1 };
    for (let depth = 0; depth < 70; depth += 1) {
      value = { a: value };
    }
    return value;
  };

  const cases: readonly {
    token: string;
    body: unknown;
    reason: string;
    eventType: unknown;
  }[] = [
    { token: BT, body: { ...GOOD, tenant_id: UB }, reason: "tenant_mismatch", eventType: "token.issued" },
    { token: BT2, body: GOOD, reason: "tenant_mismatch", eventType: "token.issued" },
    { token: BT, body: { ...GOOD, event_type: "Token.Issued" }, reason: "event_type", eventType: "Token.Issued" },
    { token: BT, body: { ...GOOD, event_type: 7 }, reason: "event_type", eventType: 7 },
    { token: BT, body: { ...GOOD, payload: { n: "a\u0000b" } }, reason: "payload", eventType: "token.issued" },
    {
      token: BT,
      body: `{"event_type":"token.issued","tenant_id":"${UA}","actor_type":"agent","actor_id":"agent-1","target_type":"service","target_id":"svc-1","payload":{"n":"\\ud800"}}`,
      reason: "payload",
      eventType: "token.issued",
    },
    { token: BT, body: { ...GOOD, payload: nested() }, reason: "payload", eventType: "token.issued" },
    { token: BT, body: { ...GOOD, payload: { n: "x".repeat(40_000) } }, reason: "payload", eventType: "token.issued" },
  ];

  for (const item of cases) {
    const response = await post(server, item.token, item.body);
    assert.equal(response.statusCode, 202, response.body);
    assert.deepEqual(response.json(), { accepted: false, reason: item.reason });
  }

  const rowsA = await auditRows(db, a);
  const rowsB = await auditRows(db, b);
  assert.equal(rowsA.length, 7, "tenant_a holds the seven refusals");
  assert.equal(rowsB.length, 1, "tenant_b holds its one refusal");

  for (const item of cases) {
    const rows = item.token === BT2 ? rowsB : rowsA;
    const row = rows.find(
      (candidate) =>
        candidate.payload["reason"] === item.reason &&
        candidate.payload["event_type"] ===
          (typeof item.eventType === "string" && /^[a-z][a-z0-9_.]{0,63}$/.test(item.eventType)
            ? item.eventType
            : undefined),
    );
    assert.ok(row !== undefined, `a refusal row for ${item.reason}`);
    assert.deepEqual(
      {
        eventType: row.eventType,
        actor: row.actor,
        target: row.target,
        origin: row.origin,
        mk: row.mk,
        payload: row.payload,
      },
      {
        eventType: "audit.sink_refused",
        actor: { kind: "service", id: "mintkey-broker" },
        target: null,
        origin: "ursitoare",
        mk: null,
        payload: expectedReasons(
          typeof item.body === "string" ? { event_type: item.eventType } : (item.body as Record<string, unknown>),
          item.reason,
        ),
      },
    );
  }

  const text = JSON.stringify([rowsA, rowsB]);
  for (const forbidden of ["xxxx", "\u0000", UA, UB, "agent-1", "svc-1", "jti_1"]) {
    assert.equal(text.includes(forbidden), false, `no row holds ${forbidden}`);
  }

  const reportA = await verifyChain(db.appPool, a);
  const reportB = await verifyChain(db.appPool, b);
  assert.equal(reportA.ok, true, "tenant_a's chain verifies");
  assert.equal(reportA.checked, 7, "tenant_a's chain holds seven rows");
  assert.equal(reportB.ok, true, "tenant_b's chain verifies");
  assert.equal(reportB.checked, 1, "tenant_b's chain holds one row");
});

test("C-1caab7b0 Schema failures answer 400 and write nothing", async (t) => {
  const harness = await createHarness(t);
  const { db, a, server } = harness;

  const cases: readonly {
    body: unknown;
    status: number;
    fields?: readonly { field: string; message: string }[];
  }[] = [
    {
      body: { tenant_id: UA, actor_type: "agent", payload: {} },
      status: 400,
      fields: [
        { field: "body/event_type", message: "must have required property 'event_type'" },
      ],
    },
    {
      body: { ...GOOD, payload: "text" },
      status: 400,
      fields: [{ field: "body/payload", message: "must be object,null" }],
    },
    {
      body: { ...GOOD, event_type: {} },
      status: 400,
      fields: [{ field: "body/event_type", message: "must be string" }],
    },
    {
      body: { ...GOOD, event_type: "" },
      status: 400,
      fields: [
        { field: "body/event_type", message: "must NOT have fewer than 1 characters" },
      ],
    },
    {
      body: { ...GOOD, tenant_id: "t".repeat(65) },
      status: 400,
      fields: [
        { field: "body/tenant_id", message: "must NOT have more than 64 characters" },
      ],
    },
    {
      body: "{not json",
      status: 400,
      fields: [{ field: "body", message: "malformed JSON" }],
    },
    {
      body: "[]",
      status: 400,
      fields: [{ field: "body", message: "must be object" }],
    },
    {
      body: { ...GOOD, payload: { text: "x".repeat(1_100_000) } },
      status: 413,
    },
  ];

  for (const item of cases) {
    const response = await post(server, BT, item.body);
    assert.equal(response.statusCode, item.status, response.body);
    if (item.status === 413) {
      assert.deepEqual(response.json(), {
        error: { code: "PAYLOAD_TOO_LARGE", message: "Payload too large" },
      });
    } else {
      assert.deepEqual(response.json(), {
        error: {
          code: "VALIDATION_FAILED",
          message: "Request validation failed",
          details: { fields: item.fields },
        },
      });
    }
  }

  assert.deepEqual(await auditRows(db, a), [], "no audit row is written");
  assert.deepEqual(await decisions(db, a), [], "no decision row is written");
});
