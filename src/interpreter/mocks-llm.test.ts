import assert from "node:assert/strict";
import { test } from "node:test";

import type { Catalogue, Flow } from "../authoring/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { LLM_MOCKS } from "../../test/support/llm-runtime/mock-fixtures.ts";
import { checkMocks } from "./mocks.ts";
import type { MockProblem, TestMocks } from "./mocks.ts";

const RF1: Flow = loadTestFlow("rf-1-core");
const CATALOGUE: Catalogue = loadTestCatalogue();

interface CheckResult {
  mocks: TestMocks | null;
  problems: MockProblem[];
}

function check(mocks: unknown): CheckResult {
  let value: CheckResult | undefined;
  assert.doesNotThrow(() => {
    value = checkMocks(RF1, CATALOGUE, mocks);
  });
  assert.ok(value !== undefined, "checkMocks answered");
  return value;
}

function rows(problems: readonly MockProblem[]): string[] {
  return problems.map(
    (problem) =>
      `${problem.nodeId} ${problem.index === null ? "null" : String(problem.index)} ${problem.reason}`,
  );
}

test("C-e9735a31: LLM nodes need mocks that fit their output schema", () => {
  const full = check(LLM_MOCKS);
  assert.deepEqual(full.problems, []);
  assert.deepEqual(full.mocks, LLM_MOCKS);
  assert.notEqual(full.mocks, LLM_MOCKS);
  assert.ok(full.mocks !== null);
  assert.notEqual(full.mocks["extract"], LLM_MOCKS["extract"]);

  const withoutLlm = Object.fromEntries(
    Object.entries(LLM_MOCKS).filter(([key]) => key !== "extract" && key !== "classify"),
  );
  const missing = check(withoutLlm);
  assert.equal(missing.mocks, null);
  assert.deepEqual(rows(missing.problems), ["classify null missing", "extract null missing"]);
  assert.ok(missing.problems.every((problem) => problem.detail === "no mock entry"));

  const badExtract = check({ ...LLM_MOCKS, extract: [{ output: { vendor_name: 5 } }] });
  assert.equal(badExtract.mocks, null);
  assert.deepEqual(rows(badExtract.problems), ["extract 0 schema"]);
  assert.equal(badExtract.problems[0]?.detail, "/ required");

  const badClassify = check({
    ...LLM_MOCKS,
    classify: [{ output: { outcome: "maybe", rationale: "r" } }],
  });
  assert.equal(badClassify.mocks, null);
  assert.deepEqual(rows(badClassify.problems), ["classify 0 schema"]);
  assert.equal(badClassify.problems[0]?.detail, "/outcome enum");

  const errorClassify = { ...LLM_MOCKS, classify: [{ error: { code: "E_LLM", message: "down" } }] };
  const errorResult = check(errorClassify);
  assert.deepEqual(errorResult.problems, []);
  assert.deepEqual(errorResult.mocks, errorClassify);
  assert.notEqual(errorResult.mocks, errorClassify);

  const emptyExtract = check({ ...LLM_MOCKS, extract: [] });
  assert.equal(emptyExtract.mocks, null);
  assert.deepEqual(rows(emptyExtract.problems), ["extract null missing"]);
});
