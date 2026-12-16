import { createHash } from "node:crypto";

import { appendAudit, formatAt } from "../audit/index.ts";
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
  readonly code: AuthorStoreErrorCode;
  readonly details: Readonly<Record<string, string | number>>;

  constructor(
    code: AuthorStoreErrorCode,
    message: string,
    details?: Record<string, string | number>,
  ) {
    super(message);
    this.name = "AuthorStoreError";
    this.code = code;
    this.details = details ?? {};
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

const REQUEST_ID_PATTERN = /^author_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MODEL_ALIAS_PATTERN = /^[a-z][a-z0-9_-]{0,63}$/;
const MAX_DESCRIPTION_CHARS = 8000;
const MAX_ROUNDS = 5;
const FINISH_OUTCOMES: readonly string[] = ["clean", "errors", "denied", "provider_error"];

function invalid(field: string, reason: string): AuthorStoreError {
  return new AuthorStoreError("AUTHOR_INVALID", "author input is invalid", { field, reason });
}

// The rule of `requestStateAfter` in src/assist, held here because registry does not import assist.
function stateAfter(
  roundNo: number,
  outcome: AuthorOutcome,
): { state: AuthorState; endReason: AuthorEnd | null } {
  if (outcome === "clean") {
    return { state: "converged", endReason: "clean" };
  }
  if (outcome === "denied" || outcome === "provider_error") {
    return { state: "ended", endReason: outcome };
  }
  if (roundNo >= MAX_ROUNDS) {
    return { state: "exhausted", endReason: "cap" };
  }
  return { state: "open", endReason: null };
}

interface RequestRow {
  request_id: string;
  flow_id: string;
  requested_by: string;
  actor_chain: string[];
  description: string;
  model_alias: string;
  base_hash: string | null;
  state: AuthorState;
  end_reason: AuthorEnd | null;
  round_count: number;
  created_at: Date;
  updated_at: Date;
}

interface RoundRow {
  request_id: string;
  round_no: number;
  state: "running" | "done";
  outcome: AuthorOutcome | null;
  version_hash: string | null;
  provider_id: string | null;
  model_alias: string;
  snapshot_resolved: string | null;
  call_id: string | null;
  request_digest: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  cost_micros: string | null;
  currency: string | null;
  decision_id: string | null;
  error_code: string | null;
  findings: JsonValue | null;
  started_at: Date;
  ended_at: Date | null;
}

const REQUEST_COLUMNS = `request_id, flow_id, requested_by, actor_chain, description, model_alias, base_hash,
  state, end_reason, round_count, created_at, updated_at`;
const ROUND_COLUMNS = `request_id, round_no, state, outcome, version_hash, provider_id, model_alias,
  snapshot_resolved, call_id, request_digest, input_tokens, output_tokens, cost_micros, currency,
  decision_id, error_code, findings, started_at, ended_at`;

function requestOf(row: RequestRow): AuthorRequestRecord {
  return {
    requestId: row.request_id,
    flowId: row.flow_id,
    requestedBy: row.requested_by,
    actorChain: [row.actor_chain[0] ?? row.requested_by, "llm-author"],
    description: row.description,
    modelAlias: row.model_alias,
    baseHash: row.base_hash,
    state: row.state,
    endReason: row.end_reason,
    roundCount: row.round_count,
    createdAt: formatAt(row.created_at),
    updatedAt: formatAt(row.updated_at),
  };
}

function roundOf(row: RoundRow): AuthorRoundRecord {
  return {
    requestId: row.request_id,
    roundNo: row.round_no,
    state: row.state,
    outcome: row.outcome,
    versionHash: row.version_hash,
    providerId: row.provider_id,
    modelAlias: row.model_alias,
    snapshotResolved: row.snapshot_resolved,
    callId: row.call_id,
    requestDigest: row.request_digest,
    inputTokens: row.input_tokens,
    outputTokens: row.output_tokens,
    costMicros: row.cost_micros === null ? null : Number(row.cost_micros),
    currency: row.currency,
    decisionId: row.decision_id,
    errorCode: row.error_code,
    findings: row.findings,
    startedAt: formatAt(row.started_at),
    endedAt: row.ended_at === null ? null : formatAt(row.ended_at),
  };
}

async function lockRequest(
  tx: TenantTx,
  ctx: TenantContext,
  requestId: string,
): Promise<AuthorRequestRecord | null> {
  const found = await tx.query<RequestRow>(
    `SELECT ${REQUEST_COLUMNS} FROM ursitoare.author_request
      WHERE tenant_id = $1 AND request_id = $2 FOR UPDATE`,
    [ctx.tenantId, requestId],
  );
  const row = found.rows[0];
  return row === undefined ? null : requestOf(row);
}

async function lockRound(
  tx: TenantTx,
  ctx: TenantContext,
  requestId: string,
  roundNo: number,
): Promise<AuthorRoundRecord | null> {
  const found = await tx.query<RoundRow>(
    `SELECT ${ROUND_COLUMNS} FROM ursitoare.author_round
      WHERE tenant_id = $1 AND request_id = $2 AND round_no = $3 FOR UPDATE`,
    [ctx.tenantId, requestId, roundNo],
  );
  const row = found.rows[0];
  return row === undefined ? null : roundOf(row);
}

function notFound(): AuthorStoreError {
  return new AuthorStoreError("AUTHOR_NOT_FOUND", "author request not found");
}

function isPastLease(round: AuthorRoundRecord, deps: { clock: Clock; leaseMs: number }): boolean {
  return deps.clock.now().getTime() - Date.parse(round.startedAt) > deps.leaseMs;
}

async function abandonRound(
  tx: TenantTx,
  ctx: TenantContext,
  request: AuthorRequestRecord,
  round: AuthorRoundRecord,
  clock: Clock,
): Promise<AuthorRoundRecord> {
  const now = clock.now().toISOString();
  await tx.query(
    `UPDATE ursitoare.author_round SET state = 'done', outcome = 'abandoned', ended_at = $4
      WHERE tenant_id = $1 AND request_id = $2 AND round_no = $3`,
    [ctx.tenantId, round.requestId, round.roundNo, now],
  );
  const next = stateAfter(round.roundNo, "abandoned");
  if (request.state === "open" && next.state !== "open") {
    await tx.query(
      `UPDATE ursitoare.author_request SET state = $3, end_reason = $4, updated_at = $5
        WHERE tenant_id = $1 AND request_id = $2`,
      [ctx.tenantId, request.requestId, next.state, next.endReason, now],
    );
  }
  const closed = await getAuthorRound(tx, ctx, round.requestId, round.roundNo);
  if (closed === null) {
    throw notFound();
  }
  return closed;
}

async function insertRound(
  tx: TenantTx,
  ctx: TenantContext,
  requestId: string,
  roundNo: number,
  modelAlias: string,
  startedAt: string,
): Promise<AuthorRoundRecord> {
  await tx.query(
    `INSERT INTO ursitoare.author_round (tenant_id, request_id, round_no, state, model_alias, started_at)
     VALUES ($1, $2, $3, 'running', $4, $5)`,
    [ctx.tenantId, requestId, roundNo, modelAlias, startedAt],
  );
  const created = await getAuthorRound(tx, ctx, requestId, roundNo);
  if (created === null) {
    throw notFound();
  }
  return created;
}

export async function createAuthorRequestTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: {
    requestId: string;
    flowId: string;
    requestedBy: string;
    description: string;
    modelAlias: string;
    baseHash: string | null;
  },
  deps: { clock: Clock },
): Promise<AuthorRoundRecord> {
  if (!REQUEST_ID_PATTERN.test(input.requestId)) {
    throw invalid("requestId", "bad_form");
  }
  const chars = [...input.description].length;
  if (chars === 0) {
    throw invalid("description", "empty");
  }
  if (chars > MAX_DESCRIPTION_CHARS) {
    throw invalid("description", "too_long");
  }
  if (!MODEL_ALIAS_PATTERN.test(input.modelAlias)) {
    throw invalid("modelAlias", "bad_form");
  }
  const digest = `sha256:${createHash("sha256").update(input.description, "utf8").digest("hex")}`;
  const now = deps.clock.now().toISOString();
  await tx.query(
    `INSERT INTO ursitoare.author_request
       (tenant_id, request_id, flow_id, requested_by, actor_chain, description, description_digest,
        model_alias, base_hash, state, end_reason, round_count, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'open', NULL, 1, $10, $10)`,
    [
      ctx.tenantId,
      input.requestId,
      input.flowId,
      input.requestedBy,
      [input.requestedBy, "llm-author"],
      input.description,
      digest,
      input.modelAlias,
      input.baseHash,
      now,
    ],
  );
  const round = await insertRound(tx, ctx, input.requestId, 1, input.modelAlias, now);
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "author.request_created",
      actor: { kind: "user", id: input.requestedBy },
      target: { kind: "author_request", id: input.requestId },
      payload: {
        flowId: input.flowId,
        modelAlias: input.modelAlias,
        baseHash: input.baseHash,
        descriptionDigest: digest,
        actorChain: [input.requestedBy, "llm-author"],
      },
    },
    { clock: deps.clock },
  );
  return round;
}

export async function startRoundTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: { requestId: string; requestedBy: string },
  deps: { clock: Clock; leaseMs: number },
): Promise<AuthorRoundRecord> {
  const request = await lockRequest(tx, ctx, input.requestId);
  if (request === null || request.requestedBy !== input.requestedBy) {
    throw notFound();
  }
  if (request.state === "converged" || request.state === "ended") {
    throw new AuthorStoreError("AUTHOR_ENDED", "author request has ended");
  }
  if (request.state === "exhausted") {
    throw new AuthorStoreError("AUTHOR_EXHAUSTED", "author request has no rounds left");
  }
  const exhausted = request.roundCount >= MAX_ROUNDS;
  const last = await lockRound(tx, ctx, request.requestId, request.roundCount);
  if (last !== null && last.state === "running") {
    if (!isPastLease(last, deps)) {
      throw exhausted
        ? new AuthorStoreError("AUTHOR_EXHAUSTED", "author request has no rounds left")
        : new AuthorStoreError("AUTHOR_RUNNING", "an author round is running");
    }
    await abandonRound(tx, ctx, request, last, deps.clock);
  }
  if (exhausted) {
    throw new AuthorStoreError("AUTHOR_EXHAUSTED", "author request has no rounds left");
  }
  const roundCount = request.roundCount + 1;
  const now = deps.clock.now().toISOString();
  await tx.query(
    `UPDATE ursitoare.author_request SET round_count = $3, updated_at = $4
      WHERE tenant_id = $1 AND request_id = $2`,
    [ctx.tenantId, request.requestId, roundCount, now],
  );
  return insertRound(tx, ctx, request.requestId, roundCount, request.modelAlias, now);
}

export async function closeStaleRoundTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: { requestId: string; roundNo: number },
  deps: { clock: Clock; leaseMs: number },
): Promise<AuthorRoundRecord> {
  const request = await lockRequest(tx, ctx, input.requestId);
  if (request === null) {
    throw notFound();
  }
  const round = await lockRound(tx, ctx, input.requestId, input.roundNo);
  if (round === null) {
    throw notFound();
  }
  if (round.state !== "running") {
    throw new AuthorStoreError("AUTHOR_NOT_RUNNING", "author round is not running");
  }
  if (!isPastLease(round, deps)) {
    throw new AuthorStoreError("AUTHOR_RUNNING", "an author round is running");
  }
  return abandonRound(tx, ctx, request, round, deps.clock);
}

export async function finishRoundTx(
  tx: TenantTx,
  ctx: TenantContext,
  input: AuthorRoundResult,
  actor: { kind: "user"; id: string },
  deps: { clock: Clock },
  save: ((tx: TenantTx) => Promise<string | null>) | null,
): Promise<{ request: AuthorRequestRecord; round: AuthorRoundRecord }> {
  if (!FINISH_OUTCOMES.includes(input.outcome)) {
    throw invalid("outcome", "bad_value");
  }
  const request = await lockRequest(tx, ctx, input.requestId);
  if (request === null) {
    throw notFound();
  }
  const round = await lockRound(tx, ctx, input.requestId, input.roundNo);
  if (round === null) {
    throw notFound();
  }
  if (round.state !== "running") {
    throw new AuthorStoreError("AUTHOR_NOT_RUNNING", "author round is not running");
  }
  const versionHash = save === null ? null : await save(tx);
  const now = deps.clock.now().toISOString();
  await tx.query(
    `UPDATE ursitoare.author_round
        SET state = 'done', outcome = $4, version_hash = $5, provider_id = $6, snapshot_resolved = $7,
            call_id = $8, request_digest = $9, input_tokens = $10, output_tokens = $11,
            cost_micros = $12, currency = $13, decision_id = $14, error_code = $15,
            findings = $16::jsonb, ended_at = $17
      WHERE tenant_id = $1 AND request_id = $2 AND round_no = $3`,
    [
      ctx.tenantId,
      input.requestId,
      input.roundNo,
      input.outcome,
      versionHash,
      input.providerId,
      input.snapshotResolved,
      input.callId,
      input.requestDigest,
      input.inputTokens,
      input.outputTokens,
      input.costMicros,
      input.currency,
      input.decisionId,
      input.errorCode,
      JSON.stringify(input.findings),
      now,
    ],
  );
  const next = stateAfter(input.roundNo, input.outcome);
  await tx.query(
    `UPDATE ursitoare.author_request SET state = $3, end_reason = $4, updated_at = $5
      WHERE tenant_id = $1 AND request_id = $2`,
    [ctx.tenantId, input.requestId, next.state, next.endReason, now],
  );
  await appendAudit(
    tx,
    ctx,
    {
      eventType: "author.round_completed",
      actor,
      target: { kind: "author_request", id: input.requestId },
      payload: {
        flowId: request.flowId,
        round: input.roundNo,
        outcome: input.outcome,
        versionHash,
        modelAlias: round.modelAlias,
        decisionId: input.decisionId,
        usageIn: input.inputTokens,
        usageOut: input.outputTokens,
        costMicros: input.costMicros,
        currency: input.currency,
        errorCode: input.errorCode,
        actorChain: [...request.actorChain],
      },
    },
    { clock: deps.clock },
  );
  const updatedRequest = await getAuthorRequest(tx, ctx, input.requestId);
  const updatedRound = await getAuthorRound(tx, ctx, input.requestId, input.roundNo);
  if (updatedRequest === null || updatedRound === null) {
    throw notFound();
  }
  return { request: updatedRequest, round: updatedRound };
}

export async function getAuthorRequest(
  tx: TenantTx,
  ctx: TenantContext,
  requestId: string,
): Promise<AuthorRequestRecord | null> {
  const found = await tx.query<RequestRow>(
    `SELECT ${REQUEST_COLUMNS} FROM ursitoare.author_request WHERE tenant_id = $1 AND request_id = $2`,
    [ctx.tenantId, requestId],
  );
  const row = found.rows[0];
  return row === undefined ? null : requestOf(row);
}

export async function getAuthorRound(
  tx: TenantTx,
  ctx: TenantContext,
  requestId: string,
  roundNo: number,
): Promise<AuthorRoundRecord | null> {
  const found = await tx.query<RoundRow>(
    `SELECT ${ROUND_COLUMNS} FROM ursitoare.author_round
      WHERE tenant_id = $1 AND request_id = $2 AND round_no = $3`,
    [ctx.tenantId, requestId, roundNo],
  );
  const row = found.rows[0];
  return row === undefined ? null : roundOf(row);
}
