// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Reconfirmation } from "../grants/index.ts";

export const AUTHORITY_FLAG_NAMES: readonly [
  "widens_tools",
  "widens_effects",
  "widens_egress",
  "widens_grants",
  "widens_credentials",
  "widens_skills_or_context",
  "widens_residency",
  "guards_consequential",
  "widens_exposure",
  "widens_run_as",
] = [] as unknown as readonly [
  "widens_tools",
  "widens_effects",
  "widens_egress",
  "widens_grants",
  "widens_credentials",
  "widens_skills_or_context",
  "widens_residency",
  "guards_consequential",
  "widens_exposure",
  "widens_run_as",
];

export type AuthorityFlag = (typeof AUTHORITY_FLAG_NAMES)[number];

export type AuthorityFlags = Readonly<Record<AuthorityFlag, boolean>>;

export const RESERVED_AUTHORITY_FLAGS: readonly ["widens_exposure", "widens_run_as"] =
  [] as unknown as readonly ["widens_exposure", "widens_run_as"];

export interface Residency {
  provider: string;
  region: string;
}

export interface GuardFact {
  nodeId: string;
  digest: string;
}

export interface AuthorityFacts {
  readonly tools: readonly string[];
  readonly effects: readonly ("read" | "write" | "send" | "pay")[];
  readonly consequentialNodes: readonly string[];
  readonly egressHosts: readonly string[];
  readonly credentials: readonly string[];
  readonly skillsAndContext: readonly string[];
  readonly residency: readonly Residency[];
  readonly guards: readonly GuardFact[];
}

export interface LlmNodeView {
  nodeId: string;
  kind: "llm.extract" | "llm.generate" | "llm.decide" | "agent";
  profile: string | null;
  modelProfile: string | null;
}

export interface FactResolvers {
  egressHostsOf(toolRef: string): readonly string[];
  credentialOf(toolRef: string): string | null;
  residencyOf(node: LlmNodeView): Residency | null;
  behaviourOf(node: LlmNodeView): string;
}

export type DiffSubject =
  | { kind: "flow_versions"; oldHash: string; newHash: string }
  | { kind: "alias_move"; alias: string; fromVersion: number; toVersion: number }
  | { kind: "profile_version"; name: string; alias: string; fromVersion: number; toVersion: number }
  | { kind: "provider_region"; providerId: string; from: string; to: string };

export interface AuthorityDiff {
  readonly diffHash: string;
  readonly flags: AuthorityFlags;
  readonly details: readonly { flag: AuthorityFlag; items: readonly string[] }[];
  readonly reconfirmations: readonly Reconfirmation[];
  readonly widens: boolean;
  readonly needsOwnerConfirmation: boolean;
}
