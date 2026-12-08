// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock, IdSource } from "../core/index.ts";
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

export function aliasGrantSources(): LlmExtraSources {
  throw new Error("not implemented");
}

export async function createAliasGrantTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: { subject: AliasGrantRecord["subject"]; modelAlias: string },
  _actor: Actor,
  _deps: { clock: Clock; ids: IdSource },
): Promise<AliasGrantRecord> {
  throw new Error("not implemented");
}

export async function revokeAliasGrantTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _id: string,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<AliasGrantRecord | null> {
  throw new Error("not implemented");
}

export async function listAliasGrants(
  _pool: TenantPool,
  _ctx: TenantContext,
): Promise<AliasGrantRecord[]> {
  throw new Error("not implemented");
}

export function aliasGrantDeployed(
  _tenantId: string,
  _grant: AliasGrantRecord,
  _current: readonly { id: string; text: string }[],
): boolean {
  throw new Error("not implemented");
}
