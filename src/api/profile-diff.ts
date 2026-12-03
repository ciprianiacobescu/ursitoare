// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { AuditEventInput, KeyMaterial } from "../audit/index.ts";
import type { Catalogue } from "../authoring/index.ts";
import type { Clock } from "../core/index.ts";
import type { Reconfirmation } from "../grants/index.ts";
import type { ConfirmationReader } from "../llm/index.ts";
import type { TenantContext, TenantPool, TenantTx } from "../tenancy/index.ts";

// The authority types below are written out structurally: `src/authority/index.ts` is not scaffolded (add-authority-differ,
// Scaffold bullet), and an import of `src/authority/types.ts` from here fails ARCH_DEEP_IMPORT. The task that creates the
// index replaces these copies with `import type { ... } from "../authority/index.ts"`.
type AuthorityFlag =
  | "widens_tools"
  | "widens_effects"
  | "widens_egress"
  | "widens_grants"
  | "widens_credentials"
  | "widens_skills_or_context"
  | "widens_residency"
  | "guards_consequential"
  | "widens_exposure"
  | "widens_run_as";

type DiffSubject =
  | { kind: "flow_versions"; oldHash: string; newHash: string }
  | { kind: "alias_move"; alias: string; fromVersion: number; toVersion: number }
  | { kind: "profile_version"; name: string; alias: string; fromVersion: number; toVersion: number }
  | { kind: "provider_region"; providerId: string; from: string; to: string };

interface AuthorityDiff {
  readonly diffHash: string;
  readonly flags: Readonly<Record<AuthorityFlag, boolean>>;
  readonly details: readonly { flag: AuthorityFlag; items: readonly string[] }[];
  readonly reconfirmations: readonly Reconfirmation[];
  readonly widens: boolean;
  readonly needsOwnerConfirmation: boolean;
}

interface LlmNodeView {
  nodeId: string;
  kind: "llm.extract" | "llm.generate" | "llm.decide" | "agent";
  profile: string | null;
  modelProfile: string | null;
}

interface FactResolvers {
  egressHostsOf(toolRef: string): readonly string[];
  credentialOf(toolRef: string): string | null;
  residencyOf(node: LlmNodeView): { provider: string; region: string } | null;
  behaviourOf(node: LlmNodeView): string;
}

export type DiffChange = Exclude<DiffSubject, { kind: "flow_versions" }>;

export interface PinView {
  modelAlias: string;
  model: string;
  providerId: string;
  region: string;
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
}

export interface EditingApiDeps {
  pool: TenantPool | null;
  clock: Clock;
  engineKey: KeyMaterial | null;
  catalogueFor: ((ctx: TenantContext) => Promise<Catalogue>) | undefined;
}

export interface DiffDeps {
  pool: TenantPool;
  confirmations: ConfirmationReader;
  catalogueFor: (ctx: TenantContext) => Promise<Catalogue>;
}

export interface FlowDiff {
  flowId: string;
  diff: AuthorityDiff;
}

export interface AffectedFlow {
  flowId: string;
  flags: AuthorityFlag[];
  needsConfirmation: boolean;
  diffHash: string;
  firstBinding?: true;
}

export interface SettledMove {
  authorityChange: boolean;
  guardsConsequential: boolean;
  affectedFlows: AffectedFlow[];
}

export function behaviourDigest(_pin: PinView): string {
  throw new Error("not implemented");
}

export function factResolvers(_input: {
  pins: ReadonlyMap<string, PinView | null>;
  servers: readonly {
    id: string;
    origin: string;
    tools: readonly { ref: string | null }[];
  }[];
  credentials: readonly { id: string; toolServerId: string | null }[];
}): FactResolvers {
  throw new Error("not implemented");
}

export async function usedBy(
  _deps: DiffDeps,
  _ctx: TenantContext,
  _change: DiffChange,
): Promise<FlowDiff[]> {
  throw new Error("not implemented");
}

export async function diffForFlow(
  _deps: DiffDeps,
  _ctx: TenantContext,
  _flowId: string,
  _change: DiffChange,
): Promise<AuthorityDiff> {
  throw new Error("not implemented");
}

export async function settleMoveTx(
  _tx: TenantTx,
  _deps: DiffDeps,
  _ctx: TenantContext,
  _change: DiffChange,
  _by: string,
  _clock: Clock,
): Promise<SettledMove> {
  throw new Error("not implemented");
}

export async function settleFirstBindingTx(
  _tx: TenantTx,
  _deps: DiffDeps,
  _ctx: TenantContext,
  _bound: { name: string; alias: string; version: number },
  _actor: AuditEventInput["actor"],
  _clock: Clock,
): Promise<SettledMove> {
  throw new Error("not implemented");
}

export function editingApiError(_error: unknown): unknown {
  throw new Error("not implemented");
}
