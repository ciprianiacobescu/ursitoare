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

const AT = "2026-12-10T09:00:00Z";
const DIGEST = `sha256:${"a".repeat(64)}`;

function id(n: number): string {
  return `ctx_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

interface SourceOver {
  tenantId?: string;
  sourceId?: string;
  uri?: string;
  title?: string;
  ownerTeam?: string;
  dataClass?: string;
  tier?: string;
  createdBy?: string;
  createdAt?: string;
}

interface VersionOver {
  sourceId?: string;
  version?: number;
  text?: string;
  digest?: string;
  tokens?: number;
  retired?: boolean;
  createdBy?: string;
  createdAt?: string;
}

async function insertSource(
  pool: TenantPool,
  ctx: TenantContext,
  over: SourceOver = {},
): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(
      `INSERT INTO ursitoare.context_source
         (tenant_id, source_id, uri, title, owner_team, data_class, tier, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        over.tenantId ?? ctx.tenantId,
        over.sourceId ?? id(170),
        over.uri ?? "resource://z/1",
        over.title ?? "t",
        over.ownerTeam ?? "finance",
        over.dataClass ?? "private",
        over.tier ?? "approved",
        over.createdBy ?? "u",
        over.createdAt ?? AT,
      ],
    );
    return result.rowCount ?? 0;
  });
}

async function insertVersion(
  pool: TenantPool,
  ctx: TenantContext,
  over: VersionOver = {},
): Promise<number> {
  return withTenantTx(pool, ctx, async (tx) => {
    const result = await tx.query(
      `INSERT INTO ursitoare.context_source_version
         (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ctx.tenantId,
        over.sourceId ?? id(170),
        over.version ?? 2,
        over.text ?? "t",
        over.digest ?? DIGEST,
        over.tokens ?? 1,
        over.retired ?? false,
        over.createdBy ?? "u",
        over.createdAt ?? AT,
      ],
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

test("C-2bd4ea16 migration 0710 creates insert-only tenant tables", async () => {
  const db = await withTestDatabase();
  try {
    // T1a
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 710",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 710");
    assert.deepEqual(entry, { version: 710, name: "context_source" });

    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const sourceColumns = await db.ownerPool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'context_source'
        ORDER BY ordinal_position`,
    );
    assert.deepEqual(
      sourceColumns.rows.map((row) => row.column_name),
      [
        "tenant_id",
        "source_id",
        "uri",
        "title",
        "owner_team",
        "data_class",
        "tier",
        "created_by",
        "created_at",
      ],
    );

    const versionColumns = await db.ownerPool.query<{ column_name: string }>(
      `SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'context_source_version'
        ORDER BY ordinal_position`,
    );
    assert.deepEqual(
      versionColumns.rows.map((row) => row.column_name),
      [
        "tenant_id",
        "source_id",
        "version",
        "text",
        "digest",
        "tokens",
        "retired",
        "created_by",
        "created_at",
      ],
    );

    const flags = await db.ownerPool.query<{
      relname: string;
      relrowsecurity: boolean;
      relforcerowsecurity: boolean;
    }>(
      `SELECT relname, relrowsecurity, relforcerowsecurity FROM pg_class
        WHERE oid IN ('ursitoare.context_source'::regclass, 'ursitoare.context_source_version'::regclass)
        ORDER BY relname`,
    );
    assert.deepEqual(flags.rows, [
      { relname: "context_source", relrowsecurity: true, relforcerowsecurity: true },
      { relname: "context_source_version", relrowsecurity: true, relforcerowsecurity: true },
    ]);

    const { a } = await seedTwoTenants(db);

    // T1b
    assert.equal(await insertSource(db.appPool, a), 1);
    assert.equal(await insertVersion(db.appPool, a, { version: 1 }), 1);
    assert.equal(await insertVersion(db.appPool, a), 1);

    // T1c
    const badSources: Array<{ over: SourceOver; constraint: string }> = [
      { over: { sourceId: "ctx_x", uri: "resource://z/2" }, constraint: "context_source_id_form" },
      { over: { sourceId: id(172), uri: "http://a" }, constraint: "context_source_uri_form" },
      {
        over: { sourceId: id(173), uri: "resource://z/3", tier: "unreviewed" },
        constraint: "context_source_tier_form",
      },
      {
        over: { sourceId: id(174), uri: "resource://z/4", dataClass: "secret" },
        constraint: "context_source_class_form",
      },
    ];
    for (const { over, constraint } of badSources) {
      await assert.rejects(insertSource(db.appPool, a, over), { code: "23514", constraint });
    }
    await assert.rejects(insertSource(db.appPool, a, { sourceId: id(175) }), {
      code: "23505",
      constraint: "context_source_uri_key",
    });

    // T1d
    const badVersions: Array<{ over: VersionOver; constraint: string }> = [
      { over: { version: 0 }, constraint: "context_version_number_form" },
      { over: { version: 3, text: "" }, constraint: "context_version_text_form" },
      { over: { version: 3, digest: "md5:x" }, constraint: "context_version_digest_form" },
      { over: { version: 3, tokens: 0 }, constraint: "context_version_tokens_form" },
    ];
    for (const { over, constraint } of badVersions) {
      await assert.rejects(insertVersion(db.appPool, a, over), { code: "23514", constraint });
    }
    await assert.rejects(insertVersion(db.appPool, a), {
      code: "23505",
      constraint: "context_source_version_pkey",
    });
    await assert.rejects(insertVersion(db.appPool, a, { sourceId: id(171) }), {
      code: "23503",
      constraint: "context_source_version_source_fkey",
    });

    // T1e
    await assert.rejects(
      insertVersion(db.appPool, a, { version: 4, text: "é".repeat(16385) }),
      { code: "23514", constraint: "context_version_text_form" },
    );
    assert.equal(await insertVersion(db.appPool, a, { version: 4, text: "é".repeat(16384) }), 1);
    const storedBytes = await withTenantTx(db.appPool, a, async (tx) => {
      const { rows } = await tx.query<{ bytes: number }>(
        `SELECT octet_length(text)::int AS bytes FROM ursitoare.context_source_version
          WHERE source_id = $1 AND version = 4`,
        [id(170)],
      );
      return rows[0]?.bytes;
    });
    assert.equal(storedBytes, 32768);

    // T1f
    for (const sql of [
      "UPDATE ursitoare.context_source SET title = 'x'",
      "UPDATE ursitoare.context_source_version SET text = 'x'",
      "DELETE FROM ursitoare.context_source",
      "DELETE FROM ursitoare.context_source_version",
    ]) {
      await assert.rejects(appExec(db.appPool, a, sql), { code: "42501" });
    }
    await assert.rejects(
      insertSource(db.appPool, a, { tenantId: "tenant_b", uri: "resource://z/9" }),
      { code: "42501" },
    );
  } finally {
    await db.close();
  }
});
