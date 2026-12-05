import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { collectImports, isTestFile } from "../../test/arch/sources.ts";
import type { Catalogue, Flow } from "../authoring/index.ts";
import { emptyCatalogue } from "../authoring/index.ts";
import { diffAuthority, diffHash } from "./diff.ts";
import { authorityFactsOf } from "./facts.ts";
import { AUTHORITY_FLAG_NAMES, RESERVED_AUTHORITY_FLAGS } from "./types.ts";
import type { AuthorityFacts, FactResolvers, LlmNodeView } from "./types.ts";

assert.equal(typeof diffAuthority, "function");

const DIR = dirname(fileURLToPath(import.meta.url));
const INDEX = join(DIR, "index.ts");

const ALLOWED = new Set([
  "node:crypto",
  "./types.ts",
  "./facts.ts",
  "./diff.ts",
  "../authoring/index.ts",
  "../grants/index.ts",
]);

function nonTestFiles(): string[] {
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".ts") && !isTestFile(f))
    .sort();
}

test("C-aa20d6cd the non-test files are exactly diff facts index types", () => {
  assert.deepEqual(nonTestFiles(), ["diff.ts", "facts.ts", "index.ts", "types.ts"]);
});

test("C-aa20d6cd the files import only what the graph allows and name no banned identifier", () => {
  const files = nonTestFiles();
  assert.ok(files.includes("index.ts"), "index.ts exists");
  for (const name of files) {
    const text = readFileSync(join(DIR, name), "utf8");
    for (const ref of collectImports({ path: `src/authority/${name}`, text })) {
      assert.equal(ref.dynamic, false, `${name} has a dynamic import`);
      const spec = ref.specifier ?? "";
      assert.ok(ALLOWED.has(spec), `${name} imports ${spec}`);
      if (spec === "../grants/index.ts") assert.equal(ref.typeOnly, true, `${name} grants import`);
    }
    for (const banned of [/\bDate\b/, /Math\.random/, /\bprocess\b/, /\bconsole\b/]) {
      assert.equal(banned.test(text), false, `${name} matches ${String(banned)}`);
    }
  }
});

test("C-aa20d6cd index exports the five values and the nine types", async () => {
  assert.equal(existsSync(INDEX), true, "index.ts exists");
  let mod: Record<string, unknown> = {};
  await assert.doesNotReject(async () => {
    mod = (await import(new URL("./index.ts", import.meta.url).href)) as Record<string, unknown>;
  });
  assert.equal(mod["diffAuthority"], diffAuthority);
  assert.equal(mod["authorityFactsOf"], authorityFactsOf);
  assert.equal(mod["diffHash"], diffHash);
  assert.equal(mod["AUTHORITY_FLAG_NAMES"], AUTHORITY_FLAG_NAMES);
  assert.equal(mod["RESERVED_AUTHORITY_FLAGS"], RESERVED_AUTHORITY_FLAGS);
  const text = existsSync(INDEX) ? readFileSync(INDEX, "utf8") : "";
  assert.match(text, /export type \{/);
  for (const name of [
    "AuthorityFlag",
    "AuthorityFlags",
    "Residency",
    "GuardFact",
    "AuthorityFacts",
    "LlmNodeView",
    "FactResolvers",
    "DiffSubject",
    "AuthorityDiff",
  ]) {
    assert.match(text, new RegExp(`\\b${name}\\b`), name);
  }
});

const EMPTYF: AuthorityFacts = {
  tools: [],
  effects: [],
  consequentialNodes: [],
  egressHosts: [],
  credentials: [],
  skillsAndContext: [],
  residency: [],
  guards: [],
};

const FLOW = {
  ursitoare: "0.1",
  flow: "pure",
  nodes: { gen: { kind: "llm.generate", model_profile: "fast" } },
} as unknown as Flow;

const RESOLVERS: FactResolvers = {
  egressHostsOf: (): readonly string[] => [],
  credentialOf: (): string | null => null,
  residencyOf: (_node: LlmNodeView) => ({ provider: "anthropic", region: "eu" }),
  behaviourOf: (): string => "",
};

test("C-aa20d6cd both functions answer the same with the clock and the random source throwing", (t) => {
  assert.equal(existsSync(INDEX), true, "index.ts exists");
  t.mock.method(Date, "now", () => {
    throw new Error("clock");
  });
  t.mock.method(Math, "random", () => {
    throw new Error("random");
  });
  const cat: Catalogue = emptyCatalogue;
  const after: AuthorityFacts = { ...EMPTYF, tools: ["a.b@1"], effects: ["pay"] };
  const subject = { kind: "alias_move", alias: "x", fromVersion: 1, toVersion: 2 } as const;
  const input = { before: EMPTYF, after, reconfirmations: [], subject };
  const d1 = diffAuthority(input);
  const d2 = diffAuthority(input);
  assert.equal(d1.flags.widens_tools, true);
  assert.deepEqual(d1, d2);
  const f1 = authorityFactsOf(FLOW, cat, RESOLVERS);
  const f2 = authorityFactsOf(FLOW, cat, RESOLVERS);
  assert.deepEqual(f1.residency, [{ provider: "anthropic", region: "eu" }]);
  assert.deepEqual(f1, f2);
});
