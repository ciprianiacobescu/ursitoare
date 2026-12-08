import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { fixedClock } from "../core/index.ts";
import { ensurePartitions } from "../db/index.ts";
import {
  checkTenancyCatalog,
  withTenantTx,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { withTestDatabase, type TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const D = "d".repeat(64);
const F = "f".repeat(64);
const T0 = "2026-12-01T10:00:00Z";
const U0 = "2026-12-01T10:00:00.000000Z";

const STATES = ["sent", "received", "reissued", "superseded", "failed"] as const;

const ALLOWED = new Set([
  "sent>received",
  "sent>reissued",
  "sent>failed",
  "reissued>received",
  "reissued>reissued",
  "reissued>failed",
  "received>superseded",
  "failed>sent",
]);

const RUN_INSERT = `INSERT INTO ursitoare.run
    (tenant_id, run_id, lineage_id, parent_run_id, flow_id, flow_hash, owner_team, mode, trigger,
     state, principal_user_id, principal_kind, actor_chain, input_ref, mocks_ref, output_ref, error,
     terminal_node, run_day, created_at, started_at, ended_at)
  VALUES ($1, $2, $3, NULL, 'rf-1-core', $4, 'finance', 'live', 'test', 'queued', 'u_alice', 'human',
          '{}'::text[], NULL, NULL, NULL, NULL, NULL, '2026-12-01'::date, $5, NULL, NULL)`;

const CALL_INSERT = `INSERT INTO ursitoare.llm_call
    (tenant_id, call_id, created_at, run_id, lineage_id, node_id, effect_seq, turn, attempt,
     generation, state, request_digest, model_alias, provider_id, snapshot_resolved, taint, currency,
     error_code, updated_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16::text[], $17, $18, $19)`;

const CALL_INSERT_NO_TAINT = `INSERT INTO ursitoare.llm_call
    (tenant_id, call_id, created_at, run_id, lineage_id, node_id, effect_seq, turn, attempt,
     generation, state, request_digest, model_alias, provider_id, snapshot_resolved, currency,
     error_code, updated_at)
  VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`;

interface CallRow {
  tenantId?: string;
  callId?: string;
  createdAt?: string;
  runId?: string;
  lineageId?: string;
  nodeId?: string;
  effectSeq?: number;
  turn?: number;
  attempt?: number;
  generation?: number;
  state?: string;
  requestDigest?: string;
  modelAlias?: string;
  providerId?: string;
  snapshotResolved?: string;
  taint?: readonly string[];
  currency?: string | null;
  errorCode?: string | null;
  updatedAt?: string;
}

interface DefaultsRow extends QueryResultRow {
  attempts: unknown;
  reissue_count: number;
  duplicate_of: string | null;
  taint: string[];
}

function callValues(ctx: TenantContext, row: CallRow): unknown[] {
  const createdAt = row.createdAt ?? T0;
  return [
    row.tenantId ?? ctx.tenantId,
    row.callId ?? "r_1:extract:0:0:1:0",
    createdAt,
    row.runId ?? "r_1",
    row.lineageId ?? "r_1",
    row.nodeId ?? "extract",
    row.effectSeq ?? 0,
    row.turn ?? 0,
    row.attempt ?? 1,
    row.generation ?? 0,
    row.state ?? "sent",
    row.requestDigest ?? D,
    row.modelAlias ?? "haiku-fast",
    row.providerId ?? "claude",
    row.snapshotResolved ?? "fake-haiku-2026-12-01",
    row.taint ?? ["extracted"],
    row.currency ?? null,
    row.errorCode ?? null,
    row.updatedAt ?? createdAt,
  ];
}

async function insertRun(
  pool: TenantPool,
  ctx: TenantContext,
  runId: string,
  createdAt = "2026-12-01T09:00:00Z",
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(RUN_INSERT, [ctx.tenantId, runId, runId, FLOW_HASH, createdAt]);
  });
}

async function insertCall(
  pool: TenantPool,
  ctx: TenantContext,
  row: CallRow = {},
): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(CALL_INSERT, callValues(ctx, row));
    return result.rowCount ?? 0;
  });
}

async function insertCallWithoutTaint(
  pool: TenantPool,
  ctx: TenantContext,
  row: CallRow = {},
): Promise<number> {
  const values = callValues(ctx, row);
  const withoutTaint = values.filter((_value, index) => index !== 15);
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(CALL_INSERT_NO_TAINT, withoutTaint);
    return result.rowCount ?? 0;
  });
}

async function appExec(
  pool: TenantPool,
  ctx: TenantContext,
  sql: string,
  values: unknown[] = [],
): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(sql, values);
    return result.rowCount ?? 0;
  });
}

async function countCalls(pool: TenantPool, ctx: TenantContext): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.llm_call",
    );
    return rows[0]?.n ?? -1;
  });
}

async function readDefaults(
  pool: TenantPool,
  ctx: TenantContext,
  callId: string,
): Promise<DefaultsRow | undefined> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<DefaultsRow>(
      `SELECT attempts, reissue_count, duplicate_of, taint FROM ursitoare.llm_call
        WHERE call_id = $1`,
      [callId],
    );
    return rows[0];
  });
}

async function partitionOf(
  pool: TenantPool,
  ctx: TenantContext,
  callId: string,
): Promise<string | undefined> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<{ partition: string }>(
      "SELECT tableoid::regclass::text AS partition FROM ursitoare.llm_call WHERE call_id = $1",
      [callId],
    );
    return rows[0]?.partition;
  });
}

async function assertMigrated(db: TestDatabase): Promise<void> {
  const ledger = await db.ownerPool.query<{ version: number; name: string }>(
    "SELECT version, name FROM ursitoare.schema_migration WHERE version = 660",
  );
  const entry = ledger.rows[0];
  assert.ok(entry !== undefined, "the ledger holds version 660");
  assert.equal(entry.version, 660);
  assert.equal(entry.name, "llm_call");

  const found = await db.ownerPool.query<{ found: string | null }>(
    "SELECT to_regclass('ursitoare.llm_call')::text AS found",
  );
  assert.equal(found.rows[0]?.found, "ursitoare.llm_call", "llm_call exists");
}

test("C-39e178fc migration 0660 stores calls constrains them and keeps identity", async () => {
  const db = await withTestDatabase();
  try {
    await assertMigrated(db);

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const columns = await db.ownerPool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'llm_call'`,
    );
    assert.equal(columns.rows[0]?.n, 31, "llm_call holds 31 columns");

    const comment = await db.ownerPool.query<{ comment: string | null }>(
      "SELECT obj_description('ursitoare.llm_call'::regclass, 'pg_class') AS comment",
    );
    assert.equal(comment.rows[0]?.comment, "partition: month");

    const indexes = await db.ownerPool.query<{ indexname: string }>(
      `SELECT indexname FROM pg_indexes
        WHERE schemaname = 'ursitoare' AND tablename = 'llm_call'
        ORDER BY indexname`,
    );
    assert.deepEqual(
      indexes.rows.map((row) => row.indexname),
      ["llm_call_family_idx", "llm_call_pkey", "llm_call_run_idx"],
    );

    const { a, b } = await seedTwoTenants(db);
    await insertRun(db.appPool, a, "r_1");
    await insertRun(db.appPool, a, "r_2");
    await insertRun(db.appPool, b, "r_9");

    // M2
    assert.equal(await insertCall(db.appPool, a, { callId: "r_1:extract:0:0:1:0" }), 1);
    const defaults = await readDefaults(db.appPool, a, "r_1:extract:0:0:1:0");
    assert.ok(defaults !== undefined, "the inserted call is readable");
    assert.deepEqual(defaults.attempts, []);
    assert.equal(defaults.reissue_count, 0);
    assert.equal(defaults.duplicate_of, null);
    assert.deepEqual(defaults.taint, ["extracted"]);

    // M3
    const refused: Array<{ row: CallRow; constraint: string }> = [
      {
        row: { callId: "r_1:m3-state:0:0:1:0", state: "weird" },
        constraint: "llm_call_state_check",
      },
      {
        row: { callId: "r_1:m3-digest:0:0:1:0", requestDigest: "zz" },
        constraint: "llm_call_request_digest_check",
      },
      {
        row: { callId: "r_1:m3-taint1:0:0:1:0", taint: ["untrusted"] },
        constraint: "llm_call_taint_check",
      },
      {
        row: { callId: "r_1:m3-taint2:0:0:1:0", taint: [] },
        constraint: "llm_call_taint_check",
      },
      {
        row: { callId: "r_1:m3-attempt:0:0:1:0", attempt: 0 },
        constraint: "llm_call_attempt_check",
      },
      {
        row: { callId: "r_1:m3-effect:0:0:1:0", effectSeq: -1 },
        constraint: "llm_call_effect_seq_check",
      },
      {
        row: { callId: "r_1:m3-currency:0:0:1:0", currency: "usd" },
        constraint: "llm_call_currency_check",
      },
      {
        row: { callId: "r_1:m3-error:0:0:1:0", errorCode: "bad" },
        constraint: "llm_call_error_code_check",
      },
    ];
    for (const { row, constraint } of refused) {
      await assert.rejects(insertCall(db.appPool, a, row), { code: "23514", constraint });
    }
    await assert.rejects(
      insertCallWithoutTaint(db.appPool, a, { callId: "r_1:m3-notaint:0:0:1:0" }),
      { code: "23502", column: "taint" },
    );

    // M4
    await assert.rejects(
      insertCall(db.appPool, a, { callId: "r_1:m4-unknown:0:0:1:0", runId: "r_404" }),
      { code: "23503", constraint: "llm_call_tenant_id_run_id_fkey" },
    );
    await assert.rejects(
      insertCall(db.appPool, a, { callId: "r_1:m4-foreign:0:0:1:0", runId: "r_9" }),
      { code: "23503", constraint: "llm_call_tenant_id_run_id_fkey" },
    );

    // M5
    await assert.rejects(
      insertCall(db.appPool, a, {
        callId: "r_1:m5-tenant:0:0:1:0",
        tenantId: "tenant_b",
      }),
      { code: "42501" },
    );
    await assert.rejects(insertCall(db.appPool, a, { callId: "r_1:extract:0:0:1:0" }), {
      code: "23505",
    });
    assert.equal(
      await insertCall(db.appPool, b, {
        callId: "r_9:summarize:0:0:1:0",
        runId: "r_9",
        lineageId: "r_9",
        nodeId: "summarize",
      }),
      1,
    );
    assert.equal(await countCalls(db.appPool, a), 1);
    assert.equal(await countCalls(db.appPool, b), 1);

    // M6
    const identityUpdates = [
      "UPDATE ursitoare.llm_call SET call_id = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET run_id = 'r_2' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET lineage_id = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET node_id = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET attempt = 2 WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET generation = 1 WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET taint = ARRAY['extracted','untrusted']::text[] WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET supersedes = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET model_alias = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET created_at = '2027-01-01T00:00:00Z' WHERE call_id = 'r_1:extract:0:0:1:0'",
      "UPDATE ursitoare.llm_call SET duplicate_of = 'x' WHERE call_id = 'r_1:extract:0:0:1:0'",
    ];
    for (const sql of identityUpdates) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" }, sql);
    }
    await assert.rejects(
      appExec(db.appPool, a, "DELETE FROM ursitoare.llm_call"),
      { code: "42501" },
    );

    // M7
    assert.equal(
      await appExec(
        db.appPool,
        a,
        `UPDATE ursitoare.llm_call
            SET state = 'received', response_digest = $1, input_tokens = 11, output_tokens = 18,
                cost_micros = 303, currency = 'USD', attempts = $2::jsonb, reissue_count = 0,
                decision_id = 'dec_1', error_code = NULL, updated_at = $3
          WHERE call_id = 'r_1:extract:0:0:1:0'`,
        [
          F,
          JSON.stringify([
            {
              issuedAt: U0,
              requestDigest: D,
              responseDigest: F,
              inputTokens: 11,
              outputTokens: 18,
              costMicros: 303,
              outcome: "received",
            },
          ]),
          "2026-12-01T10:00:02.500000Z",
        ],
      ),
      1,
      "the allowed state columns update one row",
    );
    const updated = await withTenantTx(db.appPool, a, async (tx) => {
      const { rows } = await tx.query<{ state: string }>(
        "SELECT state FROM ursitoare.llm_call WHERE call_id = 'r_1:extract:0:0:1:0'",
      );
      return rows[0];
    });
    assert.equal(updated?.state, "received");
  } finally {
    await db.close();
  }
});

test("C-25dbe244 the trigger refuses seventeen of the twenty-five pairs and partitions carry it", async () => {
  const db = await withTestDatabase();
  try {
    await assertMigrated(db);

    const { a } = await seedTwoTenants(db);
    await insertRun(db.appPool, a, "r_1");

    // T1
    const succeeded: string[] = [];
    const refused: string[] = [];
    for (const from of STATES) {
      for (const to of STATES) {
        const pair = `${from}>${to}`;
        const callId = `r_1:t1-${from}-${to}:0:0:1:0`;
        await insertCall(db.appPool, a, {
          callId,
          nodeId: `t1_${from}_${to}`,
          state: from,
        });
        const update = appExec(
          db.appPool,
          a,
          "UPDATE ursitoare.llm_call SET state = $1 WHERE call_id = $2",
          [to, callId],
        );
        if (ALLOWED.has(pair)) {
          assert.equal(await update, 1, `${pair} is allowed`);
          succeeded.push(pair);
        } else {
          await assert.rejects(update, { code: "U6601" }, `${pair} is refused`);
          refused.push(pair);
        }
      }
    }
    assert.equal(succeeded.length, 8, "eight transitions succeed");
    assert.equal(refused.length, 17, "seventeen transitions are refused");
    assert.deepEqual(
      [...succeeded].sort(),
      [
        "failed>sent",
        "received>superseded",
        "reissued>failed",
        "reissued>received",
        "reissued>reissued",
        "sent>failed",
        "sent>received",
        "sent>reissued",
      ],
    );

    // T2
    const clock = fixedClock("2031-03-10T00:00:00Z");
    const first = await ensurePartitions(db.ownerPool, clock);
    const monthNames = first.created.filter((name) =>
      name.startsWith("ursitoare.llm_call_p"),
    );
    assert.deepEqual(monthNames, [
      "ursitoare.llm_call_p203102",
      "ursitoare.llm_call_p203103",
      "ursitoare.llm_call_p203104",
      "ursitoare.llm_call_p203105",
      "ursitoare.llm_call_p203106",
    ]);
    const second = await ensurePartitions(db.ownerPool, clock);
    assert.deepEqual(second.created, []);

    // T3
    assert.equal(
      await insertCall(db.appPool, a, {
        callId: "r_1:old:0:0:1:0",
        nodeId: "old",
        createdAt: "2020-01-15T10:00:00Z",
      }),
      1,
    );
    assert.equal(
      await insertCall(db.appPool, a, {
        callId: "r_1:future:0:0:1:0",
        nodeId: "future",
        createdAt: "2031-03-12T10:00:00Z",
      }),
      1,
    );
    assert.equal(
      await partitionOf(db.appPool, a, "r_1:old:0:0:1:0"),
      "ursitoare.llm_call_default",
    );
    assert.equal(
      await partitionOf(db.appPool, a, "r_1:future:0:0:1:0"),
      "ursitoare.llm_call_p203103",
    );

    // T4
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_call SET state = 'received' WHERE call_id = 'r_1:future:0:0:1:0'",
      ),
      1,
    );
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_call SET state = 'sent' WHERE call_id = 'r_1:future:0:0:1:0'",
      ),
      { code: "U6601" },
    );
  } finally {
    await db.close();
  }
});
