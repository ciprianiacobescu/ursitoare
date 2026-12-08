// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import type { Price } from "./price.ts";

export type { Price } from "./price.ts";

export interface CallKey {
  lineageId: string;
  nodeId: string;
  effectSeq: number;
  turn: number;
  attempt: number;
  generation: number;
}

const KEY_PART = /^[A-Za-z0-9._-]{1,128}$/;
const MAX_INT = 2147483647;

function invalid(field: string): JournalError {
  return new JournalError("JOURNAL_INVALID", `invalid call key part: ${field}`, { field });
}

function checkPart(key: CallKey, field: "lineageId" | "nodeId"): void {
  if (!KEY_PART.test(key[field])) {
    throw invalid(field);
  }
}

function checkInteger(key: CallKey, field: "effectSeq" | "turn" | "attempt" | "generation"): void {
  const min = field === "attempt" ? 1 : 0;
  const value = key[field];
  if (!Number.isInteger(value) || value < min || value > MAX_INT) {
    throw invalid(field);
  }
}

export function callId(key: CallKey): string {
  checkPart(key, "lineageId");
  checkPart(key, "nodeId");
  checkInteger(key, "effectSeq");
  checkInteger(key, "turn");
  checkInteger(key, "attempt");
  checkInteger(key, "generation");
  return `${key.lineageId}:${key.nodeId}:${key.effectSeq}:${key.turn}:${key.attempt}:${key.generation}`;
}

export type JournalState = "sent" | "received" | "reissued" | "superseded" | "failed";

export type JournalErrorCode =
  | "JOURNAL_INVALID"
  | "JOURNAL_MISMATCH"
  | "JOURNAL_SUPERSEDED"
  | "JOURNAL_NOT_FOUND"
  | "JOURNAL_UNAVAILABLE";

export class JournalError extends Error {
  readonly code: JournalErrorCode;
  readonly details: Readonly<Record<string, string>>;

  constructor(code: JournalErrorCode, message: string, details: Record<string, string> = {}) {
    super(message);
    this.name = "JournalError";
    this.code = code;
    this.details = details;
  }
}

export interface CallAttempt {
  issuedAt: string;
  requestDigest: string;
  responseDigest: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: number | null;
  outcome: "pending" | "received" | "failed";
}

export interface CallBegin {
  runId: string;
  key: CallKey;
  requestDigest: string;
  requestRef: string | null;
  modelAlias: string;
  providerId: string;
  snapshotResolved: string;
  taint?: readonly string[];
  onMismatch: "fail" | "live";
  at: Date;
}

export interface CallRecord {
  callId: string;
  key: CallKey;
  runId: string;
  state: JournalState;
  requestDigest: string;
  requestRef: string | null;
  responseRef: string | null;
  responseDigest: string | null;
  modelAlias: string;
  providerId: string;
  snapshotResolved: string;
  snapshotReported: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: number | null;
  currency: string | null;
  taint: readonly string[];
  attempts: readonly CallAttempt[];
  reissueCount: number;
  supersedes: string | null;
  decisionId: string | null;
  errorCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export type BeginResult =
  | { action: "call"; callId: string; key: CallKey; reissue: boolean; supersedes: string | null }
  | { action: "reuse"; callId: string; record: CallRecord };

export interface CallEnd {
  callId: string;
  requestDigest: string;
  responseRef: string | null;
  responseDigest: string;
  snapshotReported: string | null;
  usage: { inputTokens: number | null; outputTokens: number | null };
  price: Price | null;
  decisionId: string | null;
  at: Date;
}

export interface LlmJournal {
  begin(ctx: TenantContext, input: CallBegin): Promise<BeginResult>;
  complete(ctx: TenantContext, input: CallEnd): Promise<CallRecord>;
  fail(
    ctx: TenantContext,
    input: { callId: string; errorCode: string; decisionId: string | null; at: Date },
  ): Promise<void>;
  get(ctx: TenantContext, callId: string): Promise<CallRecord | null>;
  listForRun(
    ctx: TenantContext,
    runId: string,
    page: { afterCreatedAt?: string; afterCallId?: string; limit: number },
  ): Promise<CallRecord[]>;
}

export function createLlmJournal(_pool: TenantPool): LlmJournal {
  throw new Error("not implemented");
}
