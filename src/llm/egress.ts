// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import { GatewayError, bodyDigest } from "../gateway/index.ts";
import type {
  BrokerToken,
  CallTag,
  Gateway,
  GatewayStream,
  OutboundRequest,
  StreamLimits,
} from "../gateway/index.ts";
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
import { isValidBasePath } from "./providers.ts";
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
  sent: boolean;
}

const FRESHNESS_MS = 60_000;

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

  if (provider.basePath !== undefined && !isValidBasePath(provider.basePath)) {
    throw new LlmError("LLM_REQUEST_INVALID", "llm request is invalid", {
      field: "basePath",
      reason: "bad_value",
    });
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

  const adapted = adapter.build(input.request);
  const built: BuiltRequest =
    provider.basePath === undefined
      ? adapted
      : { ...adapted, path: provider.basePath + adapted.path };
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
    sent: false,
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
  deps: LlmCallDeps,
  prepared: PreparedCall,
  send: SendOptions,
): Promise<LlmCallOutcome> {
  const call = sealed.get(prepared);
  if (call === undefined) {
    throw new LlmError("LLM_REQUEST_INVALID", "llm call was not prepared", {
      reason: "not_prepared",
    });
  }
  if (call.sent) {
    throw new LlmError("LLM_REQUEST_INVALID", "llm call was already sent", { reason: "sent" });
  }
  call.sent = true;

  if (deps.clock.now().getTime() - call.startedAt > FRESHNESS_MS) {
    throw new LlmError("LLM_REQUEST_INVALID", "llm call permit is no longer fresh", {
      reason: "expired",
    });
  }

  const tag: CallTag = {
    tenantId: call.tenantId,
    runId: call.runId,
    nodeId: call.nodeId,
    attempt: send.attempt,
    callId: send.callId,
  };

  let token: BrokerToken;
  try {
    token = await deps.gateway.requestToken(call.permit, tag);
  } catch (error) {
    throw gatewayFailure(error);
  }

  const request: OutboundRequest = {
    method: call.built.method,
    origin: call.origin,
    path: call.built.path,
    headers: call.built.headers,
    body: call.built.body,
  };

  let stream: GatewayStream;
  try {
    stream = await deps.gateway.sendStream(call.permit, request, token, tag, sendOptions(send));
  } catch (error) {
    throw gatewayFailure(error);
  }

  if (stream.status < 200 || stream.status > 299) {
    await stream.cancel().catch(() => undefined);
    throw statusFailure(stream.status);
  }

  return {
    decisionId: prepared.decisionId,
    status: stream.status,
    events: streamEvents(call.adapter, stream),
    cancel: (): Promise<void> => stream.cancel(),
  };
}

export async function callProvider(
  deps: LlmCallDeps,
  input: LlmCallInput,
  send: SendOptions,
): Promise<LlmCallOutcome> {
  const prepared = await prepareCall(deps, input);
  return sendCall(deps, prepared, send);
}

function statusFailure(status: number): LlmError {
  if (status === 401 || status === 403) {
    return new LlmError("LLM_PROVIDER_REFUSED", "llm provider refused the request", {
      status: String(status),
    });
  }
  if (status === 429) {
    return new LlmError("LLM_RATE_LIMITED", "llm provider rate limited the request", {
      status: String(status),
    });
  }
  return new LlmError("LLM_PROVIDER_ERROR", "llm provider returned an error status", {
    status: String(status),
  });
}

function permitError(code: string): boolean {
  return code === "GATEWAY_PERMIT_MISMATCH" || code === "GATEWAY_PERMIT_FOREIGN";
}

function gatewayFailure(error: unknown): LlmError {
  if (error instanceof GatewayError) {
    if (error.code === "GATEWAY_INVALID") {
      return new LlmError("LLM_REQUEST_INVALID", "llm request was refused", {
        reason: error.details["reason"] ?? "invalid",
      });
    }
    const stage =
      error.details["stage"] ??
      (error.code === "GATEWAY_TOKEN_REFUSED"
        ? "token"
        : permitError(error.code)
          ? "permit"
          : "gateway");
    return new LlmError("LLM_UNAVAILABLE", "llm call is unavailable", { stage });
  }
  return new LlmError("LLM_UNAVAILABLE", "llm call is unavailable", { stage: "send" });
}

function sendOptions(send: SendOptions): { signal?: AbortSignal; limits?: Partial<StreamLimits> } {
  const options: { signal?: AbortSignal; limits?: Partial<StreamLimits> } = {};
  if (send.signal !== undefined) options.signal = send.signal;
  if (send.limits !== undefined) options.limits = send.limits;
  return options;
}

function eventFailure(error: unknown): LlmError {
  if (error instanceof LlmError) {
    return error;
  }
  if (error instanceof GatewayError) {
    if (error.code === "GATEWAY_RESPONSE_TOO_LARGE") {
      return new LlmError("LLM_STREAM_INVALID", "llm stream is invalid", { reason: "too_large" });
    }
    return new LlmError("LLM_UNAVAILABLE", "llm call is unavailable", {
      stage: error.details["stage"] ?? "body",
    });
  }
  return new LlmError("LLM_UNAVAILABLE", "llm call is unavailable", { stage: "body" });
}

async function* streamEvents(
  adapter: LlmProvider,
  stream: GatewayStream,
): AsyncGenerator<LlmEvent> {
  try {
    for await (const event of adapter.events(stream.body)) {
      yield event;
    }
  } catch (error) {
    throw eventFailure(error);
  } finally {
    await stream.cancel().catch(() => undefined);
  }
}
