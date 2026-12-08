// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { QueryResultRow } from "pg";

import { TenancyError, withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { priceOf } from "./price.ts";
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

const RUN_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const DIGEST_PATTERN = /^[0-9a-f]{64}$/;
const TAINT_LABEL_PATTERN = /^[a-z][a-z0-9_]{0,31}$/;
const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/;
const INTEGER_PART_PATTERN = /^(?:0|[1-9][0-9]*)$/;
const MAX_TAINT_LABELS = 8;
const MAX_MODEL_ALIAS = 64;
const MAX_PROVIDER_ID = 32;
const MAX_SNAPSHOT = 128;

const SELECT_ROW = `SELECT state, request_digest, model_alias, provider_id, snapshot_resolved, attempts,
       reissue_count, generation
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND call_id = $2`;

const SELECT_FAMILY_HEAD = `SELECT call_id, state, request_digest, model_alias, provider_id,
       snapshot_resolved, attempts, reissue_count, generation
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND lineage_id = $2 AND node_id = $3 AND effect_seq = $4
   AND turn = $5 AND attempt = $6
 ORDER BY generation DESC
 LIMIT 1`;

const FULL_COLUMNS = `call_id, lineage_id, node_id, effect_seq, turn, attempt, generation,
       run_id, state, request_digest, request_ref, response_ref, response_digest,
       model_alias, provider_id, snapshot_resolved, snapshot_reported,
       input_tokens::text AS input_tokens, output_tokens::text AS output_tokens,
       cost_micros::text AS cost_micros, currency, taint, attempts, reissue_count, supersedes,
       decision_id, error_code,
       to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS created_at,
       to_char(updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS updated_at`;

const SELECT_FULL = `SELECT ${FULL_COLUMNS}
  FROM ursitoare.llm_call
 WHERE tenant_id = $1 AND call_id = $2`;

const RUN_EXISTS = "SELECT 1 FROM ursitoare.run WHERE tenant_id = $1 AND run_id = $2";

const INSERT_ROW = `INSERT INTO ursitoare.llm_call (
  tenant_id, call_id, created_at, run_id, lineage_id, node_id, effect_seq, turn, attempt,
  generation, state, request_digest, request_ref, model_alias, provider_id, snapshot_resolved,
  taint, attempts, reissue_count, supersedes, decision_id, error_code, updated_at
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'sent', $11, $12, $13, $14, $15,
          $16::text[], $17::jsonb, 0, NULL, NULL, NULL, $3)`;

const INSERT_SUPERSEDE = `INSERT INTO ursitoare.llm_call (
  tenant_id, call_id, created_at, run_id, lineage_id, node_id, effect_seq, turn, attempt,
  generation, state, request_digest, request_ref, model_alias, provider_id, snapshot_resolved,
  taint, attempts, reissue_count, supersedes, decision_id, error_code, updated_at
) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'sent', $11, $12, $13, $14, $15,
          $16::text[], $17::jsonb, 0, $18, NULL, NULL, $3)`;

const UPDATE_SUPERSEDE = `UPDATE ursitoare.llm_call
   SET state = 'superseded', updated_at = $3
 WHERE tenant_id = $1 AND call_id = $2`;

const UPDATE_REISSUE = `UPDATE ursitoare.llm_call
   SET state = 'reissued', request_digest = $3, request_ref = $4, attempts = $5::jsonb,
       reissue_count = reissue_count + 1, updated_at = $6
 WHERE tenant_id = $1 AND call_id = $2`;

const UPDATE_RETRY = `UPDATE ursitoare.llm_call
   SET state = 'sent', request_digest = $3, request_ref = $4, attempts = $5::jsonb,
       error_code = NULL, updated_at = $6
 WHERE tenant_id = $1 AND call_id = $2`;

const UPDATE_COMPLETE = `UPDATE ursitoare.llm_call
   SET state = 'received', response_ref = $3, response_digest = $4, snapshot_reported = $5,
       input_tokens = $6, output_tokens = $7, cost_micros = $8, currency = $9,
       attempts = $10::jsonb, decision_id = $11, updated_at = $12
 WHERE tenant_id = $1 AND call_id = $2`;

const UPDATE_FAIL = `UPDATE ursitoare.llm_call
   SET state = 'failed', error_code = $3, decision_id = $4, attempts = $5::jsonb, updated_at = $6
 WHERE tenant_id = $1 AND call_id = $2`;

interface BeginRow extends QueryResultRow {
  state: string;
  request_digest: string;
  model_alias: string;
  provider_id: string;
  snapshot_resolved: string;
  attempts: CallAttempt[];
  reissue_count: number;
  generation: number;
}

interface FamilyHeadRow extends BeginRow {
  call_id: string;
}

interface FullRow extends QueryResultRow {
  call_id: string;
  lineage_id: string;
  node_id: string;
  effect_seq: number;
  turn: number;
  attempt: number;
  generation: number;
  run_id: string;
  state: JournalState;
  request_digest: string;
  request_ref: string | null;
  response_ref: string | null;
  response_digest: string | null;
  model_alias: string;
  provider_id: string;
  snapshot_resolved: string;
  snapshot_reported: string | null;
  input_tokens: string | null;
  output_tokens: string | null;
  cost_micros: string | null;
  currency: string | null;
  taint: string[];
  attempts: CallAttempt[];
  reissue_count: number;
  supersedes: string | null;
  decision_id: string | null;
  error_code: string | null;
  created_at: string;
  updated_at: string;
}

function invalidField(field: string): JournalError {
  return new JournalError("JOURNAL_INVALID", `invalid journal field: ${field}`, { field });
}

function textWithin(value: unknown, min: number, max: number): value is string {
  return (
    typeof value === "string" &&
    value.length >= min &&
    value.length <= max &&
    value.isWellFormed() &&
    !value.includes("\u0000")
  );
}

function validDate(value: unknown): value is Date {
  return value instanceof Date && !Number.isNaN(value.getTime());
}

function readLabels(taint: CallBegin["taint"]): readonly string[] {
  if (taint === undefined) {
    return [];
  }
  if (!Array.isArray(taint) || taint.length > MAX_TAINT_LABELS) {
    throw invalidField("taint");
  }
  for (const label of taint) {
    if (typeof label !== "string" || !TAINT_LABEL_PATTERN.test(label)) {
      throw invalidField("taint");
    }
  }
  return taint;
}

function sortedLabels(labels: readonly string[]): string[] {
  return [...new Set([...labels, "extracted"])].sort();
}

function attemptOf(at: Date, requestDigest: string): CallAttempt {
  return {
    issuedAt: at.toISOString(),
    requestDigest,
    responseDigest: null,
    inputTokens: null,
    outputTokens: null,
    costMicros: null,
    outcome: "pending",
  };
}

function validateBegin(input: CallBegin): {
  callId: string;
  family: string;
  labels: string[];
} {
  if (typeof input !== "object" || input === null) {
    throw invalidField("runId");
  }
  if (typeof input.runId !== "string" || !RUN_ID_PATTERN.test(input.runId)) {
    throw invalidField("runId");
  }
  const id = callId(input.key);
  if (typeof input.requestDigest !== "string" || !DIGEST_PATTERN.test(input.requestDigest)) {
    throw invalidField("requestDigest");
  }
  if (
    input.requestRef !== null &&
    (typeof input.requestRef !== "string" || !DIGEST_PATTERN.test(input.requestRef))
  ) {
    throw invalidField("requestRef");
  }
  if (!textWithin(input.modelAlias, 1, MAX_MODEL_ALIAS)) {
    throw invalidField("modelAlias");
  }
  if (!textWithin(input.providerId, 1, MAX_PROVIDER_ID)) {
    throw invalidField("providerId");
  }
  if (!textWithin(input.snapshotResolved, 1, MAX_SNAPSHOT)) {
    throw invalidField("snapshotResolved");
  }
  if (input.onMismatch !== "fail" && input.onMismatch !== "live") {
    throw invalidField("onMismatch");
  }
  if (!validDate(input.at)) {
    throw invalidField("at");
  }
  const labels = sortedLabels(readLabels(input.taint));
  const family = id.slice(0, id.lastIndexOf(":"));
  return { callId: id, family, labels };
}

function mismatchField(row: BeginRow, input: CallBegin): string | null {
  if (row.model_alias !== input.modelAlias) {
    return "modelAlias";
  }
  if (row.provider_id !== input.providerId) {
    return "providerId";
  }
  if (row.snapshot_resolved !== input.snapshotResolved) {
    return "snapshotResolved";
  }
  return null;
}

function databaseErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return undefined;
  }
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

function mapJournalError(error: unknown): unknown {
  if (error instanceof JournalError || error instanceof TenancyError) {
    return error;
  }
  const code = databaseErrorCode(error);
  if (code === "23503") {
    return new JournalError("JOURNAL_INVALID", "the run does not exist", { field: "runId" });
  }
  if (code === "U6601") {
    return new JournalError("JOURNAL_INVALID", "the state transition is not allowed", {
      reason: "state",
    });
  }
  const reason = code !== undefined && code.length === 5 ? code : "unknown";
  return new JournalError("JOURNAL_UNAVAILABLE", "the journal is unavailable", { reason });
}

function parseIntegerPart(part: string, min: number): number {
  if (!INTEGER_PART_PATTERN.test(part)) {
    throw invalidField("callId");
  }
  const value = Number(part);
  if (!Number.isInteger(value) || value < min || value > MAX_INT) {
    throw invalidField("callId");
  }
  return value;
}

function parseCallId(value: unknown): CallKey {
  if (typeof value !== "string") {
    throw invalidField("callId");
  }
  const parts = value.split(":");
  if (parts.length !== 6) {
    throw invalidField("callId");
  }
  const [lineageId, nodeId, effectSeq, turn, attempt, generation] = parts;
  if (
    lineageId === undefined ||
    nodeId === undefined ||
    effectSeq === undefined ||
    turn === undefined ||
    attempt === undefined ||
    generation === undefined ||
    !KEY_PART.test(lineageId) ||
    !KEY_PART.test(nodeId)
  ) {
    throw invalidField("callId");
  }
  return {
    lineageId,
    nodeId,
    effectSeq: parseIntegerPart(effectSeq, 0),
    turn: parseIntegerPart(turn, 0),
    attempt: parseIntegerPart(attempt, 1),
    generation: parseIntegerPart(generation, 0),
  };
}

const UTC_TIME_SIX_PATTERN = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}\.[0-9]{6}Z$/;

function validSixTime(text: unknown): text is string {
  if (typeof text !== "string" || !UTC_TIME_SIX_PATTERN.test(text)) {
    return false;
  }
  const date = new Date(`${text.slice(0, 19)}Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 19) === text.slice(0, 19);
}

function validCallId(value: unknown): value is string {
  try {
    parseCallId(value);
    return true;
  } catch {
    return false;
  }
}

function isTokenOrNull(value: unknown): value is number | null {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
}

function validateUsage(usage: unknown): {
  inputTokens: number | null;
  outputTokens: number | null;
} {
  if (typeof usage !== "object" || usage === null) {
    throw invalidField("usage");
  }
  const { inputTokens, outputTokens } = usage as {
    inputTokens?: unknown;
    outputTokens?: unknown;
  };
  if (!isTokenOrNull(inputTokens) || !isTokenOrNull(outputTokens)) {
    throw invalidField("usage");
  }
  return { inputTokens, outputTokens };
}

function priceOfOrThrow(
  usage: { inputTokens: number | null; outputTokens: number | null },
  price: Price | null,
): { costMicros: number | null; currency: string | null } {
  try {
    return priceOf(usage, price);
  } catch (error) {
    if (error instanceof RangeError) {
      throw invalidField("price");
    }
    throw error;
  }
}

function validateEnd(input: CallEnd): {
  id: string;
  key: CallKey;
  family: string;
  usage: { inputTokens: number | null; outputTokens: number | null };
  priced: { costMicros: number | null; currency: string | null };
} {
  if (typeof input !== "object" || input === null) {
    throw invalidField("callId");
  }
  const key = parseCallId(input.callId);
  const id = callId(key);
  if (typeof input.requestDigest !== "string" || !DIGEST_PATTERN.test(input.requestDigest)) {
    throw invalidField("requestDigest");
  }
  if (typeof input.responseDigest !== "string" || !DIGEST_PATTERN.test(input.responseDigest)) {
    throw invalidField("responseDigest");
  }
  if (
    input.responseRef !== null &&
    (typeof input.responseRef !== "string" || !DIGEST_PATTERN.test(input.responseRef))
  ) {
    throw invalidField("responseRef");
  }
  if (input.snapshotReported !== null && !textWithin(input.snapshotReported, 1, MAX_SNAPSHOT)) {
    throw invalidField("snapshotReported");
  }
  const usage = validateUsage(input.usage);
  const priced = priceOfOrThrow(usage, input.price);
  if (input.decisionId !== null && typeof input.decisionId !== "string") {
    throw invalidField("decisionId");
  }
  if (!validDate(input.at)) {
    throw invalidField("at");
  }
  const family = id.slice(0, id.lastIndexOf(":"));
  return { id, key, family, usage, priced };
}

function validateFail(input: {
  callId: string;
  errorCode: string;
  decisionId: string | null;
  at: Date;
}): { id: string; family: string } {
  if (typeof input !== "object" || input === null) {
    throw invalidField("callId");
  }
  const id = callId(parseCallId(input.callId));
  if (typeof input.errorCode !== "string" || !ERROR_CODE_PATTERN.test(input.errorCode)) {
    throw invalidField("errorCode");
  }
  if (input.decisionId !== null && typeof input.decisionId !== "string") {
    throw invalidField("decisionId");
  }
  if (!validDate(input.at)) {
    throw invalidField("at");
  }
  const family = id.slice(0, id.lastIndexOf(":"));
  return { id, family };
}

function notFoundError(id: string): JournalError {
  return new JournalError("JOURNAL_NOT_FOUND", "the call does not exist", { callId: id });
}

function supersededError(id: string): JournalError {
  return new JournalError("JOURNAL_SUPERSEDED", "the call is superseded", { callId: id });
}

function invalidStateError(): JournalError {
  return new JournalError("JOURNAL_INVALID", "the call state does not allow this", {
    reason: "state",
  });
}

function mismatchError(id: string, field?: string): JournalError {
  const details = field === undefined ? { callId: id } : { callId: id, field };
  return new JournalError("JOURNAL_MISMATCH", "the call fields differ", details);
}

async function lockFamily(tx: TenantTx, ctx: TenantContext, family: string): Promise<void> {
  await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
    `ursitoare:llm_call:${ctx.tenantId}:${family}`,
  ]);
}

async function selectFull(
  tx: TenantTx,
  tenantId: string,
  id: string,
): Promise<FullRow | undefined> {
  const { rows } = await tx.query<FullRow>(SELECT_FULL, [tenantId, id]);
  return rows[0];
}

async function selectFamilyHead(
  tx: TenantTx,
  tenantId: string,
  key: CallKey,
): Promise<FamilyHeadRow | undefined> {
  const { rows } = await tx.query<FamilyHeadRow>(SELECT_FAMILY_HEAD, [
    tenantId,
    key.lineageId,
    key.nodeId,
    key.effectSeq,
    key.turn,
    key.attempt,
  ]);
  return rows[0];
}

function toNumber(value: string | null): number | null {
  return value === null ? null : Number(value);
}

function toRecord(row: FullRow, id: string, key: CallKey): CallRecord {
  return {
    callId: id,
    key,
    runId: row.run_id,
    state: row.state,
    requestDigest: row.request_digest,
    requestRef: row.request_ref,
    responseRef: row.response_ref,
    responseDigest: row.response_digest,
    modelAlias: row.model_alias,
    providerId: row.provider_id,
    snapshotResolved: row.snapshot_resolved,
    snapshotReported: row.snapshot_reported,
    inputTokens: toNumber(row.input_tokens),
    outputTokens: toNumber(row.output_tokens),
    costMicros: toNumber(row.cost_micros),
    currency: row.currency,
    taint: row.taint,
    attempts: row.attempts,
    reissueCount: row.reissue_count,
    supersedes: row.supersedes,
    decisionId: row.decision_id,
    errorCode: row.error_code,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function sumReported(values: readonly (number | null)[]): number | null {
  let sum: number | null = null;
  for (const value of values) {
    if (value !== null) {
      sum = (sum ?? 0) + value;
    }
  }
  return sum;
}

function lastAttempt(attempts: readonly CallAttempt[]): CallAttempt | undefined {
  return attempts[attempts.length - 1];
}

async function completeCall(
  pool: TenantPool,
  ctx: TenantContext,
  input: CallEnd,
): Promise<CallRecord> {
  const { id, key, family, usage, priced } = validateEnd(input);

  try {
    return await withTenantTx(pool, ctx, async (tx) => {
      await lockFamily(tx, ctx, family);
      const row = await selectFull(tx, ctx.tenantId, id);
      if (row === undefined) {
        throw notFoundError(id);
      }
      if (row.state === "superseded") {
        throw supersededError(id);
      }
      if (row.state === "failed") {
        throw invalidStateError();
      }
      if (input.requestDigest !== row.request_digest) {
        throw mismatchError(id, "request_digest");
      }
      if (row.state === "received") {
        if (input.responseDigest === row.response_digest) {
          return toRecord(row, id, key);
        }
        throw mismatchError(id);
      }

      const previous = lastAttempt(row.attempts);
      if (previous === undefined) {
        throw invalidStateError();
      }
      const completed: CallAttempt = {
        issuedAt: previous.issuedAt,
        requestDigest: previous.requestDigest,
        responseDigest: input.responseDigest,
        inputTokens: usage.inputTokens,
        outputTokens: usage.outputTokens,
        costMicros: priced.costMicros,
        outcome: "received",
      };
      const attempts = [...row.attempts.slice(0, -1), completed];
      const inputTokens = sumReported(attempts.map((attempt) => attempt.inputTokens));
      const outputTokens = sumReported(attempts.map((attempt) => attempt.outputTokens));
      const costMicros = sumReported(attempts.map((attempt) => attempt.costMicros));
      const currency = costMicros === null ? null : priced.currency;

      await tx.query(UPDATE_COMPLETE, [
        ctx.tenantId,
        id,
        input.responseRef,
        input.responseDigest,
        input.snapshotReported,
        inputTokens,
        outputTokens,
        costMicros,
        currency,
        JSON.stringify(attempts),
        input.decisionId,
        input.at,
      ]);

      const updated = await selectFull(tx, ctx.tenantId, id);
      if (updated === undefined) {
        throw notFoundError(id);
      }
      return toRecord(updated, id, key);
    });
  } catch (error) {
    throw mapJournalError(error);
  }
}

async function failCall(
  pool: TenantPool,
  ctx: TenantContext,
  input: { callId: string; errorCode: string; decisionId: string | null; at: Date },
): Promise<void> {
  const { id, family } = validateFail(input);

  try {
    await withTenantTx(pool, ctx, async (tx) => {
      await lockFamily(tx, ctx, family);
      const row = await selectFull(tx, ctx.tenantId, id);
      if (row === undefined) {
        throw notFoundError(id);
      }
      if (row.state === "superseded") {
        throw supersededError(id);
      }
      if (row.state === "received") {
        throw invalidStateError();
      }
      if (row.state === "failed") {
        return;
      }

      const previous = lastAttempt(row.attempts);
      if (previous === undefined) {
        throw invalidStateError();
      }
      const failed: CallAttempt = {
        issuedAt: previous.issuedAt,
        requestDigest: previous.requestDigest,
        responseDigest: previous.responseDigest,
        inputTokens: previous.inputTokens,
        outputTokens: previous.outputTokens,
        costMicros: previous.costMicros,
        outcome: "failed",
      };
      const attempts = [...row.attempts.slice(0, -1), failed];

      await tx.query(UPDATE_FAIL, [
        ctx.tenantId,
        id,
        input.errorCode,
        input.decisionId,
        JSON.stringify(attempts),
        input.at,
      ]);
    });
  } catch (error) {
    throw mapJournalError(error);
  }
}

async function supersede(
  tx: TenantTx,
  ctx: TenantContext,
  oldId: string,
  oldRow: BeginRow,
  input: CallBegin,
  labels: readonly string[],
  pending: CallAttempt,
): Promise<BeginResult> {
  const head = await selectFamilyHead(tx, ctx.tenantId, input.key);
  const greatest =
    head === undefined ? oldRow.generation : Math.max(oldRow.generation, head.generation);
  const generation = Math.max(input.key.generation, greatest + 1);
  const newKey: CallKey = { ...input.key, generation };
  const newId = callId(newKey);

  await tx.query(UPDATE_SUPERSEDE, [ctx.tenantId, oldId, input.at]);
  await tx.query(INSERT_SUPERSEDE, [
    ctx.tenantId,
    newId,
    input.at,
    input.runId,
    newKey.lineageId,
    newKey.nodeId,
    newKey.effectSeq,
    newKey.turn,
    newKey.attempt,
    newKey.generation,
    input.requestDigest,
    input.requestRef,
    input.modelAlias,
    input.providerId,
    input.snapshotResolved,
    labels,
    JSON.stringify([pending]),
    oldId,
  ]);
  return { action: "call", callId: newId, key: newKey, reissue: false, supersedes: oldId };
}

async function beginCall(
  pool: TenantPool,
  ctx: TenantContext,
  input: CallBegin,
): Promise<BeginResult> {
  const { callId: id, family, labels } = validateBegin(input);
  const key = input.key;
  const pending = attemptOf(input.at, input.requestDigest);

  try {
    return await withTenantTx(pool, ctx, async (tx) => {
      await tx.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        `ursitoare:llm_call:${ctx.tenantId}:${family}`,
      ]);

      const run = await tx.query(RUN_EXISTS, [ctx.tenantId, input.runId]);
      if (run.rowCount === null || run.rowCount === 0) {
        throw invalidField("runId");
      }

      const { rows } = await tx.query<BeginRow>(SELECT_ROW, [ctx.tenantId, id]);
      const row = rows[0];

      if (row === undefined) {
        await tx.query(INSERT_ROW, [
          ctx.tenantId,
          id,
          input.at,
          input.runId,
          key.lineageId,
          key.nodeId,
          key.effectSeq,
          key.turn,
          key.attempt,
          key.generation,
          input.requestDigest,
          input.requestRef,
          input.modelAlias,
          input.providerId,
          input.snapshotResolved,
          labels,
          JSON.stringify([pending]),
        ]);
        return { action: "call", callId: id, key, reissue: false, supersedes: null };
      }

      if (row.state === "sent" || row.state === "reissued") {
        const field = mismatchField(row, input);
        if (field !== null) {
          throw new JournalError("JOURNAL_MISMATCH", "the call fields differ", {
            callId: id,
            field,
          });
        }
        await tx.query(UPDATE_REISSUE, [
          ctx.tenantId,
          id,
          input.requestDigest,
          input.requestRef,
          JSON.stringify([...row.attempts, pending]),
          input.at,
        ]);
        return { action: "call", callId: id, key, reissue: true, supersedes: null };
      }

      if (row.state === "superseded") {
        if (input.onMismatch !== "live") {
          throw supersededError(id);
        }
        const head = await selectFamilyHead(tx, ctx.tenantId, key);
        if (head === undefined || head.state !== "received") {
          throw supersededError(id);
        }
        const headKey: CallKey = { ...key, generation: head.generation };
        if (head.request_digest === input.requestDigest) {
          const full = await selectFull(tx, ctx.tenantId, head.call_id);
          if (full === undefined) {
            throw supersededError(id);
          }
          return { action: "reuse", callId: head.call_id, record: toRecord(full, head.call_id, headKey) };
        }
        const headField = mismatchField(head, input);
        if (headField !== null) {
          throw new JournalError("JOURNAL_MISMATCH", "the call fields differ", {
            callId: head.call_id,
            field: headField,
          });
        }
        return supersede(tx, ctx, head.call_id, head, input, labels, pending);
      }

      if (row.state === "received") {
        if (input.requestDigest === row.request_digest) {
          const full = await selectFull(tx, ctx.tenantId, id);
          if (full === undefined) {
            throw notFoundError(id);
          }
          return { action: "reuse", callId: id, record: toRecord(full, id, key) };
        }
        if (input.onMismatch === "fail") {
          throw mismatchError(id);
        }
        const field = mismatchField(row, input);
        if (field !== null) {
          throw new JournalError("JOURNAL_MISMATCH", "the call fields differ", {
            callId: id,
            field,
          });
        }
        return supersede(tx, ctx, id, row, input, labels, pending);
      }

      if (row.state === "failed") {
        const field = mismatchField(row, input);
        if (field !== null) {
          throw new JournalError("JOURNAL_MISMATCH", "the call fields differ", {
            callId: id,
            field,
          });
        }
        await tx.query(UPDATE_RETRY, [
          ctx.tenantId,
          id,
          input.requestDigest,
          input.requestRef,
          JSON.stringify([...row.attempts, pending]),
          input.at,
        ]);
        return { action: "call", callId: id, key, reissue: false, supersedes: null };
      }

      throw invalidStateError();
    });
  } catch (error) {
    throw mapJournalError(error);
  }
}

function keyOf(row: FullRow): CallKey {
  return {
    lineageId: row.lineage_id,
    nodeId: row.node_id,
    effectSeq: row.effect_seq,
    turn: row.turn,
    attempt: row.attempt,
    generation: row.generation,
  };
}

function validatePage(page: {
  afterCreatedAt?: string;
  afterCallId?: string;
  limit: number;
}): { after: { at: string; id: string } | null; limit: number } {
  if (typeof page !== "object" || page === null) {
    throw invalidField("page");
  }
  const limit = page.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > 201) {
    throw invalidField("limit");
  }
  const afterCreatedAt: unknown = page.afterCreatedAt;
  const afterCallId: unknown = page.afterCallId;
  const hasAt = afterCreatedAt !== undefined;
  const hasId = afterCallId !== undefined;
  if (hasAt !== hasId) {
    throw invalidField("page");
  }
  if (!hasAt) {
    return { after: null, limit };
  }
  if (!validSixTime(afterCreatedAt)) {
    throw invalidField("afterCreatedAt");
  }
  if (!validCallId(afterCallId)) {
    throw invalidField("afterCallId");
  }
  return { after: { at: afterCreatedAt, id: afterCallId }, limit };
}

async function getCall(
  pool: TenantPool,
  ctx: TenantContext,
  callIdInput: string,
): Promise<CallRecord | null> {
  const key = parseCallId(callIdInput);
  const id = callId(key);

  try {
    return await withTenantTx(pool, ctx, async (tx) => {
      const row = await selectFull(tx, ctx.tenantId, id);
      return row === undefined ? null : toRecord(row, id, key);
    });
  } catch (error) {
    throw mapJournalError(error);
  }
}

async function listForRunCall(
  pool: TenantPool,
  ctx: TenantContext,
  runId: string,
  page: { afterCreatedAt?: string; afterCallId?: string; limit: number },
): Promise<CallRecord[]> {
  if (typeof runId !== "string" || !RUN_ID_PATTERN.test(runId)) {
    throw invalidField("runId");
  }
  const { after, limit } = validatePage(page);

  try {
    return await withTenantTx(pool, ctx, async (tx) => {
      const params: unknown[] = [ctx.tenantId, runId];
      const where: string[] = ["tenant_id = $1", "run_id = $2"];
      if (after !== null) {
        params.push(after.at);
        const atParam = params.length;
        params.push(after.id);
        const idParam = params.length;
        where.push(
          `(created_at > $${atParam}::timestamptz OR (created_at = $${atParam}::timestamptz AND call_id COLLATE "C" > $${idParam}))`,
        );
      }
      params.push(limit);
      const { rows } = await tx.query<FullRow>(
        `SELECT ${FULL_COLUMNS}
           FROM ursitoare.llm_call
          WHERE ${where.join(" AND ")}
          ORDER BY created_at ASC, call_id COLLATE "C" ASC
          LIMIT $${params.length}`,
        params,
      );
      return rows.map((row) => toRecord(row, row.call_id, keyOf(row)));
    });
  } catch (error) {
    throw mapJournalError(error);
  }
}

export function createLlmJournal(pool: TenantPool): LlmJournal {
  return {
    begin: (ctx, input) => beginCall(pool, ctx, input),
    complete: (ctx, input) => completeCall(pool, ctx, input),
    fail: (ctx, input) => failCall(pool, ctx, input),
    get: (ctx, callId) => getCall(pool, ctx, callId),
    listForRun: (ctx, runId, page) => listForRunCall(pool, ctx, runId, page),
  };
}
