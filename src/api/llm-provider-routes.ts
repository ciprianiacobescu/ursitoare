import { randomBytes } from "node:crypto";

import type { FastifyInstance, FastifyRequest } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import {
  listProviderCredentials,
  provisionCredential,
  provisionCredentialTx,
  rotateCredential,
  seedServiceId,
} from "../credentials/index.ts";
import type { CredentialDeps, CredentialRecord } from "../credentials/index.ts";
import type { VaultAuthScheme, VaultWriter } from "../gateway/index.ts";
import {
  LLM_PROVIDER_KINDS,
  LlmError,
  PLACEHOLDER_HEADER,
  getLlmProvider,
  listLlmProviders,
  registerLlmProviderTx,
} from "../llm/index.ts";
import type { LlmProviderInput, LlmProviderRecord } from "../llm/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { pageRows } from "./admin-page.ts";
import {
  apiErrorOf,
  actorOf,
  credentialDigestOf,
  digestKeyOf,
  vaultNotConfigured,
} from "./credential-routes.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey } from "./cursor.ts";
import { ApiError } from "./errors.ts";
import { pageSchema } from "./flow-common.ts";
import {
  IDEMPOTENCY_HEADER_SCHEMA,
  idempotencyKeyOf,
  respondIdempotent,
  withIdempotency,
} from "./idempotency.ts";
import { PAGE_QUERY_SCHEMA, readPage } from "./pagination.ts";
import { defineRoute } from "./route.ts";

export interface LlmProviderApiDeps {
  pool: TenantPool | null;
  vault: VaultWriter | null;
  ids: IdSource;
  clock: Clock;
  engineKey: KeyMaterial | null;
}

const PROVIDERS_SCOPE = "llm-providers";
const PLACEHOLDER_BYTES = 32;
const ID_PATTERN = "^[a-z][a-z0-9_]{0,31}$";

const CREDENTIAL_SCHEMA = {
  type: ["object", "null"],
  additionalProperties: false,
  required: ["id", "authScheme", "headerName", "keyVersion", "rotatedAt"],
  properties: {
    id: { type: "string" },
    authScheme: { type: "string", enum: ["API_KEY_HEADER", "BEARER_TOKEN"] },
    headerName: { type: ["string", "null"] },
    keyVersion: { type: "integer" },
    rotatedAt: { type: ["string", "null"] },
  },
};

const VIEW_PROPERTIES = {
  id: { type: "string" },
  kind: { type: "string", enum: [...LLM_PROVIDER_KINDS] },
  origin: { type: "string" },
  local: { type: "boolean" },
  region: { type: "string" },
  basePath: { type: "string" },
  state: { type: "string", enum: ["active", "disabled"] },
  noKeyNeeded: { type: "boolean" },
  registeredBy: { type: "string" },
  registeredAt: { type: "string" },
  credential: CREDENTIAL_SCHEMA,
};

const VIEW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: Object.keys(VIEW_PROPERTIES).filter((name) => name !== "basePath"),
  properties: VIEW_PROPERTIES,
};

const REGISTER_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["id", "kind", "origin", "region"],
  properties: {
    id: { type: "string", minLength: 1, maxLength: 32 },
    kind: { type: "string", enum: [...LLM_PROVIDER_KINDS] },
    origin: { type: "string", minLength: 1, maxLength: 2048 },
    local: { type: "boolean" },
    region: { type: "string", minLength: 1, maxLength: 32 },
    basePath: { type: "string", minLength: 1, maxLength: 128 },
    noKeyNeeded: { type: "boolean" },
  },
};

const ID_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", pattern: ID_PATTERN } },
};

const SCHEME = { type: "string", enum: ["API_KEY_HEADER", "BEARER_TOKEN"] };
const VALUE = { type: "string", minLength: 1, maxLength: 4096, writeOnly: true };
const HEADER_NAME = { type: "string", minLength: 1, maxLength: 64 };

const KEY_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["authScheme", "value"],
  properties: { authScheme: SCHEME, headerName: HEADER_NAME, value: VALUE },
};

const ROTATE_KEY_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["value"],
  properties: { value: VALUE, authScheme: SCHEME, headerName: HEADER_NAME },
};

const KEY_RESULT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["id", "serviceId", "authScheme", "headerName", "targetOrigin", "keyVersion"],
  properties: {
    id: { type: "string" },
    serviceId: { type: "string" },
    authScheme: SCHEME,
    headerName: { type: ["string", "null"] },
    targetOrigin: { type: "string" },
    keyVersion: { type: "integer" },
  },
};

const QUERY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { ...(PAGE_QUERY_SCHEMA["properties"] as Record<string, unknown>) },
};

interface ProviderView extends LlmProviderRecord {
  credential: {
    id: string;
    authScheme: CredentialRecord["authScheme"];
    headerName: string | null;
    keyVersion: number;
    rotatedAt: string | null;
  } | null;
}

function unavailable(): ApiError {
  return new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
}

function viewOf(record: LlmProviderRecord, credential: CredentialRecord | undefined): ProviderView {
  return {
    ...record,
    credential:
      credential === undefined
        ? null
        : {
            id: credential.id,
            authScheme: credential.authScheme,
            headerName: credential.headerName,
            keyVersion: credential.keyVersion,
            rotatedAt: credential.rotatedAt,
          },
  };
}

function keyResultOf(record: CredentialRecord) {
  return {
    id: record.id,
    serviceId: record.serviceId,
    authScheme: record.authScheme,
    headerName: record.headerName,
    targetOrigin: record.targetOrigin,
    keyVersion: record.keyVersion,
  };
}

function mapProviderError(error: unknown): unknown {
  if (!(error instanceof LlmError)) return apiErrorOf(error);
  const details = error.details;
  switch (error.code) {
    case "LLM_ORIGIN_REFUSED":
      return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", { ...details });
    case "LLM_REQUEST_INVALID":
      if (details["reason"] === "no_key_needs_ollama") {
        return new ApiError(422, "OPERATION_REFUSED", "Operation is refused", {
          reason: "no_key_needs_ollama",
        });
      }
      return new ApiError(400, "VALIDATION_FAILED", "Request validation failed", {
        fields: [
          {
            field: `body/${details["field"] ?? ""}`,
            message: details["reason"] ?? "bad_value",
          },
        ],
      });
    case "LLM_PROVIDER_EXISTS":
      return new ApiError(409, "ALREADY_EXISTS", "Resource already exists", { ...details });
    default:
      return error;
  }
}

export function registerLlmProviderRoutes(server: FastifyInstance, deps: LlmProviderApiDeps): void {
  const key: CursorKey | null = deps.engineKey === null ? null : deriveCursorKey(deps.engineKey);
  const digestKey = digestKeyOf(deps.engineKey);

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
    method: "POST",
    url: "/api/v1/llm-providers",
    auth: { kind: "session" },
    action: "manage_credentials",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      body: REGISTER_BODY,
      response: { 201: VIEW_SCHEMA },
    },
    errors: [
      "ALREADY_EXISTS",
      "EGRESS_UNAVAILABLE",
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "OPERATION_REFUSED",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const body = request.body as LlmProviderInput;
      const actor = actorOf(principal);
      const vault = deps.vault;
      const input: LlmProviderInput = {
        id: body.id,
        kind: body.kind,
        origin: body.origin,
        region: body.region,
        ...(body.basePath === undefined ? {} : { basePath: body.basePath }),
        ...(body.local === undefined ? {} : { local: body.local }),
        ...(body.noKeyNeeded === undefined ? {} : { noKeyNeeded: body.noKeyNeeded }),
      };
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          const record = await registerLlmProviderTx(tx, tenant, input, actor, {
            clock: deps.clock,
          });
          if (!record.noKeyNeeded) return { status: 201, body: viewOf(record, undefined) };
          if (vault === null) throw vaultNotConfigured();
          const domainDeps: CredentialDeps = { pool, vault, ids: deps.ids, clock: deps.clock };
          const credential = await provisionCredentialTx(
            tx,
            domainDeps,
            tenant,
            {
              llmProviderId: record.id,
              authScheme: "API_KEY_HEADER",
              headerName: PLACEHOLDER_HEADER,
              value: randomBytes(PLACEHOLDER_BYTES).toString("hex"),
              serviceId: seedServiceId(tenant.tenantId, `llm:${record.id}`),
            },
            actor,
          );
          return { status: 201, body: viewOf(record, credential) };
        });
      } catch (error) {
        throw mapProviderError(error);
      }
    },
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/llm-providers",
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
      const providers = await listLlmProviders(pool, tenant);
      const credentials = await listProviderCredentials(pool, tenant);
      const byProvider = new Map<string, CredentialRecord>();
      for (const credential of credentials) {
        if (credential.llmProviderId !== undefined) {
          byProvider.set(credential.llmProviderId, credential);
        }
      }
      const views = providers.map((record) => viewOf(record, byProvider.get(record.id)));
      return pageRows(
        views,
        page,
        { key, tenantId: tenant.tenantId, scope: PROVIDERS_SCOPE },
        (view) => [view.id],
      );
    },
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/llm-providers/:id",
    auth: { kind: "session" },
    action: "read_registry",
    schema: {
      params: ID_PARAMS,
      response: { 200: VIEW_SCHEMA },
    },
    errors: ["NOT_FOUND", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const { id } = request.params as { id: string };
      const record = await getLlmProvider(pool, tenant, id);
      if (record === null) {
        throw new ApiError(404, "NOT_FOUND", "Resource not found", { id });
      }
      const [credential] = await listProviderCredentials(pool, tenant, id);
      return viewOf(record, credential);
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/llm-providers/:id/credential",
    auth: { kind: "session" },
    action: "manage_credentials",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: ID_PARAMS,
      body: KEY_BODY,
      response: { 201: KEY_RESULT_SCHEMA },
    },
    errors: [
      "ALREADY_EXISTS",
      "EGRESS_UNAVAILABLE",
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "NOT_FOUND",
      "OPERATION_REFUSED",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const vault = deps.vault;
      if (vault === null) throw vaultNotConfigured();
      const { id } = request.params as { id: string };
      const body = request.body as {
        authScheme: VaultAuthScheme;
        headerName?: string;
        value: string;
      };
      const actor = actorOf(principal);
      const domainDeps: CredentialDeps = { pool, vault, ids: deps.ids, clock: deps.clock };
      const input = {
        llmProviderId: id,
        authScheme: body.authScheme,
        headerName: body.headerName ?? null,
        value: body.value,
      };
      try {
        const idempotencyKey = idempotencyKeyOf(request);
        if (idempotencyKey === null) {
          const created = await provisionCredential(domainDeps, tenant, input, actor);
          reply.code(201);
          return keyResultOf(created);
        }
        const result = await withIdempotency(
          { pool, tenant, clock: deps.clock },
          { userId: principal.userId },
          idempotencyKey,
          credentialDigestOf(request, digestKey),
          async (tx) => {
            const created = await provisionCredentialTx(tx, domainDeps, tenant, input, actor);
            return { status: 201, body: keyResultOf(created) };
          },
        );
        if (result.replayed) reply.header("Idempotent-Replayed", "true");
        reply.code(result.status);
        return result.body;
      } catch (error) {
        throw apiErrorOf(error);
      }
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/llm-providers/:id/credential/rotate",
    auth: { kind: "session" },
    action: "manage_credentials",
    schema: {
      params: ID_PARAMS,
      body: ROTATE_KEY_BODY,
      response: { 200: KEY_RESULT_SCHEMA },
    },
    errors: ["EGRESS_UNAVAILABLE", "NOT_FOUND", "OPERATION_REFUSED", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant, principal } = context(request);
      const vault = deps.vault;
      if (vault === null) throw vaultNotConfigured();
      const { id } = request.params as { id: string };
      const body = request.body as {
        value: string;
        authScheme?: VaultAuthScheme;
        headerName?: string;
      };
      const notFound = new ApiError(404, "NOT_FOUND", "Resource not found", {
        llmProviderId: id,
      });
      const provider = await getLlmProvider(pool, tenant, id);
      if (provider === null) throw notFound;
      if (provider.noKeyNeeded) {
        throw new ApiError(422, "OPERATION_REFUSED", "Operation is refused", {
          reason: "no_key_needed",
        });
      }
      const [credential] = await listProviderCredentials(pool, tenant, id);
      if (credential === undefined) throw notFound;
      const change =
        body.authScheme === undefined && body.headerName === undefined
          ? undefined
          : {
              ...(body.authScheme === undefined ? {} : { authScheme: body.authScheme }),
              ...(body.headerName === undefined ? {} : { headerName: body.headerName }),
            };
      const domainDeps: CredentialDeps = { pool, vault, ids: deps.ids, clock: deps.clock };
      try {
        const rotated = await rotateCredential(
          domainDeps,
          tenant,
          credential.id,
          body.value,
          actorOf(principal),
          change,
          { kind: "llm_provider", id },
        );
        return keyResultOf(rotated);
      } catch (error) {
        const mapped = apiErrorOf(error);
        if (mapped instanceof ApiError && mapped.status === 404) throw notFound;
        throw mapped;
      }
    },
  });
}
