import { lintFlow, lintTargets } from "../assist/index.ts";
import type { LintFinding, LintGrant, LintInput } from "../assist/index.ts";
import type { Flow } from "../authoring/index.ts";
import { effectiveProfileRef } from "../authoring/index.ts";
import { ProfileError, invokeLlmRequest, parseProfileRefCopy, resolveProfile } from "../llm/index.ts";
import type { PinnedProfile } from "../llm/index.ts";
import type { PolicyEngine, PrincipalEntity } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { ApiError } from "./errors.ts";

export interface AuthorLintDeps {
  pool: TenantPool;
  policy: Pick<PolicyEngine, "check">;
}

interface GrantRow {
  grant_id: string;
  subject_kind: "role" | "user";
  subject_id: string;
  tool: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// The human's tool grants of the current deployed policy set: a grant created but not deployed is not in it, one
// revoked but not redeployed still is. Read as rows, so that no author file imports the grants module.
async function deployedGrants(deps: AuthorLintDeps, ctx: TenantContext): Promise<LintGrant[]> {
  return withTenantTx(deps.pool, ctx, async (tx) => {
    const { rows } = await tx.query<GrantRow>(
      `SELECT g.grant_id, g.subject_kind, g.subject_id, g.tool
         FROM ursitoare."grant" g
        WHERE g.tenant_id = $1
          AND g.grant_id = ANY (
            SELECT unnest(grant_ids) FROM ursitoare.policy_set WHERE tenant_id = $1 AND current
          )
        ORDER BY g.grant_id COLLATE "C"`,
      [ctx.tenantId],
    );
    return rows.map((row) => ({
      id: row.grant_id,
      subject:
        row.subject_kind === "role"
          ? { kind: "role" as const, role: row.subject_id }
          : { kind: "user" as const, userId: row.subject_id },
      tool: row.tool,
    }));
  });
}

async function pinOf(
  deps: AuthorLintDeps,
  ctx: TenantContext,
  flowId: string,
  node: Record<string, unknown>,
): Promise<{ key: string; pin: PinnedProfile | null }> {
  const ref = effectiveProfileRef(node);
  const parsed = parseProfileRefCopy(ref.text, ref.field);
  if (parsed === undefined) return { key: ref.key, pin: null };
  try {
    return { key: ref.key, pin: await resolveProfile({ pool: deps.pool }, ctx, parsed, flowId) };
  } catch (error) {
    if (error instanceof ProfileError) return { key: ref.key, pin: null };
    throw error;
  }
}

export async function lintDraft(
  deps: AuthorLintDeps,
  ctx: TenantContext,
  principal: PrincipalEntity,
  flowRef: { id: string; ownerTeam: string },
  flow: Flow,
): Promise<LintFinding[]> {
  const grants = await deployedGrants(deps, ctx);
  const nodes: unknown = (flow as unknown as { nodes?: unknown }).nodes;
  const aliases = new Map<string, string | null>();
  const allowedBy = new Map<string, boolean>();
  if (isRecord(nodes)) {
    for (const { node: nodeId } of lintTargets(flow).llms) {
      const node = nodes[nodeId];
      if (!isRecord(node)) continue;
      const { key, pin } = await pinOf(deps, ctx, flowRef.id, node);
      if (pin === null) {
        aliases.set(nodeId, null);
        continue;
      }
      aliases.set(nodeId, pin.modelAlias);
      let allowed: boolean;
      try {
        const decision = await deps.policy.check(
          invokeLlmRequest({
            ctx,
            principal,
            flow: flowRef,
            nodeId,
            nodeKind: typeof node["kind"] === "string" ? node["kind"] : "llm.extract",
            providerId: pin.providerId,
            region: pin.region,
            modelAlias: pin.modelAlias,
            modelProfile: key,
            taint: [],
            egress: null,
          }),
        );
        allowed = decision.decision === "allow" && decision.errors.length === 0;
      } catch {
        throw new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
      }
      allowedBy.set(pin.modelAlias, (allowedBy.get(pin.modelAlias) ?? true) && allowed);
    }
  }
  const invokable = new Set<string>();
  for (const [alias, allowed] of allowedBy) {
    if (allowed) invokable.add(alias);
  }
  const input: LintInput = {
    userId: principal.userId,
    roles: principal.roles,
    grants,
    aliases,
    invokable,
  };
  return lintFlow(flow, input);
}
