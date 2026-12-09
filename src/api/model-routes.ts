import type { FastifyInstance, FastifyRequest } from "fastify";

import {
  addModelAliasVersionTx,
  createModelAliasTx,
  listModelAliases,
} from "../llm/index.ts";
import type { ModelAliasInput, ModelAliasRecord, Price } from "../llm/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { pageRows } from "./admin-page.ts";
import { actorOf } from "./credential-routes.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey } from "./cursor.ts";
import { pageSchema, unavailable } from "./flow-common.ts";
import { IDEMPOTENCY_HEADER_SCHEMA, respondIdempotent } from "./idempotency.ts";
import { PAGE_QUERY_SCHEMA, readPage } from "./pagination.ts";
import { editingApiError } from "./profile-diff.ts";
import type { EditingApiDeps } from "./profile-diff.ts";
import { defineRoute } from "./route.ts";

const MODELS_SCOPE = "models";
const ALIAS_PATTERN = "^[a-z][a-z0-9_-]{0,63}$";
const PROVIDER_ID_PATTERN = "^[a-z][a-z0-9_]{0,31}$";
const CURRENCY_PATTERN = "^[A-Z]{3}$";

const PRICE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["inputMicrosPerMtok", "outputMicrosPerMtok", "currency"],
  properties: {
    inputMicrosPerMtok: { type: "integer", minimum: 0 },
    outputMicrosPerMtok: { type: "integer", minimum: 0 },
    currency: { type: "string", pattern: CURRENCY_PATTERN },
  },
};

const MODEL_PROPERTIES = {
  providerId: { type: "string", pattern: PROVIDER_ID_PATTERN },
  model: { type: "string", minLength: 1, maxLength: 128 },
  snapshot: { type: "string", minLength: 1, maxLength: 128 },
  price: PRICE_SCHEMA,
  retireOn: { type: ["string", "null"] },
};

const VIEW_PROPERTIES = {
  alias: { type: "string" },
  currentVersion: { type: "integer" },
  providerId: { type: "string" },
  region: { type: "string" },
  model: { type: "string" },
  snapshot: { type: "string" },
  price: PRICE_SCHEMA,
  retireOn: { type: ["string", "null"] },
  versions: { type: "integer" },
  updatedBy: { type: "string" },
  updatedAt: { type: "string" },
};

const VIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(VIEW_PROPERTIES),
  properties: VIEW_PROPERTIES,
};

const CREATE_RESPONSE = {
  type: "object",
  additionalProperties: false,
  required: [...Object.keys(VIEW_PROPERTIES), "firstBinding"],
  properties: {
    ...VIEW_PROPERTIES,
    firstBinding: { type: "array", items: { type: "object" } },
  },
};

const VERSION_RESPONSE = {
  type: "object",
  additionalProperties: false,
  required: ["alias", "version"],
  properties: { alias: { type: "string" }, version: { type: "integer" } },
};

const CREATE_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["alias", "providerId", "model", "snapshot", "price"],
  properties: { alias: { type: "string", pattern: ALIAS_PATTERN }, ...MODEL_PROPERTIES },
};

const VERSION_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["providerId", "model", "snapshot", "price"],
  properties: MODEL_PROPERTIES,
};

const ALIAS_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["alias"],
  properties: { alias: { type: "string", pattern: ALIAS_PATTERN } },
};

const QUERY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { ...(PAGE_QUERY_SCHEMA["properties"] as Record<string, unknown>) },
};

interface ModelView {
  alias: string;
  currentVersion: number;
  providerId: string;
  region: string;
  model: string;
  snapshot: string;
  price: Price;
  retireOn: string | null;
  versions: number;
  updatedBy: string;
  updatedAt: string;
}

function viewOf(record: ModelAliasRecord): ModelView {
  const head = record.versions.find((version) => version.version === record.currentVersion);
  if (head === undefined) throw new Error("a model alias has no head version");
  return {
    alias: record.alias,
    currentVersion: record.currentVersion,
    providerId: head.providerId,
    region: head.region,
    model: head.model,
    snapshot: head.snapshot,
    price: head.price,
    retireOn: head.retireOn,
    versions: record.versions.length,
    updatedBy: record.updatedBy,
    updatedAt: record.updatedAt,
  };
}

function inputOf(body: ModelAliasInput): ModelAliasInput {
  return {
    providerId: body.providerId,
    model: body.model,
    snapshot: body.snapshot,
    price: body.price,
    ...(body.retireOn === undefined ? {} : { retireOn: body.retireOn }),
  };
}

export function registerModelRoutes(server: FastifyInstance, deps: EditingApiDeps): void {
  const key: CursorKey | null = deps.engineKey === null ? null : deriveCursorKey(deps.engineKey);

  const context = (
    request: FastifyRequest,
  ): { pool: TenantPool; tenant: TenantContext; principal: NonNullable<FastifyRequest["principal"]> } => {
    const tenant = request.tenant;
    const principal = request.principal;
    if (deps.pool === null || tenant === undefined || principal === undefined) {
      throw unavailable();
    }
    return { pool: deps.pool, tenant, principal };
  };

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/models",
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
      const views = (await listModelAliases(pool, tenant)).map(viewOf);
      return pageRows(views, page, { key, tenantId: tenant.tenantId, scope: MODELS_SCOPE }, (view) => [
        view.alias,
      ]);
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/models",
    auth: { kind: "session" },
    action: "edit_profile",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: CREATE_BODY,
      response: { 201: CREATE_RESPONSE },
    },
    errors: [
      "ALREADY_EXISTS",
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "NOT_FOUND",
      "OPERATION_REFUSED",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const body = request.body as ModelAliasInput & { alias: string };
      const actor = actorOf(principal);
      const input = inputOf(body);
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          const record = await createModelAliasTx(tx, tenant, body.alias, input, actor, {
            clock: deps.clock,
          });
          return { status: 201, body: { ...viewOf(record), firstBinding: [] } };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/models/:alias/versions",
    auth: { kind: "session" },
    action: "edit_profile",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: ALIAS_PARAMS,
      body: VERSION_BODY,
      response: { 201: VERSION_RESPONSE },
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
      const { alias } = request.params as { alias: string };
      const input = inputOf(request.body as ModelAliasInput);
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          const version = await addModelAliasVersionTx(tx, tenant, alias, input, actorOf(principal), {
            clock: deps.clock,
          });
          return { status: 201, body: { alias, version: version.version } };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });
}
