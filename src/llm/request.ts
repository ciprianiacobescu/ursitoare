import type { Egress, Entity, PolicyRequest, PrincipalEntity } from "../pdp/index.ts";
import { entityRef, scopedId, userEntity } from "../pdp/index.ts";
import type { TenantContext } from "../tenancy/index.ts";

export function invokeLlmRequest(input: {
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
  const { ctx, principal, flow } = input;
  const tenantId = ctx.tenantId;
  const initiatorId = scopedId(principal.tenantId, principal.userId);
  const initiator = entityRef("User", initiatorId);
  const flowId = scopedId(tenantId, flow.id);
  const resourceId = scopedId(flowId, input.nodeId);
  const teamId = scopedId(tenantId, flow.ownerTeam);
  const entities: Entity[] = [
    userEntity(principal),
    {
      uid: { type: "Block", id: resourceId },
      attrs: {
        tenant: tenantId,
        kind: input.nodeKind,
        flow: entityRef("Flow", flowId),
      },
      parents: [],
    },
    {
      uid: { type: "Flow", id: flowId },
      attrs: { tenant: tenantId, owner_team: entityRef("Team", teamId), reviewed: false },
      parents: [],
    },
    { uid: { type: "Team", id: teamId }, attrs: { tenant: tenantId }, parents: [] },
  ];
  const args = {
    model_alias: input.modelAlias,
    ...(input.modelProfile === null ? {} : { model_profile: input.modelProfile }),
  };
  return {
    principal: { type: "User", id: initiatorId },
    action: "invoke_llm",
    resource: { type: "Block", id: resourceId },
    context: {
      args,
      taint: [...input.taint],
      provider: input.providerId,
      region: input.region,
      run_initiator: initiator,
    },
    entities,
    ...(input.egress === null ? {} : { egress: input.egress }),
  };
}
