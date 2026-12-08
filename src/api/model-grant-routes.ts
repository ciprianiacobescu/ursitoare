import type { FastifyInstance, FastifyRequest } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { currentExtraSources } from "../grants/index.ts";
import type { Principal } from "../identity/index.ts";
import {
  LlmError,
  aliasGrantDeployed,
  createAliasGrantTx,
  listAliasGrants,
  revokeAliasGrantTx,
} from "../llm/index.ts";
import type { AliasGrantRecord } from "../llm/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { pageRows } from "./admin-page.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey } from "./cursor.ts";
import { ApiError } from "./errors.ts";
import { pageSchema } from "./flow-common.ts";
import {
  IDEMPOTENCY_HEADER_SCHEMA,
  idempotencyKeyOf,
  requestDigestOf,
  withIdempotency,
} from "./idempotency.ts";
import { PAGE_QUERY_SCHEMA, readPage } from "./pagination.ts";
import { defineRoute } from "./route.ts";

export interface ModelGrantApiDeps {
  pool: TenantPool | null;
  clock: Clock;
  ids: IdSource;
  engineKey: KeyMaterial | null;
}

type AliasGrantView = AliasGrantRecord & { deployed: boolean };

const GRANTS_SCOPE = "model-grants";
const ROLE_PATTERN = "^[a-z][a-z0-9_]{0,31}$";
const USER_ID_PATTERN = "^[A-Za-z0-9_-]{1,64}$";
const ALIAS_PATTERN = "^[a-z][a-z0-9_-]{0,63}$";
const GRANT_ID_PATTERN = "^alias_grant_[a-z0-9-]{1,48}$";

const VIEW_PROPERTIES = {
  id: { type: "string" },
  subject: {
    type: "object",
    additionalProperties: false,
    required: ["kind"],
    properties: {
      kind: { type: "string", enum: ["role", "user"] },
      role: { type: "string" },
      userId: { type: "string" },
    },
  },
  modelAlias: { type: "string" },
  state: { type: "string", enum: ["active", "revoked"] },
  createdBy: { type: "string" },
  createdAt: { type: "string" },
  revokedAt: { type: ["string", "null"] },
  deployed: { type: "boolean" },
};

const VIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(VIEW_PROPERTIES),
  properties: VIEW_PROPERTIES,
};

const CREATE_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["subject", "modelAlias"],
  properties: {
    subject: {
      type: "object",
      required: ["kind"],
      properties: {
        kind: { type: "string", enum: ["role", "user"] },
        role: { type: "string", pattern: ROLE_PATTERN },
        userId: { type: "string", pattern: USER_ID_PATTERN },
      },
    },
    modelAlias: { type: "string", pattern: ALIAS_PATTERN },
  },
};

const REVOKE_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", pattern: GRANT_ID_PATTERN } },
};

const QUERY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { ...(PAGE_QUERY_SCHEMA["properties"] as Record<string, unknown>) },
};

interface CreateBody {
  subject: { kind: "role" | "user"; role?: string; userId?: string };
  modelAlias: string;
}

function unavailable(): ApiError {
  return new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
}

function invalidFields(fields: { field: string; message: string }[]): ApiError {
  return new ApiError(400, "VALIDATION_FAILED", "Request validation failed", { fields });
}

function apiErrorOf(error: unknown, modelAlias: string): unknown {
  if (!(error instanceof LlmError) || error.code !== "LLM_REQUEST_INVALID") return error;
  const details = error.details ?? {};
  const field = details["field"];
  if (field === "limit") {
    return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", { reason: "limit" });
  }
  if (field === "modelAlias" && details["reason"] === "not_found") {
    return new ApiError(404, "NOT_FOUND", "Resource not found", { modelAlias });
  }
  return invalidFields([{ field: `body/${field ?? ""}`, message: details["reason"] ?? "bad_value" }]);
}

function subjectOf(body: CreateBody): AliasGrantRecord["subject"] {
  const { subject } = body;
  if (subject.kind === "role") {
    if (subject.userId !== undefined) {
      throw invalidFields([{ field: "body/subject/userId", message: "not_allowed" }]);
    }
    if (subject.role === undefined) {
      throw invalidFields([{ field: "body/subject/role", message: "required" }]);
    }
    return { kind: "role", role: subject.role };
  }
  if (subject.role !== undefined) {
    throw invalidFields([{ field: "body/subject/role", message: "not_allowed" }]);
  }
  if (subject.userId === undefined) {
    throw invalidFields([{ field: "body/subject/userId", message: "required" }]);
  }
  return { kind: "user", userId: subject.userId };
}

export function registerModelGrantRoutes(server: FastifyInstance, deps: ModelGrantApiDeps): void {
  const key: CursorKey | null = deps.engineKey === null ? null : deriveCursorKey(deps.engineKey);

  const context = (
    request: FastifyRequest,
  ): { pool: TenantPool; tenant: TenantContext; principal: Principal } => {
    const tenant = request.tenant;
    const principal = request.principal;
    if (deps.pool === null || tenant === undefined || principal === undefined) {
      throw unavailable();
    }
    return { pool: deps.pool, tenant, principal };
  };

  const actorOf = (principal: Principal): { kind: "user" | "service"; id: string } => ({
    kind: principal.kind === "service" ? "service" : "user",
    id: principal.userId,
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/model-grants",
    auth: { kind: "session" },
    action: "read_registry",
    schema: {
      querystring: QUERY_SCHEMA,
      response: { 200: pageSchema(VIEW_SCHEMA) },
    },
    errors: ["CURSOR_INVALID", "ENGINE_KEY_REQUIRED", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const page = readPage(request.query);
      const rows = await listAliasGrants(pool, tenant);
      const current = await currentExtraSources(pool, tenant);
      const views: AliasGrantView[] = rows.map((row) => ({
        ...row,
        deployed: aliasGrantDeployed(tenant.tenantId, row, current),
      }));
      return pageRows(
        views,
        page,
        { key, tenantId: tenant.tenantId, scope: GRANTS_SCOPE },
        (view) => [view.id],
      );
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/model-grants",
    auth: { kind: "session" },
    action: "deploy_policy",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: CREATE_BODY,
      response: { 201: VIEW_SCHEMA },
    },
    errors: [
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "NOT_FOUND",
      "OPERATION_REFUSED",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const body = request.body as CreateBody;
      const subject = subjectOf(body);
      const input = { subject, modelAlias: body.modelAlias };
      const actor = actorOf(principal);
      const create = async (tx: Parameters<typeof createAliasGrantTx>[0]): Promise<AliasGrantView> => {
        try {
          const record = await createAliasGrantTx(tx, tenant, input, actor, {
            clock: deps.clock,
            ids: deps.ids,
          });
          return { ...record, deployed: false };
        } catch (error) {
          throw apiErrorOf(error, body.modelAlias);
        }
      };

      const idempotencyKey = idempotencyKeyOf(request);
      if (idempotencyKey === null) {
        const created = await withTenantTx(pool, tenant, create);
        reply.code(201);
        return created;
      }
      const digest = requestDigestOf({
        method: request.method,
        route: request.routeOptions.url ?? request.url,
        params: request.params,
        query: request.query,
        body: request.body,
      });
      const result = await withIdempotency(
        { pool, tenant, clock: deps.clock },
        { userId: principal.userId },
        idempotencyKey,
        digest,
        async (tx) => ({ status: 201, body: await create(tx) }),
      );
      if (result.replayed) reply.header("Idempotent-Replayed", "true");
      reply.code(result.status);
      return result.body;
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/model-grants/:id/revoke",
    auth: { kind: "session" },
    action: "deploy_policy",
    schema: {
      params: REVOKE_PARAMS,
      response: { 200: VIEW_SCHEMA },
    },
    errors: ["NOT_FOUND", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant, principal } = context(request);
      const { id } = request.params as { id: string };
      const revoked = await withTenantTx(pool, tenant, (tx) =>
        revokeAliasGrantTx(tx, tenant, id, actorOf(principal), { clock: deps.clock }),
      );
      if (revoked === null) {
        throw new ApiError(404, "NOT_FOUND", "Resource not found", { id });
      }
      const current = await currentExtraSources(pool, tenant);
      return { ...revoked, deployed: aliasGrantDeployed(tenant.tenantId, revoked, current) };
    },
  });
}
