import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import {
  checkTenancyCatalog,
  withTenantTx,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

const NOW = "2026-12-01T10:00:00Z";
const G1 = "alias_grant_000000000001";
const G2 = "alias_grant_000000000002";

interface GrantOver {
  tenantId?: string;
  id?: string;
  kind?: string;
  ref?: string;
  alias?: string;
  state?: string;
  revokedAt?: string | null;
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

async function insertProvider(pool: TenantPool, ctx: TenantContext, region: string): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.llm_provider
       (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at)
     VALUES ($1, 'claude', 'anthropic', 'https://api.anthropic.com', $2, 'u_carol', $3)`,
    [ctx.tenantId, region, NOW],
  );
}

async function insertAlias(pool: TenantPool, ctx: TenantContext): Promise<number> {
  const version = await appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.model_alias_version
       (tenant_id, alias_name, version, llm_provider_id, model, snapshot,
        input_micros_per_mtok, output_micros_per_mtok, currency, created_by, created_at)
     VALUES ($1, 'haiku-fast', 1, 'claude', 'claude-haiku', 'haiku-2026-12-01',
             1000000, 5000000, 'USD', 'u_alice', $2)`,
    [ctx.tenantId, NOW],
  );
  const head = await appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.model_alias
       (tenant_id, alias_name, current_version, updated_by, updated_at)
     VALUES ($1, 'haiku-fast', 1, 'u_alice', $2)`,
    [ctx.tenantId, NOW],
  );
  return version + head;
}

async function insertGrant(
  pool: TenantPool,
  ctx: TenantContext,
  over: GrantOver = {},
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.llm_alias_grant
       (tenant_id, grant_id, subject_kind, subject_ref, alias_name, state,
        created_by, created_at, revoked_at)
     VALUES ($1, $2, $3, $4, $5, $6, 'u_carol', $7, $8)`,
    [
      over.tenantId ?? ctx.tenantId,
      over.id ?? G1,
      over.kind ?? "role",
      over.ref ?? "author",
      over.alias ?? "haiku-fast",
      over.state ?? "active",
      NOW,
      over.revokedAt ?? null,
    ],
  );
}

async function countGrants(pool: TenantPool, ctx: TenantContext): Promise<number> {
  const rows = await appRows<{ n: number }>(
    pool,
    ctx,
    "SELECT count(*)::int AS n FROM ursitoare.llm_alias_grant",
  );
  const row = rows[0];
  assert.ok(row !== undefined, "the count query returns one row");
  return row.n;
}

test("C-f3e17c00 Migration 0676 stores alias grants and constrains them", async () => {
  const db = await withTestDatabase();
  try {
    // M1
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 676",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 676");
    assert.equal(entry.name, "llm_alias_grant");

    const found = await db.ownerPool.query<{ found: string | null }>(
      "SELECT to_regclass('ursitoare.llm_alias_grant')::text AS found",
    );
    assert.ok(found.rows[0]?.found, "llm_alias_grant exists");

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const columns = await db.ownerPool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'llm_alias_grant'
        ORDER BY ordinal_position`,
    );
    assert.deepEqual(
      columns.rows.map((row) => row.column_name),
      [
        "tenant_id",
        "grant_id",
        "subject_kind",
        "subject_ref",
        "alias_name",
        "state",
        "created_by",
        "created_at",
        "revoked_at",
      ],
    );

    const flags = await db.ownerPool.query<{
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relrowsecurity, relforcerowsecurity FROM pg_class
        WHERE oid = 'ursitoare.llm_alias_grant'::regclass`,
    );
    assert.deepEqual(flags.rows[0], { relrowsecurity: true, relforcerowsecurity: true });

    const { a, b } = await seedTwoTenants(db);

    // M2
    assert.equal(await insertProvider(db.appPool, a, "eu"), 1);
    assert.equal(await insertAlias(db.appPool, a), 2);
    assert.equal(await insertGrant(db.appPool, a), 1);
    assert.equal(await insertGrant(db.appPool, a, { id: G2, kind: "user", ref: "u_alice" }), 1);
    const active = await appRows<{ state: string; revoked_at: string | null }>(
      db.appPool,
      a,
      `SELECT state, revoked_at FROM ursitoare.llm_alias_grant
        WHERE tenant_id = $1 AND grant_id = $2`,
      [a.tenantId, G1],
    );
    assert.deepEqual(active[0], { state: "active", revoked_at: null });

    // M3
    const refusedChecks: Array<{ run: () => Promise<number>; constraint: string }> = [
      {
        run: () => insertGrant(db.appPool, a, { id: "Alias_grant_x" }),
        constraint: "llm_alias_grant_grant_id_check",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_AB" }),
        constraint: "llm_alias_grant_grant_id_check",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_" + "a".repeat(49) }),
        constraint: "llm_alias_grant_grant_id_check",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3", kind: "group" }),
        constraint: "llm_alias_grant_subject_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3b", ref: "" }),
        constraint: "llm_alias_grant_subject_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3c", kind: "user", ref: "u".repeat(65) }),
        constraint: "llm_alias_grant_subject_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3d", ref: `a"b` }),
        constraint: "llm_alias_grant_subject_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3e", kind: "user", ref: "a/b" }),
        constraint: "llm_alias_grant_subject_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3f", state: "paused" }),
        constraint: "llm_alias_grant_state_check",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3g", state: "revoked" }),
        constraint: "llm_alias_grant_revoked_form",
      },
      {
        run: () => insertGrant(db.appPool, a, { id: "alias_grant_3h", revokedAt: NOW }),
        constraint: "llm_alias_grant_revoked_form",
      },
    ];
    for (const { run, constraint } of refusedChecks) {
      await assert.rejects(run(), { code: "23514", constraint });
    }
    assert.equal(
      await insertGrant(db.appPool, a, {
        id: "alias_grant_4",
        state: "revoked",
        revokedAt: NOW,
      }),
      1,
    );
    const revokedTime = await appRows<{ at: boolean }>(
      db.appPool,
      a,
      `SELECT revoked_at = $3::timestamptz AS at FROM ursitoare.llm_alias_grant
        WHERE tenant_id = $1 AND grant_id = $2`,
      [a.tenantId, "alias_grant_4", NOW],
    );
    assert.deepEqual(revokedTime[0], { at: true }, "the revoked row holds its time");

    // M4
    await assert.rejects(insertGrant(db.appPool, a, { id: "alias_grant_5", alias: "nope" }), {
      code: "23503",
      constraint: "llm_alias_grant_tenant_id_alias_name_fkey",
    });
    await assert.rejects(insertGrant(db.appPool, a), {
      code: "23505",
      constraint: "llm_alias_grant_pkey",
    });
    assert.equal(await insertProvider(db.appPool, b, "us"), 1);
    await assert.rejects(
      insertGrant(db.appPool, b, { id: "alias_grant_6", alias: "haiku-fast" }),
      { code: "23503", constraint: "llm_alias_grant_tenant_id_alias_name_fkey" },
    );

    // M5
    assert.equal(
      await appExec(
        db.appPool,
        a,
        `UPDATE ursitoare.llm_alias_grant
            SET state = 'revoked', revoked_at = $3
          WHERE tenant_id = $1 AND grant_id = $2`,
        [a.tenantId, G1, NOW],
      ),
      1,
    );
    for (const sql of [
      "UPDATE ursitoare.llm_alias_grant SET alias_name = 'opus-big'",
      "UPDATE ursitoare.llm_alias_grant SET subject_ref = 'other'",
      "UPDATE ursitoare.llm_alias_grant SET created_by = 'u_dave'",
      "DELETE FROM ursitoare.llm_alias_grant",
    ]) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" });
    }

    // M6
    await assert.rejects(insertGrant(db.appPool, a, { tenantId: b.tenantId, id: "alias_grant_7" }), {
      code: "42501",
    });
    assert.equal(await countGrants(db.appPool, a), 3);
    assert.equal(await countGrants(db.appPool, b), 0);
  } finally {
    await db.close();
  }
});
