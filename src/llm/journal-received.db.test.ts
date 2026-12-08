import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { JournalError, createLlmJournal } from "./journal.ts";
import type {
  BeginResult,
  CallAttempt,
  CallBegin,
  CallEnd,
  CallKey,
  JournalErrorCode,
  LlmJournal,
} from "./journal.ts";
import type { Price } from "./price.ts";

assert.equal(typeof createLlmJournal, "function");

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const D = "d".repeat(64);
const E = "e".repeat(64);
const F = "f".repeat(64);
const G = "9".repeat(64);
const R1 = "1".repeat(64);
const S1 = "5".repeat(64);

const T0 = new Date("2026-12-01T10:00:00.000Z");
const T2 = new Date("2026-12-01T10:00:02.500Z");
const T3 = new Date("2026-12-01T10:00:03.000Z");
const T4 = new Date("2026-12-01T10:00:04.000Z");
const U3 = "2026-12-01T10:00:03.000000Z";
const U4 = "2026-12-01T10:00:04.000000Z";
const I0 = T0.toISOString();
const I3 = T3.toISOString();
const I4 = T4.toISOString();

const P1: Price = { inputMicrosPerMtok: 3000000, outputMicrosPerMtok: 15000000, currency: "USD" };

const K1: CallKey = {
  lineageId: "r_1",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
};

const ID1 = "r_1:extract:0:0:1:0";
const ID1G1 = "r_1:extract:0:0:1:1";
const ID1G2 = "r_1:extract:0:0:1:2";

function K(nodeId: string): CallKey {
  return { ...K1, nodeId };
}

function ID(nodeId: string): string {
  return `r_1:${nodeId}:0:0:1:0`;
}

function familyOf(callId: string): string {
  return callId.slice(0, callId.lastIndexOf(":"));
}

function generationOf(callId: string): number {
  return Number(callId.slice(callId.lastIndexOf(":") + 1));
}

const RUN_INSERT = `INSERT INTO ursitoare.run
    (tenant_id, run_id, lineage_id, parent_run_id, flow_id, flow_hash, owner_team, mode, trigger,
     state, principal_user_id, principal_kind, actor_chain, input_ref, mocks_ref, output_ref, error,
     terminal_node, run_day, created_at, started_at, ended_at)
  VALUES ($1, $2, $3, NULL, 'rf-1-core', $4, 'finance', 'live', 'test', 'queued', 'u_alice', 'human',
          '{}'::text[], NULL, NULL, NULL, NULL, NULL, '2026-12-01'::date, $5, NULL, NULL)`;

const CALL_SELECT = `SELECT state, request_digest, request_ref, response_ref, response_digest,
       snapshot_reported, input_tokens::text AS input_tokens, output_tokens::text AS output_tokens,
       cost_micros::text AS cost_micros, currency, taint, attempts, reissue_count, supersedes,
       decision_id, error_code,
       to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
       to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND call_id = $2`;

const CALL_SELECT_RUN = `SELECT call_id, state, supersedes
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND run_id = $2
 ORDER BY call_id`;

interface ReceivedRow extends QueryResultRow {
  state: string;
  request_digest: string;
  request_ref: string | null;
  response_ref: string | null;
  response_digest: string | null;
  snapshot_reported: string | null;
  input_tokens: string | null;
  output_tokens: string | null;
  cost_micros: string | null;
  currency: string | null;
  taint: string[];
  attempts: CallAttempt[];
  reissue_count: number;
  supersedes: string | null;
  decision_id: string | null;
  error_code: string | null;
  created_at: string;
  updated_at: string;
}

interface FamilyRow extends QueryResultRow {
  call_id: string;
  state: string;
  supersedes: string | null;
}

function attempt(
  issuedAt: string,
  requestDigest: string,
  outcome: CallAttempt["outcome"],
): CallAttempt {
  return {
    issuedAt,
    requestDigest,
    responseDigest: null,
    inputTokens: null,
    outputTokens: null,
    costMicros: null,
    outcome,
  };
}

const DONE = { responseDigest: F, inputTokens: 11, outputTokens: 18, costMicros: 303 } as const;

function beginInput(over: Partial<CallBegin> = {}): CallBegin {
  return {
    runId: "r_1",
    key: K1,
    requestDigest: D,
    requestRef: R1,
    modelAlias: "haiku-fast",
    providerId: "claude",
    snapshotResolved: "fake-haiku-2026-12-01",
    onMismatch: "fail",
    at: T0,
    ...over,
  };
}

function endInput(over: Partial<CallEnd> = {}): CallEnd {
  return {
    callId: ID1,
    requestDigest: D,
    responseRef: S1,
    responseDigest: F,
    snapshotReported: "fake-haiku-2026-12-01",
    usage: { inputTokens: 11, outputTokens: 18 },
    price: P1,
    decisionId: "dec_1",
    at: T2,
    ...over,
  };
}

function buildJournal(pool: TenantPool): LlmJournal {
  let journal: LlmJournal | undefined;
  assert.doesNotThrow(() => {
    journal = createLlmJournal(pool);
  });
  assert.ok(journal !== undefined, "createLlmJournal returned a journal");
  return journal;
}

function journalError(
  code: JournalErrorCode,
  details: Record<string, string>,
): (error: unknown) => true {
  return (error: unknown): true => {
    assert.ok(error instanceof JournalError, "error is a JournalError");
    assert.equal(error.code, code);
    assert.deepEqual(error.details, details);
    return true;
  };
}

async function insertRun(db: TestDatabase, ctx: TenantContext, runId: string): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await tx.query(RUN_INSERT, [ctx.tenantId, runId, runId, FLOW_HASH, "2026-12-01T09:00:00Z"]);
  });
}

async function readRow(
  db: TestDatabase,
  ctx: TenantContext,
  callId: string,
): Promise<ReceivedRow | undefined> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<ReceivedRow>(CALL_SELECT, [ctx.tenantId, callId]);
    return rows[0];
  });
}

async function readRunRows(
  db: TestDatabase,
  ctx: TenantContext,
  runId: string,
): Promise<FamilyRow[]> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<FamilyRow>(CALL_SELECT_RUN, [ctx.tenantId, runId]);
    return rows;
  });
}

async function seeded(): Promise<{ db: TestDatabase; a: TenantContext; b: TenantContext }> {
  const db = await withTestDatabase();
  const { a, b } = await seedTwoTenants(db);
  await insertRun(db, a, "r_1");
  await insertRun(db, a, "r_2");
  await insertRun(db, b, "r_9");
  return { db, a, b };
}

async function received(journal: LlmJournal, a: TenantContext): Promise<void> {
  await journal.begin(a, beginInput());
  await journal.complete(a, endInput());
}

test("C-bb936701 B4 and B5 reuse a received row and refuse another digest", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await received(journal, a);
    });

    const before = await readRow(db, a, ID1);
    assert.ok(before !== undefined, "the received row exists");
    assert.equal(before.state, "received");

    await assert.doesNotReject(async () => {
      const result = await journal.begin(a, beginInput({ at: T4 }));
      assert.equal(result.action, "reuse");
      if (result.action !== "reuse") {
        assert.fail("expected a reuse result");
      }
      assert.equal(result.callId, ID1);
      assert.equal(result.record.state, "received");
      assert.equal(result.record.callId, ID1);
      assert.deepEqual(result.record.taint, ["extracted"]);
    });
    assert.deepEqual(await readRow(db, a, ID1), before, "B4 wrote nothing");

    await assert.rejects(
      journal.begin(a, beginInput({ requestDigest: E, at: T4 })),
      journalError("JOURNAL_MISMATCH", { callId: ID1 }),
      "B5 refuses another digest",
    );
    assert.deepEqual(await readRow(db, a, ID1), before, "B5 wrote nothing");
  } finally {
    await db.close();
  }
});

test("C-bb936701 B6 a live begin supersedes a received row with the next generation", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await received(journal, a);
      const result = await journal.begin(
        a,
        beginInput({ requestDigest: E, onMismatch: "live", at: T3, taint: ["untrusted"] }),
      );
      assert.deepEqual(result, {
        action: "call",
        callId: ID1G1,
        key: { ...K1, generation: 1 },
        reissue: false,
        supersedes: ID1,
      });
    });

    const old = await readRow(db, a, ID1);
    assert.ok(old !== undefined, "the generation 0 row exists");
    assert.equal(old.state, "superseded");
    assert.equal(old.updated_at, U3);
    assert.equal(old.request_digest, D);
    assert.deepEqual(old.taint, ["extracted"]);
    assert.deepEqual(old.attempts, [{ ...attempt(I0, D, "received"), ...DONE }]);

    const next = await readRow(db, a, ID1G1);
    assert.ok(next !== undefined, "the generation 1 row exists");
    assert.equal(next.state, "sent");
    assert.equal(next.supersedes, ID1);
    assert.equal(next.request_digest, E);
    assert.equal(next.request_ref, R1);
    assert.equal(next.created_at, U3);
    assert.equal(next.updated_at, U3);
    assert.deepEqual(next.taint, ["extracted", "untrusted"]);
    assert.deepEqual(next.attempts, [attempt(I3, E, "pending")]);
    assert.equal(next.reissue_count, 0);
  } finally {
    await db.close();
  }
});

test("C-bb936701 B7 reuse mismatch and supersede across generations", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await received(journal, a);
      await journal.begin(
        a,
        beginInput({ requestDigest: E, onMismatch: "live", at: T3, taint: ["untrusted"] }),
      );
      const completed = await journal.complete(
        a,
        endInput({ callId: ID1G1, requestDigest: E, responseDigest: G, at: T3 }),
      );
      assert.equal(completed.state, "received");
    });

    await assert.doesNotReject(async () => {
      const reuse = await journal.begin(
        a,
        beginInput({ key: { ...K1, generation: 1 }, requestDigest: E }),
      );
      assert.equal(reuse.action, "reuse");
      if (reuse.action !== "reuse") {
        assert.fail("expected a reuse result");
      }
      assert.equal(reuse.callId, ID1G1);
      assert.deepEqual(reuse.record.taint, ["extracted", "untrusted"]);
    });

    await assert.rejects(
      journal.begin(a, beginInput({ key: { ...K1, generation: 1 }, requestDigest: F })),
      journalError("JOURNAL_MISMATCH", { callId: ID1G1 }),
      "another digest of generation 1 is refused",
    );

    await assert.doesNotReject(async () => {
      const live = await journal.begin(
        a,
        beginInput({ requestDigest: F, onMismatch: "live", at: T4 }),
      );
      assert.deepEqual(live, {
        action: "call",
        callId: ID1G2,
        key: { ...K1, generation: 2 },
        reissue: false,
        supersedes: ID1G1,
      });
    });

    await assert.rejects(
      journal.begin(a, beginInput()),
      journalError("JOURNAL_SUPERSEDED", { callId: ID1 }),
      "generation 0 stays superseded",
    );

    const id1 = await readRow(db, a, ID1);
    assert.ok(id1 !== undefined, "generation 0 exists");
    assert.equal(id1.state, "superseded");

    const id1g1 = await readRow(db, a, ID1G1);
    assert.ok(id1g1 !== undefined, "generation 1 exists");
    assert.equal(id1g1.state, "superseded");
    assert.equal(id1g1.updated_at, U4);

    const id1g2 = await readRow(db, a, ID1G2);
    assert.ok(id1g2 !== undefined, "generation 2 exists");
    assert.equal(id1g2.state, "sent");
    assert.equal(id1g2.request_digest, F);
    assert.equal(id1g2.supersedes, ID1G1);
    assert.equal(id1g2.created_at, U4);
    assert.deepEqual(id1g2.taint, ["extracted"]);
    assert.deepEqual(id1g2.attempts, [attempt(I4, F, "pending")]);
  } finally {
    await db.close();
  }
});

test("C-bb936701 B3 concurrent live and generation begins keep one row per call id", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const nodes = ["f1", "f2", "f3", "f4"];

    await assert.doesNotReject(async () => {
      for (const node of nodes) {
        await journal.begin(a, beginInput({ key: K(node), at: T0 }));
        await journal.complete(a, endInput({ callId: ID(node) }));
      }
    });

    await assert.doesNotReject(async () => {
      const calls: Array<Promise<BeginResult>> = [];
      for (const node of nodes) {
        calls.push(
          journal.begin(
            a,
            beginInput({ key: K(node), requestDigest: E, onMismatch: "live", at: T3 }),
          ),
        );
        calls.push(
          journal.begin(
            a,
            beginInput({ key: { ...K(node), generation: 1 }, requestDigest: F, at: T4 }),
          ),
        );
      }
      await Promise.all(calls);
    });

    const rows = await readRunRows(db, a, "r_1");
    const ids = rows.map((row) => row.call_id);
    assert.equal(new Set(ids).size, ids.length, "no call id has two rows");

    for (const node of nodes) {
      const family = rows.filter((row) => familyOf(row.call_id) === familyOf(ID(node)));
      const gen0 = family.filter((row) => generationOf(row.call_id) === 0);
      assert.equal(gen0.length, 1, `${node} has one generation 0 row`);
      assert.equal(gen0[0]?.state, "superseded", `${node} generation 0 is superseded`);

      const superseding = family.filter((row) => row.supersedes === ID(node));
      assert.equal(superseding.length, 1, `exactly one ${node} row supersedes ${ID(node)}`);
    }
  } finally {
    await db.close();
  }
});
