// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

export type LlmProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";

export const LLM_PROVIDER_KINDS: readonly LlmProviderKind[] = [
  "anthropic",
  "openai_responses",
  "openai_chat",
  "ollama",
];

export const PLACEHOLDER_HEADER: string = "x-ursitoare-placeholder";

export const BASE_PATH_MAX: number = 128;

export interface LlmProviderRecord {
  id: string;
  kind: LlmProviderKind;
  origin: string;
  local: boolean;
  region: string;
  state: "active" | "disabled";
  noKeyNeeded: boolean;
  registeredBy: string;
  registeredAt: string;
}

export interface LlmProviderInput {
  id: string;
  kind: LlmProviderKind;
  origin: string;
  local?: boolean;
  region: string;
  noKeyNeeded?: boolean;
}

export async function registerLlmProviderTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: LlmProviderInput,
  _actor: { kind: "user" | "service" | "system"; id: string },
  _deps: { clock: Clock },
): Promise<LlmProviderRecord> {
  throw new Error("not implemented");
}

export async function registerLlmProvider(
  _pool: TenantPool,
  _ctx: TenantContext,
  _input: LlmProviderInput,
  _actor: { kind: "user" | "service" | "system"; id: string },
  _deps: { clock: Clock },
): Promise<LlmProviderRecord> {
  throw new Error("not implemented");
}

export async function listLlmProviders(
  _pool: TenantPool,
  _ctx: TenantContext,
): Promise<LlmProviderRecord[]> {
  throw new Error("not implemented");
}

export async function getLlmProvider(
  _pool: TenantPool,
  _ctx: TenantContext,
  _id: string,
): Promise<LlmProviderRecord | null> {
  throw new Error("not implemented");
}

export function isValidBasePath(_value: unknown): _value is string {
  throw new Error("not implemented");
}
