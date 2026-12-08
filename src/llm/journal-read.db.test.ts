import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { TenancyError, withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { JournalError, createLlmJournal } from "./journal.ts";
import type {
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
const F = "f".repeat(64);
const R1 = "1".repeat(64);
const S1 = "5".repeat(64);

const T0 = new Date("2026-12-01T10:00:00.000Z");
const T1 = new Date("2026-12-01T10:00:01.000Z");
const T2 = new Date("2026-12-01T10:00:02.500Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T10:00:01.000000Z";
const U25 = "2026-12-01T10:00:02.500000Z";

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
const K2: CallKey = { ...K1, lineageId: "r_2", nodeId: "other" };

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

interface CountRow extends QueryResultRow {
  n: number;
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

async function countRows(db: TestDatabase, ctx: TenantContext): Promise<number> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const { rows } = await tx.query<CountRow>(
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

async function seedReadRows(journal: LlmJournal, a: TenantContext): Promise<void> {
  const completed: Array<{ nodeId: string; at: Date }> = [
    { nodeId: "alpha", at: T0 },
    { nodeId: "Zeta", at: T0 },
    { nodeId: "m3", at: T1 },
    { nodeId: "m4", at: T1 },
  ];
  for (const { nodeId, at } of completed) {
    await journal.begin(a, beginInput({ key: K(nodeId), at }));
    await journal.complete(a, endInput({ callId: ID(nodeId), at }));
  }
  await journal.begin(a, beginInput({ key: K("m5"), at: T2 }));
  await journal.begin(a, beginInput({ key: K2, runId: "r_2", at: T0 }));
}

test("C-d0e10ae5 L1 and L2 listForRun orders a run's calls and pages them", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await seedReadRows(journal, a);

    await assert.doesNotReject(async () => {
      const rows = await journal.listForRun(a, "r_1", { limit: 10 });
      assert.deepEqual(
        rows.map((row) => [row.callId, row.createdAt, row.state]),
        [
          ["r_1:Zeta:0:0:1:0", U0, "received"],
          ["r_1:alpha:0:0:1:0", U0, "received"],
          ["r_1:m3:0:0:1:0", U1, "received"],
          ["r_1:m4:0:0:1:0", U1, "received"],
          ["r_1:m5:0:0:1:0", U25, "sent"],
        ],
      );
    });

    await assert.doesNotReject(async () => {
      const first = await journal.listForRun(a, "r_1", { limit: 2 });
      assert.deepEqual(
        first.map((row) => row.callId),
        ["r_1:Zeta:0:0:1:0", "r_1:alpha:0:0:1:0"],
      );

      const firstLast = first[first.length - 1];
      assert.ok(firstLast !== undefined, "the first page has rows");
      const second = await journal.listForRun(a, "r_1", {
        limit: 2,
        afterCreatedAt: firstLast.createdAt,
        afterCallId: firstLast.callId,
      });
      assert.deepEqual(
        second.map((row) => row.callId),
        ["r_1:m3:0:0:1:0", "r_1:m4:0:0:1:0"],
      );

      const secondLast = second[second.length - 1];
      assert.ok(secondLast !== undefined, "the second page has rows");
      const third = await journal.listForRun(a, "r_1", {
        limit: 2,
        afterCreatedAt: secondLast.createdAt,
        afterCallId: secondLast.callId,
      });
      assert.deepEqual(
        third.map((row) => row.callId),
        ["r_1:m5:0:0:1:0"],
      );
    });
  } finally {
    await db.close();
  }
});

test("C-d0e10ae5 L3 listForRun scopes a run to its tenant", async () => {
  const { db, a, b } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await seedReadRows(journal, a);

    await assert.doesNotReject(async () => {
      const r2 = await journal.listForRun(a, "r_2", { limit: 10 });
      assert.deepEqual(
        r2.map((row) => row.callId),
        ["r_2:other:0:0:1:0"],
      );

      assert.deepEqual(await journal.listForRun(a, "r_404", { limit: 10 }), []);
      assert.deepEqual(await journal.listForRun(b, "r_1", { limit: 10 }), []);
      assert.deepEqual(await journal.listForRun(a, "r_9", { limit: 10 }), []);
    });
  } finally {
    await db.close();
  }
});

test("C-d0e10ae5 L4 get and listForRun name the bad field", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);

    const cases: Array<{ call: () => Promise<unknown>; field: string }> = [
      { call: () => journal.listForRun(a, "r_1", { limit: 0 }), field: "limit" },
      { call: () => journal.listForRun(a, "r_1", { limit: 202 }), field: "limit" },
      {
        call: () => journal.listForRun(a, "r_1", { afterCreatedAt: U0, limit: 10 }),
        field: "page",
      },
      {
        call: () =>
          journal.listForRun(a, "r_1", {
            afterCreatedAt: "2026-12-01T10:00:00Z",
            afterCallId: ID1,
            limit: 10,
          }),
        field: "afterCreatedAt",
      },
      {
        call: () =>
          journal.listForRun(a, "r_1", {
            afterCreatedAt: U0,
            afterCallId: "bad",
            limit: 10,
          }),
        field: "afterCallId",
      },
      { call: () => journal.listForRun(a, "bad id", { limit: 10 }), field: "runId" },
      { call: () => journal.get(a, "bad"), field: "callId" },
    ];

    for (const { call, field } of cases) {
      await assert.rejects(
        call(),
        journalError("JOURNAL_INVALID", { field }),
        `the refusal names ${field}`,
      );
    }
  } finally {
    await db.close();
  }
});

test("C-d0e10ae5 L5 get reads a stored call or null", async () => {
  const { db, a } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await seedReadRows(journal, a);

    await assert.doesNotReject(async () => {
      const record = await journal.get(a, "r_1:alpha:0:0:1:0");
      assert.ok(record !== null, "the stored call is returned");
      assert.equal(record.state, "received");
      assert.equal(record.callId, "r_1:alpha:0:0:1:0");

      assert.equal(await journal.get(a, "r_1:nope:0:0:1:0"), null);
    });
  } finally {
    await db.close();
  }
});

test("C-4f954e5c X3 every method reports an unavailable database with a reason", async () => {
  const ctx: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };

  const cases: Array<{ error: unknown; reason: string }> = [
    { error: new Error("no code"), reason: "unknown" },
    { error: Object.assign(new Error("terminated"), { code: "57P01" }), reason: "57P01" },
    {
      error: Object.assign(new Error("refused"), { code: "ECONNREFUSED" }),
      reason: "unknown",
    },
  ];

  for (const { error, reason } of cases) {
    const journal = buildJournal({ connect: () => Promise.reject(error) });

    const calls: Array<() => Promise<unknown>> = [
      () => journal.begin(ctx, beginInput()),
      () => journal.complete(ctx, endInput()),
      () =>
        journal.fail(ctx, {
          callId: ID1,
          errorCode: "X",
          decisionId: null,
          at: T1,
        }),
      () => journal.get(ctx, ID1),
      () => journal.listForRun(ctx, "r_1", { limit: 10 }),
    ];

    for (const call of calls) {
      await assert.rejects(
        call(),
        journalError("JOURNAL_UNAVAILABLE", { reason }),
        `the unavailable reason is ${reason}`,
      );
    }
  }
});

test("C-4f954e5c X4 get keeps an invalid tenant context a TenancyError", async () => {
  const bad = { tenantId: "bad id", reviewProfile: "solo" } as TenantContext;
  const journal = buildJournal({ connect: () => Promise.reject(new Error("connect must not run")) });

  await assert.rejects(
    journal.get(bad, ID1),
    (error: unknown) => {
      assert.ok(error instanceof TenancyError, "the error is a TenancyError");
      assert.ok(!(error instanceof JournalError), "the error is not a JournalError");
      return true;
    },
  );
});

test("C-4f954e5c X5 one tenant's call is invisible to another", async () => {
  const { db, a, b } = await seeded();
  try {
    const journal = buildJournal(db.appPool);
    await journal.begin(a, beginInput());

    await assert.doesNotReject(async () => {
      assert.equal(await journal.get(b, ID1), null);
    });

    await assert.rejects(
      journal.complete(b, endInput()),
      journalError("JOURNAL_NOT_FOUND", { callId: ID1 }),
    );

    await assert.doesNotReject(async () => {
      const result = await journal.begin(b, beginInput({ runId: "r_9" }));
      assert.equal(result.action, "call");
    });

    assert.equal(await countRows(db, a), 1, "tenant A holds one row");
    assert.equal(await countRows(db, b), 1, "tenant B holds its own row");
  } finally {
    await db.close();
  }
});
