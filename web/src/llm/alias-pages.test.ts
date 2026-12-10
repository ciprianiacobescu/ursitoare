/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_NAMES } from "./messages.ts";
import { LLM_TABLES, aliasFromSearch } from "./pages.ts";

assert.equal(typeof aliasFromSearch, "function");

const N1_COLUMNS = [
  { key: "alias", header: "Alias", rowHeader: true },
  { key: "head", header: "Head version" },
  { key: "provider", header: "Provider" },
  { key: "region", header: "Region" },
  { key: "model", header: "Model" },
  { key: "snapshot", header: "Snapshot" },
  { key: "price", header: "Price" },
  { key: "retires", header: "Retires on" },
];

test("C-2b2b3e6e N1 the aliases table holds its caption, columns and empty title", () => {
  const table = LLM_TABLES["aliases"];
  assert.ok(table !== undefined, "LLM_TABLES.aliases must exist");
  assert.equal(table.caption, "Model alias list");
  assert.deepEqual(table.columns, N1_COLUMNS);
  assert.equal(table.emptyTitle, "No model aliases");
});

const N2_NAMES: readonly (readonly [string, string])[] = [
  ["regionForm", "Provider region"],
  ["changeRegion", "Change region"],
  ["newRegion", "New region"],
  ["regionApply", "Apply region change"],
  ["regionNote", "New runs use the new region; runs already started keep theirs."],
  ["aliasesHeading", "Model aliases"],
  ["addAlias", "Add model alias"],
  ["aliasName", "Alias name"],
  ["provider", "Provider"],
  ["chooseProvider", "Choose a provider"],
  ["model", "Model"],
  ["snapshot", "Snapshot"],
  ["inputPrice", "Input price per million tokens (micro units)"],
  ["outputPrice", "Output price per million tokens (micro units)"],
  ["currency", "Currency"],
  ["retireOn", "Retires on"],
  ["regionFromProvider", "Region of this alias comes from its provider."],
  ["aliasAdded", "Model alias added."],
  ["aliasPanel", "Model alias {alias}"],
  ["addVersion", "Add version"],
  ["versionAdded", "Version {n} added."],
  ["moveForm", "Move alias"],
  ["moveTo", "Move to version"],
  ["moveSubmit", "Move head"],
  ["affected", "Affected flows"],
  ["aliasMissing", "No model alias has that name."],
];

const NAV_LABELS: ReadonlySet<string> = new Set([
  "Home",
  "Users",
  "Roles and teams",
  "Group mappings",
  "Audit log",
  "Tool servers",
  "Grants",
  "Policies",
  "Flows",
  "Runs",
  "Models",
]);

test("C-2b2b3e6e N2 the alias names are fixed and are no navigation label", () => {
  assert.equal(N2_NAMES.length, 26, "N2 holds 26 keys");
  for (const [key, value] of N2_NAMES) {
    assert.equal(LLM_NAMES[key], value, `N2 ${key} has its fixed value`);
  }
  for (const [key, value] of N2_NAMES) {
    assert.equal(NAV_LABELS.has(value), false, `N2 ${key} is not a navigation label`);
    assert.equal(value.includes("Ursitoare"), false, `N2 ${key} holds no product name`);
  }
});

const SEARCH_CASES: readonly (readonly [string, string | null])[] = [
  ["?alias=haiku-fast&provider=x_y", "haiku-fast"],
  ["?alias=" + "a".repeat(65), null],
  ["?alias=a&alias=b", "a"],
];

test("C-2b2b3e6e N3 the first alias search value follows its rule", () => {
  for (const [search, expected] of SEARCH_CASES) {
    let got: string | null | undefined;
    assert.doesNotThrow(() => {
      got = aliasFromSearch(search);
    }, `aliasFromSearch(${search}) must answer`);
    assert.equal(got, expected, `aliasFromSearch(${search})`);
  }
});
