import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

import { AUTHOR_LIMITS, AUTHOR_MAX_ROUNDS } from "../assist/index.ts";
import type { AuthorCapabilities, AuthorFinding } from "../assist/index.ts";
import type { KeyMaterial } from "../audit/index.ts";
import type { Catalogue } from "../authoring/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import {
  LlmError,
  callId,
  collectEvents,
  getModelAlias,
  prepareCall,
  priceOf,
  sendCall,
} from "../llm/index.ts";
import type { LlmCallDeps, LlmCallInput, Price } from "../llm/index.ts";
import type { PolicyEngine, PrincipalEntity } from "../pdp/index.ts";
import { entityRef, scopedId } from "../pdp/index.ts";
import {
  AuthorStoreError,
  closeStaleRoundTx,
  createAuthorRequestTx,
  finishRoundTx,
  flowOwnerTeam,
  getAuthorRequest,
  getAuthorRound,
  getFlow,
  startRoundTx,
} from "../registry/index.ts";
import type {
  AuthorEnd,
  AuthorOutcome,
  AuthorRequestRecord,
  AuthorRoundRecord,
  AuthorRoundResult,
  AuthorState,
} from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";
import { asJson, draftRound, emptyFindings, promptOf, viewOf } from "./author-round.ts";
import { enforce } from "./decision.ts";
import { ApiError } from "./errors.ts";
import { FLOW_ID_PATTERN, notFound } from "./flow-common.ts";
import {
  IDEMPOTENCY_HEADER_SCHEMA,
  idempotencyKeyOf,
  requestDigestOf,
  withIdempotency,
} from "./idempotency.ts";
import { createPrincipalLoader } from "./principal-loader.ts";
import { defineRoute } from "./route.ts";

export interface AuthorApiDeps {
  pool: TenantPool | null;
  clock: Clock;
  ids: IdSource;
  engineKey: KeyMaterial | null;
  policy: PolicyEngine | null;
  llm: LlmCallDeps | null;
  catalogueFor: (ctx: TenantContext) => Promise<Catalogue>;
  authorAlias: string;
}

export interface AuthorRoundView {
  requestId: string;
  flowId: string;
  round: number;
  maxRounds: number;
  state: AuthorState;
  endReason: AuthorEnd | null;
  outcome: AuthorOutcome;
  draft: {
    hash: string;
    number: number;
    state: string;
    created: boolean;
    requestedBy: string | null;
  } | null;
  errors: AuthorFinding[];
  warnings: AuthorFinding[];
  lint: AuthorFinding[];
  truncated: boolean;
  capabilities: AuthorCapabilities | null;
  model: { alias: string; snapshot: string } | null;
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    costMicros: number | null;
    currency: string | null;
  };
  decisionId: string | null;
  errorCode: string | null;
}

const REQUEST_ID_PATTERN = "^author_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";
const DESCRIPTION_PATTERN = "^[^\\u0000]*[^\\s\\u0000][^\\u0000]*$";
const NODE_NAME = "llm-author";
const MAX_REPLY_TOKENS = AUTHOR_LIMITS.maxOutputTokens;

const FINDING_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["layer", "code", "node", "path", "message"],
  properties: {
    layer: { type: "string" },
    code: { type: "string" },
    node: { type: ["string", "null"] },
    path: { type: "string" },
    message: { type: "string" },
  },
};

const SITE_LIST = { type: "array", items: { type: "object", additionalProperties: true } };

const VIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "requestId",
    "flowId",
    "round",
    "maxRounds",
    "state",
    "endReason",
    "outcome",
    "draft",
    "errors",
    "warnings",
    "lint",
    "truncated",
    "capabilities",
    "model",
    "usage",
    "decisionId",
    "errorCode",
  ],
  properties: {
    requestId: { type: "string" },
    flowId: { type: "string" },
    round: { type: "integer" },
    maxRounds: { type: "integer" },
    state: { type: "string" },
    endReason: { type: ["string", "null"] },
    outcome: { type: "string" },
    draft: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["hash", "number", "state", "created", "requestedBy"],
          properties: {
            hash: { type: "string" },
            number: { type: "integer" },
            state: { type: "string" },
            created: { type: "boolean" },
            requestedBy: { type: ["string", "null"] },
          },
        },
      ],
    },
    errors: { type: "array", items: FINDING_SCHEMA },
    warnings: { type: "array", items: FINDING_SCHEMA },
    lint: { type: "array", items: FINDING_SCHEMA },
    truncated: { type: "boolean" },
    capabilities: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["reads_untrusted", "reads_private", "has_send_or_pay", "evidence"],
          properties: {
            reads_untrusted: { type: "boolean" },
            reads_private: { type: "boolean" },
            has_send_or_pay: { type: "boolean" },
            evidence: {
              type: "object",
              additionalProperties: false,
              required: ["reads_untrusted", "reads_private", "has_send_or_pay"],
              properties: {
                reads_untrusted: SITE_LIST,
                reads_private: SITE_LIST,
                has_send_or_pay: SITE_LIST,
              },
            },
          },
        },
      ],
    },
    model: {
      anyOf: [
        { type: "null" },
        {
          type: "object",
          additionalProperties: false,
          required: ["alias", "snapshot"],
          properties: { alias: { type: "string" }, snapshot: { type: "string" } },
        },
      ],
    },
    usage: {
      type: "object",
      additionalProperties: false,
      required: ["inputTokens", "outputTokens", "costMicros", "currency"],
      properties: {
        inputTokens: { type: ["integer", "null"] },
        outputTokens: { type: ["integer", "null"] },
        costMicros: { type: ["integer", "null"] },
        currency: { type: ["string", "null"] },
      },
    },
    decisionId: { type: ["string", "null"] },
    errorCode: { type: ["string", "null"] },
  },
};

const FIRST_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["flowId", "description"],
  properties: {
    flowId: { type: "string", pattern: FLOW_ID_PATTERN, maxLength: 64 },
    description: {
      type: "string",
      minLength: 1,
      maxLength: AUTHOR_LIMITS.maxDescriptionChars,
      pattern: DESCRIPTION_PATTERN,
    },
  },
};

const ROUND_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", pattern: REQUEST_ID_PATTERN } },
};

const ROUND_BODY = { type: "object", additionalProperties: false };

const ROUTE_ERRORS = [
  "EGRESS_UNAVAILABLE",
  "IDEMPOTENCY_IN_PROGRESS",
  "IDEMPOTENCY_KEY_REUSED",
  "OPERATION_REFUSED",
  "VALIDATION_FAILED",
];

function refused(reason: string, extra: Record<string, string> = {}): ApiError {
  return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", { reason, ...extra });
}

function storeError(error: unknown): unknown {
  if (!(error instanceof AuthorStoreError)) return error;
  switch (error.code) {
    case "AUTHOR_NOT_FOUND":
      return notFound();
    case "AUTHOR_EXHAUSTED":
      return refused("rounds_exhausted");
    case "AUTHOR_ENDED":
      return refused("request_ended");
    case "AUTHOR_RUNNING":
      return refused("round_running");
    case "AUTHOR_NOT_RUNNING":
      return refused("round_abandoned");
    default:
      return new ApiError(400, "VALIDATION_FAILED", "Request validation failed", {
        fields: [{ field: `body/${String(error.details["field"] ?? "")}`, message: "is invalid" }],
      });
  }
}

async function guarded<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw storeError(error);
  }
}

interface CallResult {
  outcome: Exclude<AuthorOutcome, "abandoned">;
  reply: string | null;
  fields: Pick<
    AuthorRoundResult,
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
}

export function registerAuthorRoutes(server: FastifyInstance, deps: AuthorApiDeps): void {
  const context = (request: FastifyRequest) => {
    const tenant = request.tenant;
    const principal = request.principal;
    const pep = server.ursitoarePep;
    if (deps.pool === null || tenant === undefined || principal === undefined || pep === undefined) {
      throw new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
    }
    if (deps.policy === null) {
      throw new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
    }
    if (deps.llm === null) {
      throw new ApiError(503, "EGRESS_UNAVAILABLE", "The egress broker or vault is unavailable");
    }
    return { pool: deps.pool, tenant, principal, pep: pep.deps, llm: deps.llm, policy: deps.policy };
  };

  const callModel = async (
    llm: LlmCallDeps,
    tenant: TenantContext,
    principal: PrincipalEntity,
    flow: { id: string; ownerTeam: string },
    head: { providerId: string; model: string; snapshot: string; price: Price },
    alias: string,
    prompt: { system: string; messages: LlmCallInput["request"]["messages"] },
    requestId: string,
    round: number,
  ): Promise<CallResult> => {
    const id = callId({
      lineageId: requestId,
      nodeId: NODE_NAME,
      effectSeq: 0,
      turn: round - 1,
      attempt: 1,
      generation: 0,
    });
    const base = { providerId: head.providerId, snapshotResolved: head.snapshot, callId: id };
    const none = {
      requestDigest: null,
      inputTokens: null,
      outputTokens: null,
      costMicros: null,
      currency: null,
      decisionId: null,
      errorCode: null,
    };
    let decisionId: string | null = null;
    try {
      const prepared = await prepareCall(llm, {
        ctx: tenant,
        principal,
        flow,
        nodeId: NODE_NAME,
        nodeKind: "author",
        providerId: head.providerId,
        modelAlias: alias,
        modelProfile: null,
        taint: [],
        runId: requestId,
        request: {
          model: head.model,
          system: prompt.system,
          messages: prompt.messages,
          maxTokens: MAX_REPLY_TOKENS,
        },
      });
      decisionId = prepared.decisionId;
      const outcome = await sendCall(llm, prepared, { callId: id, attempt: 1 });
      const result = await collectEvents(outcome.events);
      const inputTokens = result.usage?.inputTokens ?? null;
      const outputTokens = result.usage?.outputTokens ?? null;
      const cost = priceOf({ inputTokens, outputTokens }, head.price);
      return {
        outcome: "errors",
        reply: result.text,
        fields: {
          ...base,
          requestDigest: prepared.bodyDigest,
          inputTokens,
          outputTokens,
          costMicros: cost.costMicros,
          currency: cost.currency,
          decisionId,
          errorCode: null,
        },
      };
    } catch (error) {
      if (error instanceof LlmError && error.code === "LLM_DENIED") {
        return {
          outcome: "denied",
          reply: null,
          fields: { ...base, ...none, decisionId: error.details["decisionId"] ?? null, errorCode: "LLM_DENIED" },
        };
      }
      const code = error instanceof LlmError ? error.code : "AUTHOR_CALL_FAILED";
      return {
        outcome: "provider_error",
        reply: null,
        fields: { ...base, ...none, decisionId, errorCode: code },
      };
    }
  };

  const handle = async (
    request: FastifyRequest,
    reply: FastifyReply,
    kind: "first" | "next",
  ): Promise<AuthorRoundView> => {
    const { pool, tenant, principal, pep, llm, policy } = context(request);
    const userId = principal.userId;
    const params = request.params as { id?: string };
    const body = request.body as { flowId?: string; description?: string };

    let existing: AuthorRequestRecord | null = null;
    if (kind === "next") {
      const requestId = params.id ?? "";
      existing = await withTenantTx(pool, tenant, (tx) => getAuthorRequest(tx, tenant, requestId));
      if (existing === null || existing.requestedBy !== userId) throw notFound();
    }
    const flowId = existing === null ? (body.flowId ?? "") : existing.flowId;

    const flowInfo = await withTenantTx(pool, tenant, async (tx) => {
      const ownerTeam = await flowOwnerTeam(tx, tenant, flowId);
      if (ownerTeam === null) return null;
      return { ownerTeam, flow: await getFlow(tx, tenant, flowId) };
    });
    if (flowInfo === null) throw notFound();
    const { ownerTeam } = flowInfo;
    await enforce(request, pep, "edit_flow", {
      type: "Flow",
      id: flowId,
      tenantId: tenant.tenantId,
      attrs: { owner_team: entityRef("Team", scopedId(tenant.tenantId, ownerTeam)), reviewed: false },
    });

    const aliasName = existing === null ? deps.authorAlias : existing.modelAlias;
    const record = await getModelAlias(pool, tenant, aliasName);
    const head = record?.versions.find((v) => v.version === record.currentVersion);
    if (record === null || head === undefined) {
      throw refused("author_alias_unconfigured", { alias: aliasName });
    }

    if (existing !== null) {
      const requestId = existing.requestId;
      const count = existing.roundCount;
      const last = await withTenantTx(pool, tenant, (tx) => getAuthorRound(tx, tenant, requestId, count));
      if (last !== null && last.state === "running") {
        try {
          await withTenantTx(pool, tenant, (tx) =>
            closeStaleRoundTx(tx, tenant, { requestId, roundNo: last.roundNo }, { clock: deps.clock, leaseMs: AUTHOR_LIMITS.leaseMs }),
          );
        } catch (error) {
          if (!(error instanceof AuthorStoreError) || (error.code !== "AUTHOR_RUNNING" && error.code !== "AUTHOR_NOT_RUNNING")) {
            throw error;
          }
        }
      }
      existing = await withTenantTx(pool, tenant, (tx) => getAuthorRequest(tx, tenant, requestId));
      if (existing === null) throw notFound();
    }

    const humanOf = await createPrincipalLoader(pool)(tenant, userId);
    if (humanOf === null) throw new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
    const human = humanOf;

    const baseHash = existing === null ? (flowInfo.flow?.latest?.hash ?? null) : existing.baseHash;
    const description = existing === null ? (body.description ?? "") : existing.description;
    const prompt = await promptOf({
      pool,
      policy,
      ctx: tenant,
      principal: human,
      flowId,
      description,
      request: existing,
      baseHash,
      roundNo: existing === null ? 1 : existing.roundCount + 1,
    });
    if (prompt.system.length > AUTHOR_LIMITS.maxSystemChars) {
      throw refused("prompt_too_large");
    }

    const current = existing;
    const claim = async (tx: TenantTx) => {
      let round: AuthorRoundRecord;
      if (current === null) {
        round = await createAuthorRequestTx(
          tx,
          tenant,
          {
            requestId: deps.ids.next("author"),
            flowId,
            requestedBy: userId,
            description,
            modelAlias: aliasName,
            baseHash,
          },
          { clock: deps.clock },
        );
      } else {
        round = await startRoundTx(
          tx,
          tenant,
          { requestId: current.requestId, requestedBy: userId },
          { clock: deps.clock, leaseMs: AUTHOR_LIMITS.leaseMs },
        );
      }
      return { status: 201, body: { requestId: round.requestId, round: round.roundNo } };
    };

    const key = idempotencyKeyOf(request);
    const claimed = await guarded(async () => {
      if (key === null) return { ...(await withTenantTx(pool, tenant, claim)), replayed: false };
      return withIdempotency(
        { pool, tenant, clock: deps.clock },
        { userId },
        key,
        requestDigestOf({
          method: request.method,
          route: request.routeOptions.url ?? request.url,
          params: request.params,
          query: request.query,
          body: request.body,
        }),
        claim,
      );
    });
    const { requestId, round: roundNo } = claimed.body as { requestId: string; round: number };

    const readBoth = () =>
      withTenantTx(pool, tenant, async (tx) => ({
        request: await getAuthorRequest(tx, tenant, requestId),
        round: await getAuthorRound(tx, tenant, requestId, roundNo),
      }));

    if (claimed.replayed) {
      reply.header("Idempotent-Replayed", "true");
      let rows = await readBoth();
      if (rows.request === null || rows.round === null) throw notFound();
      if (rows.round.state === "running") {
        try {
          await withTenantTx(pool, tenant, (tx) =>
            closeStaleRoundTx(tx, tenant, { requestId, roundNo }, { clock: deps.clock, leaseMs: AUTHOR_LIMITS.leaseMs }),
          );
        } catch (error) {
          if (error instanceof AuthorStoreError && error.code === "AUTHOR_RUNNING") {
            throw new ApiError(409, "IDEMPOTENCY_IN_PROGRESS", "A request with this idempotency key is in progress");
          }
          if (!(error instanceof AuthorStoreError) || error.code !== "AUTHOR_NOT_RUNNING") throw error;
        }
        rows = await readBoth();
        if (rows.request === null || rows.round === null) throw notFound();
      }
      reply.code(201);
      return viewOf(pool, tenant, rows.request, rows.round, AUTHOR_MAX_ROUNDS);
    }

    const flowRef = { id: flowId, ownerTeam };
    const called = await callModel(
      llm,
      tenant,
      human,
      flowRef,
      { providerId: head.providerId, model: head.model, snapshot: head.snapshot, price: head.price },
      aliasName,
      prompt,
      requestId,
      roundNo,
    );

    let findings = emptyFindings();
    let outcome: CallResult["outcome"] = called.outcome;
    let save: ((tx: TenantTx) => Promise<string | null>) | null = null;
    if (called.reply !== null) {
      const catalogue = await deps.catalogueFor(tenant);
      const drafted = await draftRound({ pool, policy, clock: deps.clock }, tenant, human, flowRef, catalogue, called.reply);
      findings = drafted.findings;
      outcome = drafted.outcome;
      save = drafted.save;
    }

    const finished = await guarded(() =>
      withTenantTx(pool, tenant, (tx) =>
        finishRoundTx(
          tx,
          tenant,
          { requestId, roundNo, outcome, findings: asJson(findings), ...called.fields },
          { kind: "user", id: userId },
          { clock: deps.clock },
          save,
        ),
      ),
    );
    reply.code(201);
    return viewOf(pool, tenant, finished.request, finished.round, AUTHOR_MAX_ROUNDS);
  };

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/author-requests",
    auth: { kind: "session" },
    action: "author_flow",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: FIRST_BODY,
      response: { 201: VIEW_SCHEMA },
    },
    errors: ["NOT_FOUND", ...ROUTE_ERRORS],
    handler: (request, reply) => handle(request, reply, "first"),
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/author-requests/:id/rounds",
    auth: { kind: "session" },
    action: "author_flow",
    schema: {
      params: ROUND_PARAMS,
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: ROUND_BODY,
      response: { 201: VIEW_SCHEMA },
    },
    errors: ["NOT_FOUND", ...ROUTE_ERRORS],
    handler: (request, reply) => handle(request, reply, "next"),
  });
}
