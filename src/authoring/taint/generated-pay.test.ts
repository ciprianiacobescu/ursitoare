import assert from "node:assert/strict";
import { test } from "node:test";

import type { Flow, TaintAnalysis, TaintEdge } from "../index.ts";
import { analyzeTaint, parseFlowText, validateFlowText } from "../index.ts";
import { loadTestCatalogue } from "../../../test/support/catalogue/loader.ts";

const GEN_PAY = `ursitoare: "0.1"
flow: gen-pay
version: 1.0.0
inputs:
  type: object
  properties:
    topic:
      type: string
  required:
    - topic
start: gen
nodes:
  gen:
    kind: llm.generate
    input:
      topic: \${{ inputs.topic }}
    instructions: Propose an amount to pay.
    output_schema:
      type: object
      properties:
        amount:
          type: number
      required:
        - amount
    next: pay
  pay:
    kind: block
    uses: erp.create_payment@1
    with:
      vendor_id: V-1
      amount: \${{ nodes.gen.output.amount }}
      currency: EUR
      reference: r1
    next: done
  done:
    kind: end
    status: completed
`;

function edgeAt(result: TaintAnalysis, path: string): TaintEdge {
  const edge = result.edges.find((candidate) => candidate.path === path);
  assert.ok(edge !== undefined, `edge ${path} exists`);
  return edge;
}

test("C-2565c204 A generated value that reaches a pay input is labelled extracted and raises no error", () => {
  const catalogue = loadTestCatalogue();
  const validation = validateFlowText(GEN_PAY, "yaml", catalogue);
  assert.equal(validation.ok, true, "the flow validates");
  assert.deepEqual(validation.errors, []);
  assert.deepEqual(validation.warnings, []);
  assert.deepEqual(validation.layers_run, ["L1", "L2", "L3"]);

  const parsed = parseFlowText(GEN_PAY, "yaml");
  assert.equal(parsed.ok, true, "the flow parses");
  const flow = parsed.doc as unknown as Flow;
  const analysis = analyzeTaint(flow, catalogue);

  assert.deepEqual(analysis.nodes["gen"], {
    input: [],
    output: ["extracted"],
    fields: {},
  });
  assert.deepEqual(analysis.nodes["pay"]?.input, ["extracted"]);

  assert.deepEqual(edgeAt(analysis, "/nodes/gen/input/topic").taint, []);
  assert.deepEqual(edgeAt(analysis, "/nodes/pay/with/amount").taint, ["extracted"]);
});
