import type { FastifyInstance, FastifyRequest } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import { createLlmJournal, JournalError } from "../llm/index.ts";
import type { CallAttempt, CallRecord, JournalState } from "../llm/index.ts";
import { runRepository } from "../runs/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey, CursorPosition } from "./cursor.ts";
import { ApiError } from "./errors.ts";
import { cursorInvalid, engineKeyRequired, unavailable } from "./flow-common.ts";
import { paginate, readPage, startAfter } from "./pagination.ts";
import { defineRoute } from "./route.ts";
import type { ResourceRef } from "./route.ts";
import { runResource } from "./run-views.ts";

export interface LlmCallView {
  callId: string;
  nodeId: string;
  effectSeq: number;
  turn: number;
  attempt: number;
  generation: number;
  state: JournalState;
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
  attempts: CallAttempt[];
}

export interface LlmCallApiDeps {
  pool: TenantPool | null;
  engineKey: KeyMaterial | null;
}

const RUN_LLM_CALLS_SCOPE = "run_llm_calls";
const RUN_ID_PATTERN = "^[A-Za-z0-9_-]{1,128}$";
const CALL_ENTRY_MAX = 256;

export function toLlmCallView(record: CallRecord): LlmCallView {
  const open = record.state === "sent" || record.state === "reissued";
  return {
    callId: record.callId,
    nodeId: record.key.nodeId,
    effectSeq: record.key.effectSeq,
    turn: record.key.turn,
    attempt: record.key.attempt,
    generation: record.key.generation,
    state: record.state,
    modelAlias: record.modelAlias,
    providerId: record.providerId,
    snapshotResolved: record.snapshotResolved,
    snapshotReported: record.snapshotReported,
    requestDigest: record.requestDigest,
    responseDigest: record.responseDigest,
    inputTokens: record.inputTokens,
    outputTokens: record.outputTokens,
    costMicros: record.costMicros,
    currency: record.currency,
    taint: [...record.taint],
    reissueCount: record.reissueCount,
    supersedes: record.supersedes,
    decisionId: record.decisionId,
    errorCode: record.errorCode,
    startedAt: record.createdAt,
    endedAt: open ? null : record.updatedAt,
    attempts: record.attempts.map((attempt) => ({ ...attempt })),
  };
}

const nullable = (type: string): unknown => ({ type: [type, "null"] });

const ATTEMPT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "issuedAt",
    "requestDigest",
    "responseDigest",
    "inputTokens",
    "outputTokens",
    "costMicros",
    "outcome",
  ],
  properties: {
    issuedAt: { type: "string" },
    requestDigest: { type: "string" },
    responseDigest: nullable("string"),
    inputTokens: nullable("number"),
    outputTokens: nullable("number"),
    costMicros: nullable("number"),
    outcome: { type: "string", enum: ["pending", "received", "failed"] },
  },
};

const LLM_CALL_VIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "callId",
    "nodeId",
    "effectSeq",
    "turn",
    "attempt",
    "generation",
    "state",
    "modelAlias",
    "providerId",
    "snapshotResolved",
    "snapshotReported",
    "requestDigest",
    "responseDigest",
    "inputTokens",
    "outputTokens",
    "costMicros",
    "currency",
    "taint",
    "reissueCount",
    "supersedes",
    "decisionId",
    "errorCode",
    "startedAt",
    "endedAt",
    "attempts",
  ],
  properties: {
    callId: { type: "string" },
    nodeId: { type: "string" },
    effectSeq: { type: "number" },
    turn: { type: "number" },
    attempt: { type: "number" },
    generation: { type: "number" },
    state: {
      type: "string",
      enum: ["sent", "received", "reissued", "superseded", "failed"],
    },
    modelAlias: { type: "string" },
    providerId: { type: "string" },
    snapshotResolved: { type: "string" },
    snapshotReported: nullable("string"),
    requestDigest: { type: "string" },
    responseDigest: nullable("string"),
    inputTokens: nullable("number"),
    outputTokens: nullable("number"),
    costMicros: nullable("number"),
    currency: nullable("string"),
    taint: { type: "array", items: { type: "string" } },
    reissueCount: { type: "number" },
    supersedes: nullable("string"),
    decisionId: nullable("string"),
    errorCode: nullable("string"),
    startedAt: { type: "string" },
    endedAt: nullable("string"),
    attempts: { type: "array", items: ATTEMPT_SCHEMA },
  },
};

const LLM_CALL_PAGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["items", "next_cursor"],
  properties: {
    items: {
      type: "array",
      items: LLM_CALL_VIEW_SCHEMA,
      properties: LLM_CALL_VIEW_SCHEMA.properties,
    },
    next_cursor: { type: ["string", "null"] },
  },
};

const RUN_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["runId"],
  properties: { runId: { type: "string", pattern: RUN_ID_PATTERN } },
};

const CALLS_QUERY = {
  type: "object",
  additionalProperties: false,
  properties: {
    limit: { type: "integer", minimum: 1, maximum: 100, default: 50 },
    cursor: { type: "string", minLength: 1, maxLength: 1024 },
  },
};

function afterOf(
  position: CursorPosition,
  runId: string,
): { afterCreatedAt: string; afterCallId: string } {
  const [cursorRunId, at, head, rest] = position;
  if (
    position.length !== 4 ||
    cursorRunId !== runId ||
    typeof at !== "string" ||
    typeof head !== "string" ||
    typeof rest !== "string"
  ) {
    throw cursorInvalid();
  }
  return { afterCreatedAt: at, afterCallId: head + rest };
}

export function registerLlmCallRoutes(server: FastifyInstance, deps: LlmCallApiDeps): void {
  const key: CursorKey | null = deps.engineKey === null ? null : deriveCursorKey(deps.engineKey);
  const journal = deps.pool === null ? null : createLlmJournal(deps.pool);

  const context = (request: FastifyRequest): { pool: TenantPool; tenant: TenantContext } => {
    const tenant = request.tenant;
    if (deps.pool === null) {
      throw new ApiError(503, "RUNS_UNAVAILABLE", "Runs are unavailable");
    }
    if (tenant === undefined || request.principal === undefined) throw unavailable();
    return { pool: deps.pool, tenant };
  };

  const runIdOf = (request: FastifyRequest): string =>
    (request.params as { runId: string }).runId;

  const loadRun = async (request: FastifyRequest): Promise<ResourceRef | null> => {
    const { pool, tenant } = context(request);
    const run = await withTenantTx(pool, tenant, (tx) =>
      runRepository.get(tx, tenant, runIdOf(request)),
    );
    return run === null ? null : runResource(tenant.tenantId, run);
  };

  const list = async (
    tenant: TenantContext,
    runId: string,
    page: { afterCreatedAt?: string; afterCallId?: string; limit: number },
  ): Promise<CallRecord[]> => {
    if (journal === null) throw new ApiError(503, "RUNS_UNAVAILABLE", "Runs are unavailable");
    try {
      return await journal.listForRun(tenant, runId, page);
    } catch (error) {
      if (error instanceof JournalError) {
        if (error.code === "JOURNAL_INVALID" && error.details.field !== "limit") {
          throw cursorInvalid();
        }
        throw new ApiError(503, "RUNS_UNAVAILABLE", "Runs are unavailable");
      }
      throw error;
    }
  };

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/runs/:runId/llm-calls",
    auth: { kind: "session" },
    action: "read_run",
    resource: loadRun,
    schema: {
      params: RUN_PARAMS,
      querystring: CALLS_QUERY,
      response: { 200: LLM_CALL_PAGE_SCHEMA },
    },
    errors: [
      "CURSOR_INVALID",
      "ENGINE_KEY_REQUIRED",
      "NOT_FOUND",
      "RUNS_UNAVAILABLE",
      "VALIDATION_FAILED",
    ],
    handler: async (request) => {
      const { tenant } = context(request);
      const runId = runIdOf(request);
      const page = readPage(request.query);
      const limit = page.limit + 1;
      if (key === null) {
        if (page.cursor !== null) throw engineKeyRequired();
        const rows = await list(tenant, runId, { limit });
        if (rows.length > page.limit) throw engineKeyRequired();
        return { items: rows.map(toLlmCallView), next_cursor: null };
      }
      const binding = { key, tenantId: tenant.tenantId, scope: RUN_LLM_CALLS_SCOPE };
      const position = startAfter(binding, page.cursor);
      const rows = await list(
        tenant,
        runId,
        position === null ? { limit } : { ...afterOf(position, runId), limit },
      );
      const result = paginate(rows, {
        limit: page.limit,
        keyOf: (row) => [
          runId,
          row.createdAt,
          row.callId.slice(0, CALL_ENTRY_MAX),
          row.callId.slice(CALL_ENTRY_MAX),
        ],
        cursor: binding,
      });
      return { items: result.items.map(toLlmCallView), next_cursor: result.next_cursor };
    },
  });
}
