import assert from "node:assert/strict";
import { test } from "node:test";

import type { Issue } from "../authoring/index.ts";
import { extractDraft, findingsOf, requestStateAfter, roundOutcome } from "./draft.ts";
import type { LintFinding } from "./lint.ts";

function extract(reply: string): string | null | undefined {
  let got: string | null | undefined;
  assert.doesNotThrow(() => {
    got = extractDraft(reply);
  });
  return got;
}

test("C-94536afb extractDraft takes the body of a single fence", () => {
  assert.equal(extract("```yaml\na: 1\n```"), "a: 1\n");
});

test("C-94536afb extractDraft takes the trimmed reply when there is no fence", () => {
  assert.equal(extract("a: 1 \n"), "a: 1");
});

test("C-94536afb extractDraft takes the first of two fences", () => {
  assert.equal(extract("Here:\n```yaml\na: 1\n```\nand\n```yaml\nb: 2\n```"), "a: 1\n");
});

test("C-94536afb extractDraft answers null for a blank reply and an empty fence", () => {
  assert.equal(extract("a: 1"), "a: 1");
  assert.equal(extract("   "), null);
  assert.equal(extract("```yaml\n```"), null);
});

test("C-94536afb extractDraft answers null for U+0000", () => {
  assert.equal(extract("a: 1"), "a: 1");
  assert.equal(extract("```yaml\na: \u0000\n```"), null);
});

test("C-94536afb extractDraft limits the body to 1048576 bytes", () => {
  const ok = "x".repeat(1_048_576);
  assert.equal(extract(ok), ok);
  assert.equal(extract("x".repeat(1_048_577)), null);
});

test("C-00ea6a17 findingsOf lists the errors then the lint findings", () => {
  const error: Issue = {
    layer: "L2",
    code: "L2_UNKNOWN_BLOCK",
    node: "lookup",
    path: "/nodes/lookup/uses",
    message: "unknown block",
  };
  const lint: LintFinding = {
    code: "LINT_NO_GRANT",
    node: "lookup",
    path: "/nodes/lookup/uses",
    message: "no grant",
  };
  let got: unknown;
  assert.doesNotThrow(() => {
    got = findingsOf([error], [lint]);
  });
  assert.deepEqual(got, [
    { layer: "L2", code: "L2_UNKNOWN_BLOCK", node: "lookup", path: "/nodes/lookup/uses", message: "unknown block" },
    { layer: "LINT", code: "LINT_NO_GRANT", node: "lookup", path: "/nodes/lookup/uses", message: "no grant" },
  ]);
});

test("C-00ea6a17 roundOutcome is clean only with no error and no lint finding", () => {
  let lint: string | undefined;
  let clean: string | undefined;
  assert.doesNotThrow(() => {
    lint = roundOutcome({ errors: 0, lint: 1 });
    clean = roundOutcome({ errors: 0, lint: 0 });
  });
  assert.equal(lint, "errors");
  assert.equal(clean, "clean");
});

test("C-00ea6a17 requestStateAfter follows the round alone", () => {
  let got: unknown[] | undefined;
  assert.doesNotThrow(() => {
    got = [
      requestStateAfter({ roundNo: 5, outcome: "errors" }),
      requestStateAfter({ roundNo: 3, outcome: "errors" }),
      requestStateAfter({ roundNo: 2, outcome: "clean" }),
      requestStateAfter({ roundNo: 1, outcome: "denied" }),
      requestStateAfter({ roundNo: 5, outcome: "abandoned" }),
    ];
  });
  assert.deepEqual(got, [
    { state: "exhausted", endReason: "cap" },
    { state: "open", endReason: null },
    { state: "converged", endReason: "clean" },
    { state: "ended", endReason: "denied" },
    { state: "exhausted", endReason: "cap" },
  ]);
});
