import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import type { Catalogue } from "../format/index.ts";
import { caseCatalogue } from "../../../test/support/flow-cases/index.ts";
import { catalogueFromJson } from "./catalogue-file.ts";
import type { ValidationResult } from "./types.ts";
import { validateFlowText } from "./validate.ts";

const URI = "resource://policies/ap-limits";
const SCHEMA = {
  type: "object",
  properties: { summary: { type: "string" } },
  required: ["summary"],
};

interface SourceDef {
  uri: string;
  tier: "approved";
  dataClass: "public" | "private";
}

const PRIV: SourceDef = { uri: URI, tier: "approved", dataClass: "private" };

type NodeKind = "extract" | "generate" | "decide" | "agent";

function baseNode(kind: NodeKind): Record<string, unknown> {
  if (kind === "extract" || kind === "generate") {
    return {
      kind: kind === "extract" ? "llm.extract" : "llm.generate",
      input: { text: "hello" },
      instructions: "Summarise.",
      output_schema: SCHEMA,
      next: "done",
    };
  }
  if (kind === "decide") {
    return {
      kind: "llm.decide",
      input: { text: "hello" },
      instructions: "Decide.",
      outcomes: ["yes", "no"],
      cases: { yes: "done", no: "done" },
    };
  }
  return {
    kind: "agent",
    input: { text: "hello" },
    goal: "Do it.",
    tools: ["kb.search@1"],
    max_steps: 3,
    output_schema: SCHEMA,
    next: "done",
  };
}

function flowText(kind: NodeKind, context: unknown[]): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "fixture",
    version: "1.0.0",
    inputs: { type: "object", properties: {} },
    start: kind,
    nodes: { [kind]: { ...baseNode(kind), context }, done: { kind: "end", status: "completed" } },
  });
}

function withSources(list: readonly SourceDef[], asked: string[]): Catalogue {
  const base: Catalogue = caseCatalogue();
  const extended = {
    ...base,
    contextSource(uri: string): SourceDef | undefined {
      asked.push(uri);
      return structuredClone(list.find((d) => d.uri === uri));
    },
  };
  return extended;
}

function run(text: string, format: "json" | "yaml", catalogue: Catalogue): ValidationResult {
  let result: ValidationResult | undefined;
  assert.doesNotThrow(() => {
    result = validateFlowText(text, format, catalogue);
  });
  assert.ok(result);
  return result;
}

function unknownError(node: string, uri: string, index = 0): Record<string, unknown> {
  return {
    layer: "L2",
    code: "L2_UNKNOWN_CONTEXT_SOURCE",
    node,
    path: `/nodes/${node}/context/${index}/source`,
    message: `context source "${uri}" is not registered or is retired`,
  };
}

const ENTRY = { source: URI, tier: "approved" };
const KINDS: NodeKind[] = ["extract", "generate", "decide", "agent"];

test("C-f162647a a registered source passes on each of the four kinds", () => {
  for (const kind of KINDS) {
    const asked: string[] = [];
    const r = run(flowText(kind, [ENTRY]), "json", withSources([PRIV], asked));
    assert.deepEqual(r.errors, [], kind);
    assert.equal(r.ok, true, kind);
    assert.deepEqual(r.layers_run, ["L1", "L2", "L3"], kind);
    assert.deepEqual(asked, [URI], kind);
  }
  const unreviewed = run(
    flowText("extract", [{ source: URI, tier: "unreviewed" }]),
    "json",
    withSources([PRIV], []),
  );
  assert.equal(unreviewed.ok, true);
  assert.deepEqual(unreviewed.layers_run, ["L1", "L2", "L3"]);
  // a real answer: the same flow with an empty registry is refused
  const refused = run(flowText("extract", [ENTRY]), "json", withSources([], []));
  assert.equal(refused.ok, false);
});

test("C-f162647a an unregistered source is one error, whatever the catalogue and tier", () => {
  const other: SourceDef = { uri: "resource://other", tier: "approved", dataClass: "private" };
  const catalogues: [string, () => Catalogue][] = [
    ["empty list", () => withSources([], [])],
    ["only other", () => withSources([other], [])],
    ["no member", () => caseCatalogue()],
  ];
  for (const [label, make] of catalogues) {
    for (const tier of ["approved", "unreviewed"]) {
      const r = run(flowText("extract", [{ source: URI, tier }]), "json", make());
      assert.equal(r.ok, false, `${label} ${tier}`);
      assert.deepEqual(r.errors, [unknownError("extract", URI)], `${label} ${tier}`);
      assert.deepEqual(r.layers_run, ["L1", "L2"], `${label} ${tier}`);
    }
  }
});

test("C-f162647a the other three kinds give the error at their own path", () => {
  for (const kind of ["generate", "decide", "agent"] as const) {
    const asked: string[] = [];
    const r = run(flowText(kind, [ENTRY]), "json", withSources([], asked));
    assert.equal(r.ok, false, kind);
    assert.deepEqual(r.errors, [unknownError(kind, URI)], kind);
    assert.deepEqual(r.layers_run, ["L1", "L2"], kind);
    assert.deepEqual(asked, [URI], kind);
  }
});

test("C-f162647a two unknown entries give two errors and two questions", () => {
  const asked: string[] = [];
  const r = run(
    flowText("extract", [{ source: "resource://a/1" }, { source: "resource://a/2" }]),
    "json",
    withSources([], asked),
  );
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, [
    unknownError("extract", "resource://a/1", 0),
    unknownError("extract", "resource://a/2", 1),
  ]);
  assert.deepEqual(asked, ["resource://a/1", "resource://a/2"]);
});

test("C-f162647a the case flow against the catalogue file has no contextSource", () => {
  const casePath = "test/support/flow-cases/invalid/l2-unknown-context-source.yaml";
  assert.ok(existsSync(casePath), "the case file exists");
  const text = readFileSync(casePath, "utf8");
  const catalogue = catalogueFromJson(readFileSync("test/support/catalogue/blocks.v0.json", "utf8"));
  const r = run(text, "yaml", catalogue);
  assert.equal(r.ok, false);
  assert.deepEqual(r.errors, [unknownError("extract", "resource://policies/none")]);
});
