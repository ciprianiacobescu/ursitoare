// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { PolicyRequest, PrincipalEntity, Egress } from "../pdp/index.ts";
import type { TenantContext } from "../tenancy/index.ts";

export function invokeLlmRequest(_input: {
  ctx: TenantContext;
  principal: PrincipalEntity;
  flow: { id: string; ownerTeam: string };
  nodeId: string;
  nodeKind: string;
  providerId: string;
  region: string;
  modelAlias: string;
  modelProfile: string | null;
  taint: readonly string[];
  egress: Egress | null;
}): PolicyRequest {
  throw new Error("not implemented");
}
