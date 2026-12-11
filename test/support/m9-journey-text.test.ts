/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { pythonStringConstant } from "./m9-journey-text.ts";

assert.equal(typeof pythonStringConstant, "function");

const read = (path: string): string => {
  const url = new URL(path, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};

const PY = read("../../e2e/test_m9_llm.py");
const YAML = read("../../test/support/catalogue/flows/rf-1-core.yaml");

test("C-a60d3fb6: The journey text is the shipped flow", () => {
  let first: string | null = null;
  assert.doesNotThrow(() => {
    first = pythonStringConstant(PY, "RF1_CORE");
  });
  assert.ok(YAML.length > 0, "the shipped flow is readable");
  assert.equal(first, YAML);

  let doubled: string | null = null;
  let changed: string | null = null;
  let absent: string | null = null;
  assert.doesNotThrow(() => {
    doubled = pythonStringConstant(`${PY}RF1_CORE = """x"""\n`, "RF1_CORE");
    changed = pythonStringConstant(PY.replace("ursitoare", "ursitoara"), "RF1_CORE");
    absent = pythonStringConstant("flow: rf-1-core\n", "RF1_CORE");
  });
  assert.equal(doubled, null);
  assert.equal(typeof changed, "string");
  assert.notEqual(changed, YAML);
  assert.equal(absent, null);
});
