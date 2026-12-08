import assert from "node:assert/strict";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock } from "../core/index.ts";
import { createLlmJournal } from "../llm/journal.ts";
import type { CallBegin, CallEnd, CallKey, CallRecord, LlmJournal } from "../llm/journal.ts";
import type { Price } from "../llm/price.ts";
import { createLogger, noopTracer } from "../observability/index.ts";
import type { LogDestination } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import { runRepository } from "../runs/index.ts";
import type { NewRun, RunRecord, TenantPool } from "../runs/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { createTestSession } from "../../test/support/api-session.ts";
import { seedFlowActors } from "../../test/support/flow-actors.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmCallRoutes, toLlmCallView } from "./llm-call-routes.ts";
import type { LlmCallView } from "./llm-call-routes.ts";
import { installPep } from "./pep.ts";
import { buildServer } from "./server.ts";

assert.equal(typeof registerLlmCallRoutes, "function");
assert.equal(typeof toLlmCallView, "function");

const silentDestination: LogDestination = { write(): void {} };
const BASE_URL = "http://127.0.0.1:8080";
const NOW = "2026-12-01T10:00:00Z";
const FLOW_HASH = "sha256:" + "a".repeat(64);
const INPUT = { invoice: { id: "inv-1", total: 120 } };
const D = "d".repeat(64);
const F = "f".repeat(64);
const R1 = "1".repeat(64);
const S1 = "5".repeat(64);
const T0 = new Date("2026-12-01T10:00:00.000Z");
const T1 = new Date("2026-12-01T10:00:01.000Z");
const T2 = new Date("2026-12-01T10:00:02.500Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T10:00:01.000000Z";
const U25 = "2026-12-01T10:00:02.500000Z";
const I0 = T0.toISOString();
const I1 = T1.toISOString();
const I25 = T2.toISOString();
const P1: Price = { inputMicrosPerMtok: 3000000, outputMicrosPerMtok: 15000000, currency: "USD" };
const KEY: KeyMaterial = { reveal: () => "k".repeat(64) };

const LONG_LINEAGE = "l".repeat(128);
const LONG_NODE = "n".repeat(128);
const LONG_CALL_ID = `${LONG_LINEAGE}:${LONG_NODE}:0:0:1:0`;

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface PageBody {
  items: LlmCallView[];
  next_cursor: string | null;
}

interface ErrorBody {
  error: {
    code: string;
    message: string;
    details?: { decisionId?: string; fields?: Array<{ field: string; message: string }> };
  };
}

interface Variant {
  pool?: TenantPool | null;
  engineKey?: KeyMaterial | null;
}

interface Stack {
  db: TestDatabase;
  a: TenantContext;
  b: TenantContext;
  clock: Clock;
  sessions: Record<string, Session>;
  engine: PolicyEngine;
  journal: LlmJournal;
}

const V_EXTRACT: LlmCallView = {
  callId: "run-1:extract:0:0:1:0",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
  state: "received",
  modelAlias: "haiku-fast",
  providerId: "claude",
  snapshotResolved: "fake-haiku-2026-12-01",
  snapshotReported: "fake-haiku-2026-12-01",
  requestDigest: D,
  responseDigest: F,
  inputTokens: 11,
  outputTokens: 18,
  costMicros: 303,
  currency: "USD",
  taint: ["extracted"],
  reissueCount: 0,
  supersedes: null,
  decisionId: "dec_1",
  errorCode: null,
  startedAt: U0,
  endedAt: U1,
  attempts: [
    {
      issuedAt: I0,
      requestDigest: D,
      responseDigest: F,
      inputTokens: 11,
      outputTokens: 18,
      costMicros: 303,
      outcome: "received",
    },
  ],
};

const V_CLASSIFY: LlmCallView = {
  ...V_EXTRACT,
  callId: "run-1:classify:0:0:1:0",
  nodeId: "classify",
  startedAt: U1,
  endedAt: U25,
  attempts: [
    {
      issuedAt: I1,
      requestDigest: D,
      responseDigest: F,
      inputTokens: 11,
      outputTokens: 18,
      costMicros: 303,
      outcome: "received",
    },
  ],
};

const V_SUMMARY: LlmCallView = {
  ...V_EXTRACT,
  callId: "run-1:summary:0:0:1:0",
  nodeId: "summary",
  state: "sent",
  snapshotReported: null,
  responseDigest: null,
  inputTokens: null,
  outputTokens: null,
  costMicros: null,
  currency: null,
  decisionId: null,
  startedAt: U25,
  endedAt: null,
  attempts: [
    {
      issuedAt: I25,
      requestDigest: D,
      responseDigest: null,
      inputTokens: null,
      outputTokens: null,
      costMicros: null,
      outcome: "pending",
    },
  ],
};

function newRun(
  runId: string,
  ownerTeam: string,
  principalUserId: string,
  overrides: Partial<NewRun> = {},
): NewRun {
  return {
    runId,
    lineageId: runId,
    parentRunId: null,
    flowId: "rf-1-core",
    flowHash: FLOW_HASH,
    ownerTeam,
    mode: "mock",
    trigger: "test",
    principal: { userId: principalUserId, kind: "human" },
    actorChain: [principalUserId],
    input: INPUT,
    mocks: null,
    ...overrides,
  };
}

function key(lineageId: string, nodeId: string): CallKey {
  return { lineageId, nodeId, effectSeq: 0, turn: 0, attempt: 1, generation: 0 };
}

function buildJournal(pool: TenantPool): LlmJournal {
  let journal: LlmJournal | undefined;
  assert.doesNotThrow(() => {
    journal = createLlmJournal(pool);
  });
  assert.ok(journal !== undefined, "createLlmJournal returned a journal");
  return journal;
}

function viewOf(record: CallRecord): LlmCallView {
  let view: LlmCallView | undefined;
  assert.doesNotThrow(() => {
    view = toLlmCallView(record);
  });
  assert.ok(view !== undefined, "toLlmCallView returned a view");
  return view;
}

async function createRun(
  db: TestDatabase,
  ctx: TenantContext,
  run: NewRun,
  at: Date,
): Promise<RunRecord> {
  let record: RunRecord | undefined;
  await withTenantTx(db.appPool, ctx, async (tx) => {
    record = await runRepository.create(tx, ctx, run, at);
  });
  assert.ok(record !== undefined, `run ${run.runId} was stored`);
  return record;
}

function beginInput(runId: string, callKey: CallKey, at: Date): CallBegin {
  return {
    runId,
    key: callKey,
    requestDigest: D,
    requestRef: R1,
    modelAlias: "haiku-fast",
    providerId: "claude",
    snapshotResolved: "fake-haiku-2026-12-01",
    onMismatch: "fail",
    at,
  };
}

function endInput(callId: string, at: Date): CallEnd {
  return {
    callId,
    requestDigest: D,
    responseRef: S1,
    responseDigest: F,
    snapshotReported: "fake-haiku-2026-12-01",
    usage: { inputTokens: 11, outputTokens: 18 },
    price: P1,
    decisionId: "dec_1",
    at,
  };
}

async function seedCalls(s: Stack): Promise<void> {
  await s.journal.begin(s.a, beginInput("run-1", key("run-1", "extract"), T0));
  await s.journal.complete(s.a, endInput("run-1:extract:0:0:1:0", T1));

  await s.journal.begin(s.a, beginInput("run-1", key("run-1", "classify"), T1));
  await s.journal.complete(s.a, endInput("run-1:classify:0:0:1:0", T2));

  await s.journal.begin(s.a, beginInput("run-1", key("run-1", "summary"), T2));

  await s.journal.begin(s.a, beginInput("run-2", key(LONG_LINEAGE, LONG_NODE), T0));
  await s.journal.begin(s.a, beginInput("run-2", key("run-2", "tail"), T1));

  await s.journal.begin(s.b, beginInput("run-1", key("run-1", "extract"), T0));
}

async function createStack(): Promise<Stack> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  const clock = fixedClock(NOW);
  await seedFlowActors(
    db,
    a,
    [
      { subject: "alice", roles: ["author"], teams: ["finance"] },
      { subject: "bob", roles: ["approver"], teams: ["finance"] },
      { subject: "dave", roles: ["author"], teams: ["ops"] },
      { subject: "carol", roles: ["tenant_admin"], teams: [] },
    ],
    clock,
  );
  await seedFlowActors(db, b, [{ subject: "mallory", roles: ["author"], teams: ["finance"] }], clock);

  const sessions: Record<string, Session> = {};
  for (const name of ["alice", "bob", "dave", "carol"]) {
    sessions[name] = await createTestSession(db, a, name, clock);
  }
  sessions["mallory"] = await createTestSession(db, b, "mallory", clock);

  const engine: PolicyEngine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    clock,
    ids: sequentialIds(200),
    logger: createLogger({ level: "silent", destination: silentDestination }),
  });

  const alice = sessions["alice"] as Session;
  const dave = sessions["dave"] as Session;
  const mallory = sessions["mallory"] as Session;

  await createRun(db, a, newRun("run-1", "finance", alice.userId), new Date("2026-12-01T09:00:00Z"));
  await createRun(db, a, newRun("run-2", "finance", alice.userId), new Date("2026-12-01T09:00:00Z"));
  await createRun(db, a, newRun("run-3", "ops", dave.userId), new Date("2026-12-01T09:00:00Z"));
  await createRun(db, b, newRun("run-1", "finance", mallory.userId), new Date("2026-12-01T09:00:00Z"));

  const stack: Stack = { db, a, b, clock, sessions, engine, journal: buildJournal(db.appPool) };
  await seedCalls(stack);
  return stack;
}

async function startServer(s: Stack, variant: Variant = {}): Promise<FastifyInstance> {
  const server = await buildServer({
    version: "0.0.0",
    ids: sequentialIds(100),
    logger: createLogger({ level: "silent", destination: silentDestination }),
    tracer: noopTracer,
  });
  installPep(server, {
    pool: s.db.appPool,
    engine: s.engine,
    clock: s.clock,
    publicBaseUrl: BASE_URL,
  });
  assert.doesNotThrow(() => {
    registerLlmCallRoutes(server, {
      pool: variant.pool !== undefined ? variant.pool : s.db.appPool,
      engineKey: variant.engineKey !== undefined ? variant.engineKey : KEY,
    });
  }, "registerLlmCallRoutes");
  return server;
}

async function closeServer(server: FastifyInstance, s: Stack): Promise<void> {
  await server.close();
  await s.db.close();
}

function callsUrl(runId: string): string {
  return `/api/v1/runs/${runId}/llm-calls`;
}

function withCursor(url: string, cursor: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}`;
}

function get(s: Stack, server: FastifyInstance, who: string | null, url: string) {
  const headers: Record<string, string> =
    who === null ? {} : { cookie: (s.sessions[who] as Session).cookie };
  return server.inject({ method: "GET", url, headers });
}

function pageOf(response: { json(): unknown }): PageBody {
  return response.json() as PageBody;
}

function errorOf(response: { json(): unknown }): ErrorBody["error"] {
  return (response.json() as ErrorBody).error;
}

function idsOf(items: readonly LlmCallView[]): string[] {
  return items.map((item) => item.callId);
}

test("C-b7dcde45 H1 to H4 Alice reads the calls of her run page by page with exact views", async () => {
  const s = await createStack();
  const server = await startServer(s);
  try {
    const ledger = await s.db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 660",
    );
    assert.deepEqual(ledger.rows, [{ version: 660, name: "llm_call" }], "the ledger holds 660");

    const h1 = await get(s, server, "alice", callsUrl("run-1"));
    assert.equal(h1.statusCode, 200, "alice reads the calls of her run");
    const first = pageOf(h1);
    assert.deepEqual(first.items, [V_EXTRACT, V_CLASSIFY, V_SUMMARY], "the three views are exact");
    assert.equal(first.next_cursor, null, "the run fits one page");

    const stored = await s.journal.listForRun(s.a, "run-1", { limit: 10 });
    assert.deepEqual(
      first.items,
      stored.map((record) => viewOf(record)),
      "each item equals toLlmCallView of the stored record",
    );
    for (const item of first.items) {
      assert.equal(Object.keys(item).length, 25, "a view has 25 members");
      const attempts = item.attempts;
      assert.equal(Object.keys(attempts[0] as object).length, 7, "an attempt has 7 members");
    }
    assert.ok(!h1.body.includes(R1), "the response holds no request ref");
    assert.ok(!h1.body.includes(S1), "the response holds no response ref");
    assert.ok(!h1.body.includes("requestRef"), "the view has no requestRef member");
    assert.ok(!h1.body.includes("responseRef"), "the view has no responseRef member");

    const h3a = await get(s, server, "alice", `${callsUrl("run-1")}?limit=2`);
    assert.equal(h3a.statusCode, 200, "the first page answers 200");
    const pageA = pageOf(h3a);
    assert.deepEqual(idsOf(pageA.items), [V_EXTRACT.callId, V_CLASSIFY.callId], "the first page");
    assert.equal(typeof pageA.next_cursor, "string", "the first page carries a cursor");

    const h3b = await get(
      s,
      server,
      "alice",
      withCursor(`${callsUrl("run-1")}?limit=2`, pageA.next_cursor ?? ""),
    );
    assert.equal(h3b.statusCode, 200, "the second page answers 200");
    const pageB = pageOf(h3b);
    assert.deepEqual(idsOf(pageB.items), [V_SUMMARY.callId], "the second page");
    assert.equal(pageB.next_cursor, null, "the second page is the last");
    assert.deepEqual([...pageA.items, ...pageB.items], first.items, "the pages cover H1's items");

    const h4a = await get(s, server, "alice", `${callsUrl("run-2")}?limit=1`);
    assert.equal(h4a.statusCode, 200, "the long call's run answers 200");
    const longPage = pageOf(h4a);
    assert.equal(longPage.items.length, 1, "the first page holds one call");
    assert.equal(longPage.items[0]?.callId.length, 265, "the call id has 265 characters");
    assert.equal(longPage.items[0]?.callId, LONG_CALL_ID, "the long call id is served whole");
    assert.equal(typeof longPage.next_cursor, "string", "the long call's page carries a cursor");

    const h4b = await get(
      s,
      server,
      "alice",
      withCursor(`${callsUrl("run-2")}?limit=1`, longPage.next_cursor ?? ""),
    );
    assert.equal(h4b.statusCode, 200, "the second page of run-2 answers 200");
    const tailPage = pageOf(h4b);
    assert.deepEqual(idsOf(tailPage.items), ["run-2:tail:0:0:1:0"], "the 265 character id pages");
    assert.equal(tailPage.next_cursor, null, "the second page is the last");
  } finally {
    await closeServer(server, s);
  }
});

test("C-085c3fae H5 and H6 the route refuses a bad cursor a stranger and bad input", async () => {
  const s = await createStack();
  const server = await startServer(s);
  try {
    const paged = await get(s, server, "alice", `${callsUrl("run-1")}?limit=2`);
    const cursor = pageOf(paged).next_cursor;
    assert.equal(typeof cursor, "string", "a cursor is available");

    const foreign = await get(
      s,
      server,
      "alice",
      withCursor(callsUrl("run-2"), cursor ?? ""),
    );
    assert.equal(foreign.statusCode, 400, "a cursor of another run is refused");
    assert.equal(errorOf(foreign).code, "CURSOR_INVALID");

    const junk = await get(s, server, "alice", `${callsUrl("run-1")}?cursor=junk`);
    assert.equal(junk.statusCode, 400, "junk is refused");
    assert.equal(errorOf(junk).code, "CURSOR_INVALID");

    const bob = await get(s, server, "bob", callsUrl("run-1"));
    assert.equal(bob.statusCode, 200, "an approver of the owner team reads the run");
    assert.equal(pageOf(bob).items.length, 3, "bob sees the three calls");

    const dave = await get(s, server, "dave", callsUrl("run-1"));
    assert.equal(dave.statusCode, 403, "a stranger is forbidden");
    assert.equal(errorOf(dave).code, "FORBIDDEN");
    assert.equal(typeof errorOf(dave).details?.decisionId, "string", "the refusal names a decision");

    const carol = await get(s, server, "carol", callsUrl("run-1"));
    assert.equal(carol.statusCode, 403, "the tenant admin is forbidden on another team's run");
    assert.equal(errorOf(carol).code, "FORBIDDEN");

    const daveRun3 = await get(s, server, "dave", callsUrl("run-3"));
    assert.equal(daveRun3.statusCode, 200, "the initiator reads his own empty run");
    assert.deepEqual(pageOf(daveRun3).items, [], "the other run has no calls");

    const aliceRun3 = await get(s, server, "alice", callsUrl("run-3"));
    assert.equal(aliceRun3.statusCode, 403, "alice is forbidden on the ops run");
    assert.equal(errorOf(aliceRun3).code, "FORBIDDEN");

    const malloryRun3 = await get(s, server, "mallory", callsUrl("run-3"));
    assert.equal(malloryRun3.statusCode, 404, "another tenant's run is not found");
    assert.equal(errorOf(malloryRun3).code, "NOT_FOUND");

    const malloryRun1 = await get(s, server, "mallory", callsUrl("run-1"));
    assert.equal(malloryRun1.statusCode, 200, "mallory reads her own run");
    const own = pageOf(malloryRun1).items;
    assert.equal(own.length, 1, "tenant B sees only its own call");
    assert.equal(own[0]?.callId, "run-1:extract:0:0:1:0", "the call id is tenant B's");
    assert.equal(own[0]?.state, "sent", "tenant B's call is still sent");

    const unknown = await get(s, server, "alice", callsUrl("run-9"));
    assert.equal(unknown.statusCode, 404, "an unknown run is not found");
    assert.equal(errorOf(unknown).code, "NOT_FOUND");

    const badId = await get(s, server, "alice", callsUrl("bad%20id"));
    assert.equal(badId.statusCode, 400, "a bad run id is refused");
    assert.equal(errorOf(badId).code, "VALIDATION_FAILED");

    const zeroLimit = await get(s, server, "alice", `${callsUrl("run-1")}?limit=0`);
    assert.equal(zeroLimit.statusCode, 400, "limit zero is refused");
    assert.equal(errorOf(zeroLimit).code, "VALIDATION_FAILED");

    const anonymous = await get(s, server, null, callsUrl("run-1"));
    assert.equal(anonymous.statusCode, 401, "a request without a session is refused");
    assert.equal(errorOf(anonymous).code, "UNAUTHENTICATED");
  } finally {
    await closeServer(server, s);
  }
});

test("C-085c3fae H7 to H9 the route needs the engine key and the pool", async () => {
  const s = await createStack();
  const keyless = await startServer(s, { engineKey: null });
  try {
    const full = await get(s, keyless, "alice", callsUrl("run-1"));
    assert.equal(full.statusCode, 200, "a list that fits one page is served without a key");
    assert.equal(pageOf(full).items.length, 3, "all three calls are served");
    assert.equal(pageOf(full).next_cursor, null, "the single page has no cursor");

    const cursor = await get(s, keyless, "alice", `${callsUrl("run-1")}?cursor=x`);
    assert.equal(cursor.statusCode, 503, "a cursor needs the engine key");
    assert.equal(errorOf(cursor).code, "ENGINE_KEY_REQUIRED");

    const paged = await get(s, keyless, "alice", `${callsUrl("run-1")}?limit=2`);
    assert.equal(paged.statusCode, 503, "a page that needs the key is refused");
    assert.equal(errorOf(paged).code, "ENGINE_KEY_REQUIRED");
  } finally {
    await keyless.close();
  }

  const poolless = await startServer(s, { pool: null });
  try {
    const unavailable = await get(s, poolless, "alice", callsUrl("run-1"));
    assert.equal(unavailable.statusCode, 503, "a server without a pool refuses the list");
    assert.equal(errorOf(unavailable).code, "RUNS_UNAVAILABLE");
  } finally {
    await closeServer(poolless, s);
  }
});
