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

const NOW = "2026-12-01T09:00:00.000Z";

interface ModelVersionOver {
  tenantId?: string;
  alias?: string;
  version?: number;
  providerId?: string;
  model?: string;
  snapshot?: string;
  input?: number;
  output?: number;
  currency?: string;
  retireOn?: string | null;
  createdBy?: string;
  createdAt?: string;
}

interface ProfileVersionOver {
  tenantId?: string;
  name?: string;
  version?: number;
  modelAlias?: string;
  params?: Record<string, unknown>;
  schemaRetries?: number;
  onJournalMismatch?: string;
  notes?: string | null;
  createdBy?: string;
  createdAt?: string;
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

async function insertProvider(
  pool: TenantPool,
  ctx: TenantContext,
  id = "claude",
  region = "eu",
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.llm_provider
       (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at)
     VALUES ($1, $2, 'anthropic', 'https://api.anthropic.com', $3, 'u_carol', $4)`,
    [ctx.tenantId, id, region, NOW],
  );
}

async function insertModelVersion(
  pool: TenantPool,
  ctx: TenantContext,
  over: ModelVersionOver = {},
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.model_alias_version
       (tenant_id, alias_name, version, llm_provider_id, model, snapshot,
        input_micros_per_mtok, output_micros_per_mtok, currency, retire_on, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [
      over.tenantId ?? ctx.tenantId,
      over.alias ?? "haiku-fast",
      over.version ?? 1,
      over.providerId ?? "claude",
      over.model ?? "claude-haiku",
      over.snapshot ?? "haiku-2026-12-01",
      over.input ?? 1000000,
      over.output ?? 5000000,
      over.currency ?? "USD",
      over.retireOn ?? null,
      over.createdBy ?? "u_carol",
      over.createdAt ?? NOW,
    ],
  );
}

async function insertHead(
  pool: TenantPool,
  ctx: TenantContext,
  tenantId = ctx.tenantId,
  alias = "haiku-fast",
  version = 1,
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.model_alias
       (tenant_id, alias_name, current_version, updated_by, updated_at)
     VALUES ($1, $2, $3, 'u_carol', $4)`,
    [tenantId, alias, version, NOW],
  );
}

async function insertProfileVersionDefaults(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.node_profile_version
       (tenant_id, profile_name, version, model_alias, created_by, created_at)
     VALUES ($1, 'default', 1, 'haiku-fast', 'u_carol', $2)`,
    [ctx.tenantId, NOW],
  );
}

async function insertProfileVersion(
  pool: TenantPool,
  ctx: TenantContext,
  over: ProfileVersionOver = {},
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.node_profile_version
       (tenant_id, profile_name, version, model_alias, params, schema_retries,
        on_journal_mismatch, notes, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, $9, $10)`,
    [
      over.tenantId ?? ctx.tenantId,
      over.name ?? "default",
      over.version ?? 1,
      over.modelAlias ?? "haiku-fast",
      JSON.stringify(over.params ?? {}),
      over.schemaRetries ?? 2,
      over.onJournalMismatch ?? "fail",
      over.notes ?? null,
      over.createdBy ?? "u_carol",
      over.createdAt ?? NOW,
    ],
  );
}

async function insertProfileAlias(
  pool: TenantPool,
  ctx: TenantContext,
  aliasName: string,
): Promise<number> {
  return appExec(
    pool,
    ctx,
    `INSERT INTO ursitoare.node_profile_alias
       (tenant_id, profile_name, alias_name, version, updated_by, updated_at)
     VALUES ($1, 'default', $2, 1, 'u_carol', $3)`,
    [ctx.tenantId, aliasName, NOW],
  );
}

async function countAs(pool: TenantPool, ctx: TenantContext, table: string): Promise<number> {
  const rows = await appRows<{ n: number }>(
    pool,
    ctx,
    `SELECT count(*)::int AS n FROM ursitoare.${table}`,
  );
  const row = rows[0];
  assert.ok(row !== undefined, "the count query returns one row");
  return row.n;
}

test("C-0e9d2859 Migration 0670 stores aliases, profiles and pins and constrains them", async () => {
  const db = await withTestDatabase();
  try {
    // M1
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 670",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 670");
    assert.equal(entry.name, "model_profiles");

    for (const table of [
      "model_alias_version",
      "model_alias",
      "node_profile_version",
      "node_profile_alias",
    ]) {
      const found = await db.ownerPool.query<{ found: string | null }>(
        "SELECT to_regclass($1)::text AS found",
        [`ursitoare.${table}`],
      );
      assert.ok(found.rows[0]?.found, `${table} exists`);
    }

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const columns = await db.ownerPool.query<{ table_name: string; n: number }>(
      `SELECT table_name, count(*)::int AS n
         FROM information_schema.columns
        WHERE table_schema = 'ursitoare'
          AND table_name IN ('model_alias_version', 'model_alias', 'node_profile_version', 'node_profile_alias')
        GROUP BY table_name`,
    );
    const columnCounts = new Map(columns.rows.map((row) => [row.table_name, row.n]));
    assert.equal(columnCounts.get("model_alias"), 5, "model_alias holds five columns");
    assert.equal(columnCounts.get("model_alias_version"), 12, "model_alias_version holds twelve columns");
    assert.equal(columnCounts.get("node_profile_alias"), 6, "node_profile_alias holds six columns");
    assert.equal(columnCounts.get("node_profile_version"), 10, "node_profile_version holds ten columns");

    const region = await db.ownerPool.query<{ n: number }>(
      `SELECT count(*)::int AS n
         FROM information_schema.columns
        WHERE table_schema = 'ursitoare'
          AND table_name = 'model_alias_version'
          AND column_name = 'region'`,
    );
    assert.equal(region.rows[0]?.n, 0, "model_alias_version carries no region column");

    const pins = await db.ownerPool.query<{
      data_type: string;
      is_nullable: string;
      column_default: string | null;
    }>(
      `SELECT data_type, is_nullable, column_default
         FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'run' AND column_name = 'pins'`,
    );
    assert.deepEqual(pins.rows[0], {
      data_type: "jsonb",
      is_nullable: "NO",
      column_default: "'{}'::jsonb",
    });

    const { a, b } = await seedTwoTenants(db);

    // M2
    assert.equal(await insertProvider(db.appPool, a), 1);
    assert.equal(await insertModelVersion(db.appPool, a), 1);
    assert.equal(await insertHead(db.appPool, a), 1);
    assert.equal(await insertProfileVersionDefaults(db.appPool, a), 1);
    assert.equal(await insertProfileAlias(db.appPool, a, "production"), 1);

    const defaults = await appRows<{
      params: Record<string, unknown>;
      schema_retries: number;
      on_journal_mismatch: string;
      notes: string | null;
    }>(
      db.appPool,
      a,
      `SELECT params, schema_retries, on_journal_mismatch, notes
         FROM ursitoare.node_profile_version
        WHERE tenant_id = $1 AND profile_name = 'default' AND version = 1`,
      [a.tenantId],
    );
    assert.deepEqual(defaults[0], {
      params: {},
      schema_retries: 2,
      on_journal_mismatch: "fail",
      notes: null,
    });

    // M3
    const refusedChecks: Array<{ run: () => Promise<number>; constraint: string }> = [
      {
        run: () => insertModelVersion(db.appPool, a, { alias: "Bad" }),
        constraint: "model_alias_version_alias_name_check",
      },
      {
        run: () => insertModelVersion(db.appPool, a, { alias: "mv-version", version: 0 }),
        constraint: "model_alias_version_version_check",
      },
      {
        run: () =>
          insertModelVersion(db.appPool, a, { alias: "mv-snapshot", snapshot: "s".repeat(129) }),
        constraint: "model_alias_version_snapshot_check",
      },
      {
        run: () => insertModelVersion(db.appPool, a, { alias: "mv-input", input: -1 }),
        constraint: "model_alias_version_input_micros_per_mtok_check",
      },
      {
        run: () => insertModelVersion(db.appPool, a, { alias: "mv-currency", currency: "usd" }),
        constraint: "model_alias_version_currency_check",
      },
      {
        run: () => insertProfileVersion(db.appPool, a, { name: "Bad", version: 1 }),
        constraint: "node_profile_version_profile_name_check",
      },
      {
        run: () => insertProfileVersion(db.appPool, a, { version: 2, schemaRetries: 6 }),
        constraint: "node_profile_version_schema_retries_check",
      },
      {
        run: () => insertProfileVersion(db.appPool, a, { version: 2, notes: "n".repeat(2001) }),
        constraint: "node_profile_version_notes_check",
      },
      {
        run: () => insertProfileAlias(db.appPool, a, "p" + "q".repeat(32)),
        constraint: "node_profile_alias_alias_name_check",
      },
    ];
    for (const { run, constraint } of refusedChecks) {
      await assert.rejects(run(), { code: "23514", constraint });
    }

    // M4
    await assert.rejects(
      insertModelVersion(db.appPool, a, { version: 2, providerId: "nope" }),
      { code: "23503", constraint: "model_alias_version_tenant_id_llm_provider_id_fkey" },
    );
    await assert.rejects(insertModelVersion(db.appPool, a), {
      code: "23505",
      constraint: "model_alias_version_pkey",
    });
    await assert.rejects(insertProfileVersionDefaults(db.appPool, a), {
      code: "23505",
      constraint: "node_profile_version_pkey",
    });
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.model_alias SET current_version = 2 WHERE alias_name = 'haiku-fast'",
      ),
      { code: "23503", constraint: "model_alias_tenant_id_alias_name_current_version_fkey" },
    );
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.node_profile_alias SET version = 2 WHERE profile_name = 'default' AND alias_name = 'production'",
      ),
      { code: "23503", constraint: "node_profile_alias_tenant_id_profile_name_version_fkey" },
    );

    // M5
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.model_alias SET current_version = 1, updated_by = 'u_dave', updated_at = $1",
        [NOW],
      ),
      1,
    );
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.node_profile_alias SET version = 1, updated_by = 'u_dave', updated_at = $1",
        [NOW],
      ),
      1,
    );

    const refusedWrites = [
      "UPDATE ursitoare.model_alias_version SET model = 'x'",
      "UPDATE ursitoare.node_profile_version SET notes = 'x'",
      "DELETE FROM ursitoare.model_alias_version",
      "DELETE FROM ursitoare.model_alias",
      "DELETE FROM ursitoare.node_profile_version",
      "DELETE FROM ursitoare.node_profile_alias",
      "UPDATE ursitoare.model_alias SET alias_name = 'other'",
      "UPDATE ursitoare.node_profile_alias SET profile_name = 'other'",
      "UPDATE ursitoare.run SET pins = '{}'",
    ];
    for (const sql of refusedWrites) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" });
    }

    // M6
    await assert.rejects(insertModelVersion(db.appPool, a, { tenantId: b.tenantId }), {
      code: "42501",
    });
    const tables = [
      "model_alias_version",
      "model_alias",
      "node_profile_version",
      "node_profile_alias",
    ];
    const countsA: number[] = [];
    const countsB: number[] = [];
    for (const table of tables) {
      countsA.push(await countAs(db.appPool, a, table));
      countsB.push(await countAs(db.appPool, b, table));
    }
    assert.deepEqual(countsA, [1, 1, 1, 1]);
    assert.deepEqual(countsB, [0, 0, 0, 0]);
  } finally {
    await db.close();
  }
});
