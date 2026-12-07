import assert from "node:assert/strict";
import { test } from "node:test";

import {
  withTenantTx,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";

const NOW = "2026-12-01T10:00:00Z";
const ORIGIN = "https://tools.fake.test";
const PROVIDER_ORIGIN = "https://api.anthropic.com";

interface ProviderInsert {
  id: string;
  kind?: string;
  origin?: string;
  region?: string;
  local?: boolean;
  state?: string;
  noKeyNeeded?: boolean;
}

async function insertProvider(
  pool: TenantPool,
  ctx: TenantContext,
  row: ProviderInsert,
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.llm_provider
         (tenant_id, llm_provider_id, kind, origin, local, region, state,
          no_key_needed, registered_by, registered_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'u_carol', $9)`,
      [
        ctx.tenantId,
        row.id,
        row.kind ?? "anthropic",
        row.origin ?? PROVIDER_ORIGIN,
        row.local ?? false,
        row.region ?? "us",
        row.state ?? "active",
        row.noKeyNeeded ?? false,
        NOW,
      ],
    );
  });
}

async function insertServer(
  pool: TenantPool,
  ctx: TenantContext,
  id: string,
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.tool_server
         (tenant_id, tool_server_id, adapter, origin, local, state, registered_by, registered_at)
       VALUES ($1, $2, 'fixture', $3, false, 'pending', 'u_carol', $4)`,
      [ctx.tenantId, id, ORIGIN, NOW],
    );
  });
}

interface RefInsert {
  tenantId?: string;
  id: string;
  server: string | null;
  provider: string | null;
  service: string;
}

async function insertRef(
  pool: TenantPool,
  ctx: TenantContext,
  row: RefInsert,
): Promise<void> {
  await withTenantTx(pool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.credential_ref
         (tenant_id, credential_id, tool_server_id, llm_provider_id, mintkey_service_id,
          auth_scheme, header_name, target_origin, key_version, provisioned_by, provisioned_at)
       VALUES ($1, $2, $3, $4, $5, 'API_KEY_HEADER', 'x-k', $6, 1, 'u_carol', $7)`,
      [
        row.tenantId ?? ctx.tenantId,
        row.id,
        row.server,
        row.provider,
        row.service,
        PROVIDER_ORIGIN,
        NOW,
      ],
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
      "SELECT count(*)::int AS n FROM ursitoare.credential_ref",
    );
    const row = rows[0];
    assert.ok(row !== undefined, "the count query returns one row");
    return row.n;
  });
}

function cred(n: number): string {
  return `cred_00000000-0000-7000-8000-0000000001${n.toString().padStart(2, "0")}`;
}

function svc(n: number): string {
  return `00000000-0000-7000-8000-0000000001${n.toString().padStart(2, "0")}`;
}

test("C-fa80b274 migration 0630 lets a credential belong to a provider or to a tool server", async () => {
  const db = await withTestDatabase();
  try {
    const ledger = await db.ownerPool.query<{ version: number; name: string }>(
      "SELECT version, name FROM ursitoare.schema_migration WHERE version = 630",
    );
    const entry = ledger.rows[0];
    assert.ok(entry !== undefined, "the ledger holds version 630");
    assert.equal(entry.name, "llm_provider");

    const { a, b } = await seedTwoTenants(db);
    await insertProvider(db.ownerPool, a, { id: "claude" });
    await insertProvider(db.ownerPool, a, { id: "gpt", kind: "openai_chat", origin: "https://api.openai.com" });
    await insertServer(db.ownerPool, a, "acme");
    await insertProvider(db.ownerPool, b, { id: "only_b" });

    // O1, O2
    await insertRef(db.ownerPool, a, {
      id: cred(1),
      server: "acme",
      provider: null,
      service: svc(1),
    });
    await insertRef(db.ownerPool, a, {
      id: cred(2),
      server: null,
      provider: "claude",
      service: svc(2),
    });

    // O3, O4
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(3),
        server: "acme",
        provider: "gpt",
        service: svc(3),
      }),
      { code: "23514", constraint: "credential_ref_one_owner" },
    );
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(4),
        server: null,
        provider: null,
        service: svc(4),
      }),
      { code: "23514", constraint: "credential_ref_one_owner" },
    );

    // O5, O6
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(5),
        server: null,
        provider: "nope",
        service: svc(5),
      }),
      { code: "23503", constraint: "credential_ref_provider_fkey" },
    );
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(6),
        server: null,
        provider: "only_b",
        service: svc(6),
      }),
      { code: "23503", constraint: "credential_ref_provider_fkey" },
    );

    // O7, O8
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(7),
        server: null,
        provider: "claude",
        service: svc(7),
      }),
      { code: "23505", constraint: "credential_ref_provider_key" },
    );
    await assert.rejects(
      insertRef(db.ownerPool, a, {
        id: cred(8),
        server: "acme",
        provider: null,
        service: svc(8),
      }),
      { code: "23505", constraint: "credential_ref_server_key" },
    );

    // O9
    const columns = await db.ownerPool.query<{ column_name: string; is_nullable: string }>(
      `SELECT column_name, is_nullable FROM information_schema.columns
        WHERE table_schema = 'ursitoare' AND table_name = 'credential_ref'
        ORDER BY column_name`,
    );
    const nullable = columns.rows
      .filter((r) => r.is_nullable === "YES")
      .map((r) => r.column_name);
    assert.deepEqual(nullable, [
      "header_name",
      "llm_provider_id",
      "rotated_at",
      "tool_server_id",
    ]);
    const notNullable = columns.rows
      .filter((r) => r.is_nullable === "NO")
      .map((r) => r.column_name);
    assert.deepEqual(notNullable, [
      "auth_scheme",
      "credential_id",
      "key_version",
      "mintkey_service_id",
      "provisioned_at",
      "provisioned_by",
      "target_origin",
      "tenant_id",
    ]);

    // O10
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.credential_ref SET llm_provider_id = 'gpt' WHERE llm_provider_id = 'claude'",
      ),
      { code: "42501" },
    );
    await assert.rejects(
      appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.credential_ref SET tool_server_id = NULL",
      ),
      { code: "42501" },
    );
    assert.equal(
      await appExec(
        db.appPool,
        a,
        "UPDATE ursitoare.credential_ref SET key_version = 2 WHERE llm_provider_id = 'claude'",
      ),
      1,
    );
    assert.equal(await countAs(db.appPool, a), 2);
    assert.equal(await countAs(db.appPool, b), 0);
  } finally {
    await db.close();
  }
});
