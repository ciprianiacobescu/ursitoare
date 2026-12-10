import assert from "node:assert/strict";
import { test } from "node:test";

import {
  checkTenancyCatalog,
  withTenantTx,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

const NOW = "2026-12-01T10:00:00Z";

interface ProviderInsert {
  tenantId?: string;
  id?: string;
  kind?: string;
  origin?: string;
  local?: boolean;
  region?: string;
  state?: string;
  noKeyNeeded?: boolean;
  registeredBy?: string;
  registeredAt?: string;
}

async function insertProvider(
  pool: TenantPool,
  ctx: TenantContext,
  row: ProviderInsert = {},
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.llm_provider
         (tenant_id, llm_provider_id, kind, origin, local, region, state,
          no_key_needed, registered_by, registered_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        row.tenantId ?? ctx.tenantId,
        row.id ?? "okp",
        row.kind ?? "anthropic",
        row.origin ?? "https://api.anthropic.com",
        row.local ?? false,
        row.region ?? "us",
        row.state ?? "active",
        row.noKeyNeeded ?? false,
        row.registeredBy ?? "u_carol",
        row.registeredAt ?? NOW,
      ],
    );
  });
}

async function insertProviderWithDefaults(
  pool: TenantPool,
  ctx: TenantContext,
  id: string,
  kind: string,
  origin: string,
  region: string,
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.llm_provider
         (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at)
       VALUES ($1, $2, $3, $4, $5, 'u_carol', $6)`,
      [ctx.tenantId, id, kind, origin, region, NOW],
    );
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

async function countAs(pool: TenantPool, ctx: TenantContext): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.llm_provider",
    );
    const row = rows[0];
    assert.ok(row !== undefined, "the count query returns one row");
    return row.n;
  });
}

test("C-297bfcb9 migration 0630 stores providers and constrains them", async () => {
  const db = await withTestDatabase();
  try {
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 630",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 630");
    assert.equal(entry.name, "llm_provider");
    const found = await db.ownerPool.query<{ found: string | null }>(
      "SELECT to_regclass('ursitoare.llm_provider')::text AS found",
    );
    assert.ok(found.rows[0]?.found, "llm_provider exists");

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const columns = await db.ownerPool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'llm_provider'
        ORDER BY column_name`,
    );
    assert.deepEqual(
      columns.rows.map((r) => r.column_name),
      [
        "base_path",
        "kind",
        "llm_provider_id",
        "local",
        "no_key_needed",
        "origin",
        "region",
        "registered_at",
        "registered_by",
        "state",
        "tenant_id",
      ],
    );

    const { a, b } = await seedTwoTenants(db);

    // M2
    await insertProviderWithDefaults(
      db.ownerPool,
      a,
      "okp",
      "anthropic",
      "https://api.anthropic.com",
      "us",
    );
    const defaults = await withTenantTx(db.ownerPool, a, async (tx) => {
      const { rows } = await tx.query<{
        local: boolean;
        state: string;
        no_key_needed: boolean;
      }>(
        `SELECT local, state, no_key_needed FROM ursitoare.llm_provider
          WHERE tenant_id = $1 AND llm_provider_id = $2`,
        [a.tenantId, "okp"],
      );
      return rows[0];
    });
    assert.ok(defaults !== undefined, "the okp row is readable");
    assert.equal(defaults.local, false);
    assert.equal(defaults.state, "active");
    assert.equal(defaults.no_key_needed, false);

    // M3
    await assert.rejects(insertProvider(db.ownerPool, a, { id: "okp" }), {
      code: "23505",
      constraint: "llm_provider_pkey",
    });

    // M4 to M9
    const refused: Array<{ row: ProviderInsert; constraint: string }> = [
      { row: { id: "Bad" }, constraint: "llm_provider_llm_provider_id_check" },
      { row: { id: "k1", kind: "gemini" }, constraint: "llm_provider_kind_check" },
      { row: { id: "k2", origin: "https://x/y" }, constraint: "llm_provider_origin_check" },
      { row: { id: "k3", region: "EU" }, constraint: "llm_provider_region_check" },
      { row: { id: "k4", state: "gone" }, constraint: "llm_provider_state_check" },
      { row: { id: "k5", noKeyNeeded: true }, constraint: "llm_provider_check" },
    ];
    for (const { row, constraint } of refused) {
      await assert.rejects(insertProvider(db.ownerPool, a, row), {
        code: "23514",
        constraint,
      });
    }

    // M10
    await insertProvider(db.ownerPool, a, {
      id: "oll",
      kind: "ollama",
      origin: "http://ollama:11434",
      local: true,
      region: "local",
      noKeyNeeded: true,
    });

    // M11
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'okp'",
      ),
      1,
    );
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_provider SET region = 'ap' WHERE llm_provider_id = 'okp'",
      ),
      1,
    );
    for (const sql of [
      "UPDATE ursitoare.llm_provider SET origin = 'https://evil.test' WHERE llm_provider_id = 'okp'",
      "UPDATE ursitoare.llm_provider SET kind = 'ollama' WHERE llm_provider_id = 'okp'",
      "DELETE FROM ursitoare.llm_provider",
    ]) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" });
    }

    // M12
    assert.equal(
      await appExec(
        db.appPool,
        a,
        `INSERT INTO ursitoare.llm_provider
           (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at)
         VALUES ($1, 'viaapp', 'anthropic', 'https://api.anthropic.com', 'us', 'u_carol', $2)`,
        [a.tenantId, NOW],
      ),
      1,
    );
    await assert.rejects(
      appExec(
        db.appPool,
        b,
        `INSERT INTO ursitoare.llm_provider
           (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at)
         VALUES ($1, 'thief', 'anthropic', 'https://api.anthropic.com', 'us', 'u_carol', $2)`,
        [a.tenantId, NOW],
      ),
      { code: "42501" },
    );

    // M13
    assert.equal(await countAs(db.appPool, a), 3);
    assert.equal(await countAs(db.appPool, b), 0);
  } finally {
    await db.close();
  }
});
