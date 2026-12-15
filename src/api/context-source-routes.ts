import type { FastifyInstance, FastifyRequest } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import {
  ContextSourceError,
  addContextVersionTx,
  getContextSource,
  listContextSources,
  registerContextSourceTx,
  retireContextSourceTx,
} from "../registry/index.ts";
import type { ContextActor, ContextSourceView } from "../registry/index.ts";
import type { Principal } from "../identity/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { pageRows } from "./admin-page.ts";
import { actorOf } from "./credential-routes.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey } from "./cursor.ts";
import { ApiError } from "./errors.ts";
import {
  cursorInvalid,
  engineKeyRequired,
  notFound,
  pageSchema,
  unavailable,
} from "./flow-common.ts";
import { IDEMPOTENCY_HEADER_SCHEMA, respondIdempotent } from "./idempotency.ts";
import { PAGE_QUERY_SCHEMA, readPage, startAfter } from "./pagination.ts";
import { defineRoute } from "./route.ts";

export interface ContextSourceApiDeps {
  pool: TenantPool | null;
  clock: Clock;
  ids: IdSource;
  engineKey: KeyMaterial | null;
}

const CONTEXT_SOURCES_SCOPE = "context_sources";
const SOURCE_ID_PATTERN =
  "^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$";

const QUERY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { ...(PAGE_QUERY_SCHEMA["properties"] as Record<string, unknown>) },
};

const PARAMS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", pattern: SOURCE_ID_PATTERN } },
};

const CREATE_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["uri", "title", "ownerTeam", "text"],
  properties: {
    uri: { type: "string" },
    title: { type: "string" },
    ownerTeam: { type: "string" },
    dataClass: { type: "string" },
    text: { type: "string" },
  },
};

const VERSION_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["text"],
  properties: { text: { type: "string" } },
};

const RETIRE_BODY = {
  type: "object",
  additionalProperties: false,
  properties: {},
};

const ITEM_PROPERTIES = {
  id: { type: "string" },
  uri: { type: "string" },
  title: { type: "string" },
  ownerTeam: { type: "string" },
  dataClass: { type: "string", enum: ["public", "private"] },
  tier: { type: "string" },
  state: { type: "string" },
  currentVersion: { type: "integer" },
  createdBy: { type: "string" },
  createdAt: { type: "string" },
  updatedAt: { type: "string" },
};

const ITEM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(ITEM_PROPERTIES),
  properties: ITEM_PROPERTIES,
};

const VERSION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["version", "digest", "tokens", "retired", "createdBy", "createdAt", "text"],
  properties: {
    version: { type: "integer" },
    digest: { type: "string" },
    tokens: { type: "integer" },
    retired: { type: "boolean" },
    createdBy: { type: "string" },
    createdAt: { type: "string" },
    text: { type: "string" },
  },
};

const DETAIL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [...Object.keys(ITEM_PROPERTIES), "digest", "tokens", "versions"],
  properties: {
    ...ITEM_PROPERTIES,
    digest: { type: "string" },
    tokens: { type: "integer" },
    versions: { type: "array", items: VERSION_SCHEMA },
  },
};

interface CreateBody {
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass?: "public" | "private";
  text: string;
}

function contextApiError(error: unknown): unknown {
  if (!(error instanceof ContextSourceError)) return error;
  const details = error.details;
  switch (error.code) {
    case "CONTEXT_INVALID":
      return new ApiError(400, "VALIDATION_FAILED", "Request validation failed", {
        fields: [
          {
            field: `body/${details["field"] ?? ""}`,
            message: details["reason"] ?? "bad_value",
          },
        ],
      });
    case "CONTEXT_EXISTS":
      return new ApiError(409, "ALREADY_EXISTS", "Resource already exists", { ...details });
    case "CONTEXT_NOT_FOUND":
      return new ApiError(404, "NOT_FOUND", "Resource not found");
    case "CONTEXT_RETIRED":
      return new ApiError(409, "CONTEXT_SOURCE_RETIRED", "The context source is retired");
    case "CONTEXT_LIMIT":
    case "CONTEXT_UNCHANGED":
      return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", { ...details });
  }
}

function toView(view: ContextSourceView): ContextSourceView {
  return {
    id: view.id,
    uri: view.uri,
    title: view.title,
    ownerTeam: view.ownerTeam,
    dataClass: view.dataClass,
    tier: view.tier,
    state: view.state,
    currentVersion: view.currentVersion,
    createdBy: view.createdBy,
    createdAt: view.createdAt,
    updatedAt: view.updatedAt,
  };
}

export function registerContextSourceRoutes(
  server: FastifyInstance,
  deps: ContextSourceApiDeps,
): void {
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

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/context-sources",
    auth: { kind: "session" },
    action: "read_context",
    schema: {
      querystring: QUERY_SCHEMA,
      response: { 200: pageSchema(ITEM_SCHEMA) },
    },
    errors: ["CURSOR_INVALID", "ENGINE_KEY_REQUIRED", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const page = readPage(request.query);
      if (key === null && page.cursor !== null) throw engineKeyRequired();
      let after: string | undefined;
      if (key !== null) {
        const position = startAfter(
          { key, tenantId: tenant.tenantId, scope: CONTEXT_SOURCES_SCOPE },
          page.cursor,
        );
        if (position !== null) {
          const first = position[0];
          if (position.length !== 1 || typeof first !== "string") {
            throw cursorInvalid();
          }
          after = first;
        }
      }
      const rows = await withTenantTx(pool, tenant, (tx) =>
        listContextSources(tx, tenant, { limit: page.limit + 1, after }),
      );
      return pageRows(
        rows.map(toView),
        page,
        { key, tenantId: tenant.tenantId, scope: CONTEXT_SOURCES_SCOPE },
        (item) => [item.uri],
      );
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/context-sources",
    auth: { kind: "session" },
    action: "register_context_source",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: CREATE_BODY,
      response: { 201: DETAIL_SCHEMA },
    },
    errors: [
      "ALREADY_EXISTS",
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "OPERATION_REFUSED",
      "PAYLOAD_TOO_LARGE",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const body = request.body as CreateBody;
      const actor: ContextActor = actorOf(principal);
      const input = {
        uri: body.uri,
        title: body.title,
        ownerTeam: body.ownerTeam,
        text: body.text,
        ...(body.dataClass === undefined ? {} : { dataClass: body.dataClass }),
      };
      try {
        return await respondIdempotent(
          { pool, clock: deps.clock },
          request,
          reply,
          async (tx) => {
            const detail = await registerContextSourceTx(tx, tenant, input, actor, {
              clock: deps.clock,
              ids: deps.ids,
            });
            return { status: 201, body: detail };
          },
        );
      } catch (error) {
        throw contextApiError(error);
      }
    },
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/context-sources/:id",
    auth: { kind: "session" },
    action: "register_context_source",
    schema: {
      params: PARAMS_SCHEMA,
      response: { 200: DETAIL_SCHEMA },
    },
    errors: ["NOT_FOUND", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const { id } = request.params as { id: string };
      const detail = await withTenantTx(pool, tenant, (tx) =>
        getContextSource(tx, tenant, id),
      );
      if (detail === null) throw notFound();
      return detail;
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/context-sources/:id/versions",
    auth: { kind: "session" },
    action: "register_context_source",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: PARAMS_SCHEMA,
      body: VERSION_BODY,
      response: { 201: DETAIL_SCHEMA },
    },
    errors: [
      "CONTEXT_SOURCE_RETIRED",
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "NOT_FOUND",
      "OPERATION_REFUSED",
      "PAYLOAD_TOO_LARGE",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const { id } = request.params as { id: string };
      const body = request.body as { text: string };
      const actor: ContextActor = actorOf(principal);
      try {
        return await respondIdempotent(
          { pool, clock: deps.clock },
          request,
          reply,
          async (tx) => {
            const detail = await addContextVersionTx(
              tx,
              tenant,
              { sourceId: id, text: body.text },
              actor,
              { clock: deps.clock },
            );
            return { status: 201, body: detail };
          },
        );
      } catch (error) {
        throw contextApiError(error);
      }
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/context-sources/:id/retire",
    auth: { kind: "session" },
    action: "register_context_source",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: PARAMS_SCHEMA,
      body: RETIRE_BODY,
      response: { 200: DETAIL_SCHEMA },
    },
    errors: [
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "NOT_FOUND",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const { id } = request.params as { id: string };
      const actor: ContextActor = actorOf(principal);
      try {
        return await respondIdempotent(
          { pool, clock: deps.clock },
          request,
          reply,
          async (tx) => {
            const result = await retireContextSourceTx(
              tx,
              tenant,
              { sourceId: id },
              actor,
              { clock: deps.clock },
            );
            return { status: 200, body: result.detail };
          },
        );
      } catch (error) {
        throw contextApiError(error);
      }
    },
  });
}
