/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import {
  AP_LIMIT_FACT_TEXT,
  AP_LIMIT_URI,
  AUTHOR_DESCRIPTION,
  AUTHOR_FLOW_ID,
} from "./fake-llm/m10-drafts.ts";
import { pythonStringConstant } from "./m9-journey-text.ts";

assert.equal(typeof pythonStringConstant, "function");

function read(path: string): string {
  const url = new URL(path, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

const PY = read("../../e2e/test_m10_assist.py");
const AUTHOR_PART = new URL("./e2e-stack/parts/67-author.ts", import.meta.url);

test("C-1392ec3e The journey text is the shipped data", () => {
  let description: string | null = null;
  assert.doesNotThrow(() => {
    description = pythonStringConstant(PY, "DESCRIPTION");
  });
  assert.equal(description, AUTHOR_DESCRIPTION);

  let factUri: string | null = null;
  let factText: string | null = null;
  let flowId: string | null = null;
  assert.doesNotThrow(() => {
    factUri = pythonStringConstant(PY, "FACT_URI");
    factText = pythonStringConstant(PY, "FACT_TEXT");
    flowId = pythonStringConstant(PY, "FLOW_ID");
  });
  assert.equal(factUri, AP_LIMIT_URI);
  assert.equal(factText, AP_LIMIT_FACT_TEXT);
  assert.equal(flowId, AUTHOR_FLOW_ID);

  let doubled: string | null = null;
  let absent: string | null = null;
  assert.doesNotThrow(() => {
    doubled = pythonStringConstant(`${PY}DESCRIPTION = """x"""\n`, "DESCRIPTION");
    absent = pythonStringConstant(PY.replace(/^FLOW_ID\s*=.*$/m, ""), "FLOW_ID");
  });
  assert.equal(doubled, null);
  assert.equal(absent, null);
  for (const banned of ["time.sleep", "wait_for_timeout", "networkidle", "pytest.skip"]) {
    assert.equal(PY.includes(banned), false, `the journey holds no ${banned}`);
  }

  assert.equal(existsSync(AUTHOR_PART), true, "the author part exists");
});
