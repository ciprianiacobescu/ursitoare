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
  CallAttempt,
  CallBegin,
  CallKey,
  JournalErrorCode,
  LlmJournal,
} from "./journal.ts";

assert.equal(typeof createLlmJournal, "function");

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const D = "d".repeat(64);
const E = "e".repeat(64);
const R1 = "1".repeat(64);

const T0 = new Date("2026-12-01T10:00:00.000Z");
const T1 = new Date("2026-12-01T10:00:01.000Z");
const T2 = new Date("2026-12-01T10:00:02.500Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T10:00:01.000000Z";
const U25 = "2026-12-01T10:00:02.500000Z";
const I0 = T0.toISOString();
const I1 = T1.toISOString();
const I25 = T2.toISOString();

const K1: CallKey = {
  lineageId: "r_1",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
};

const ID1 = "r_1:extract:0:0:1:0";

function K(nodeId: string): CallKey {
  return { ...K1, nodeId };
}

function ID(nodeId: string): string {
  return `r_1:${nodeId}:0:0:1:0`;
}

const RUN_INSERT = `INSERT INTO ursitoare.run
    (tenant_id, run_id, lineage_id, parent_run_id, flow_id, flow_hash, owner_team, mode, trigger,
     state, principal_user_id, principal_kind, actor_chain, input_ref, mocks_ref, output_ref, error,
     terminal_node, run_day, created_at, started_at, ended_at)
  VALUES ($1, $2, $3, NULL, 'rf-1-core', $4, 'finance', 'live', 'test', 'queued', 'u_alice', 'human',
          '{}'::text[], NULL, NULL, NULL, NULL, NULL, '2026-12-01'::date, $5, NULL, NULL)`;

const CALL_SELECT = `SELECT call_id, state, request_digest, request_ref, taint, reissue_count,
       attempts, supersedes, error_code,
       to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
       to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at
  FROM ursitoare.llm_call
 WHERE call_id = $1`;

interface CallRow extends QueryResultRow {
  call_id: string;
  state: string;
  request_digest: string;
  request_ref: string | null;
  taint: string[];
  reissue_count: number;
  attempts: CallAttempt[];
  supersedes: string | null;
  error_code: string | null;
  created_at: string;
  updated_at: string;
}

function attempt(issuedAt: string, requestDigest: string): CallAttempt {
  return {
    issuedAt,
    requestDigest,
    responseDigest: null,
    inputTokens: null,
    outputTokens: null,
    costMicros: null,
    outcome: "pending",
  };
}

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

async function insertRun(
  db: TestDatabase,
  ctx: TenantContext,
  runId: string,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await tx.query(RUN_INSERT, [ctx.tenantId, runId, runId, FLOW_HASH, "2026-12-01T09:00:00Z"]);
  });
}

async function readRow(
  db: TestDatabase,
  ctx: TenantContext,
  callId: string,
): Promise<CallRow | undefined> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<CallRow>(CALL_SELECT, [callId]);
    return rows[0];
  });
}

async function countRows(db: TestDatabase, ctx: TenantContext): Promise<number> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.llm_call",
    );
    return rows[0]?.n ?? -1;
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

test("C-856b5f05 B1 begin commits a sent row with extracted among its labels", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);

    const result = await journal.begin(a, beginInput());
    assert.deepEqual(result, {
      action: "call",
      callId: ID1,
      key: K1,
      reissue: false,
      supersedes: null,
    });

    const row = await readRow(db, a, ID1);
    assert.ok(row !== undefined, "the sent row was committed");
    assert.equal(row.state, "sent");
    assert.equal(row.created_at, U0);
    assert.equal(row.updated_at, U0);
    assert.equal(row.request_digest, D);
    assert.equal(row.request_ref, R1);
    assert.deepEqual(row.taint, ["extracted"]);
    assert.equal(row.reissue_count, 0);
    assert.deepEqual(row.attempts, [attempt(I0, D)]);
    assert.equal(row.supersedes, null);
    assert.equal(row.error_code, null);
  } finally {
    await db.close();
  }
});

test("C-856b5f05 B2 two concurrent begins for one new key leave one reissued row", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const input = beginInput({ key: K("n2") });

    const results = await Promise.all([journal.begin(a, input), journal.begin(a, input)]);
    const reissues = results.map((result) => (result.action === "call" ? result.reissue : null));
    assert.deepEqual([...reissues].sort(), [false, true]);

    const row = await readRow(db, a, ID("n2"));
    assert.ok(row !== undefined, "the one row exists");
    assert.equal(row.state, "reissued");
    assert.equal(row.reissue_count, 1);
    assert.deepEqual(row.attempts, [attempt(I0, D), attempt(I0, D)]);
    assert.equal(row.created_at, U0);
    assert.equal(row.updated_at, U0);
    assert.equal(await countRows(db, a), 1, "the family holds one row");
  } finally {
    await db.close();
  }
});

test("C-856b5f05 E1 to E4 begin stores the sorted union of taint and extracted", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);

    const cases: Array<{ nodeId: string; over: Partial<CallBegin>; taint: string[] }> = [
      { nodeId: "e1", over: {}, taint: ["extracted"] },
      { nodeId: "e2", over: { taint: ["untrusted"] }, taint: ["extracted", "untrusted"] },
      {
        nodeId: "e3",
        over: { taint: ["untrusted", "extracted", "untrusted"] },
        taint: ["extracted", "untrusted"],
      },
      { nodeId: "e4", over: { taint: [] }, taint: ["extracted"] },
    ];

    for (const { nodeId, over, taint } of cases) {
      const result = await journal.begin(a, beginInput({ key: K(nodeId), ...over }));
      assert.equal(result.action, "call");
      const row = await readRow(db, a, ID(nodeId));
      assert.ok(row !== undefined, `the ${nodeId} row exists`);
      assert.deepEqual(row.taint, taint);
    }
  } finally {
    await db.close();
  }
});

test("C-856b5f05 X1 begin refuses eighteen invalid inputs and writes nothing", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);

    const cases: Array<{ over: Partial<CallBegin>; field: string }> = [
      { over: { runId: "bad id" }, field: "runId" },
      { over: { requestDigest: "zz" }, field: "requestDigest" },
      { over: { requestRef: "zz" }, field: "requestRef" },
      { over: { modelAlias: "" }, field: "modelAlias" },
      { over: { modelAlias: "m".repeat(65) }, field: "modelAlias" },
      { over: { providerId: "p".repeat(33) }, field: "providerId" },
      { over: { snapshotResolved: "snap\u0000" }, field: "snapshotResolved" },
      { over: { snapshotResolved: "snap\uD800" }, field: "snapshotResolved" },
      { over: { onMismatch: "x" as CallBegin["onMismatch"] }, field: "onMismatch" },
      { over: { at: new Date(Number.NaN) }, field: "at" },
      { over: { taint: ["Bad"] }, field: "taint" },
      { over: { taint: Array.from({ length: 9 }, (_value, index) => `label${index}`) }, field: "taint" },
      { over: { key: { ...K1, lineageId: "a b" } }, field: "lineageId" },
      { over: { key: { ...K1, nodeId: "a:b" } }, field: "nodeId" },
      { over: { key: { ...K1, attempt: 0 } }, field: "attempt" },
      { over: { key: { ...K1, generation: 2147483648 } }, field: "generation" },
      { over: { runId: "r_404" }, field: "runId" },
      { over: { runId: "r_9" }, field: "runId" },
    ];
    assert.equal(cases.length, 18);

    for (const { over, field } of cases) {
      await assert.rejects(
        journal.begin(a, beginInput(over)),
        journalError("JOURNAL_INVALID", { field }),
        `the refusal names ${field}`,
      );
    }
    assert.equal(await countRows(db, a), 0, "no refused begin left a row");

    let connects = 0;
    const counting: TenantPool = {
      connect: () => {
        connects += 1;
        return db.appPool.connect();
      },
    };
    const guarded = buildJournal(counting);
    await assert.rejects(
      guarded.begin(a, beginInput({ requestDigest: "zz" })),
      journalError("JOURNAL_INVALID", { field: "requestDigest" }),
    );
    assert.equal(connects, 0, "invalid input is refused before any query");
  } finally {
    await db.close();
  }
});

test("C-dd51ecfe B8 and B9 a second issue keeps both attempts", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const key = K("n3");
    const id = ID("n3");

    await journal.begin(a, beginInput({ key, at: T0 }));

    const second = await journal.begin(a, beginInput({ key, at: T1 }));
    assert.deepEqual(second, {
      action: "call",
      callId: id,
      key,
      reissue: true,
      supersedes: null,
    });

    const afterB8 = await readRow(db, a, id);
    assert.ok(afterB8 !== undefined, "the reissued row exists");
    assert.equal(afterB8.state, "reissued");
    assert.equal(afterB8.reissue_count, 1);
    assert.deepEqual(afterB8.attempts, [attempt(I0, D), attempt(I1, D)]);
    assert.equal(afterB8.created_at, U0);
    assert.equal(afterB8.updated_at, U1);

    const third = await journal.begin(
      a,
      beginInput({ key, requestDigest: E, requestRef: null, at: T2 }),
    );
    assert.deepEqual(third, {
      action: "call",
      callId: id,
      key,
      reissue: true,
      supersedes: null,
    });

    const afterB9 = await readRow(db, a, id);
    assert.ok(afterB9 !== undefined, "the twice reissued row exists");
    assert.equal(afterB9.state, "reissued");
    assert.equal(afterB9.reissue_count, 2);
    assert.deepEqual(afterB9.attempts, [attempt(I0, D), attempt(I1, D), attempt(I25, E)]);
    assert.equal(afterB9.request_digest, E);
    assert.equal(afterB9.request_ref, null);
    assert.equal(afterB9.updated_at, U25);
  } finally {
    await db.close();
  }
});

test("C-dd51ecfe B11 a mismatched model provider or snapshot is refused", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const key = K("n3");
    const id = ID("n3");

    await journal.begin(a, beginInput({ key, at: T0 }));
    await journal.begin(a, beginInput({ key, at: T1 }));
    await journal.begin(a, beginInput({ key, requestDigest: E, requestRef: null, at: T2 }));

    const before = await readRow(db, a, id);
    assert.ok(before !== undefined, "the reissued row exists");

    const mismatches: Array<{ over: Partial<CallBegin>; field: string }> = [
      { over: { modelAlias: "haiku-slow" }, field: "modelAlias" },
      { over: { providerId: "other" }, field: "providerId" },
      { over: { snapshotResolved: "fake-x" }, field: "snapshotResolved" },
    ];
    for (const { over, field } of mismatches) {
      await assert.rejects(
        journal.begin(a, beginInput({ key, requestDigest: E, requestRef: null, at: T2, ...over })),
        journalError("JOURNAL_MISMATCH", { callId: id, field }),
        `the refusal names ${field}`,
      );
    }

    const after = await readRow(db, a, id);
    assert.deepEqual(after, before, "the row is as before the mismatches");
  } finally {
    await db.close();
  }
});
