// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Api } from "../admin/shared.ts";
import type { StepRenderer } from "./step-renderers.ts";
import type { StepView } from "./types.ts";

export interface LlmCallView {
  callId: string;
  nodeId: string;
  effectSeq: number;
  turn: number;
  attempt: number;
  generation: number;
  state: "sent" | "received" | "reissued" | "superseded" | "failed";
  modelAlias: string;
  providerId: string;
  snapshotResolved: string;
  snapshotReported: string | null;
  requestDigest: string;
  responseDigest: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: number | null;
  currency: string | null;
  taint: string[];
  reissueCount: number;
  supersedes: string | null;
  decisionId: string | null;
  errorCode: string | null;
  startedAt: string;
  endedAt: string | null;
  attempts: {
    issuedAt: string;
    requestDigest: string;
    responseDigest: string | null;
    inputTokens: number | null;
    outputTokens: number | null;
    costMicros: number | null;
    outcome: string;
  }[];
}

export function parseLlmCall(_raw: unknown): LlmCallView | null {
  throw new Error("not implemented");
}

export async function loadLlmCalls(_api: Api<"get">, _runId: string): Promise<readonly LlmCallView[]> {
  throw new Error("not implemented");
}

export function callsOfStep(_calls: readonly LlmCallView[], _nodeId: string): LlmCallView[] {
  throw new Error("not implemented");
}

export function costText(_micros: number | null, _currency: string | null): string {
  throw new Error("not implemented");
}

export function tokensText(_calls: readonly LlmCallView[]): string {
  throw new Error("not implemented");
}

export function callsText(_calls: readonly LlmCallView[]): string {
  throw new Error("not implemented");
}

export function snapshotText(_call: LlmCallView | null): string {
  throw new Error("not implemented");
}

export interface TaintBadge {
  text: string;
  tone: "danger" | "warning" | "neutral";
}

export function taintBadges(_taint: readonly string[]): TaintBadge[] {
  throw new Error("not implemented");
}

export interface LlmCallRow {
  text: string;
  badges: TaintBadge[];
  details: { term: string; value: string }[];
}

export function callRows(_call: LlmCallView): LlmCallRow {
  throw new Error("not implemented");
}

export type LlmCallsLoad =
  | { phase: "loading" }
  | { phase: "ready"; calls: readonly LlmCallView[] }
  | { phase: "error"; error: unknown };

export type LlmCallsSection =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "empty"; text: string }
  | { kind: "rows"; rows: LlmCallRow[] };

export function llmCallsWanted(_steps: readonly StepView[]): boolean {
  throw new Error("not implemented");
}

export function llmCallsSection(
  _steps: readonly StepView[],
  _load: LlmCallsLoad | undefined,
): LlmCallsSection {
  throw new Error("not implemented");
}

export const llmRenderers: readonly StepRenderer[] = [];
