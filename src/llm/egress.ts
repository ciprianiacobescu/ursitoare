// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { Gateway, StreamLimits } from "../gateway/index.ts";
import type { PolicyEngine, PrincipalEntity } from "../pdp/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import type { AdapterTable } from "./adapters.ts";
import type { LlmProviderRecord } from "./providers.ts";
import type { BuiltRequest, LlmEvent, LlmRequest } from "./types.ts";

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

export async function prepareCall(_deps: LlmCallDeps, _input: LlmCallInput): Promise<PreparedCall> {
  throw new Error("not implemented");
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
