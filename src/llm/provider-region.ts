// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";

export async function changeProviderRegionTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _providerId: string,
  _region: string,
  _actor: { kind: "user" | "service" | "system"; id: string },
  _deps: {
    clock: Clock;
    affected: readonly { flowId: string; flags: readonly string[]; diffHash: string }[];
  },
): Promise<{ from: string; to: string } | null> {
  throw new Error("not implemented");
}
