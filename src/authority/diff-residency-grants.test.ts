import assert from "node:assert/strict";
import { test } from "node:test";

import type { Reconfirmation } from "../grants/index.ts";
import { diffAuthority } from "./diff.ts";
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
const REGION_SUBJ: DiffSubject = {
  kind: "provider_region",
  providerId: "anthropic",
  from: "us",
  to: "eu",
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

test("C-159217b4: R1 a new provider region pair widens residency without widening egress", () => {
  const result = d({
    residency: [
      { provider: "anthropic", region: "us" },
      { provider: "anthropic", region: "eu-west" },
    ],
  });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_residency", items: ["anthropic/eu-west"] }]);
  assert.equal(result.flags.widens_residency, true);
  assert.equal(result.flags.widens_egress, false);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, true);
});

test("C-159217b4: R2 a region change widens residency and names the provider change", () => {
  const result = d({ residency: [{ provider: "anthropic", region: "eu" }] }, [], BASE, REGION_SUBJ);
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_residency", items: ["anthropic/eu"] }]);
  assert.equal(result.flags.widens_residency, true);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, true);
  assert.equal(result.diffHash, "adh1_59a59b3899c6cab3516860f06a22e8c2cdd75f568c2b134bce764c6d0d4d7f78");
});

test("C-159217b4: R3 a removed residency pair sets no flag while an added pair does", () => {
  const removed = d({ residency: [] });
  assert.deepEqual(Object.keys(removed.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(removed.flags), Array(10).fill(false));
  assert.deepEqual(removed.details, []);
  assert.equal(removed.widens, false);
  assert.equal(removed.needsOwnerConfirmation, false);
  const added = d({
    residency: [
      { provider: "anthropic", region: "us" },
      { provider: "anthropic", region: "eu-west" },
    ],
  });
  assert.deepEqual(added.details, [{ flag: "widens_residency", items: ["anthropic/eu-west"] }]);
  assert.equal(added.needsOwnerConfirmation, true);
});

test("C-159217b4: R4 two new residency pairs are sorted by provider then region", () => {
  const result = d({
    residency: [
      { provider: "ollama", region: "local" },
      { provider: "openai", region: "us" },
      { provider: "anthropic", region: "us" },
    ],
  });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [
    { flag: "widens_residency", items: ["ollama/local", "openai/us"] },
  ]);
  assert.equal(result.flags.widens_residency, true);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, true);
});

test("C-7b5aac0e: G1 two grant ids from three re-confirmations widen grants", () => {
  const result = d({}, [
    rc("g2", "pay1", "nf1_a", "nf1_b"),
    rc("g1", "pay1", "nf1_a", null),
    rc("g1", "mail", null, "nf1_c"),
  ]);
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_grants", items: ["g1", "g2"] }]);
  assert.equal(result.flags.widens_grants, true);
  assert.deepEqual(result.reconfirmations, [
    rc("g1", "mail", null, "nf1_c"),
    rc("g1", "pay1", "nf1_a", null),
    rc("g2", "pay1", "nf1_a", "nf1_b"),
  ]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-7b5aac0e: G2 a new consequential node widens grants with its node id", () => {
  const result = d({ consequentialNodes: ["pay1"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_grants", items: ["pay1"] }]);
  assert.equal(result.flags.widens_grants, true);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-7b5aac0e: G3 grant ids and new node ids keep their two group order", () => {
  const result = d({ consequentialNodes: ["a1"] }, [rc("z9", "pay1", null, "nf1_x")]);
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_grants", items: ["z9", "a1"] }]);
  assert.equal(result.flags.widens_grants, true);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-7b5aac0e: G4 a removed consequential node sets no flag while a new one does", () => {
  const removed = d({ consequentialNodes: [] }, [], { ...BASE, consequentialNodes: ["pay1"] });
  assert.deepEqual(Object.keys(removed.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(removed.flags), Array(10).fill(false));
  assert.deepEqual(removed.details, []);
  assert.equal(removed.widens, false);
  assert.equal(removed.needsOwnerConfirmation, false);
  const added = d({ consequentialNodes: ["pay1"] });
  assert.deepEqual(added.details, [{ flag: "widens_grants", items: ["pay1"] }]);
  assert.equal(added.widens, true);
});

test("C-7b5aac0e: G5 equal nodes and no re-confirmations leave grants closed", () => {
  const equal = d({}, []);
  assert.equal(equal.flags.widens_grants, false);
  assert.deepEqual(equal.reconfirmations, []);
  assert.equal(equal.widens, false);
  assert.equal(equal.needsOwnerConfirmation, false);
  const withGrant = d({}, [rc("g1", "mail", null, "nf1_c")]);
  assert.deepEqual(withGrant.details, [{ flag: "widens_grants", items: ["g1"] }]);
  assert.equal(withGrant.widens, true);
});
