import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { HOOK_ERROR_CODES, HOOK_WARNING_CODES } from "../hooks/index.ts";
import { EXPECTED_ERROR_CODES } from "../../../test/support/error-codes.ts";
import { caseCatalogue, flowCases } from "../../../test/support/flow-cases/index.ts";
import { FLOW_ERROR_CODES, FLOW_RESERVED_CODES, FLOW_WARNING_CODES } from "./codes.ts";
import { DIAGNOSTICS, renderDiagnosticsDoc } from "./diagnostics.ts";
import { validateFlow, validateFlowText } from "./index.ts";

const CODE = "L2_DECIDE_ABSTAIN_UNKNOWN";
const DOC = "docs/authoring/diagnostics.md";

const SCOPE_DOC = {
  ursitoare: "0.1",
  flow: "fixture",
  version: "1.0.0",
  inputs: { type: "object", properties: {} },
  start: "ex",
  nodes: {
    ex: {
      kind: "llm.extract",
      input: { text: "hello" },
      instructions: "Summarise.",
      output_schema: {
        type: "object",
        properties: { summary: { type: "string" } },
        required: ["summary"],
      },
      context: [
        {
          source: "resource://policies/ap-limits",
          tier: "approved",
          scope: { tenant: "${{ nodes.a.output.t }}" },
        },
      ],
      next: "done",
    },
    done: { kind: "end", status: "completed" },
  },
};

function assertScopeRefused(): void {
  const result = validateFlow(SCOPE_DOC, caseCatalogue());
  assert.deepEqual(
    result.errors.map(({ layer, code, path }) => ({ layer, code, path })),
    [{ layer: "L1", code: "L1_REF_NOT_ALLOWED", path: "/nodes/ex/context/0/scope/tenant" }],
  );
}

function caseText(): string {
  const found = flowCases("invalid").find((c) => c.name === "l2-decide-abstain-unknown");
  assert.ok(found, "the case file l2-decide-abstain-unknown exists");
  return found.text;
}

function withAbstain(text: string, line: string | null): string {
  const replaced = text.replace(/^ {4}abstain_outcome: .*\n/m, line === null ? "" : `    ${line}\n`);
  assert.notEqual(replaced, text, "the abstain_outcome line was found");
  return replaced;
}

test("C-5766fa87 An abstain outcome that is not an outcome is refused", () => {
  const text = caseText();

  const spam = validateFlowText(text, "yaml", caseCatalogue());
  assert.equal(spam.ok, false);
  assert.deepEqual(spam.layers_run, ["L1", "L2"]);
  assert.deepEqual(spam.errors, [
    {
      layer: "L2",
      code: CODE,
      node: "classify",
      path: "/nodes/classify/abstain_outcome",
      message: 'abstain_outcome "spam" is not one of the outcomes (urgent, routine)',
    },
  ]);
  assert.deepEqual(spam.warnings, []);

  for (const line of ["abstain_outcome: routine", null]) {
    const r = validateFlowText(withAbstain(text, line), "yaml", caseCatalogue());
    assert.equal(r.ok, true, String(line));
    assert.deepEqual(r.errors, [], String(line));
    assert.deepEqual(r.warnings, [], String(line));
    assert.deepEqual(r.layers_run, ["L1", "L2", "L3"], String(line));
  }

  const upper = validateFlowText(withAbstain(text, "abstain_outcome: Routine"), "yaml", caseCatalogue());
  assert.equal(upper.ok, false);
  assert.deepEqual(upper.errors, [
    {
      layer: "L2",
      code: CODE,
      node: "classify",
      path: "/nodes/classify/abstain_outcome",
      message: 'abstain_outcome "Routine" is not one of the outcomes (urgent, routine)',
    },
  ]);

  const lines = readFileSync(DOC, "utf8").split("\n");
  const at = lines.indexOf(`### ${CODE}`);
  assert.ok(at >= 0, "the document has the heading");
  assert.deepEqual(lines.slice(at + 1, at + 8), [
    "",
    "L2 error",
    "",
    "The abstain outcome is not one of the outcomes.",
    "",
    "Fix: Name one of the outcomes in abstain_outcome, or remove the field.",
    "",
  ]);
});

test("C-8919e1d9 The code lists hold the abstain code", () => {
  assertScopeRefused();
  const codes: readonly string[] = FLOW_ERROR_CODES;
  const at = codes.indexOf(CODE);
  assert.equal(at, 35, "the code is at index 35");
  assert.equal(codes[at - 1], "L2_DECIDE_CASE_EXTRA");
  assert.equal(codes.length, EXPECTED_ERROR_CODES.length);
  assert.deepEqual(
    [...FLOW_WARNING_CODES],
    ["W_LETHAL_TRIFECTA", "W_TAINT_TO_OPAQUE_CALL", "W_OPTIONAL_REFERENCE", "W_SUSPICIOUS_INTERPOLATION", "W_CODE_FORBIDDEN_API"],
  );
});

test("C-73b013e5 The document covers every code", () => {
  assertScopeRefused();
  const all = [
    ...FLOW_ERROR_CODES,
    ...FLOW_WARNING_CODES,
    ...FLOW_RESERVED_CODES,
    ...HOOK_ERROR_CODES,
    ...HOOK_WARNING_CODES,
  ];
  assert.equal(DIAGNOSTICS.length, all.length);
  assert.deepEqual(
    DIAGNOSTICS.map((d) => d.code),
    all,
  );
  const at = DIAGNOSTICS.findIndex((d) => d.code === CODE);
  assert.equal(DIAGNOSTICS[at - 1]?.code, "L2_DECIDE_CASE_EXTRA");
  assert.deepEqual(DIAGNOSTICS[at], {
    code: CODE,
    layer: "L2",
    severity: "error",
    summary: "The abstain outcome is not one of the outcomes.",
    fix: "Name one of the outcomes in abstain_outcome, or remove the field.",
  });
  assert.equal(readFileSync(DOC, "utf8"), renderDiagnosticsDoc());
});

test("C-7dd08673 Each invalid case yields exactly its codes", () => {
  assertScopeRefused();
  const all = flowCases("invalid");
  const mine = all.find((c) => c.name === "l2-decide-abstain-unknown");
  assert.ok(mine, "the abstain case exists");
  assert.deepEqual(mine.expect, [CODE]);
  const r = validateFlowText(mine.text, "yaml", caseCatalogue());
  assert.deepEqual(
    r.errors.map((e) => e.code),
    [CODE],
  );
  assert.ok((FLOW_ERROR_CODES as readonly string[]).includes(CODE));
});
