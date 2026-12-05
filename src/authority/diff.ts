import { createHash } from "node:crypto";

import { stableStringify } from "../authoring/index.ts";
import type { Reconfirmation } from "../grants/index.ts";
import { AUTHORITY_FLAG_NAMES } from "./types.ts";
import type { AuthorityDiff, AuthorityFacts, AuthorityFlags, AuthorityFlag, DiffSubject, Residency } from "./types.ts";

export function diffHash(subject: DiffSubject): string {
  return "adh1_" + createHash("sha256").update(stableStringify(subject), "utf8").digest("hex");
}

function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function compareNullable(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return -1;
  if (b === null) return 1;
  return compareStrings(a, b);
}

function addedItems(before: readonly string[], after: readonly string[]): string[] {
  const beforeSet = new Set(before);
  const additions: string[] = [];
  for (const item of new Set(after)) {
    if (!beforeSet.has(item)) additions.push(item);
  }
  return additions.sort(compareStrings);
}

function residencyKey(residency: Residency): string {
  return `${residency.provider}/${residency.region}`;
}

function addedResidency(before: readonly Residency[], after: readonly Residency[]): string[] {
  const beforeSet = new Set(before.map(residencyKey));
  const additions: string[] = [];
  for (const pair of after) {
    const key = residencyKey(pair);
    if (!beforeSet.has(key)) additions.push(key);
  }
  return [...new Set(additions)].sort(compareStrings);
}

function consequentialGuards(before: AuthorityFacts, after: AuthorityFacts): string[] {
  const beforeSet = new Set(before.guards.map((guard) => `${guard.nodeId}\u0000${guard.digest}`));
  const ids = new Set<string>();
  for (const guard of after.guards) {
    if (!beforeSet.has(`${guard.nodeId}\u0000${guard.digest}`)) ids.add(guard.nodeId);
  }
  return [...ids].sort(compareStrings);
}

function addedGrants(
  before: AuthorityFacts,
  after: AuthorityFacts,
  recs: readonly Reconfirmation[],
): string[] {
  const grantIds = [...new Set(recs.map((rec) => rec.grantId))].sort(compareStrings);
  const newNodes = addedItems(before.consequentialNodes, after.consequentialNodes);
  return [...grantIds, ...newNodes];
}

function copiedReconfirmations(recs: readonly Reconfirmation[]): Reconfirmation[] {
  return recs
    .map((rec) => ({ grantId: rec.grantId, nodeId: rec.nodeId, from: rec.from, to: rec.to }))
    .sort(
      (a, b) =>
        compareStrings(a.grantId, b.grantId) ||
        compareStrings(a.nodeId, b.nodeId) ||
        compareNullable(a.from, b.from) ||
        compareNullable(a.to, b.to),
    );
}

export function diffAuthority(input: {
  before: AuthorityFacts;
  after: AuthorityFacts;
  reconfirmations: readonly Reconfirmation[];
  subject: DiffSubject;
}): AuthorityDiff {
  const { before, after } = input;
  const itemsByFlag: Record<AuthorityFlag, readonly string[]> = {
    widens_tools: addedItems(before.tools, after.tools),
    widens_effects: addedItems(before.effects, after.effects).filter((effect) => effect !== "read"),
    widens_egress: addedItems(before.egressHosts, after.egressHosts),
    widens_grants: addedGrants(before, after, input.reconfirmations),
    widens_credentials: addedItems(before.credentials, after.credentials),
    widens_skills_or_context: addedItems(before.skillsAndContext, after.skillsAndContext),
    widens_residency: addedResidency(before.residency, after.residency),
    guards_consequential: consequentialGuards(before, after),
    widens_exposure: [],
    widens_run_as: [],
  };
  const flags: AuthorityFlags = {
    widens_tools: itemsByFlag.widens_tools.length > 0,
    widens_effects: itemsByFlag.widens_effects.length > 0,
    widens_egress: itemsByFlag.widens_egress.length > 0,
    widens_grants: itemsByFlag.widens_grants.length > 0,
    widens_credentials: itemsByFlag.widens_credentials.length > 0,
    widens_skills_or_context: itemsByFlag.widens_skills_or_context.length > 0,
    widens_residency: itemsByFlag.widens_residency.length > 0,
    guards_consequential: itemsByFlag.guards_consequential.length > 0,
    widens_exposure: false,
    widens_run_as: false,
  };
  const details = AUTHORITY_FLAG_NAMES.filter((flag) => flags[flag]).map((flag) => ({
    flag,
    items: itemsByFlag[flag],
  }));
  const widens = AUTHORITY_FLAG_NAMES.some((flag) => flag.startsWith("widens_") && flags[flag]);

  return {
    diffHash: diffHash(input.subject),
    flags,
    details,
    reconfirmations: copiedReconfirmations(input.reconfirmations),
    widens,
    needsOwnerConfirmation: flags.widens_residency || flags.guards_consequential,
  };
}
