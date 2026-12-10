import assert from "node:assert/strict";
import { test } from "node:test";

import type { LlmPort } from "../../../src/interpreter/index.ts";
import { scriptedPort } from "../llm-runtime/fixtures.ts";
import type { MarkerReport } from "./markers.ts";
import { markerProblems, markerRun } from "./markers.ts";

assert.equal(typeof markerRun, "function");
assert.equal(typeof markerProblems, "function");

const RF1_REPORTS: readonly MarkerReport[] = [
  {
    flow: "rf-1-core",
    node: "fetch_invoice",
    path: "/output/raw_text",
    staticTaint: ["untrusted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "extract",
    path: "/input/text",
    staticTaint: ["untrusted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "extract",
    path: "/output/currency",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "extract",
    path: "/output/due_date",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "extract",
    path: "/output/vendor_name",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "lookup_vendor",
    path: "/input/vendor_name",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "normalize",
    path: "/input/currency",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "normalize",
    path: "/output/currency",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "classify",
    path: "/output/rationale",
    staticTaint: ["extracted"],
    problem: null,
  },
  {
    flow: "rf-1-core",
    node: "pay",
    path: "/input/currency",
    staticTaint: ["extracted"],
    problem: null,
  },
];

const MARKER_PROBLEM = "marker at read /output/memo but static taint is []";

async function reportsFor(
  name: string,
  opts?: { llm?: LlmPort },
): Promise<readonly MarkerReport[]> {
  let result: readonly MarkerReport[] | undefined;
  await assert.doesNotReject(async () => {
    result = await markerRun(name, opts);
  }, `markerRun ${name}`);
  assert.ok(result !== undefined, `markerRun ${name} returned reports`);
  return result;
}

test("C-40a8cc21 The marker oracle checks the data against the labels", async () => {
  const rf1 = await reportsFor("rf-1-core");
  assert.deepEqual(rf1, RF1_REPORTS);
  assert.deepEqual(markerProblems(rf1), []);

  const generated = await reportsFor("marker-generate");
  assert.deepEqual(generated, [
    {
      flow: "marker-generate",
      node: "gen",
      path: "/output/note",
      staticTaint: ["extracted"],
      problem: null,
    },
  ]);
  assert.deepEqual(markerProblems(generated), []);

  const leaky = await reportsFor("marker-leaky");
  assert.deepEqual(leaky, [
    {
      flow: "marker-leaky",
      node: "read",
      path: "/output/memo",
      staticTaint: [],
      problem: MARKER_PROBLEM,
    },
  ]);
  assert.deepEqual(markerProblems(leaky), [MARKER_PROBLEM]);

  assert.deepEqual(markerProblems([]), []);

  await assert.rejects(
    async () => {
      await markerRun("nope");
    },
    { message: "unknown marker flow: nope" },
  );

  const plain = await reportsFor("marker-generate", {
    llm: scriptedPort([{ text: '{"note":"plain"}' }]),
  });
  assert.deepEqual(plain, []);
});
