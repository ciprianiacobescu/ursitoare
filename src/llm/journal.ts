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

export function callId(_key: CallKey): string {
  throw new Error("not implemented");
}

export type JournalState = "sent" | "received" | "reissued" | "superseded" | "failed";

export type JournalErrorCode =
  | "JOURNAL_INVALID"
  | "JOURNAL_MISMATCH"
  | "JOURNAL_SUPERSEDED"
  | "JOURNAL_NOT_FOUND"
  | "JOURNAL_UNAVAILABLE";

export class JournalError extends Error {
  declare readonly code: JournalErrorCode;
  declare readonly details: Readonly<Record<string, string>>;

  constructor(_code: JournalErrorCode, message: string, _details?: Record<string, string>) {
    super(message);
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
