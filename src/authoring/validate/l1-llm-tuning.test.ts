import assert from "node:assert/strict";
import { test } from "node:test";

import { loadTestCatalogue } from "../../../test/support/catalogue/loader.ts";
import { loadTestFlow } from "../../../test/support/catalogue/flows.ts";
import { validateFlow } from "./validate.ts";

type Patch = Record<string, unknown>;

interface Row {
  name: string;
  patch: Patch;
  errors: { code: string; path: string }[];
}

function patchedClassify(patch: Patch): unknown {
  const flow = loadTestFlow("rf-1-core") as unknown as {
    nodes: Record<string, Record<string, unknown>>;
  };
  const classify = flow.nodes["classify"];
  assert.ok(classify, "rf-1-core has a classify node");
  return {
    ...flow,
    nodes: { ...flow.nodes, classify: { ...classify, ...patch } },
  };
}

function errorsFor(patch: Patch): { code: string; path: string }[] {
  const result = validateFlow(patchedClassify(patch), loadTestCatalogue());
  return result.errors.map((issue) => ({ code: issue.code, path: issue.path }));
}

test("C-40b66881 the L1 schema checks the node budget and abstain fields", () => {
  const rows: Row[] = [
    {
      name: "L1 budget is not an object",
      patch: { budget: 3 },
      errors: [{ code: "L1_TYPE", path: "/nodes/classify/budget" }],
    },
    {
      name: "L2 max_calls above the maximum",
      patch: { budget: { max_calls: 11 } },
      errors: [{ code: "L1_RANGE", path: "/nodes/classify/budget/max_calls" }],
    },
    {
      name: "L3 max_calls below the minimum",
      patch: { budget: { max_calls: 0 } },
      errors: [{ code: "L1_RANGE", path: "/nodes/classify/budget/max_calls" }],
    },
    {
      name: "L4 max_cost_micros below zero",
      patch: { budget: { max_cost_micros: -1 } },
      errors: [{ code: "L1_RANGE", path: "/nodes/classify/budget/max_cost_micros" }],
    },
    {
      name: "L5 budget has a key other than max_calls and max_cost_micros",
      patch: { budget: { max_tokens: 5 } },
      errors: [{ code: "L1_ADDITIONAL_PROPERTY", path: "/nodes/classify/budget/max_tokens" }],
    },
    {
      name: "L6 abstain_outcome is empty",
      patch: { abstain_outcome: "" },
      errors: [{ code: "L1_MIN_LENGTH", path: "/nodes/classify/abstain_outcome" }],
    },
    {
      name: "L7 accepts budget and abstain_outcome",
      patch: { abstain_outcome: "auto_approve", budget: { max_cost_micros: 0 } },
      errors: [],
    },
  ];
  for (const row of rows) {
    assert.deepEqual(errorsFor(row.patch), row.errors, row.name);
  }
});
