// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import type { ConfirmationReader } from "./profiles.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

export type ConfirmKind = "model_alias" | "profile";

export interface HeldRow {
  flowId: string;
  kind: ConfirmKind;
  ref: string;
  heldVersion: number;
  diffHash: string | null;
  heldBy: string;
  heldAt: string;
}

export const AUDITED_FLOWS_MAX: number = 50;

export function createConfirmationReader(_pool: TenantPool): ConfirmationReader {
  throw new Error("not implemented");
}

export async function holdTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _row: {
    flowId: string;
    kind: ConfirmKind;
    ref: string;
    version: number;
    diffHash: string;
    by: string;
  },
  _deps: { clock: Clock },
): Promise<boolean> {
  throw new Error("not implemented");
}

export async function confirmTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _row: { flowId: string; kind: ConfirmKind; ref: string; diffHash: string; by: Actor },
  _deps: { clock: Clock },
): Promise<{ from: number; to: number } | null> {
  throw new Error("not implemented");
}

export async function releaseTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _flowId: string,
  _kind: ConfirmKind,
  _ref: string,
  _version: number,
): Promise<boolean> {
  throw new Error("not implemented");
}

export async function heldRowsTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _kind: ConfirmKind,
  _ref: string,
): Promise<ReadonlyMap<string, number>> {
  throw new Error("not implemented");
}

export async function listHeld(
  _pool: TenantPool,
  _ctx: TenantContext,
  _flowId: string,
): Promise<HeldRow[]> {
  throw new Error("not implemented");
}

export async function headVersionTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _kind: ConfirmKind,
  _ref: string,
): Promise<number | null> {
  throw new Error("not implemented");
}

export async function lockMovesTx(_tx: TenantTx, _ctx: TenantContext): Promise<void> {
  throw new Error("not implemented");
}

export async function recordFirstBindingTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _row: {
    name: string;
    alias: string;
    version: number;
    flows: readonly { flowId: string; flags: readonly string[] }[];
  },
  _actor: Actor,
  _deps: { clock: Clock },
): Promise<void> {
  throw new Error("not implemented");
}
