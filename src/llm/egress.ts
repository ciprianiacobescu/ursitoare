// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import { bodyDigest } from "../gateway/index.ts";
import type { Gateway, StreamLimits } from "../gateway/index.ts";
import { recordDecisionOwnTx } from "../pdp/index.ts";
import type {
  Decision,
  Egress,
  Permit,
  PolicyEngine,
  PolicyRequest,
  PrincipalEntity,
} from "../pdp/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import type { AdapterTable } from "./adapters.ts";
import { LlmError } from "./errors.ts";
import type { LlmProviderRecord } from "./providers.ts";
import { invokeLlmRequest } from "./request.ts";
import type { BuiltRequest, LlmEvent, LlmProvider, LlmRequest } from "./types.ts";

export interface LlmCallDeps {
  pool: TenantPool;
  policy: Pick<PolicyEngine, "check">;
  gateway: Gateway;
  adapters: AdapterTable;
  services: {
    resolveProvider(
      ctx: TenantContext,
      id: string,
    ): Promise<{ serviceId: string; origin: string } | null>;
  };
  providers: { get(ctx: TenantContext, id: string): Promise<LlmProviderRecord | null> };
  clock: Clock;
}

export interface LlmCallInput {
  ctx: TenantContext;
  principal: PrincipalEntity;
  flow: { id: string; ownerTeam: string };
  nodeId: string;
  nodeKind: string;
  providerId: string;
  modelAlias: string;
  modelProfile: string | null;
  taint: readonly string[];
  runId: string;
  request: LlmRequest;
}

export interface PreparedCall {
  provider: LlmProviderRecord;
  built: BuiltRequest;
  bodyDigest: string;
  decisionId: string;
}

interface SealedCall {
  permit: Permit;
  adapter: LlmProvider;
  origin: string;
  built: BuiltRequest;
  tenantId: string;
  runId: string;
  nodeId: string;
  startedAt: number;
}

const sealed = new WeakMap<PreparedCall, SealedCall>();

function unavailable(reason: string): LlmError {
  return new LlmError("LLM_UNAVAILABLE", "llm call is unavailable", { reason });
}

function denied(decision: Decision): LlmError {
  return new LlmError("LLM_DENIED", "llm call is not permitted", {
    decisionId: decision.decisionId,
    reasons: decision.reasons.join(","),
  });
}

export async function prepareCall(deps: LlmCallDeps, input: LlmCallInput): Promise<PreparedCall> {
  let provider: LlmProviderRecord | null;
  try {
    provider = await deps.providers.get(input.ctx, input.providerId);
  } catch {
    throw unavailable("provider_lookup");
  }
  if (provider === null) {
    throw new LlmError("LLM_PROVIDER_NOT_FOUND", "llm provider was not found", {
      id: input.providerId,
    });
  }
  if (provider.state !== "active") {
    throw new LlmError("LLM_PROVIDER_REFUSED", "llm provider is refused", { reason: "disabled" });
  }

  const adapter = Object.hasOwn(deps.adapters, provider.kind)
    ? deps.adapters[provider.kind]
    : undefined;
  if (adapter === undefined) {
    throw new LlmError("LLM_ADAPTER_MISSING", "llm adapter is missing", { kind: provider.kind });
  }

  let target: { serviceId: string; origin: string } | null;
  try {
    target = await deps.services.resolveProvider(input.ctx, provider.id);
  } catch {
    throw unavailable("credential_lookup");
  }
  if (target === null) {
    throw new LlmError("LLM_CREDENTIAL_MISSING", "llm provider credential is missing", {
      id: provider.id,
    });
  }

  const built = adapter.build(input.request);
  const digest = bodyDigest(built.body);
  const egress: Egress = {
    method: "POST",
    host: new URL(target.origin).host,
    path: built.path,
    bodyDigest: digest,
    serviceId: target.serviceId,
    ttlSeconds: 60,
  };

  const req: PolicyRequest = invokeLlmRequest({
    ctx: input.ctx,
    principal: input.principal,
    flow: input.flow,
    nodeId: input.nodeId,
    nodeKind: input.nodeKind,
    providerId: provider.id,
    region: provider.region,
    modelAlias: input.modelAlias,
    modelProfile: input.modelProfile,
    taint: input.taint,
    egress,
  });

  let decision: Decision;
  try {
    decision = await deps.policy.check(req);
  } catch {
    throw unavailable("policy_unavailable");
  }

  const { permit, ...rest } = decision;
  const hasErrors = decision.errors.length > 0;
  const stored: Decision =
    hasErrors || decision.decision === "deny" ? { ...rest, decision: "deny" } : decision;

  let recorded: boolean;
  try {
    recorded = await recordDecisionOwnTx(deps.pool, input.ctx, stored, req, {
      runId: input.runId,
      nodeId: input.nodeId,
    });
  } catch {
    recorded = false;
  }
  if (!recorded) {
    throw unavailable("decision_unrecorded");
  }

  if (hasErrors || decision.decision !== "allow") {
    throw denied(decision);
  }
  if (permit === undefined) {
    throw unavailable("permit_missing");
  }

  const prepared: PreparedCall = Object.freeze({
    provider,
    built,
    bodyDigest: digest,
    decisionId: decision.decisionId,
  });
  sealed.set(prepared, {
    permit,
    adapter,
    origin: target.origin,
    built: {
      method: built.method,
      path: built.path,
      headers: { ...built.headers },
      body: built.body.slice(),
    },
    tenantId: input.ctx.tenantId,
    runId: input.runId,
    nodeId: input.nodeId,
    startedAt: deps.clock.now().getTime(),
  });
  return prepared;
}

export interface SendOptions {
  callId: string;
  attempt: number;
  limits?: Partial<StreamLimits>;
  signal?: AbortSignal;
}

export interface LlmCallOutcome {
  decisionId: string;
  status: number;
  events: AsyncIterable<LlmEvent>;
  cancel(): Promise<void>;
}

export async function sendCall(
  _deps: LlmCallDeps,
  _prepared: PreparedCall,
  _send: SendOptions,
): Promise<LlmCallOutcome> {
  throw new Error("not implemented");
}

export async function callProvider(
  _deps: LlmCallDeps,
  _input: LlmCallInput,
  _send: SendOptions,
): Promise<LlmCallOutcome> {
  throw new Error("not implemented");
}
