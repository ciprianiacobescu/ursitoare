import assert from "node:assert/strict";
import { test } from "node:test";

import type { Reconfirmation } from "../grants/index.ts";
import { diffAuthority } from "./diff.ts";
import { AUTHORITY_FLAG_NAMES, RESERVED_AUTHORITY_FLAGS } from "./types.ts";
import type { AuthorityDiff, AuthorityFacts, DiffSubject } from "./types.ts";

assert.equal(typeof diffAuthority, "function");

const FLAG_NAMES = [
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
] as const;

const D1 = "1".repeat(64);
const D2 = "2".repeat(64);

const EMPTY: AuthorityFacts = {
  tools: [],
  effects: [],
  consequentialNodes: [],
  egressHosts: [],
  credentials: [],
  skillsAndContext: [],
  residency: [],
  guards: [],
};

const BASE: AuthorityFacts = {
  tools: ["erp.lookup_vendor@1"],
  effects: ["read"],
  consequentialNodes: [],
  egressHosts: ["erp.acme.test"],
  credentials: ["cred-erp"],
  skillsAndContext: ["skill:triage"],
  residency: [{ provider: "anthropic", region: "us" }],
  guards: [{ nodeId: "dec", digest: D1 }],
};

const SUBJ: DiffSubject = {
  kind: "flow_versions",
  oldHash: "sha256:" + "a".repeat(64),
  newHash: "sha256:" + "b".repeat(64),
};

function rc(grantId: string, nodeId: string, from: string | null, to: string | null): Reconfirmation {
  return { grantId, nodeId, from, to };
}

function d(
  over: Partial<AuthorityFacts>,
  recs: readonly Reconfirmation[] = [],
  before: AuthorityFacts = BASE,
  subject: DiffSubject = SUBJ,
): AuthorityDiff {
  let result!: AuthorityDiff;
  assert.doesNotThrow(() => {
    result = diffAuthority({ before, after: { ...BASE, ...over }, reconfirmations: recs, subject });
  });
  return result;
}

test("C-14ecd4b1: the constants are fixed and ALL widens every unreserved flag", () => {
  assert.deepEqual([...AUTHORITY_FLAG_NAMES], [...FLAG_NAMES]);
  assert.deepEqual([...RESERVED_AUTHORITY_FLAGS], ["widens_exposure", "widens_run_as"]);

  const result = d(
    {
      tools: ["x@1"],
      effects: ["pay", "read"],
      consequentialNodes: ["p"],
      egressHosts: ["h"],
      credentials: ["c"],
      skillsAndContext: ["skill:s"],
      residency: [{ provider: "p", region: "r" }],
      guards: [{ nodeId: "dec", digest: D2 }],
    },
    [rc("g", "p", null, "x")],
  );
  assert.deepEqual(Object.keys(result.flags), [...AUTHORITY_FLAG_NAMES]);
  assert.equal(AUTHORITY_FLAG_NAMES.filter((name) => result.flags[name]).length, 8);
  assert.equal(result.flags.widens_exposure, false);
  assert.equal(result.flags.widens_run_as, false);
  assert.deepEqual(result.details, [
    { flag: "widens_tools", items: ["x@1"] },
    { flag: "widens_effects", items: ["pay"] },
    { flag: "widens_egress", items: ["h"] },
    { flag: "widens_grants", items: ["g", "p"] },
    { flag: "widens_credentials", items: ["c"] },
    { flag: "widens_skills_or_context", items: ["skill:s"] },
    { flag: "widens_residency", items: ["p/r"] },
    { flag: "guards_consequential", items: ["dec"] },
  ]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, true);
});

test("C-b5f1f3fe: A1 T4 E1 equal and narrowed facts are empty while an empty before adds everything", () => {
  const equal = d({});
  assert.deepEqual(Object.keys(equal.flags), [...AUTHORITY_FLAG_NAMES]);
  assert.deepEqual(Object.values(equal.flags), Array(10).fill(false));
  assert.deepEqual(equal.details, []);
  assert.deepEqual(equal.reconfirmations, []);
  assert.equal(equal.widens, false);
  assert.equal(equal.needsOwnerConfirmation, false);

  const narrowed = d(EMPTY);
  assert.deepEqual(Object.keys(narrowed.flags), [...AUTHORITY_FLAG_NAMES]);
  assert.deepEqual(Object.values(narrowed.flags), Array(10).fill(false));
  assert.deepEqual(narrowed.details, []);
  assert.equal(narrowed.widens, false);
  assert.equal(narrowed.needsOwnerConfirmation, false);

  const widened = d(BASE, [], EMPTY);
  assert.deepEqual(Object.keys(widened.flags), [...AUTHORITY_FLAG_NAMES]);
  assert.deepEqual(widened.details, [
    { flag: "widens_tools", items: ["erp.lookup_vendor@1"] },
    { flag: "widens_egress", items: ["erp.acme.test"] },
    { flag: "widens_credentials", items: ["cred-erp"] },
    { flag: "widens_skills_or_context", items: ["skill:triage"] },
    { flag: "widens_residency", items: ["anthropic/us"] },
    { flag: "guards_consequential", items: ["dec"] },
  ]);
  assert.equal(widened.flags.widens_tools, true);
  assert.equal(widened.flags.widens_egress, true);
  assert.equal(widened.flags.widens_credentials, true);
  assert.equal(widened.flags.widens_skills_or_context, true);
  assert.equal(widened.flags.widens_residency, true);
  assert.equal(widened.flags.guards_consequential, true);
  assert.equal(widened.flags.widens_effects, false);
  assert.equal(widened.flags.widens_grants, false);
  assert.equal(widened.widens, true);
  assert.equal(widened.needsOwnerConfirmation, true);
  assert.equal(widened.diffHash, "adh1_e1fefcccd820894caf8b01a9aa0d659987e591fb51d488936dc96e0789e9199d");
});
