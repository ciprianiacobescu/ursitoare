import type { FastifyInstance, FastifyRequest } from "fastify";

import { AUTHORITY_FLAG_NAMES } from "../authority/index.ts";
import {
  confirmTx,
  createConfirmationReader,
  headVersionTx,
  heldRowsTx,
  listHeld,
  lockMovesTx,
} from "../llm/index.ts";
import type { ConfirmKind } from "../llm/index.ts";
import { entityRef, scopedId } from "../pdp/index.ts";
import { flowOwnerTeam, loadRegistryCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { actorOf } from "./credential-routes.ts";
import { ApiError } from "./errors.ts";
import { FLOW_PARAMS, flowIdOf, unavailable } from "./flow-common.ts";
import { IDEMPOTENCY_HEADER_SCHEMA, respondIdempotent } from "./idempotency.ts";
import { diffForFlow, editingApiError } from "./profile-diff.ts";
import type { DiffChange, DiffDeps, EditingApiDeps } from "./profile-diff.ts";
import { defineRoute } from "./route.ts";
import type { ResourceRef } from "./route.ts";

const REF_PATTERN = "^[a-z][a-z0-9_-]{0,63}(@[a-z][a-z0-9_-]{0,31})?$";

const CONFIRM_BODY = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "ref"],
  // a missing `to` is reported on the body itself (test-plan-routes.md row U5)
  dependencies: { kind: ["to"] },
  properties: {
    kind: { type: "string", enum: ["model_alias", "profile"] },
    ref: { type: "string", pattern: REF_PATTERN },
    to: { type: "integer", minimum: 1 },
  },
};

const CONFIRM_RESPONSE = {
  type: "object",
  additionalProperties: false,
  required: ["kind", "ref", "from", "to"],
  properties: {
    kind: { type: "string" },
    ref: { type: "string" },
    from: { type: "integer" },
    to: { type: "integer" },
  },
};

const LIST_RESPONSE = {
  type: "object",
  additionalProperties: false,
  required: ["items"],
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["kind", "ref", "heldVersion", "headVersion", "flags", "heldBy", "heldAt"],
        properties: {
          kind: { type: "string" },
          ref: { type: "string" },
          heldVersion: { type: "integer" },
          headVersion: { type: ["integer", "null"] },
          flags: { type: "array", items: { type: "string" } },
          heldBy: { type: "string" },
          heldAt: { type: "string" },
        },
      },
    },
  },
};

function flowRef(tenantId: string, flowId: string, ownerTeam: string): ResourceRef {
  return {
    type: "Flow",
    id: flowId,
    tenantId,
    attrs: { owner_team: entityRef("Team", scopedId(tenantId, ownerTeam)), reviewed: false },
  };
}

function changeOf(kind: ConfirmKind, ref: string, fromVersion: number, toVersion: number): DiffChange {
  if (kind === "model_alias") return { kind: "alias_move", alias: ref, fromVersion, toVersion };
  const at = ref.indexOf("@");
  return {
    kind: "profile_version",
    name: ref.slice(0, at),
    alias: ref.slice(at + 1),
    fromVersion,
    toVersion,
  };
}

export function registerConfirmationRoutes(server: FastifyInstance, deps: EditingApiDeps): void {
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

  const loadFlowResource = async (request: FastifyRequest): Promise<ResourceRef | null> => {
    const { pool, tenant } = context(request);
    const flowId = flowIdOf(request);
    const ownerTeam = await withTenantTx(pool, tenant, (tx) => flowOwnerTeam(tx, tenant, flowId));
    return ownerTeam === null ? null : flowRef(tenant.tenantId, flowId, ownerTeam);
  };

  const diffDepsOf = (pool: TenantPool): DiffDeps => ({
    pool,
    confirmations: createConfirmationReader(pool),
    catalogueFor: deps.catalogueFor ?? ((ctx) => loadRegistryCatalogue(pool, ctx)),
  });

  defineRoute(server, {
    method: "GET",
    url: "/api/v1/flows/:flowId/llm-confirmations",
    auth: { kind: "session" },
    action: "read_flow",
    resource: loadFlowResource,
    schema: { params: FLOW_PARAMS, response: { 200: LIST_RESPONSE } },
    errors: ["NOT_FOUND"],
    handler: async (request) => {
      const { pool, tenant } = context(request);
      const flowId = flowIdOf(request);
      const diffDeps = diffDepsOf(pool);
      const held = await listHeld(pool, tenant, flowId);
      const items = [];
      for (const row of held) {
        const head = await withTenantTx(pool, tenant, (tx) => headVersionTx(tx, tenant, row.kind, row.ref));
        let flags: string[] = [];
        if (head !== null && head !== row.heldVersion) {
          const diff = await diffForFlow(diffDeps, tenant, flowId, changeOf(row.kind, row.ref, row.heldVersion, head));
          flags = AUTHORITY_FLAG_NAMES.filter((flag) => diff.flags[flag]);
        }
        items.push({
          kind: row.kind,
          ref: row.ref,
          heldVersion: row.heldVersion,
          headVersion: head,
          flags,
          heldBy: row.heldBy,
          heldAt: row.heldAt,
        });
      }
      return { items };
    },
  });

  defineRoute(server, {
    method: "POST",
    url: "/api/v1/flows/:flowId/llm-confirmations",
    auth: { kind: "session" },
    action: "edit_flow",
    resource: loadFlowResource,
    schema: {
      headers: IDEMPOTENCY_HEADER_SCHEMA,
      params: FLOW_PARAMS,
      body: CONFIRM_BODY,
      response: { 200: CONFIRM_RESPONSE },
    },
    errors: [
      "IDEMPOTENCY_IN_PROGRESS",
      "IDEMPOTENCY_KEY_REUSED",
      "IN_USE",
      "NOT_FOUND",
      "OPERATION_REFUSED",
      "VALIDATION_FAILED",
    ],
    handler: async (request, reply) => {
      const { pool, tenant, principal } = context(request);
      const flowId = flowIdOf(request);
      const body = request.body as { kind: ConfirmKind; ref: string; to: number };
      const diffDeps = diffDepsOf(pool);
      try {
        return await respondIdempotent({ pool, clock: deps.clock }, request, reply, async (tx) => {
          await lockMovesTx(tx, tenant);
          const heldVersion = (await heldRowsTx(tx, tenant, body.kind, body.ref)).get(flowId);
          if (heldVersion === undefined) {
            throw new ApiError(422, "OPERATION_REFUSED", "Operation is refused", {
              reason: "nothing_pending",
            });
          }
          const head = await headVersionTx(tx, tenant, body.kind, body.ref);
          if (head === null || head !== body.to) {
            throw new ApiError(409, "IN_USE", "Resource is in use", { reason: "head_moved" });
          }
          const diff = await diffForFlow(
            diffDeps,
            tenant,
            flowId,
            changeOf(body.kind, body.ref, heldVersion, head),
          );
          const done = await confirmTx(
            tx,
            tenant,
            { flowId, kind: body.kind, ref: body.ref, diffHash: diff.diffHash, by: actorOf(principal) },
            { clock: deps.clock },
          );
          if (done === null) {
            throw new ApiError(422, "OPERATION_REFUSED", "Operation is refused", {
              reason: "nothing_pending",
            });
          }
          return { status: 200, body: { kind: body.kind, ref: body.ref, from: done.from, to: done.to } };
        });
      } catch (error) {
        throw editingApiError(error);
      }
    },
  });
}
