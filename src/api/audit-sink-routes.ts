import type { FastifyInstance, FastifyRequest } from "fastify";

import { appendAuditCommitted } from "../audit/index.ts";
import type { AuditEventInput, SinkEmitter, SinkEvent } from "../audit/index.ts";
import { mapMintkeyEvent, refusalEvent, SINK_ROLE } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import type { Principal } from "../identity/index.ts";
import {
  MINTKEY_SINK_ROUTE_KINDS,
  resolveTenantBy,
  type TenantContext,
  type TenantPool,
} from "../tenancy/index.ts";
import { ApiError } from "./errors.ts";
import { defineRoute, registerAuthVerifier } from "./route.ts";
import type { AuthKind, AuthVerifier } from "./route.ts";
import type { PepDeps } from "./pep.ts";

export interface AuditSinkDeps {
  pool: TenantPool;
  clock: Clock;
  mintkeyTenantId: (tenantId: string) => string;
}

const HEADER = "x-mintkey-service-token";
const PATH = "/v1/internal/audit/emit";
const TOKEN_PATTERN = /^[\x21-\x7e]{1,4096}$/;

const EMIT_BODY_SCHEMA = {
  type: "object",
  required: ["event_type", "tenant_id", "actor_type"],
  properties: {
    event_type: { type: "string", minLength: 1, maxLength: 200 },
    tenant_id: { type: "string", minLength: 1, maxLength: 64 },
    actor_type: { type: "string", minLength: 1, maxLength: 200 },
    actor_id: { type: ["string", "null"], maxLength: 512 },
    target_id: { type: ["string", "null"], maxLength: 512 },
    target_type: { type: ["string", "null"], maxLength: 512 },
    payload: { type: ["object", "null"], additionalProperties: true },
  },
} as const;

interface SinkAuth {
  principal: Principal;
  tenant: TenantContext;
}

function sinkPrincipal(tenantId: string, emitter: SinkEmitter): Principal {
  return {
    tenantId,
    userId: `mintkey-${emitter}`,
    kind: "service",
    roles: [SINK_ROLE],
    teams: [],
    actorChain: [],
  };
}

function tokenOf(request: FastifyRequest): string | null {
  const header = request.headers[HEADER];
  if (typeof header !== "string" || !TOKEN_PATTERN.test(header)) {
    return null;
  }
  return header;
}

const serviceTokenVerifier: AuthVerifier = async (
  request,
  auth: AuthKind,
  deps: PepDeps,
): Promise<SinkAuth | null> => {
  if (auth.kind !== "service_token" || deps.pool === null) {
    return null;
  }
  const token = tokenOf(request);
  if (token === null) {
    return null;
  }

  const broker = await resolveTenantBy(deps.pool, MINTKEY_SINK_ROUTE_KINDS.broker, token);
  if (broker !== null) {
    return { principal: sinkPrincipal(broker.tenantId, "broker"), tenant: broker };
  }

  const proxy = await resolveTenantBy(deps.pool, MINTKEY_SINK_ROUTE_KINDS.proxy, token);
  if (proxy !== null) {
    return { principal: sinkPrincipal(proxy.tenantId, "proxy"), tenant: proxy };
  }

  request.log.warn({ code: "AUDIT_SINK_UNBOUND" }, "request refused");
  return null;
};

let verifierRegistered = false;

function ensureVerifier(): void {
  if (verifierRegistered) {
    return;
  }
  registerAuthVerifier("service_token", serviceTokenVerifier);
  verifierRegistered = true;
}

function unavailable(): ApiError {
  return new ApiError(503, "AUTHZ_UNAVAILABLE", "Authorization is unavailable");
}

function emitterOf(principal: Principal): SinkEmitter {
  return principal.userId === "mintkey-proxy" ? "proxy" : "broker";
}

async function store(
  request: FastifyRequest,
  deps: AuditSinkDeps,
  tenant: TenantContext,
  event: AuditEventInput,
): Promise<void> {
  try {
    await appendAuditCommitted(deps.pool, tenant, event, { clock: deps.clock });
  } catch {
    request.log.warn({ code: "AUDIT_SINK_STORE_FAILED" }, "request refused");
    throw unavailable();
  }
}

export function installAuditSink(internal: FastifyInstance, deps: AuditSinkDeps): void {
  ensureVerifier();

  defineRoute(internal, {
    method: "POST",
    url: PATH,
    auth: { kind: "service_token" },
    action: "emit_audit",
    schema: { body: EMIT_BODY_SCHEMA },
    errors: ["VALIDATION_FAILED"],
    handler: async (request, reply) => {
      const tenant = request.tenant;
      const principal = request.principal;
      if (tenant === undefined || principal === undefined) {
        throw unavailable();
      }

      const emitter = emitterOf(principal);
      const body = request.body as SinkEvent;
      const mapping = mapMintkeyEvent(body, emitter, deps.mintkeyTenantId(tenant.tenantId));

      if (mapping.ok) {
        await store(request, deps, tenant, mapping.event);
        reply.code(202);
        return { accepted: true };
      }

      await store(request, deps, tenant, refusalEvent(emitter, mapping.reason, body.event_type));
      reply.code(202);
      return { accepted: false, reason: mapping.reason };
    },
  });
}
