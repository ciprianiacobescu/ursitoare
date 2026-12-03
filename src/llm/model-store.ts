// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import type { Price } from "./price.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

export interface ModelAliasInput {
  providerId: string;
  model: string;
  snapshot: string;
  price: Price;
  retireOn?: string | null;
}

export interface ModelAliasVersionRecord {
  version: number;
  providerId: string;
  region: string;
  model: string;
  snapshot: string;
  price: Price;
  retireOn: string | null;
  createdBy: string;
  createdAt: string;
}

export interface ModelAliasRecord {
  alias: string;
  currentVersion: number;
  updatedBy: string;
  updatedAt: string;
  versions: readonly ModelAliasVersionRecord[];
}

export async function createModelAliasTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _alias: string,
  _input: ModelAliasInput,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<ModelAliasRecord> {
  throw new Error("not implemented");
}

export async function addModelAliasVersionTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _alias: string,
  _input: ModelAliasInput,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<ModelAliasVersionRecord> {
  throw new Error("not implemented");
}

export async function moveModelAliasTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _alias: string,
  _version: number,
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<{ alias: string; from: number; to: number }> {
  throw new Error("not implemented");
}

export async function listModelAliases(
  _pool: TenantPool,
  _ctx: TenantContext,
): Promise<ModelAliasRecord[]> {
  throw new Error("not implemented");
}

export async function getModelAlias(
  _pool: TenantPool,
  _ctx: TenantContext,
  _alias: string,
): Promise<ModelAliasRecord | null> {
  throw new Error("not implemented");
}
