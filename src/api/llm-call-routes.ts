// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { FastifyInstance } from "fastify";

import type { KeyMaterial } from "../audit/index.ts";
import type { CallAttempt, CallRecord, JournalState } from "../llm/index.ts";
import type { TenantPool } from "../tenancy/index.ts";

export interface LlmCallView {
  callId: string;
  nodeId: string;
  effectSeq: number;
  turn: number;
  attempt: number;
  generation: number;
  state: JournalState;
  modelAlias: string;
  providerId: string;
  snapshotResolved: string;
  snapshotReported: string | null;
  requestDigest: string;
  responseDigest: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: number | null;
  currency: string | null;
  taint: string[];
  reissueCount: number;
  supersedes: string | null;
  decisionId: string | null;
  errorCode: string | null;
  startedAt: string;
  endedAt: string | null;
  attempts: CallAttempt[];
}

export interface LlmCallApiDeps {
  pool: TenantPool | null;
  engineKey: KeyMaterial | null;
}

export function toLlmCallView(_record: CallRecord): LlmCallView {
  throw new Error("not implemented");
}

export function registerLlmCallRoutes(_server: FastifyInstance, _deps: LlmCallApiDeps): void {
  throw new Error("not implemented");
}
