/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_TABLES, canManageGrants } from "./pages.ts";

const GRANT_COLUMNS = [
  { key: "grant", header: "Grant", rowHeader: true },
  { key: "subject", header: "Subject" },
  { key: "modelAlias", header: "Model alias" },
  { key: "state", header: "State" },
  { key: "action", header: "Action" },
];

test("C-79672971 Q1 the grants table holds its caption, columns and empty title", () => {
  const table = LLM_TABLES["grants"];
  assert.ok(table !== undefined, "LLM_TABLES.grants must exist");
  assert.equal(table.caption, "Alias grant list");
  assert.notEqual(table.caption, "Alias grants");
  assert.deepEqual(table.columns, GRANT_COLUMNS);
  assert.equal(table.emptyTitle, "No alias grants");
});

const ACCESS_CASES: readonly (readonly [readonly string[], boolean])[] = [
  [["deploy_policy", "read_registry"], true],
  [["deploy_policy"], false],
  [["read_registry"], false],
  [[], false],
];

test("C-79672971 Q2 can manage grants needs deploy policy and read registry", () => {
  for (const [capabilities, expected] of ACCESS_CASES) {
    let got: boolean | undefined;
    assert.doesNotThrow(() => {
      got = canManageGrants(new Set(capabilities));
    }, `canManageGrants(${capabilities.join(", ")}) must answer`);
    assert.equal(got, expected, `canManageGrants(${capabilities.join(", ")})`);
  }
});
