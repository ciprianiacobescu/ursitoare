import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import { parseCursorPage } from "../kit/data/page-fetcher.ts";
import type { StepRenderer, StepRendererExtra } from "./step-renderers.ts";
import type { StepView } from "./types.ts";

const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const MAX_PAGES = 20;
const MAX_TAINT = 16;
const MAX_ATTEMPTS = 64;
const UNREADABLE = "Invalid LLM calls";
const STATES: ReadonlySet<string> = new Set(["sent", "received", "reissued", "superseded", "failed"]);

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function cleanString(value: unknown, min: number, max: number): value is string {
  return typeof value === "string" && value.length >= min && value.length <= max;
}

function nullableString(value: unknown, max: number): value is string | null {
  return value === null || cleanString(value, 1, max);
}

function isNonNegativeSafeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || isNonNegativeSafeInteger(value);
}

function isState(value: unknown): value is LlmCallView["state"] {
  return typeof value === "string" && STATES.has(value);
}

function parseAttempt(raw: unknown): LlmCallView["attempts"][number] | null {
  if (!isRecord(raw)) return null;
  const { issuedAt, requestDigest, responseDigest, inputTokens, outputTokens, costMicros, outcome } = raw;
  if (!cleanString(issuedAt, 1, 64)) return null;
  if (!cleanString(requestDigest, 1, 256)) return null;
  if (!nullableString(responseDigest, 256)) return null;
  if (!isNullableNumber(inputTokens)) return null;
  if (!isNullableNumber(outputTokens)) return null;
  if (!isNullableNumber(costMicros)) return null;
  if (!cleanString(outcome, 1, 512)) return null;
  return { issuedAt, requestDigest, responseDigest, inputTokens, outputTokens, costMicros, outcome };
}

export function parseLlmCall(raw: unknown): LlmCallView | null {
  if (!isRecord(raw)) return null;
  const {
    callId,
    nodeId,
    effectSeq,
    turn,
    attempt,
    generation,
    state,
    modelAlias,
    providerId,
    snapshotResolved,
    snapshotReported,
    requestDigest,
    responseDigest,
    inputTokens,
    outputTokens,
    costMicros,
    currency,
    taint,
    reissueCount,
    supersedes,
    decisionId,
    errorCode,
    startedAt,
    endedAt,
    attempts,
  } = raw;
  if (!cleanString(callId, 1, 512)) return null;
  if (!cleanString(nodeId, 1, 512)) return null;
  if (!isNonNegativeSafeInteger(effectSeq)) return null;
  if (!isNonNegativeSafeInteger(turn)) return null;
  if (!isNonNegativeSafeInteger(attempt)) return null;
  if (!isNonNegativeSafeInteger(generation)) return null;
  if (!isState(state)) return null;
  if (!cleanString(modelAlias, 1, 512)) return null;
  if (!cleanString(providerId, 1, 512)) return null;
  if (!cleanString(snapshotResolved, 1, 512)) return null;
  if (!nullableString(snapshotReported, 512)) return null;
  if (!cleanString(requestDigest, 1, 256)) return null;
  if (!nullableString(responseDigest, 256)) return null;
  if (!isNullableNumber(inputTokens)) return null;
  if (!isNullableNumber(outputTokens)) return null;
  if (!isNullableNumber(costMicros)) return null;
  if (!nullableString(currency, 8)) return null;
  if (!Array.isArray(taint) || taint.length > MAX_TAINT) return null;
  const cleanTaint: string[] = [];
  for (const label of taint as unknown[]) {
    if (!cleanString(label, 1, 64)) return null;
    cleanTaint.push(label);
  }
  if (!isNonNegativeSafeInteger(reissueCount)) return null;
  if (!nullableString(supersedes, 512)) return null;
  if (!nullableString(decisionId, 512)) return null;
  if (!nullableString(errorCode, 512)) return null;
  if (!cleanString(startedAt, 1, 64)) return null;
  if (!nullableString(endedAt, 64)) return null;
  if (!Array.isArray(attempts) || attempts.length > MAX_ATTEMPTS) return null;
  const cleanAttempts: LlmCallView["attempts"] = [];
  for (const item of attempts as unknown[]) {
    const parsed = parseAttempt(item);
    if (parsed === null) return null;
    cleanAttempts.push(parsed);
  }
  return {
    callId,
    nodeId,
    effectSeq,
    turn,
    attempt,
    generation,
    state,
    modelAlias,
    providerId,
    snapshotResolved,
    snapshotReported,
    requestDigest,
    responseDigest,
    inputTokens,
    outputTokens,
    costMicros,
    currency,
    taint: cleanTaint,
    reissueCount,
    supersedes,
    decisionId,
    errorCode,
    startedAt,
    endedAt,
    attempts: cleanAttempts,
  };
}

export async function loadLlmCalls(api: Api<"get">, runId: string): Promise<readonly LlmCallView[]> {
  if (typeof runId !== "string" || !RUN_ID_PATTERN.test(runId)) {
    throw new RangeError("runId must match ^[A-Za-z0-9_-]{1,128}$");
  }
  const calls: LlmCallView[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const opts = cursor === null ? undefined : { query: { cursor } };
    const body: unknown = await api.get<unknown>(`/runs/${runId}/llm-calls`, opts);
    const parsedPage = parseCursorPage(body);
    if (parsedPage === null) {
      throw new ApiRequestError(200, "INVALID_RESPONSE", UNREADABLE);
    }
    for (const raw of parsedPage.items) {
      const view = parseLlmCall(raw);
      if (view === null) {
        throw new ApiRequestError(200, "INVALID_RESPONSE", UNREADABLE);
      }
      calls.push(view);
    }
    if (parsedPage.next_cursor === null) return calls;
    cursor = parsedPage.next_cursor;
  }
  return calls;
}

export function callsOfStep(calls: readonly LlmCallView[], nodeId: string): LlmCallView[] {
  return calls
    .filter((call) => call.nodeId === nodeId)
    .sort((left, right) => left.attempt - right.attempt || left.generation - right.generation);
}

export function costText(micros: number | null, currency: string | null): string {
  if (micros === null || currency === null || !Number.isSafeInteger(micros) || micros < 0) {
    return "cost unknown";
  }
  const whole = Math.trunc(micros / 1_000_000);
  const fraction = micros % 1_000_000;
  return `${whole}.${String(fraction).padStart(6, "0")} ${currency}`;
}

export function tokensText(calls: readonly LlmCallView[]): string {
  let input = 0;
  let output = 0;
  let reported = false;
  for (const call of calls) {
    if (call.inputTokens === null && call.outputTokens === null) continue;
    reported = true;
    input += call.inputTokens ?? 0;
    output += call.outputTokens ?? 0;
  }
  return reported ? `in ${input}, out ${output}` : "tokens unknown";
}

export function callsText(calls: readonly LlmCallView[]): string {
  if (calls.length === 0) return "no calls";
  const retries = calls.filter((call) => call.attempt > 1).length;
  const reissued = calls.some((call) => call.reissueCount > 0);
  const notes: string[] = [];
  if (retries > 0) notes.push(`${retries} schema ${retries === 1 ? "retry" : "retries"}`);
  if (reissued) notes.push("re-issued");
  const count = `${calls.length} ${calls.length === 1 ? "call" : "calls"}`;
  return notes.length === 0 ? count : `${count} (${notes.join(", ")})`;
}

export function snapshotText(call: LlmCallView | null): string {
  if (call === null) return "unknown";
  if (call.snapshotReported === null || call.snapshotReported === call.snapshotResolved) {
    return call.snapshotResolved;
  }
  return `${call.snapshotResolved} (reported ${call.snapshotReported})`;
}

export interface TaintBadge {
  text: string;
  tone: "danger" | "warning" | "neutral";
}

function taintTone(label: string): TaintBadge["tone"] {
  if (label === "untrusted") return "danger";
  if (label === "extracted") return "warning";
  return "neutral";
}

function toneRank(tone: TaintBadge["tone"]): number {
  if (tone === "danger") return 0;
  if (tone === "warning") return 1;
  return 2;
}

export function taintBadges(taint: readonly string[]): TaintBadge[] {
  const unique = [...new Set(taint)];
  unique.sort((left, right) => {
    const byTone = toneRank(taintTone(left)) - toneRank(taintTone(right));
    if (byTone !== 0) return byTone;
    return left < right ? -1 : left > right ? 1 : 0;
  });
  return unique.map((text) => ({ text, tone: taintTone(text) }));
}

export interface LlmCallRow {
  text: string;
  badges: TaintBadge[];
  details: { term: string; value: string }[];
}

export function callRows(call: LlmCallView): LlmCallRow {
  const details: { term: string; value: string }[] = [
    { term: "Call id", value: call.callId },
    { term: "Model alias", value: call.modelAlias },
    { term: "Snapshot", value: snapshotText(call) },
    { term: "Tokens", value: tokensText([call]) },
    { term: "Cost", value: costText(call.costMicros, call.currency) },
    {
      term: "Attempts",
      value: call.attempts.map((attempt, index) => `${index + 1}: ${attempt.outcome}`).join(", "),
    },
  ];
  if (call.errorCode !== null) {
    details.push({ term: "Error code", value: call.errorCode });
  }
  return {
    text: `${call.nodeId} · attempt ${call.attempt} · ${call.state}`,
    badges: taintBadges(call.taint),
    details,
  };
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

export function llmCallsWanted(steps: readonly StepView[]): boolean {
  return steps.some((step) => step.kind.startsWith("llm."));
}

export function llmCallsSection(steps: readonly StepView[], load: LlmCallsLoad | undefined): LlmCallsSection {
  if (!llmCallsWanted(steps)) return { kind: "hidden" };
  if (load === undefined || load.phase === "loading") return { kind: "loading" };
  if (load.phase === "error") return { kind: "error", message: "LLM call details could not be loaded." };
  if (load.calls.length === 0) return { kind: "empty", text: "No LLM calls were recorded." };
  return { kind: "rows", rows: load.calls.map(callRows) };
}

type DetailPair = { term: string; value: string };

function lastCall(calls: readonly LlmCallView[]): LlmCallView | null {
  let last: LlmCallView | null = null;
  for (const call of calls) {
    if (
      last === null ||
      call.attempt > last.attempt ||
      (call.attempt === last.attempt && call.generation > last.generation)
    ) {
      last = call;
    }
  }
  return last;
}

function outputTaintText(calls: readonly LlmCallView[]): string {
  if (calls.length === 0) return "unknown";
  const labels = calls.flatMap((call) => call.taint);
  if (labels.length === 0) return "none";
  return taintBadges(labels)
    .map((badge) => badge.text)
    .join(", ");
}

function costOfCalls(calls: readonly LlmCallView[]): string {
  let total = 0;
  let reported = false;
  for (const call of calls) {
    if (call.costMicros !== null) {
      total += call.costMicros;
      reported = true;
    }
  }
  if (!reported) return "cost unknown";
  return costText(total, lastCall(calls)?.currency ?? null);
}

function llmDetails(step: StepView, extra?: StepRendererExtra): DetailPair[] {
  const calls = (extra?.calls ?? []) as readonly LlmCallView[];
  const last = lastCall(calls);
  return [
    { term: "Input taint", value: step.taint.length > 0 ? step.taint.join(", ") : "none" },
    { term: "Output taint", value: outputTaintText(calls) },
    { term: "Model alias", value: last?.modelAlias ?? "unknown" },
    { term: "Snapshot", value: snapshotText(last) },
    { term: "Calls", value: callsText(calls) },
    { term: "Tokens", value: tokensText(calls) },
    { term: "Cost", value: costOfCalls(calls) },
  ];
}

function llmLabel(step: StepView): string {
  return step.outcome === null ? step.kind : `${step.kind}: ${step.outcome}`;
}

export const llmRenderers: readonly StepRenderer[] = ["llm.extract", "llm.generate", "llm.decide"].map((kind) => ({
  kind,
  label: llmLabel,
  details: llmDetails,
}));
