import assert from "node:assert/strict";
import { test } from "node:test";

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
const D2 = "2".repeat(64);
const D3 = "3".repeat(64);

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

function d(over: Partial<AuthorityFacts>, before: AuthorityFacts = BASE): AuthorityDiff {
  let result!: AuthorityDiff;
  assert.doesNotThrow(() => {
    result = diffAuthority({ before, after: { ...BASE, ...over }, reconfirmations: [], subject: SUBJ });
  });
  return result;
}

test("C-3c9cbf52: U1 a changed guard digest is consequential without widening", () => {
  const result = d({ guards: [{ nodeId: "dec", digest: D2 }] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "guards_consequential", items: ["dec"] }]);
  assert.equal(result.flags.guards_consequential, true);
  assert.equal(result.widens, false);
  assert.equal(result.needsOwnerConfirmation, true);
});

test("C-3c9cbf52: U2 a new guard is consequential and the unchanged one is not", () => {
  const result = d({
    guards: [
      { nodeId: "dec2", digest: D3 },
      { nodeId: "dec", digest: D1 },
    ],
  });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "guards_consequential", items: ["dec2"] }]);
  assert.equal(result.flags.guards_consequential, true);
  assert.equal(result.widens, false);
  assert.equal(result.needsOwnerConfirmation, true);
});

test("C-3c9cbf52: U3 U4 a removed or equal guard sets no flag while a changed one does", () => {
  const removed = d({ guards: [] });
  assert.deepEqual(Object.keys(removed.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(removed.flags), Array(10).fill(false));
  assert.deepEqual(removed.details, []);
  assert.equal(removed.widens, false);
  assert.equal(removed.needsOwnerConfirmation, false);

  const equal = d({ guards: [{ nodeId: "dec", digest: D1 }] });
  assert.deepEqual(Object.values(equal.flags), Array(10).fill(false));
  assert.deepEqual(equal.details, []);
  assert.equal(equal.widens, false);
  assert.equal(equal.needsOwnerConfirmation, false);

  const changed = d({ guards: [{ nodeId: "dec", digest: D2 }] });
  assert.deepEqual(changed.details, [{ flag: "guards_consequential", items: ["dec"] }]);
  assert.equal(changed.needsOwnerConfirmation, true);
});

test("C-3c9cbf52: U5 a guard held with two digests before and one after sets no flag while a new digest does", () => {
  const before: AuthorityFacts = {
    ...BASE,
    guards: [
      { nodeId: "dec", digest: D1 },
      { nodeId: "dec", digest: D2 },
    ],
  };
  const kept = d({ guards: [{ nodeId: "dec", digest: D2 }] }, before);
  assert.deepEqual(Object.keys(kept.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(kept.flags), Array(10).fill(false));
  assert.deepEqual(kept.details, []);
  assert.equal(kept.widens, false);
  assert.equal(kept.needsOwnerConfirmation, false);

  const added = d({ guards: [{ nodeId: "dec", digest: D3 }] }, before);
  assert.deepEqual(added.details, [{ flag: "guards_consequential", items: ["dec"] }]);
  assert.equal(added.needsOwnerConfirmation, true);
});
