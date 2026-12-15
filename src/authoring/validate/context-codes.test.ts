import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { HOOK_ERROR_CODES, HOOK_WARNING_CODES } from "../hooks/index.ts";
import { EXPECTED_ERROR_CODES } from "../../../test/support/error-codes.ts";
import { caseCatalogue, flowCases } from "../../../test/support/flow-cases/index.ts";
import { FLOW_ERROR_CODES, FLOW_RESERVED_CODES, FLOW_WARNING_CODES } from "./codes.ts";
import { DIAGNOSTICS, renderDiagnosticsDoc } from "./diagnostics.ts";
import { validateFlowText } from "./index.ts";
import { MAX_NODE_ID_LENGTH, VALIDATOR_VERSION } from "./version.ts";

const CODE = "L2_UNKNOWN_CONTEXT_SOURCE";
const SUMMARY = "A context source is not registered or is retired.";
const FIX = "Name a source an admin has registered and not retired, or ask an admin to register it.";

test("C-8919e1d9 the code lists hold the context source code after the abstain code", () => {
  const codes: readonly string[] = FLOW_ERROR_CODES;
  assert.equal(codes.length, 49);
  assert.equal(codes[34], "L2_DECIDE_CASE_EXTRA");
  assert.equal(codes[35], "L2_DECIDE_ABSTAIN_UNKNOWN");
  assert.equal(codes[36], CODE);
  assert.equal(codes[37], "L3_REF_UNKNOWN_NODE");
  assert.equal(codes.slice(0, 19).filter((c) => c.startsWith("L1_")).length, 19);
  assert.equal(codes.slice(19, 37).filter((c) => c.startsWith("L2_")).length, 18);
  assert.equal(codes.slice(37).filter((c) => c.startsWith("L3_")).length, 12);
  assert.equal(FLOW_WARNING_CODES.length, 5);
  assert.deepEqual([...EXPECTED_ERROR_CODES], [...codes]);
});

test("C-7dd08673 the unknown context source case yields exactly its code", () => {
  const all = flowCases("invalid");
  assert.equal(all.length, 117);
  const found = all.find((c) => c.name === "l2-unknown-context-source");
  assert.ok(found, "the case file exists");
  assert.deepEqual(found.expect, [CODE]);
  const r = validateFlowText(found.text, found.format, caseCatalogue());
  assert.equal(r.ok, false);
  assert.deepEqual([...new Set(r.errors.map((e) => e.code))], [CODE]);
  assert.deepEqual(r.layers_run, ["L1", "L2"]);
});

test("C-73b013e5 the diagnostics hold the context source entry and its section", () => {
  const all = [
    ...FLOW_ERROR_CODES,
    ...FLOW_WARNING_CODES,
    ...FLOW_RESERVED_CODES,
    ...HOOK_ERROR_CODES,
    ...HOOK_WARNING_CODES,
  ];
  assert.equal(DIAGNOSTICS.length, 64);
  assert.equal(all.length, 64);
  assert.deepEqual(
    DIAGNOSTICS.map((d) => d.code),
    all,
  );
  assert.equal(DIAGNOSTICS[35]?.code, "L2_DECIDE_ABSTAIN_UNKNOWN");
  assert.deepEqual(DIAGNOSTICS[36], {
    code: CODE,
    layer: "L2",
    severity: "error",
    summary: SUMMARY,
    fix: FIX,
  });
  const doc = readFileSync("docs/authoring/diagnostics.md", "utf8");
  assert.equal(doc, renderDiagnosticsDoc());
  const lines = doc.split("\n");
  const at = lines.indexOf(`### ${CODE}`);
  assert.ok(at >= 0, "the document has the heading");
  assert.deepEqual(lines.slice(at + 1, at + 8), ["", "L2 error", "", SUMMARY, "", `Fix: ${FIX}`, ""]);
  assert.equal(lines.indexOf("### L2_DECIDE_ABSTAIN_UNKNOWN") < at, true);
});

test("C-02627857 Z4 the validator is version 4, the node id bound is 128 and the codes are 49", () => {
  assert.equal(VALIDATOR_VERSION, 4);
  assert.equal(MAX_NODE_ID_LENGTH, 128);
  assert.equal(FLOW_ERROR_CODES.length, 49);
});
