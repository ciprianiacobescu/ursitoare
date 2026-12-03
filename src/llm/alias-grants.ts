// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock, IdSource } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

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

export function compileAliasGrant(
  _tenantId: string,
  _grant: AliasGrantRecord,
): { id: string; text: string } | null {
  throw new Error("not implemented");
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
