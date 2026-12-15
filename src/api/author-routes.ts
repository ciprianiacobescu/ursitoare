// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { CapabilitySite, Catalogue } from "../authoring/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import type { LlmCallDeps } from "../llm/index.ts";
import type { PolicyEngine } from "../pdp/index.ts";
import type { AuthorEnd, AuthorOutcome, AuthorState } from "../registry/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";

// `src/assist/index.ts` is not scaffolded (add-policy-lint), so `AuthorFinding` and `AuthorCapabilities` of
// `src/assist` cannot be imported without a deep import. These two aliases hold their exact shapes.
type AuthorFindingShape = {
  layer: "L1" | "L2" | "L3" | "H" | "LINT";
  code: string;
  node: string | null;
  path: string;
  message: string;
};

type AuthorCapabilitiesShape = {
  reads_untrusted: boolean;
  reads_private: boolean;
  has_send_or_pay: boolean;
  evidence: {
    reads_untrusted: CapabilitySite[];
    reads_private: CapabilitySite[];
    has_send_or_pay: CapabilitySite[];
  };
};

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
  errors: AuthorFindingShape[];
  warnings: AuthorFindingShape[];
  lint: AuthorFindingShape[];
  truncated: boolean;
  capabilities: AuthorCapabilitiesShape | null;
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

export function registerAuthorRoutes(_server: FastifyInstance, _deps: AuthorApiDeps): void {
  throw new Error("not implemented");
}
