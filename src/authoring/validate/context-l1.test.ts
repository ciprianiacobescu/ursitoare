import assert from "node:assert/strict";
import { test } from "node:test";

import { caseCatalogue } from "../../../test/support/flow-cases/index.ts";
import type { Issue, ValidationResult } from "./types.ts";
import { validateFlow } from "./validate.ts";

const URI = "resource://policies/ap-limits";
const ENTRY = { source: URI, tier: "approved" };
const SCHEMA = {
  type: "object",
  properties: { summary: { type: "string" } },
  required: ["summary"],
};
const SCOPE_REF_MESSAGE =
  '"scope" is plain text; a context scope takes run, actor, self or a literal, never a reference';

type NodeKind = "extract" | "generate" | "decide" | "agent";

function baseNode(kind: NodeKind): Record<string, unknown> {
  if (kind === "extract") {
    return {
      kind: "llm.extract",
      input: { text: "hello" },
      instructions: "Summarise.",
      output_schema: SCHEMA,
      next: "done",
    };
  }
  if (kind === "generate") {
    return {
      kind: "llm.generate",
      input: { text: "hello" },
      instructions: "Generate.",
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

function node(kind: NodeKind, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...baseNode(kind), context: [ENTRY], ...overrides };
}

function flow(id: string, subject: Record<string, unknown>): Record<string, unknown> {
  return {
    ursitoare: "0.1",
    flow: "fixture",
    version: "1.0.0",
    inputs: { type: "object", properties: {} },
    start: id,
    nodes: { [id]: subject, done: { kind: "end", status: "completed" } },
  };
}

function run(doc: unknown): ValidationResult {
  let result: ValidationResult | undefined;
  assert.doesNotThrow(() => {
    result = validateFlow(doc, caseCatalogue());
  });
  assert.ok(result);
  return result;
}

function l1(result: ValidationResult): Issue[] {
  return result.errors.filter((issue) => issue.layer === "L1");
}

type Brief = { code: string; node: string | null; path: string };

function brief(issues: ReadonlyArray<Brief>): Brief[] {
  return issues.map(({ code, node, path }) => ({ code, node, path }));
}

function entry(scope: unknown): Record<string, unknown> {
  return { ...ENTRY, scope };
}

function withEntry(overrides: Record<string, unknown>): Record<string, unknown> {
  return { ...ENTRY, ...overrides };
}

test("C-e4a9ebe2 a scope never holds a reference", () => {
  assert.equal(typeof validateFlow, "function");
  const rows: Array<{
    name: string;
    scope: unknown;
    errors: Array<{ code: string; path: string; message?: string }>;
  }> = [
    {
      name: "SC1 a reference is refused",
      scope: { tenant: "${{ nodes.a.output.t }}" },
      errors: [
        {
          code: "L1_REF_NOT_ALLOWED",
          path: "/nodes/ex/context/0/scope/tenant",
          message: SCOPE_REF_MESSAGE,
        },
      ],
    },
    {
      name: "SC2 run actor and self pass",
      scope: { tenant: "run", role: "actor", step: "self" },
      errors: [],
    },
    { name: "SC3 a literal passes", scope: { role: "finance" }, errors: [] },
    {
      name: "SC4 a non-string scope member is a type error",
      scope: { role: 5 },
      errors: [{ code: "L1_TYPE", path: "/nodes/ex/context/0/scope/role" }],
    },
    {
      name: "SC5 an unknown scope member is refused",
      scope: { team: "x" },
      errors: [{ code: "L1_ADDITIONAL_PROPERTY", path: "/nodes/ex/context/0/scope/team" }],
    },
    { name: "SC6 an empty scope passes", scope: {}, errors: [] },
  ];

  for (const row of rows) {
    const result = run(flow("ex", node("extract", { context: [entry(row.scope)] })));
    const found = l1(result);
    if (row.errors.length === 0) {
      assert.deepEqual(found, [], row.name);
      continue;
    }
    assert.deepEqual(result.layers_run, ["L1"], row.name);
    assert.deepEqual(
      brief(found),
      row.errors.map(({ code, path }) => ({ code, node: "ex", path })),
      row.name,
    );
    const expectedMessage = row.errors[0]?.message;
    if (expectedMessage !== undefined) {
      assert.equal(found[0]?.message, expectedMessage, row.name);
    }
  }

  for (const kind of ["generate", "decide", "agent"] as const) {
    const result = run(
      flow("ex", node(kind, { context: [entry({ tenant: "${{ nodes.a.output.t }}" })] })),
    );
    assert.deepEqual(result.layers_run, ["L1"], kind);
    assert.deepEqual(
      l1(result).map(({ layer, code, node: at, path, message }) => ({ layer, code, node: at, path, message })),
      [
        {
          layer: "L1",
          code: "L1_REF_NOT_ALLOWED",
          node: "ex",
          path: "/nodes/ex/context/0/scope/tenant",
          message: SCOPE_REF_MESSAGE,
        },
      ],
      kind,
    );
  }
});

test("C-6ee612d9 entry budget and tier forms are closed", () => {
  assert.equal(typeof validateFlow, "function");
  const rows: Array<{
    name: string;
    doc: Record<string, unknown>;
    errors: { code: string; path: string }[];
  }> = [
    {
      name: "F1 max_tokens zero is below the minimum",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_tokens: 0 } })] })),
      errors: [{ code: "L1_RANGE", path: "/nodes/ex/context/0/budget/max_tokens" }],
    },
    {
      name: "F2 max_tokens 1.5 is not an integer",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_tokens: 1.5 } })] })),
      errors: [{ code: "L1_TYPE", path: "/nodes/ex/context/0/budget/max_tokens" }],
    },
    {
      name: "F3 max_age 30d passes",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_age: "30d" } })] })),
      errors: [],
    },
    {
      name: "F4 max_age 12h passes",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_age: "12h" } })] })),
      errors: [],
    },
    {
      name: "F5 max_age yesterday is not a duration",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_age: "yesterday" } })] })),
      errors: [{ code: "L1_PATTERN", path: "/nodes/ex/context/0/budget/max_age" }],
    },
    {
      name: "F6 max_age 0d is not a duration",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_age: "0d" } })] })),
      errors: [{ code: "L1_PATTERN", path: "/nodes/ex/context/0/budget/max_age" }],
    },
    {
      name: "F7 max_age 100000d is too large",
      doc: flow("ex", node("extract", { context: [withEntry({ budget: { max_age: "100000d" } })] })),
      errors: [{ code: "L1_PATTERN", path: "/nodes/ex/context/0/budget/max_age" }],
    },
    {
      name: "F8 tier is case sensitive",
      doc: flow("ex", node("extract", { context: [{ source: URI, tier: "Approved" }] })),
      errors: [{ code: "L1_ENUM", path: "/nodes/ex/context/0/tier" }],
    },
    {
      name: "F9 a missing source is required",
      doc: flow("ex", node("extract", { context: [{}] })),
      errors: [{ code: "L1_REQUIRED", path: "/nodes/ex/context/0/source" }],
    },
    {
      name: "F10 an empty source is too short",
      doc: flow("ex", node("extract", { context: [{ source: "" }] })),
      errors: [{ code: "L1_MIN_LENGTH", path: "/nodes/ex/context/0/source" }],
    },
    {
      name: "F11 an unknown entry member is refused",
      doc: flow("ex", node("extract", { context: [{ source: URI, trust: 1 }] })),
      errors: [{ code: "L1_ADDITIONAL_PROPERTY", path: "/nodes/ex/context/0/trust" }],
    },
    {
      name: "F12 an entry that is not an object is a type error",
      doc: flow("ex", node("extract", { context: [5] })),
      errors: [{ code: "L1_TYPE", path: "/nodes/ex/context/0" }],
    },
    {
      name: "F13 context_budget total_tokens 6000 passes",
      doc: flow("ex", node("extract", { context: [ENTRY], context_budget: { total_tokens: 6000 } })),
      errors: [],
    },
    {
      name: "F14 context_budget needs total_tokens",
      doc: flow("ex", node("extract", { context: [ENTRY], context_budget: {} })),
      errors: [{ code: "L1_REQUIRED", path: "/nodes/ex/context_budget/total_tokens" }],
    },
    {
      name: "F15 total_tokens 1.5 is not an integer",
      doc: flow("ex", node("extract", { context: [ENTRY], context_budget: { total_tokens: 1.5 } })),
      errors: [{ code: "L1_TYPE", path: "/nodes/ex/context_budget/total_tokens" }],
    },
    {
      name: "F16 total_tokens zero is below the minimum",
      doc: flow("ex", node("extract", { context: [ENTRY], context_budget: { total_tokens: 0 } })),
      errors: [{ code: "L1_RANGE", path: "/nodes/ex/context_budget/total_tokens" }],
    },
  ];

  for (const row of rows) {
    const result = run(row.doc);
    const found = l1(result);
    if (row.errors.length === 0) {
      assert.deepEqual(found, [], row.name);
      continue;
    }
    assert.deepEqual(result.layers_run, ["L1"], row.name);
    assert.deepEqual(
      brief(found),
      row.errors.map(({ code, path }) => ({ code, node: "ex", path })),
      row.name,
    );
  }
});
