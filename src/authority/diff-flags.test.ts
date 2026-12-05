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

function d(over: Partial<AuthorityFacts>, before: AuthorityFacts = BASE): AuthorityDiff {
  let result!: AuthorityDiff;
  assert.doesNotThrow(() => {
    result = diffAuthority({
      before,
      after: { ...BASE, ...over },
      reconfirmations: [],
      subject: SUBJ,
    });
  });
  return result;
}

test("C-a5cb256c: T1 adds a tool with a pay effect", () => {
  const result = d({ tools: ["erp.create_payment@1", "erp.lookup_vendor@1"], effects: ["pay", "read"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [
    { flag: "widens_tools", items: ["erp.create_payment@1"] },
    { flag: "widens_effects", items: ["pay"] },
  ]);
  assert.equal(result.flags.widens_tools, true);
  assert.equal(result.flags.widens_effects, true);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T2 a version bump is a new tool but no new effect", () => {
  const result = d({ tools: ["erp.lookup_vendor@1", "erp.lookup_vendor@2"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_tools", items: ["erp.lookup_vendor@2"] }]);
  assert.equal(result.flags.widens_tools, true);
  assert.equal(result.flags.widens_effects, false);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T3 adds send and write effects in sorted order", () => {
  const result = d({ effects: ["read", "send", "write"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_effects", items: ["send", "write"] }]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T4 an empty after sets no flag", () => {
  const result = d(EMPTY);
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(result.flags), Array(10).fill(false));
  assert.deepEqual(result.details, []);
  assert.equal(result.widens, false);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T5 adds two egress hosts in sorted order and no tool", () => {
  const result = d({ egressHosts: ["erp.acme.test", "erp2.acme.test:8443", "a.acme.test"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [
    { flag: "widens_egress", items: ["a.acme.test", "erp2.acme.test:8443"] },
  ]);
  assert.equal(result.flags.widens_tools, false);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T6 a replaced egress host is an addition of the new host", () => {
  const result = d({ egressHosts: ["erp2.acme.test"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_egress", items: ["erp2.acme.test"] }]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T7 adds a credential id", () => {
  const result = d({ credentials: ["cred-erp", "cred-new"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_credentials", items: ["cred-new"] }]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T8 adds a context token to skills and context", () => {
  const result = d({ skillsAndContext: ["context:kb.search", "skill:triage"] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(result.details, [{ flag: "widens_skills_or_context", items: ["context:kb.search"] }]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, false);
});

test("C-a5cb256c: T9 a read added to empty effects sets no flag", () => {
  const result = d({ effects: ["read"] }, { ...BASE, effects: [] });
  assert.deepEqual(Object.keys(result.flags), [...FLAG_NAMES]);
  assert.deepEqual(Object.values(result.flags), Array(10).fill(false));
  assert.deepEqual(result.details, []);
  assert.equal(result.widens, false);
  assert.equal(result.needsOwnerConfirmation, false);
});
