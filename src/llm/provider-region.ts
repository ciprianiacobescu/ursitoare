import { appendAudit } from "../audit/index.ts";
import type { AuditEventInput } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { AUDITED_FLOWS_MAX } from "./confirm.ts";
import { LlmError } from "./errors.ts";

const REGION_PATTERN = /^[a-z][a-z0-9-]{0,31}$/;

function badRegion(): LlmError {
  return new LlmError("LLM_REQUEST_INVALID", "llm provider is invalid", {
    field: "region",
    reason: "bad_value",
  });
}

export async function changeProviderRegionTx(
  tx: TenantTx,
  ctx: TenantContext,
  providerId: string,
  region: string,
  actor: AuditEventInput["actor"],
  deps: {
    clock: Clock;
    affected: readonly { flowId: string; flags: readonly string[]; diffHash: string }[];
  },
): Promise<{ from: string; to: string } | null> {
  if (typeof region !== "string" || !REGION_PATTERN.test(region)) {
    throw badRegion();
  }

  const found = await tx.query<{ region: string }>(
    `SELECT region FROM ursitoare.llm_provider
       WHERE tenant_id = $1 AND llm_provider_id = $2 FOR UPDATE`,
    [ctx.tenantId, providerId],
  );
  const from = found.rows[0]?.region;
  if (from === undefined) return null;
  if (from === region) return { from, to: region };

  await tx.query(
    `UPDATE ursitoare.llm_provider SET region = $3
       WHERE tenant_id = $1 AND llm_provider_id = $2`,
    [ctx.tenantId, providerId, region],
  );
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "llm_provider.region_changed",
      actor,
      target: { kind: "llm_provider", id: providerId },
      payload: {
        from,
        to: region,
        flows: deps.affected.slice(0, AUDITED_FLOWS_MAX),
        count: deps.affected.length,
      },
    },
    { clock: deps.clock },
  );
  return { from, to: region };
}
