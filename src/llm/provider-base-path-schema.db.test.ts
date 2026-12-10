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

const OK_PATHS: readonly string[] = [
  "/api",
  "/openai",
  "/zen",
  "/a.b/c_d~e-f",
  "/...",
  "/.hidden",
  "/a",
  "/" + "a".repeat(127),
];

const BAD_PATHS: readonly string[] = [
  "",
  "/",
  "api",
  "/api/",
  "/api//v1",
  "/a/../b",
  "/..",
  "/.",
  "/a/./b",
  "/../a",
  "/a b",
  "/a?x=1",
  "/a#b",
  "/a%2e%2e/b",
  "/a\\b",
  "/é",
  "/" + "a".repeat(128),
  "/a\n",
];

async function insertProvider(
  pool: TenantPool,
  ctx: TenantContext,
  id: string,
  basePath: string | null,
): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(
      `INSERT INTO ursitoare.llm_provider
         (tenant_id, llm_provider_id, kind, origin, local, region, state,
          no_key_needed, registered_by, registered_at, base_path)
       VALUES ($1, $2, 'anthropic', 'https://api.anthropic.com', false, 'us', 'active',
               false, 'u_carol', $3, $4)`,
      [ctx.tenantId, id, NOW, basePath],
    );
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

async function countRows(pool: TenantPool, ctx: TenantContext): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ursitoare.llm_provider",
    );
    const row = rows[0];
    assert.ok(row !== undefined, "the count query returns one row");
    return row.n;
  });
}

test("C-af06918b migration 0645 adds the base path column and its checks", async () => {
  const db = await withTestDatabase();
  try {
    // M1
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 645",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 645");
    assert.equal(entry.name, "llm_provider_settings");
    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const columns = await db.ownerPool.query<{
      column_name: string;
      is_nullable: string;
    }>(
      `SELECT column_name, is_nullable FROM information_schema.columns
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
    const nullability = new Map(columns.rows.map((r) => [r.column_name, r.is_nullable]));
    assert.equal(nullability.get("base_path"), "YES");
    for (const name of [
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
    ]) {
      assert.equal(nullability.get(name), "NO", `${name} is not nullable`);
    }

    const { a } = await seedTwoTenants(db);

    // M2
    assert.equal(await insertProvider(db.ownerPool, a, "okp", null), 1);
    const defaults = await withTenantTx(db.ownerPool, a, async (tx) => {
      const { rows } = await tx.query<{ base_path: string | null }>(
        `SELECT base_path FROM ursitoare.llm_provider
          WHERE tenant_id = $1 AND llm_provider_id = $2`,
        [a.tenantId, "okp"],
      );
      return rows[0];
    });
    assert.ok(defaults !== undefined, "the okp row is readable");
    assert.equal(defaults.base_path, null);

    // M3
    for (const [index, path] of OK_PATHS.entries()) {
      assert.equal(
        await insertProvider(db.ownerPool, a, `p${index + 1}`, path),
        1,
        `the valid path ${JSON.stringify(path)} is accepted`,
      );
    }
    const stored = await withTenantTx(db.ownerPool, a, async (tx) => {
      const { rows } = await tx.query<{ base_path: string }>(
        `SELECT base_path FROM ursitoare.llm_provider
          WHERE tenant_id = $1 AND llm_provider_id LIKE 'p%'
          ORDER BY llm_provider_id`,
        [a.tenantId],
      );
      return rows.map((r) => r.base_path);
    });
    assert.deepEqual(stored, [...OK_PATHS]);

    // M4
    for (const [index, path] of BAD_PATHS.entries()) {
      await assert.rejects(insertProvider(db.ownerPool, a, `q${index + 1}`, path), {
        code: "23514",
        constraint: "llm_provider_base_path_check",
      });
    }
    assert.equal(await countRows(db.ownerPool, a), 9);

    // M5
    assert.equal(
      await appExec(
        db.appPool,
        a,
        `INSERT INTO ursitoare.llm_provider
           (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at, base_path)
         VALUES ($1, 'viaapp', 'anthropic', 'https://api.anthropic.com', 'us', 'u_carol', $2, '/api')`,
        [a.tenantId, NOW],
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
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'okp'",
      ),
      1,
    );
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.llm_provider SET base_path = '/x' WHERE llm_provider_id = 'okp'",
      ),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});
