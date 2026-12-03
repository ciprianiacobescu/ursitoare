// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

export interface ProfileVersionInput {
  modelAlias: string;
  params?: { temperature?: number; max_tokens?: number };
  schemaRetries?: number;
  onJournalMismatch?: "fail" | "live";
  notes?: string | null;
}

export interface ProfileVersionRecord {
  version: number;
  modelAlias: string;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
  notes: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ProfileRecord {
  name: string;
  versions: readonly ProfileVersionRecord[];
  aliases: readonly { alias: string; version: number; updatedBy: string; updatedAt: string }[];
}

export async function createProfileVersionTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _name: string,
  _input: ProfileVersionInput,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<ProfileVersionRecord> {
  throw new Error("not implemented");
}

export async function moveProfileAliasTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _name: string,
  _alias: string,
  _version: number,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<{ name: string; alias: string; from: number | null; to: number }> {
  throw new Error("not implemented");
}

export async function listProfiles(_pool: TenantPool, _ctx: TenantContext): Promise<ProfileRecord[]> {
  throw new Error("not implemented");
}

export async function getProfile(
  _pool: TenantPool,
  _ctx: TenantContext,
  _name: string,
): Promise<ProfileRecord | null> {
  throw new Error("not implemented");
}
