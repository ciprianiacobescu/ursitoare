import assert from "node:assert/strict";
import { test } from "node:test";

import type { Reconfirmation } from "../grants/index.ts";
import { diffAuthority } from "./diff.ts";
import type { AuthorityDiff, AuthorityFacts, DiffSubject } from "./types.ts";

assert.equal(typeof diffAuthority, "function");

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

const AFTER1: AuthorityFacts = {
  ...BASE,
  tools: ["erp.lookup_vendor@1", "erp.create_payment@1"],
  effects: ["read", "pay"],
  consequentialNodes: ["p2", "p1"],
  egressHosts: ["z.test", "b.test", "B.test", "erp.acme.test"],
  residency: [
    { provider: "openai", region: "us" },
    { provider: "anthropic", region: "us" },
  ],
  guards: [
    { nodeId: "dec", digest: D2 },
    { nodeId: "dec0", digest: D3 },
  ],
};

const AFTER2: AuthorityFacts = {
  tools: ["erp.create_payment@1", "erp.lookup_vendor@1", "erp.lookup_vendor@1", "erp.create_payment@1"],
  effects: ["pay", "read", "pay"],
  consequentialNodes: ["p1", "p2", "p2", "p1"],
  egressHosts: ["erp.acme.test", "B.test", "b.test", "z.test", "z.test"],
  credentials: ["cred-erp", "cred-erp"],
  skillsAndContext: ["skill:triage", "skill:triage"],
  residency: [
    { provider: "anthropic", region: "us" },
    { provider: "openai", region: "us" },
    { provider: "anthropic", region: "us" },
    { provider: "openai", region: "us" },
  ],
  guards: [
    { nodeId: "dec0", digest: D3 },
    { nodeId: "dec", digest: D2 },
    { nodeId: "dec0", digest: D3 },
    { nodeId: "dec", digest: D2 },
  ],
};

const BASE2: AuthorityFacts = {
  ...BASE,
  tools: ["erp.lookup_vendor@1", "erp.lookup_vendor@1"],
  guards: [
    { nodeId: "dec", digest: D1 },
    { nodeId: "dec", digest: D1 },
  ],
};

const SUBJ: DiffSubject = {
  kind: "flow_versions",
  oldHash: "sha256:" + "a".repeat(64),
  newHash: "sha256:" + "b".repeat(64),
};
const ALIAS_SUBJ: DiffSubject = {
  kind: "alias_move",
  alias: "production",
  fromVersion: 1,
  toVersion: 2,
};

const H1 = "adh1_e1fefcccd820894caf8b01a9aa0d659987e591fb51d488936dc96e0789e9199d";
const H3 = "adh1_ed7eef1aa17152aefde4c76280f43f2a4223fb01e4dd0ba3c2094ee4215645e6";

function rc(grantId: string, nodeId: string, from: string | null, to: string | null): Reconfirmation {
  return { grantId, nodeId, from, to };
}

const RECS: readonly Reconfirmation[] = [
  rc("g2", "n", "a", "b"),
  rc("g1", "n", "a", "b"),
  rc("g1", "m", null, "b"),
];

const EXPECTED_DETAILS = [
  { flag: "widens_tools", items: ["erp.create_payment@1"] },
  { flag: "widens_effects", items: ["pay"] },
  { flag: "widens_egress", items: ["B.test", "b.test", "z.test"] },
  { flag: "widens_grants", items: ["g1", "g2", "p1", "p2"] },
  { flag: "widens_residency", items: ["openai/us"] },
  { flag: "guards_consequential", items: ["dec", "dec0"] },
] as const;

function run(
  before: AuthorityFacts,
  after: AuthorityFacts,
  recs: readonly Reconfirmation[],
  subject: DiffSubject,
): AuthorityDiff {
  let result!: AuthorityDiff;
  assert.doesNotThrow(() => {
    result = diffAuthority({ before, after, reconfirmations: recs, subject });
  });
  return result;
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
    Object.freeze(value);
  }
  return value;
}

test("C-3301547b: O1 the full diff is ordered and reports every addition", () => {
  const result = run(BASE, AFTER1, RECS, SUBJ);
  assert.deepEqual(result.details, [...EXPECTED_DETAILS]);
  assert.equal(result.widens, true);
  assert.equal(result.needsOwnerConfirmation, true);
  assert.deepEqual(result.reconfirmations, [
    rc("g1", "m", null, "b"),
    rc("g1", "n", "a", "b"),
    rc("g2", "n", "a", "b"),
  ]);
  assert.equal(result.diffHash, H1);
});

test("C-3301547b: O2 permuted and duplicated inputs give the same output", () => {
  const o1 = run(BASE, AFTER1, RECS, SUBJ);
  const o2 = run(BASE2, AFTER2, [...RECS].reverse(), SUBJ);
  assert.equal(JSON.stringify(o2), JSON.stringify(o1));
  assert.deepEqual(o2.details, [...EXPECTED_DETAILS]);
  assert.deepEqual(o2.reconfirmations, [
    rc("g1", "m", null, "b"),
    rc("g1", "n", "a", "b"),
    rc("g2", "n", "a", "b"),
  ]);
});

test("C-3301547b: O3 deeply frozen inputs are untouched and the result shares no array", () => {
  const beforeInput = deepFreeze(structuredClone(BASE));
  const afterInput = deepFreeze(structuredClone(AFTER1));
  const recsInput = deepFreeze(structuredClone(RECS));
  const subjectInput = deepFreeze(structuredClone(SUBJ));
  const beforeClone = structuredClone(beforeInput);
  const afterClone = structuredClone(afterInput);
  const recsClone = structuredClone(recsInput);
  const subjectClone = structuredClone(subjectInput);

  const result = run(beforeInput, afterInput, recsInput, subjectInput);

  assert.deepEqual(beforeInput, beforeClone);
  assert.deepEqual(afterInput, afterClone);
  assert.deepEqual(recsInput, recsClone);
  assert.deepEqual(subjectInput, subjectClone);
  assert.notEqual(result.reconfirmations, recsInput);
  for (const rec of result.reconfirmations) {
    for (const inputRec of recsInput) {
      assert.notEqual(rec, inputRec);
    }
  }
  const inputArrays: readonly unknown[] = [
    beforeInput.tools,
    beforeInput.effects,
    beforeInput.consequentialNodes,
    beforeInput.egressHosts,
    beforeInput.credentials,
    beforeInput.skillsAndContext,
    beforeInput.residency,
    beforeInput.guards,
    afterInput.tools,
    afterInput.effects,
    afterInput.consequentialNodes,
    afterInput.egressHosts,
    afterInput.credentials,
    afterInput.skillsAndContext,
    afterInput.residency,
    afterInput.guards,
  ];
  for (const entry of result.details) {
    for (const inputArray of inputArrays) {
      assert.notEqual(entry.items, inputArray);
    }
  }
  assert.deepEqual(result.details, [...EXPECTED_DETAILS]);
});

test("C-3301547b: O4 two subjects change only the hash and not the flags or details", () => {
  const first = run(BASE, AFTER1, RECS, SUBJ);
  const second = run(BASE, AFTER1, RECS, ALIAS_SUBJ);
  assert.deepEqual(first.flags, second.flags);
  assert.deepEqual(first.details, second.details);
  assert.equal(first.widens, second.widens);
  assert.equal(first.needsOwnerConfirmation, second.needsOwnerConfirmation);
  assert.deepEqual(first.details, [...EXPECTED_DETAILS]);
  assert.equal(first.diffHash, H1);
  assert.equal(second.diffHash, H3);
});
