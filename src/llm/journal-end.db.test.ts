import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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
  CallEnd,
  CallKey,
  CallRecord,
  JournalErrorCode,
  LlmJournal,
} from "./journal.ts";
import type { Price } from "./price.ts";

assert.equal(typeof createLlmJournal, "function");

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const D = "d".repeat(64);
const E = "e".repeat(64);
const F = "f".repeat(64);
const R1 = "1".repeat(64);
const S1 = "5".repeat(64);

const T0 = new Date("2026-12-01T10:00:00.000Z");
const T1 = new Date("2026-12-01T10:00:01.000Z");
const T2 = new Date("2026-12-01T10:00:02.500Z");
const T3 = new Date("2026-12-01T10:00:03.000Z");
const T4 = new Date("2026-12-01T10:00:04.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T10:00:01.000000Z";
const U25 = "2026-12-01T10:00:02.500000Z";
const I0 = T0.toISOString();
const I1 = T1.toISOString();
const I25 = T2.toISOString();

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

const CALL_SELECT = `SELECT state, request_digest, request_ref, response_ref, response_digest,
       snapshot_reported, input_tokens::text AS input_tokens, output_tokens::text AS output_tokens,
       cost_micros::text AS cost_micros, currency, taint, attempts, reissue_count, supersedes,
       decision_id, error_code,
       to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
       to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND call_id = $2`;

interface EndRow extends QueryResultRow {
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
): Promise<EndRow | undefined> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<EndRow>(CALL_SELECT, [ctx.tenantId, callId]);
    return rows[0];
  });
}

async function readRowText(
  db: TestDatabase,
  ctx: TenantContext,
  callId: string,
): Promise<string> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<{ text: string }>(
      "SELECT to_jsonb(t)::text AS text FROM ursitoare.llm_call t WHERE tenant_id = $1 AND call_id = $2",
      [ctx.tenantId, callId],
    );
    const row = rows[0];
    assert.ok(row !== undefined, "the row exists");
    return row.text;
  });
}

async function updateState(
  db: TestDatabase,
  ctx: TenantContext,
  callId: string,
  state: string,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await tx.query(
      "UPDATE ursitoare.llm_call SET state = $1 WHERE tenant_id = $2 AND call_id = $3",
      [state, ctx.tenantId, callId],
    );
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

function fields(record: CallRecord): Array<number | string | null> {
  return [record.inputTokens, record.outputTokens, record.costMicros, record.currency];
}

test("C-b9556e24 C1 complete stores the whole record with usage and cost", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput());
      const record = await journal.complete(a, endInput());
      assert.deepEqual(record, {
        callId: ID1,
        key: K1,
        runId: "r_1",
        state: "received",
        requestDigest: D,
        requestRef: R1,
        responseRef: S1,
        responseDigest: F,
        modelAlias: "haiku-fast",
        providerId: "claude",
        snapshotResolved: "fake-haiku-2026-12-01",
        snapshotReported: "fake-haiku-2026-12-01",
        inputTokens: 11,
        outputTokens: 18,
        costMicros: 303,
        currency: "USD",
        taint: ["extracted"],
        attempts: [{ ...attempt(I0, D, "received"), ...DONE }],
        reissueCount: 0,
        supersedes: null,
        decisionId: "dec_1",
        errorCode: null,
        createdAt: U0,
        updatedAt: U25,
      });
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C2 a re-issue keeps both attempts and one complete sums them", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const key = K("n6");
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key, at: T0 }));
      await journal.begin(a, beginInput({ key, at: T1 }));
      const record = await journal.complete(a, endInput({ callId: ID("n6") }));
      assert.deepEqual(record.attempts, [
        attempt(I0, D, "pending"),
        { ...attempt(I1, D, "received"), ...DONE },
      ]);
      assert.equal(record.inputTokens, 11);
      assert.equal(record.outputTokens, 18);
      assert.equal(record.costMicros, 303);
      assert.equal(record.currency, "USD");
      assert.equal(record.reissueCount, 1);
      assert.equal(record.state, "received");
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C3 usage and cost are stored per reported field", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const cases: Array<{ nodeId: string; over: Partial<CallEnd>; expected: Array<number | string | null> }> =
      [
        {
          nodeId: "v0",
          over: { usage: { inputTokens: 11, outputTokens: 18 }, price: null },
          expected: [11, 18, null, null],
        },
        {
          nodeId: "v1",
          over: { usage: { inputTokens: null, outputTokens: null }, price: null },
          expected: [null, null, null, null],
        },
        {
          nodeId: "v2",
          over: { usage: { inputTokens: 5, outputTokens: null }, price: null },
          expected: [5, null, null, null],
        },
        {
          nodeId: "v3",
          over: { usage: { inputTokens: 0, outputTokens: 0 }, price: P1 },
          expected: [0, 0, 0, "USD"],
        },
      ];

    await assert.doesNotReject(async () => {
      for (const { nodeId, over, expected } of cases) {
        await journal.begin(a, beginInput({ key: K(nodeId) }));
        const record = await journal.complete(a, endInput({ callId: ID(nodeId), ...over }));
        assert.deepEqual(fields(record), expected, `${nodeId} fields`);
      }
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C4 a repeat complete is a no-op and another digest is a mismatch", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput());
      await journal.complete(a, endInput());
      const before = await readRow(db, a, ID1);
      assert.ok(before !== undefined, "the received row exists");

      const repeat = await journal.complete(
        a,
        endInput({ at: T4, usage: { inputTokens: 99, outputTokens: 99 } }),
      );
      assert.equal(repeat.updatedAt, U25);
      assert.equal(repeat.inputTokens, 11);
      assert.equal(repeat.outputTokens, 18);
      assert.equal(repeat.costMicros, 303);
      assert.equal(repeat.attempts.length, 1);
      assert.deepEqual(await readRow(db, a, ID1), before, "the repeat wrote nothing");

      await assert.rejects(
        journal.complete(a, endInput({ responseDigest: E })),
        journalError("JOURNAL_MISMATCH", { callId: ID1 }),
      );
      assert.deepEqual(await readRow(db, a, ID1), before, "the mismatch wrote nothing");
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C5 a repeated fail changes no column", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const id = ID("n7");
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("n7") }));
      await journal.fail(a, {
        callId: id,
        errorCode: "LLM_RATE_LIMITED",
        decisionId: null,
        at: T1,
      });

      const failed = await readRow(db, a, id);
      assert.ok(failed !== undefined, "the failed row exists");
      assert.equal(failed.state, "failed");
      assert.equal(failed.error_code, "LLM_RATE_LIMITED");
      assert.deepEqual(failed.attempts, [attempt(I0, D, "failed")]);
      assert.equal(failed.updated_at, U1);

      await journal.fail(a, {
        callId: id,
        errorCode: "OTHER",
        decisionId: "dec_2",
        at: T4,
      });
      assert.deepEqual(await readRow(db, a, id), failed, "the second fail wrote nothing");
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C6 closed, superseded and unknown rows are refused", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const failedId = ID("n7");
    const unknown = "r_1:nope:0:0:1:0";

    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("n7") }));
      await journal.fail(a, {
        callId: failedId,
        errorCode: "LLM_RATE_LIMITED",
        decisionId: null,
        at: T1,
      });

      await journal.begin(a, beginInput());
      await journal.complete(a, endInput());

      await assert.rejects(
        journal.complete(a, endInput({ callId: failedId })),
        journalError("JOURNAL_INVALID", { reason: "state" }),
      );
      await assert.rejects(
        journal.fail(a, { callId: ID1, errorCode: "X", decisionId: null, at: T3 }),
        journalError("JOURNAL_INVALID", { reason: "state" }),
      );

      await updateState(db, a, ID1, "superseded");
      await assert.rejects(
        journal.complete(a, endInput()),
        journalError("JOURNAL_SUPERSEDED", { callId: ID1 }),
      );
      await assert.rejects(
        journal.fail(a, { callId: ID1, errorCode: "X", decisionId: null, at: T3 }),
        journalError("JOURNAL_SUPERSEDED", { callId: ID1 }),
      );

      await assert.rejects(
        journal.complete(a, endInput({ callId: unknown })),
        journalError("JOURNAL_NOT_FOUND", { callId: unknown }),
      );
      await assert.rejects(
        journal.fail(a, { callId: unknown, errorCode: "X", decisionId: null, at: T3 }),
        journalError("JOURNAL_NOT_FOUND", { callId: unknown }),
      );
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C7 the row stores digests and never the prompt or answer marker", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const prompt = createHash("sha256").update("PROMPT-MARKER-7f3a").digest("hex");
    const answer = createHash("sha256").update("REPLY-MARKER-91c2").digest("hex");
    const id = ID("t1");

    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("t1"), requestDigest: prompt }));
      const record = await journal.complete(
        a,
        endInput({ callId: id, requestDigest: prompt, responseDigest: answer }),
      );

      const text = await readRowText(db, a, id);
      assert.ok(!text.includes("PROMPT-MARKER-7f3a"), "the prompt marker is absent");
      assert.ok(!text.includes("REPLY-MARKER-91c2"), "the answer marker is absent");
      assert.ok(text.includes(prompt), "the request digest is stored");
      assert.ok(text.includes(answer), "the response digest is stored");

      const completed = record.attempts[record.attempts.length - 1];
      assert.ok(completed !== undefined, "the completing attempt exists");
      assert.deepEqual(Object.keys(completed).sort(), [
        "costMicros",
        "inputTokens",
        "issuedAt",
        "outcome",
        "outputTokens",
        "requestDigest",
        "responseDigest",
      ]);
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 C8 an answer for another issue is refused then stored for the right one", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const id = ID("n9");
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("n9"), requestDigest: D, at: T0 }));
      await journal.begin(a, beginInput({ key: K("n9"), requestDigest: E, requestRef: null, at: T1 }));

      const before = await readRow(db, a, id);
      assert.ok(before !== undefined, "the reissued row exists");

      await assert.rejects(
        journal.complete(a, endInput({ callId: id, requestDigest: D })),
        journalError("JOURNAL_MISMATCH", { callId: id, field: "request_digest" }),
      );
      assert.deepEqual(await readRow(db, a, id), before, "the refused answer wrote nothing");

      const record = await journal.complete(a, endInput({ callId: id, requestDigest: E }));
      assert.equal(record.state, "received");
      assert.equal(record.requestDigest, E);
      assert.deepEqual(record.attempts, [
        attempt(I0, D, "pending"),
        { ...attempt(I1, E, "received"), ...DONE },
      ]);
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 B10 begin retries a failed row as sent with a new pending attempt", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const id = ID("n5");
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("n5") }));
      await journal.fail(a, {
        callId: id,
        errorCode: "LLM_PROVIDER_ERROR",
        decisionId: "dec_9",
        at: T1,
      });

      const failed = await readRow(db, a, id);
      assert.ok(failed !== undefined, "the failed row exists");
      assert.equal(failed.state, "failed");
      assert.equal(failed.error_code, "LLM_PROVIDER_ERROR");
      assert.equal(failed.decision_id, "dec_9");
      assert.deepEqual(failed.attempts, [attempt(I0, D, "failed")]);
      assert.equal(failed.updated_at, U1);

      const result = await journal.begin(a, beginInput({ key: K("n5"), at: T2 }));
      assert.deepEqual(result, {
        action: "call",
        callId: id,
        key: K("n5"),
        reissue: false,
        supersedes: null,
      });

      const retried = await readRow(db, a, id);
      assert.ok(retried !== undefined, "the retried row exists");
      assert.equal(retried.state, "sent");
      assert.equal(retried.error_code, null);
      assert.equal(retried.reissue_count, 0);
      assert.deepEqual(retried.attempts, [
        attempt(I0, D, "failed"),
        attempt(I25, D, "pending"),
      ]);
      assert.equal(retried.updated_at, U25);
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 B12 a failed retry keeps the failed attempt and completes the new digest", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    const id = ID("n8");
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput({ key: K("n8") }));
      await journal.fail(a, {
        callId: id,
        errorCode: "LLM_PROVIDER_ERROR",
        decisionId: null,
        at: T1,
      });
      const retry = await journal.begin(
        a,
        beginInput({ key: K("n8"), requestDigest: E, requestRef: null, at: T2 }),
      );
      assert.deepEqual(retry, {
        action: "call",
        callId: id,
        key: K("n8"),
        reissue: false,
        supersedes: null,
      });

      const record = await journal.complete(
        a,
        endInput({ callId: id, requestDigest: E }),
      );
      assert.equal(record.state, "received");
      assert.equal(record.requestDigest, E);
      assert.equal(record.requestRef, null);
      assert.deepEqual(record.attempts, [
        attempt(I0, D, "failed"),
        { ...attempt(I25, E, "received"), ...DONE },
      ]);

      const before = await readRow(db, a, id);
      assert.ok(before !== undefined, "the completed row exists");
      await assert.rejects(
        journal.begin(a, beginInput({ key: K("n8"), at: T3 })),
        journalError("JOURNAL_MISMATCH", { callId: id }),
      );
      assert.deepEqual(await readRow(db, a, id), before, "the mismatch wrote nothing");
    });
  } finally {
    await db.close();
  }
});

test("C-b9556e24 X2 complete and fail refuse invalid input by field", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await assert.doesNotReject(async () => {
      await journal.begin(a, beginInput());
    });

    const cases: Array<{ over: Partial<CallEnd>; field: string }> = [
      { over: { callId: "bad" }, field: "callId" },
      { over: { requestDigest: "zz" }, field: "requestDigest" },
      { over: { responseDigest: "zz" }, field: "responseDigest" },
      { over: { responseRef: "zz" }, field: "responseRef" },
      { over: { snapshotReported: "" }, field: "snapshotReported" },
      { over: { usage: { inputTokens: -1, outputTokens: 0 } }, field: "usage" },
      { over: { usage: { inputTokens: 1.5, outputTokens: 0 } }, field: "usage" },
      { over: { price: { ...P1, currency: "usd" } }, field: "price" },
      {
        over: { usage: { inputTokens: 9007199254740991, outputTokens: 0 } },
        field: "price",
      },
      { over: { at: new Date(Number.NaN) }, field: "at" },
    ];
    assert.equal(cases.length, 10);

    for (const { over, field } of cases) {
      await assert.rejects(
        journal.complete(a, endInput(over)),
        journalError("JOURNAL_INVALID", { field }),
        `complete refuses ${field}`,
      );
    }

    await assert.rejects(
      journal.fail(a, { callId: ID1, errorCode: "bad", decisionId: null, at: T1 }),
      journalError("JOURNAL_INVALID", { field: "errorCode" }),
    );
  } finally {
    await db.close();
  }
});
