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

const read = (path: string): string => {
  const url = new URL(path, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};

const PY = read("../../e2e/test_m10_assist.py");

test("C-1392ec3e The journey text is the shipped data", () => {
  assert.equal(typeof pythonStringConstant, "function");

  let description: string | null = null;
  assert.doesNotThrow(() => {
    description = pythonStringConstant(PY, "DESCRIPTION");
  });
  assert.equal(typeof description, "string");

  assert.equal(pythonStringConstant(PY, "DESCRIPTION"), AUTHOR_DESCRIPTION);
  assert.equal(pythonStringConstant(PY, "FACT_URI"), AP_LIMIT_URI);
  assert.equal(pythonStringConstant(PY, "FACT_TEXT"), AP_LIMIT_FACT_TEXT);
  assert.equal(pythonStringConstant(PY, "FLOW_ID"), AUTHOR_FLOW_ID);

  let doubled: string | null = null;
  let absent: string | null = null;
  assert.doesNotThrow(() => {
    doubled = pythonStringConstant(`${PY}DESCRIPTION = """x"""\n`, "DESCRIPTION");
    absent = pythonStringConstant("flow: ap-limit-check\n", "FLOW_ID");
  });
  assert.equal(doubled, null);
  assert.equal(absent, null);

  for (const banned of ["time.sleep", "wait_for_timeout", "networkidle", "pytest.skip"]) {
    assert.ok(!PY.includes(banned), `the journey holds no ${banned}`);
  }
});
