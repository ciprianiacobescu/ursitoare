import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { fixedClock } from "../core/index.ts";
import {
  checkTenancyCatalog,
  withTenantTx,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { seedMockRunFlows } from "../../test/support/mock-run-seed.ts";

const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const NOW = "2026-12-01T10:00:00.000000Z";
const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";

interface ConfirmOver {
  tenantId?: string;
  flowId?: string;
  kind?: string;
  ref?: string;
  heldVersion?: number;
  diffHash?: string | null;
  heldBy?: string;
  heldAt?: string;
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

async function appRows<T extends QueryResultRow>(
  pool: TenantPool,
  ctx: TenantContext,
  sql: string,
  values: unknown[] = [],
): Promise<T[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<T>(sql, values);
    return rows;
  });
}

async function insertConfirmation(
  pool: TenantPool,
  ctx: TenantContext,
  over: ConfirmOver = {},
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.llm_flow_confirmation
       (tenant_id, flow_id, kind, ref, held_version, diff_hash, held_by, held_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      over.tenantId ?? ctx.tenantId,
      over.flowId ?? "rf-1-core",
      over.kind ?? "model_alias",
      over.ref ?? "haiku-fast",
      over.heldVersion ?? 1,
      over.diffHash === undefined ? D12 : over.diffHash,
      over.heldBy ?? "u_alice",
      over.heldAt ?? NOW,
    ],
  );
}

test("C-2d1ef7b5 Migration 0675 stores one held version per flow and ref, written once and deleted", async () => {
  const db = await withTestDatabase();
  try {
    // M1
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 675",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 675");
    assert.equal(entry.name, "llm_confirmation");

    const found = await db.ownerPool.query<{ found: string | null }>(
      "SELECT to_regclass('ursitoare.llm_flow_confirmation')::text AS found",
    );
    assert.equal(found.rows[0]?.found, "ursitoare.llm_flow_confirmation");

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const { a, b } = await seedTwoTenants(db);
    await seedMockRunFlows(db, a, CLOCK);

    // M2
    assert.equal(await insertConfirmation(db.appPool, a), 1);
    assert.equal(
      await insertConfirmation(db.appPool, a, {
        kind: "profile",
        ref: "default@production",
        diffHash: null,
      }),
      1,
    );
    const rows = await appRows<{
      flow_id: string;
      kind: string;
      ref: string;
      held_version: number;
      diff_hash: string | null;
      held_by: string;
    }>(
      db.appPool,
      a,
      `SELECT flow_id, kind, ref, held_version, diff_hash, held_by
         FROM ursitoare.llm_flow_confirmation
        ORDER BY flow_id, kind, ref`,
    );
    assert.deepEqual(rows, [
      {
        flow_id: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        held_version: 1,
        diff_hash: D12,
        held_by: "u_alice",
      },
      {
        flow_id: "rf-1-core",
        kind: "profile",
        ref: "default@production",
        held_version: 1,
        diff_hash: null,
        held_by: "u_alice",
      },
    ]);

    // M3
    await assert.rejects(insertConfirmation(db.appPool, a, { heldVersion: 2 }), {
      code: "23505",
      constraint: "llm_flow_confirmation_pkey",
    });

    // M4
    const refusedChecks: ConfirmOver[] = [
      { kind: "alias", ref: "bad-kind" },
      { ref: "" },
      { ref: "r".repeat(101) },
      { ref: "bad-version", heldVersion: 0 },
      { ref: "bad-hash", diffHash: "adh1_AB" },
    ];
    for (const over of refusedChecks) {
      await assert.rejects(insertConfirmation(db.appPool, a, over), { code: "23514" });
    }
    assert.equal(await insertConfirmation(db.appPool, a, { ref: "r".repeat(100) }), 1);

    // M5
    await assert.rejects(insertConfirmation(db.appPool, a, { flowId: "nope" }), {
      code: "23503",
      constraint: "llm_flow_confirmation_tenant_id_flow_id_fkey",
    });
    await assert.rejects(insertConfirmation(db.appPool, b, { flowId: "rf-1-core" }), {
      code: "23503",
      constraint: "llm_flow_confirmation_tenant_id_flow_id_fkey",
    });

    // M6
    for (const sql of [
      "UPDATE ursitoare.llm_flow_confirmation SET held_version = 2",
      "UPDATE ursitoare.llm_flow_confirmation SET held_by = 'u_dave'",
    ]) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" });
    }
    await assert.rejects(insertConfirmation(db.appPool, a, { tenantId: b.tenantId, ref: "cross" }), {
      code: "42501",
    });
    await assert.rejects(appExec(db.appPool, a, "TRUNCATE ursitoare.llm_flow_confirmation"), {
      code: "42501",
    });

    assert.equal(
      await appExec(
        db.appPool,
        b,
        "DELETE FROM ursitoare.llm_flow_confirmation WHERE kind = 'profile'",
      ),
      0,
    );
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "DELETE FROM ursitoare.llm_flow_confirmation WHERE kind = 'profile'",
      ),
      1,
    );
  } finally {
    await db.close();
  }
});
