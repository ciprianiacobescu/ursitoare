// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { JsonValue } from "../authoring/index.ts";
import type { Clock } from "../core/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";

export type AuthorStoreErrorCode =
  | "AUTHOR_NOT_FOUND"
  | "AUTHOR_ENDED"
  | "AUTHOR_EXHAUSTED"
  | "AUTHOR_RUNNING"
  | "AUTHOR_NOT_RUNNING"
  | "AUTHOR_INVALID";

export class AuthorStoreError extends Error {
  declare readonly code: AuthorStoreErrorCode;
  declare readonly details: Readonly<Record<string, string | number>>;

  constructor(
    _code: AuthorStoreErrorCode,
    message: string,
    _details?: Record<string, string | number>,
  ) {
    super(message);
  }
}

export type AuthorOutcome = "clean" | "errors" | "denied" | "provider_error" | "abandoned";

export type AuthorState = "open" | "converged" | "exhausted" | "ended";

export type AuthorEnd = "clean" | "cap" | "denied" | "provider_error";

export interface AuthorRequestRecord {
  requestId: string;
  flowId: string;
  requestedBy: string;
  actorChain: readonly [string, "llm-author"];
  description: string;
  modelAlias: string;
  baseHash: string | null;
  state: AuthorState;
  endReason: AuthorEnd | null;
  roundCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuthorRoundRecord {
  requestId: string;
  roundNo: number;
  state: "running" | "done";
  outcome: AuthorOutcome | null;
  versionHash: string | null;
  providerId: string | null;
  modelAlias: string;
  snapshotResolved: string | null;
  callId: string | null;
  requestDigest: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: number | null;
  currency: string | null;
  decisionId: string | null;
  errorCode: string | null;
  findings: JsonValue | null;
  startedAt: string;
  endedAt: string | null;
}

export type AuthorRoundResult = {
  requestId: string;
  roundNo: number;
  outcome: Exclude<AuthorOutcome, "abandoned">;
  findings: JsonValue;
} & Pick<
  AuthorRoundRecord,
  | "providerId"
  | "snapshotResolved"
  | "callId"
  | "requestDigest"
  | "inputTokens"
  | "outputTokens"
  | "costMicros"
  | "currency"
  | "decisionId"
  | "errorCode"
>;

export function createAuthorRequestTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: {
    requestId: string;
    flowId: string;
    requestedBy: string;
    description: string;
    modelAlias: string;
    baseHash: string | null;
  },
  _deps: { clock: Clock },
): Promise<AuthorRoundRecord> {
  throw new Error("not implemented");
}

export function startRoundTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: { requestId: string; requestedBy: string },
  _deps: { clock: Clock; leaseMs: number },
): Promise<AuthorRoundRecord> {
  throw new Error("not implemented");
}

export function closeStaleRoundTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: { requestId: string; roundNo: number },
  _deps: { clock: Clock; leaseMs: number },
): Promise<AuthorRoundRecord> {
  throw new Error("not implemented");
}

export function finishRoundTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: AuthorRoundResult,
  _actor: { kind: "user"; id: string },
  _deps: { clock: Clock },
  _save: ((tx: TenantTx) => Promise<string | null>) | null,
): Promise<{ request: AuthorRequestRecord; round: AuthorRoundRecord }> {
  throw new Error("not implemented");
}

export function getAuthorRequest(
  _tx: TenantTx,
  _ctx: TenantContext,
  _requestId: string,
): Promise<AuthorRequestRecord | null> {
  throw new Error("not implemented");
}

export function getAuthorRound(
  _tx: TenantTx,
  _ctx: TenantContext,
  _requestId: string,
  _roundNo: number,
): Promise<AuthorRoundRecord | null> {
  throw new Error("not implemented");
}
