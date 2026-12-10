import type { FastifyInstance, FastifyRequest } from "fastify";

import { AUTHORITY_FLAG_NAMES } from "../authority/index.ts";
import { changeProviderRegionTx, createConfirmationReader, lockMovesTx } from "../llm/index.ts";
import { loadRegistryCatalogue } from "../registry/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { actorOf } from "./credential-routes.ts";
import { ApiError } from "./errors.ts";
import { unavailable } from "./flow-common.ts";
import { IDEMPOTENCY_HEADER_SCHEMA, respondIdempotent } from "./idempotency.ts";
import { editingApiError, usedBy } from "./profile-diff.ts";
import type { DiffChange, DiffDeps, EditingApiDeps } from "./profile-diff.ts";
import { defineRoute } from "./route.ts";

const PROVIDER_ID_PATTERN = "^[a-z][a-z0-9_]{0,31}$";
const REGION_PATTERN = "^[a-z][a-z0-9-]{0,31}$";

const ID_PARAMS = {
  type: "object",
  additionalProperties: false,
  required: ["id"],
  properties: { id: { type: "string", pattern: PROVIDER_ID_PATTERN } },
};

const REGION_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["region"],
  properties: { region: { type: "string", pattern: REGION_PATTERN } },
};

const AFFECTED_FLOW_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["flowId", "flags", "diffHash"],
  properties: {
    flowId: { type: "string" },
    flags: { type: "array", items: { type: "string" } },
    diffHash: { type: "string" },
  },
};

const RESPONSE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["providerId", "from", "to", "authorityChange", "affectedFlows"],
  properties: {
    providerId: { type: "string" },
    from: { type: "string" },
    to: { type: "string" },
    authorityChange: { type: "boolean" },
    affectedFlows: { type: "array", items: AFFECTED_FLOW_SCHEMA },
  },
};

export function registerProviderRegionRoute(server: FastifyInstance, deps: EditingApiDeps): void {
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
    method: "PUT",
    url: "/api/v1/llm-providers/:id/region",
    auth: { kind: "session" },
    action: "manage_credentials",
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: ID_PARAMS,
      body: REGION_BODY,
      response: { 200: RESPONSE_SCHEMA },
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
      const { region } = request.body as { region: string };
      const actor = actorOf(principal);
      const diffDeps: DiffDeps = {
        pool,
        confirmations: createConfirmationReader(pool),
        catalogueFor: deps.catalogueFor ?? ((ctx) => loadRegistryCatalogue(pool, ctx)),
      };
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          await lockMovesTx(tx, tenant);
          const found = await tx.query<{ region: string }>(
            `SELECT region FROM ursitoare.llm_provider
               WHERE tenant_id = $1 AND llm_provider_id = $2`,
            [tenant.tenantId, id],
          );
          const from = found.rows[0]?.region;
          if (from === undefined) throw new ApiError(404, "NOT_FOUND", "Resource not found");
          if (from === region) {
            return {
              status: 200,
              body: {
                providerId: id,
                from,
                to: region,
                authorityChange: false,
                affectedFlows: [],
              },
            };
          }
          const change: DiffChange = { kind: "provider_region", providerId: id, from, to: region };
          const used = await usedBy(diffDeps, tenant, change);
          const affectedFlows = used.map(({ flowId, diff }) => ({
            flowId,
            flags: AUTHORITY_FLAG_NAMES.filter((flag) => diff.flags[flag]),
            diffHash: diff.diffHash,
          }));
          const authorityChange = used.some(({ diff }) => diff.flags.widens_residency);
          await changeProviderRegionTx(tx, tenant, id, region, actor, {
            clock: deps.clock,
            affected: affectedFlows,
          });
          return {
            status: 200,
            body: { providerId: id, from, to: region, authorityChange, affectedFlows },
          };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });
}
