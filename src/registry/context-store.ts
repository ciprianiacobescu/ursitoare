// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Clock, IdSource } from "../core/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

export type ContextSourceErrorCode =
  | "CONTEXT_INVALID"
  | "CONTEXT_EXISTS"
  | "CONTEXT_NOT_FOUND"
  | "CONTEXT_RETIRED"
  | "CONTEXT_LIMIT"
  | "CONTEXT_UNCHANGED";

export class ContextSourceError extends Error {
  declare readonly code: ContextSourceErrorCode;
  declare readonly details: Readonly<Record<string, string | number>>;

  constructor(
    _code: ContextSourceErrorCode,
    message: string,
    _details?: Record<string, string | number>,
  ) {
    super(message);
  }
}

export const CONTEXT_LIMITS: Readonly<{
  maxSources: number;
  maxVersions: number;
  maxTextBytes: number;
}> = Object.freeze({ maxSources: 500, maxVersions: 100, maxTextBytes: 32768 });

export type ContextActor = { kind: "user" | "service" | "system"; id: string };

export interface ContextSourceView {
  id: string;
  uri: string;
  title: string;
  ownerTeam: string;
  dataClass: "public" | "private";
  tier: "approved";
  state: "active" | "retired";
  currentVersion: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ContextVersionView {
  version: number;
  digest: string;
  tokens: number;
  retired: boolean;
  createdBy: string;
  createdAt: string;
  text: string;
}

export interface ContextSourceDetail extends ContextSourceView {
  digest: string;
  tokens: number;
  versions: ContextVersionView[];
}

export interface ContextHead {
  uri: string;
  dataClass: "public" | "private";
  retired: boolean;
}

export interface ContextFact {
  sourceId: string;
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
  dataClass: "public" | "private";
  retired: boolean;
  versionCreatedAt: string;
}

export interface ContextVersionFact {
  uri: string;
  version: number;
  text: string;
  digest: string;
  tokens: number;
}

export interface ContextAssemblyEntry {
  uri: string;
  version: number;
  digest: string;
  estimate: number;
  status: "included" | "absent";
}

export function estimateTokens(_text: string): number {
  throw new Error("not implemented");
}

export function digestOfText(_text: string): string {
  throw new Error("not implemented");
}

export function registerContextSourceTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: {
    uri: string;
    title: string;
    ownerTeam: string;
    dataClass?: "public" | "private";
    text: string;
  },
  _actor: ContextActor,
  _opts?: { clock?: Clock; ids?: IdSource },
): Promise<ContextSourceDetail> {
  throw new Error("not implemented");
}

export function addContextVersionTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: { sourceId: string; text: string },
  _actor: ContextActor,
  _opts?: { clock?: Clock },
): Promise<ContextSourceDetail> {
  throw new Error("not implemented");
}

export function retireContextSourceTx(
  _tx: TenantTx,
  _ctx: TenantContext,
  _input: { sourceId: string },
  _actor: ContextActor,
  _opts?: { clock?: Clock },
): Promise<{ detail: ContextSourceDetail; changed: boolean }> {
  throw new Error("not implemented");
}

export function listContextSources(
  _tx: TenantTx,
  _ctx: TenantContext,
  _page: { limit: number; after?: string | undefined },
): Promise<ContextSourceView[]> {
  throw new Error("not implemented");
}

export function getContextSource(
  _tx: TenantTx,
  _ctx: TenantContext,
  _sourceId: string,
): Promise<ContextSourceDetail | null> {
  throw new Error("not implemented");
}

export function headsOfContextSources(_tx: TenantTx, _ctx: TenantContext): Promise<ContextHead[]> {
  throw new Error("not implemented");
}

export function readContextFacts(
  _pool: TenantPool,
  _ctx: TenantContext,
  _uris: readonly string[],
): Promise<Map<string, ContextFact>> {
  throw new Error("not implemented");
}

export function readContextVersions(
  _pool: TenantPool,
  _ctx: TenantContext,
  _refs: readonly { uri: string; version: number }[],
): Promise<Map<string, ContextVersionFact>> {
  throw new Error("not implemented");
}

export function recordContextAssembly(
  _pool: TenantPool,
  _ctx: TenantContext,
  _input: {
    runId: string;
    nodeId: string;
    actor: ContextActor;
    entries: readonly ContextAssemblyEntry[];
  },
): Promise<void> {
  throw new Error("not implemented");
}
