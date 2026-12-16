import assert from "node:assert/strict";
import { test } from "node:test";

import { CatalogueDataError } from "../../../test/support/catalogue/errors.ts";
import { loadTestFlow, parseCatalogueFlow, TEST_FLOW_NAMES } from "../../../test/support/catalogue/flows.ts";
import { caseCatalogue, flowCases } from "../../../test/support/flow-cases/index.ts";
import { analyzeTaint } from "./analyze.ts";
import { producedTaint } from "./runtime.ts";

test("C-88707743 the corpus holds the context source case and every node agrees", () => {
  const catalogue = caseCatalogue();
  let documents = 0;
  let nodes = 0;
  let caseNodes: string[] | undefined;
  for (const group of ["invalid", "valid", "warnings"] as const) {
    for (const c of flowCases(group)) {
      let flow;
      try {
        flow = parseCatalogueFlow(c.text, `${group}/${c.name}`);
      } catch (error) {
        if (error instanceof CatalogueDataError && error.code === "CATALOGUE_FLOW_PARSE") continue;
        throw error;
      }
      documents += 1;
      const analysis = analyzeTaint(flow, catalogue);
      const flowNodes = flow.nodes as unknown as Record<string, unknown>;
      for (const id of Object.keys(analysis.nodes)) {
        const staticNode = analysis.nodes[id];
        assert.ok(staticNode);
        const produced = producedTaint(flowNodes[id], staticNode.input, catalogue);
        assert.deepEqual(produced.output, staticNode.output, `${group}/${c.name}: ${id}`);
        nodes += 1;
      }
      if (group === "invalid" && c.name === "l2-unknown-context-source") {
        caseNodes = Object.keys(analysis.nodes).sort();
      }
    }
  }
  for (const name of TEST_FLOW_NAMES) {
    documents += 1;
    nodes += Object.keys(analyzeTaint(loadTestFlow(name), catalogue).nodes).length;
  }
  assert.deepEqual(caseNodes, ["done", "extract"]);
  assert.equal(documents, 159);
  assert.equal(nodes, 635);
});
