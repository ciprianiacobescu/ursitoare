import type { FastifyInstance, FastifyRequest } from "fastify";

import {
  createConfirmationReader,
  createProfileVersionTx,
  getProfile,
  listProfiles,
  lockMovesTx,
  moveProfileAliasTx,
} from "../llm/index.ts";
import type { ProfileVersionInput } from "../llm/index.ts";
import { loadRegistryCatalogue } from "../registry/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { pageRows } from "./admin-page.ts";
import { actorOf } from "./credential-routes.ts";
import { deriveCursorKey } from "./cursor.ts";
import type { CursorKey } from "./cursor.ts";
import { ApiError } from "./errors.ts";
import { pageSchema, unavailable } from "./flow-common.ts";
import { IDEMPOTENCY_HEADER_SCHEMA, respondIdempotent } from "./idempotency.ts";
import { PAGE_QUERY_SCHEMA, readPage } from "./pagination.ts";
import { editingApiError, settleFirstBindingTx, settleMoveTx } from "./profile-diff.ts";
import type { DiffDeps, EditingApiDeps } from "./profile-diff.ts";
import { defineRoute } from "./route.ts";

const PROFILES_SCOPE = "profiles";
const NAME_PATTERN = "^[a-z][a-z0-9_-]{0,63}$";
const ALIAS_PATTERN = "^[a-z][a-z0-9_-]{0,31}$";

const ALIASES_SCHEMA = {
  type: "array",
  items: {
    type: "object",
    additionalProperties: false,
    required: ["alias", "version"],
    properties: { alias: { type: "string" }, version: { type: "integer" } },
  },
};

const PARAMS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { temperature: { type: "number" }, max_tokens: { type: "integer" } },
};

const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "aliases", "latestVersion"],
  properties: {
    name: { type: "string" },
    aliases: ALIASES_SCHEMA,
    latestVersion: { type: "integer" },
  },
};

const VERSION_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "version",
    "modelAlias",
    "params",
    "schemaRetries",
    "onJournalMismatch",
    "notes",
    "createdBy",
    "createdAt",
  ],
  properties: {
    version: { type: "integer" },
    modelAlias: { type: "string" },
    params: PARAMS_SCHEMA,
    schemaRetries: { type: "integer" },
    onJournalMismatch: { type: "string", enum: ["fail", "live"] },
    notes: { type: ["string", "null"] },
    createdBy: { type: "string" },
    createdAt: { type: "string" },
  },
};

const DETAIL_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "versions", "aliases"],
  properties: {
    name: { type: "string" },
    versions: { type: "array", items: VERSION_SCHEMA },
    aliases: ALIASES_SCHEMA,
  },
};

const NAME_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["name"],
  properties: { name: { type: "string", pattern: NAME_PATTERN } },
};

const ALIAS_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["name", "alias"],
  properties: {
    name: { type: "string", pattern: NAME_PATTERN },
    alias: { type: "string", pattern: ALIAS_PATTERN },
  },
};

const VERSION_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["modelAlias"],
  properties: {
    modelAlias: { type: "string", pattern: NAME_PATTERN },
    params: PARAMS_SCHEMA,
    schemaRetries: { type: "integer", minimum: 0, maximum: 5 },
    onJournalMismatch: { type: "string", enum: ["fail", "live"] },
    notes: { type: ["string", "null"], maxLength: 2000 },
  },
};

const SAVED_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["name", "version"],
  properties: { name: { type: "string" }, version: { type: "integer" } },
};

const MOVE_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["version"],
  properties: { version: { type: "integer", minimum: 1 } },
};

const MOVE_RESPONSE = {
  type: "object",
  additionalProperties: false,
  required: [
    "name",
    "alias",
    "kind",
    "from",
    "to",
    "authorityChange",
    "guardsConsequential",
    "affectedFlows",
  ],
  properties: {
    name: { type: "string" },
    alias: { type: "string" },
    kind: { type: "string" },
    from: { type: ["integer", "null"] },
    to: { type: "integer" },
    authorityChange: { type: "boolean" },
    guardsConsequential: { type: "boolean" },
    affectedFlows: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["flowId", "flags", "needsConfirmation", "diffHash"],
        properties: {
          flowId: { type: "string" },
          flags: { type: "array", items: { type: "string" } },
          needsConfirmation: { type: "boolean" },
          diffHash: { type: "string" },
          firstBinding: { type: "boolean" },
        },
      },
    },
  },
};

const QUERY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: { ...(PAGE_QUERY_SCHEMA["properties"] as Record<string, unknown>) },
};

interface ProfileSummary {
  name: string;
  aliases: { alias: string; version: number }[];
  latestVersion: number;
}

function summaryOf(
  record: { name: string; versions: readonly { version: number }[]; aliases: readonly { alias: string; version: number }[] },
): ProfileSummary {
  const versions = record.versions;
  return {
    name: record.name,
    aliases: record.aliases.map(({ alias, version }) => ({ alias, version })),
    latestVersion: versions[versions.length - 1]?.version ?? 0,
  };
}

export function registerProfileRoutes(server: FastifyInstance, deps: EditingApiDeps): void {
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

  const diffDepsOf = (pool: TenantPool): DiffDeps => ({
    pool,
    confirmations: createConfirmationReader(pool),
    catalogueFor: deps.catalogueFor ?? ((ctx) => loadRegistryCatalogue(pool, ctx)),
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/profiles",
    auth: { kind: "session" },
    action: "read_registry",
    schema: {
      querystring: QUERY_SCHEMA,
      response: { 200: pageSchema(SUMMARY_SCHEMA) },
    },
    errors: ["CURSOR_INVALID", "ENGINE_KEY_REQUIRED", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const page = readPage(request.query);
      const summaries = (await listProfiles(pool, tenant)).map(summaryOf);
      return pageRows(summaries, page, { key, tenantId: tenant.tenantId, scope: PROFILES_SCOPE }, (view) => [
        view.name,
      ]);
    },
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/profiles/:name",
    auth: { kind: "session" },
    action: "read_registry",
    schema: {
      params: NAME_PARAMS,
      response: { 200: DETAIL_SCHEMA },
    },
    errors: ["NOT_FOUND", "VALIDATION_FAILED"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const { name } = request.params as { name: string };
      const record = await getProfile(pool, tenant, name);
      if (record === null) throw new ApiError(404, "NOT_FOUND", "Resource not found", { name });
      return {
        name: record.name,
        versions: record.versions,
        aliases: record.aliases.map(({ alias, version }) => ({ alias, version })),
      };
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/profiles/:name/versions",
    auth: { kind: "session" },
    action: "edit_profile",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: NAME_PARAMS,
      body: VERSION_BODY,
      response: { 201: SAVED_SCHEMA },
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
      const { name } = request.params as { name: string };
      const input = request.body as ProfileVersionInput;
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          const version = await createProfileVersionTx(tx, tenant, name, input, actorOf(principal), {
            clock: deps.clock,
          });
          return { status: 201, body: { name, version: version.version } };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });

  defineRoute(server, {
    method: "PUT",
    url: "/api/v1/profiles/:name/aliases/:alias",
    auth: { kind: "session" },
    action: "edit_profile",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: ALIAS_PARAMS,
      body: MOVE_BODY,
      response: { 200: MOVE_RESPONSE },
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
      const { name, alias } = request.params as { name: string; alias: string };
      const { version } = request.body as { version: number };
      const actor = actorOf(principal);
      const diffDeps = diffDepsOf(pool);
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          await lockMovesTx(tx, tenant);
          const moved = await moveProfileAliasTx(tx, tenant, name, alias, version, actor, {
            clock: deps.clock,
          });
          const settled =
            moved.from === null
              ? await settleFirstBindingTx(
                  tx,
                  diffDeps,
                  tenant,
                  { name: moved.name, alias: moved.alias, version: moved.to },
                  actor,
                  deps.clock,
                )
              : await settleMoveTx(
                  tx,
                  diffDeps,
                  tenant,
                  {
                    kind: "profile_version",
                    name: moved.name,
                    alias: moved.alias,
                    fromVersion: moved.from,
                    toVersion: moved.to,
                  },
                  actor.id,
                  deps.clock,
                );
          return {
            status: 200,
            body: {
              name: moved.name,
              alias: moved.alias,
              kind: "profile",
              from: moved.from,
              to: moved.to,
              ...settled,
            },
          };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });
}
