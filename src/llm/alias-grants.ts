// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import { appendAudit, formatAt } from "../audit/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { LlmError } from "./errors.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

export const MAX_ACTIVE_ALIAS_GRANTS: number = 256;

export interface AliasGrantRecord {
  id: string;
  subject: { kind: "role"; role: string } | { kind: "user"; userId: string };
  modelAlias: string;
  state: "active" | "revoked";
  createdBy: string;
  createdAt: string;
  revokedAt: string | null;
}

export type LlmExtraSources = (
  pool: TenantPool,
  ctx: TenantContext,
) => Promise<readonly { id: string; text: string }[]>;

const TENANT_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const GRANT_ID_PATTERN = /^alias_grant_[a-z0-9-]{1,48}$/;
const ROLE_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;

function badValue(field: string): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "invalid alias grant", { field, reason: "bad_value" });
}

export function compileAliasGrant(
  tenantId: string,
  grant: AliasGrantRecord,
): { id: string; text: string } | null {
  if (grant.state !== "active") return null;
  if (!TENANT_PATTERN.test(tenantId)) throw badValue("tenant");
  if (!GRANT_ID_PATTERN.test(grant.id)) throw badValue("id");
  let principal: string;
  if (grant.subject.kind === "role") {
    if (!ROLE_PATTERN.test(grant.subject.role)) throw badValue("role");
    principal = `principal in Role::"${grant.subject.role}"`;
  } else {
    if (!USER_ID_PATTERN.test(grant.subject.userId)) throw badValue("userId");
    principal = `principal == User::"${tenantId}/${grant.subject.userId}"`;
  }
  if (!ALIAS_PATTERN.test(grant.modelAlias)) throw badValue("modelAlias");
  const text = [
    `@id("${grant.id}")`,
    `permit (${principal}, action == Action::"invoke_llm", resource is Block)`,
    `when { context.args has "model_alias" && context.args["model_alias"] == "${grant.modelAlias}" };`,
  ].join("\n");
  return { id: grant.id, text };
}

interface GrantRow {
  grant_id: string;
  subject_kind: "role" | "user";
  subject_ref: string;
  alias_name: string;
  state: "active" | "revoked";
  created_by: string;
  created_at: Date;
  revoked_at: Date | null;
}

const GRANT_COLUMNS = `grant_id, subject_kind, subject_ref, alias_name, state, created_by, created_at,
  revoked_at`;

function toRecord(row: GrantRow): AliasGrantRecord {
  return {
    id: row.grant_id,
    subject:
      row.subject_kind === "role"
        ? { kind: "role", role: row.subject_ref }
        : { kind: "user", userId: row.subject_ref },
    modelAlias: row.alias_name,
    state: row.state,
    createdBy: row.created_by,
    createdAt: formatAt(row.created_at),
    revokedAt: row.revoked_at === null ? null : formatAt(row.revoked_at),
  };
}

function checkSubject(subject: unknown): AliasGrantRecord["subject"] {
  if (typeof subject !== "object" || subject === null) throw badValue("subject");
  const s = subject as { kind?: unknown; role?: unknown; userId?: unknown };
  if (s.kind === "role") {
    if (typeof s.role !== "string" || !ROLE_PATTERN.test(s.role)) throw badValue("role");
    return { kind: "role", role: s.role };
  }
  if (s.kind === "user") {
    if (typeof s.userId !== "string" || !USER_ID_PATTERN.test(s.userId)) throw badValue("userId");
    return { kind: "user", userId: s.userId };
  }
  throw badValue("subject");
}

export function aliasGrantSources(): LlmExtraSources {
  return async (pool, ctx) =>
    withTenantTx(pool, ctx, async (tx) => {
      const { rows } = await tx.query<GrantRow>(
        `SELECT ${GRANT_COLUMNS} FROM ursitoare.llm_alias_grant
         WHERE tenant_id = $1 AND state = 'active'
         ORDER BY grant_id COLLATE "C"`,
        [ctx.tenantId],
      );
      const out: { id: string; text: string }[] = [];
      for (const row of rows) {
        const compiled = compileAliasGrant(ctx.tenantId, toRecord(row));
        if (compiled !== null) out.push(compiled);
      }
      return out;
    });
}

export async function createAliasGrantTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: { subject: AliasGrantRecord["subject"]; modelAlias: string },
  actor: Actor,
  deps: { clock: Clock; ids: IdSource },
): Promise<AliasGrantRecord> {
  const subject = checkSubject(input.subject);
  if (typeof input.modelAlias !== "string" || !ALIAS_PATTERN.test(input.modelAlias)) {
    throw badValue("modelAlias");
  }
  const modelAlias = input.modelAlias;

  await tx.query(`SELECT pg_advisory_xact_lock(hashtextextended('ursitoare:alias_grant:' || $1::text, 0))`, [
    ctx.tenantId,
  ]);
  const alias = await tx.query(
    `SELECT 1 FROM ursitoare.model_alias WHERE tenant_id = $1 AND alias_name = $2`,
    [ctx.tenantId, modelAlias],
  );
  if (alias.rows.length === 0) {
    throw new LlmError("LLM_REQUEST_INVALID", "invalid alias grant", {
      field: "modelAlias",
      reason: "not_found",
    });
  }
  const counted = await tx.query<{ n: string }>(
    `SELECT count(*) AS n FROM ursitoare.llm_alias_grant WHERE tenant_id = $1 AND state = 'active'`,
    [ctx.tenantId],
  );
  if (Number(counted.rows[0]?.n ?? 0) >= MAX_ACTIVE_ALIAS_GRANTS) {
    throw new LlmError("LLM_REQUEST_INVALID", "invalid alias grant", {
      field: "limit",
      reason: "too_many",
    });
  }

  const id = `alias_grant_${deps.ids.next("aliasgrant").slice(-12)}`;
  const inserted = await tx.query<GrantRow>(
    `INSERT INTO ursitoare.llm_alias_grant
       (tenant_id, grant_id, subject_kind, subject_ref, alias_name, state, created_by, created_at)
     VALUES ($1, $2, $3, $4, $5, 'active', $6, $7)
     RETURNING ${GRANT_COLUMNS}`,
    [
      ctx.tenantId,
      id,
      subject.kind,
      subject.kind === "role" ? subject.role : subject.userId,
      modelAlias,
      actor.id,
      deps.clock.now(),
    ],
  );
  const row = inserted.rows[0];
  if (row === undefined) throw new Error("alias grant insert returned no row");
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.alias_grant_created",
      actor,
      target: { kind: "alias_grant", id },
      payload: { modelAlias, subjectKind: subject.kind },
    },
    { clock: deps.clock },
  );
  return toRecord(row);
}

export async function revokeAliasGrantTx(
  tx: TenantTx,
  ctx: TenantContext,
  id: string,
  actor: Actor,
  deps: { clock: Clock },
): Promise<AliasGrantRecord | null> {
  if (typeof id !== "string" || !GRANT_ID_PATTERN.test(id)) return null;
  const found = await tx.query<GrantRow>(
    `SELECT ${GRANT_COLUMNS} FROM ursitoare.llm_alias_grant
     WHERE tenant_id = $1 AND grant_id = $2 FOR UPDATE`,
    [ctx.tenantId, id],
  );
  const current = found.rows[0];
  if (current === undefined) return null;
  if (current.state === "revoked") return toRecord(current);
  const updated = await tx.query<GrantRow>(
    `UPDATE ursitoare.llm_alias_grant SET state = 'revoked', revoked_at = $3
     WHERE tenant_id = $1 AND grant_id = $2
     RETURNING ${GRANT_COLUMNS}`,
    [ctx.tenantId, id, deps.clock.now()],
  );
  const row = updated.rows[0];
  if (row === undefined) throw new Error("alias grant update returned no row");
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm.alias_grant_revoked",
      actor,
      target: { kind: "alias_grant", id },
      payload: { modelAlias: row.alias_name, subjectKind: row.subject_kind },
    },
    { clock: deps.clock },
  );
  return toRecord(row);
}

export async function listAliasGrants(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<AliasGrantRecord[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const { rows } = await tx.query<GrantRow>(
      `SELECT ${GRANT_COLUMNS} FROM ursitoare.llm_alias_grant
       WHERE tenant_id = $1 ORDER BY grant_id COLLATE "C"`,
      [ctx.tenantId],
    );
    return rows.map(toRecord);
  });
}

export function aliasGrantDeployed(
  tenantId: string,
  grant: AliasGrantRecord,
  current: readonly { id: string; text: string }[],
): boolean {
  const held = current.find((entry) => entry.id === grant.id);
  if (grant.state === "revoked") return held === undefined;
  const compiled = compileAliasGrant(tenantId, grant);
  return held !== undefined && compiled !== null && held.text === compiled.text;
}
