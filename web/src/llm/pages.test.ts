/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_PAGES, LLM_TABLES, LLM_TITLES, modelsAccess, providerIdFromSearch } from "./pages.ts";

test("C-ccd3b37c Q1 the Models entry and title are fixed", () => {
  assert.equal(LLM_PAGES.filter((page) => page.id === "admin-models").length, 1);
  const entry = LLM_PAGES.find((page) => page.id === "admin-models");
  assert.deepEqual(entry, {
    id: "admin-models",
    file: "68-admin-models.tsx",
    path: "/admin/models",
    navLabel: "Models",
    capability: "edit_profile",
  });
  assert.equal(LLM_TITLES.models, "Models · Ursitoare");
});

test("C-ccd3b37c Q2 the providers table holds its caption, columns and empty title", () => {
  const table = LLM_TABLES.providers;
  assert.ok(table !== undefined, "LLM_TABLES.providers must exist");
  assert.equal(table.caption, "Provider list");
  assert.deepEqual(table.columns, [
    { key: "provider", header: "Provider", rowHeader: true },
    { key: "kind", header: "Kind" },
    { key: "origin", header: "Origin" },
    { key: "region", header: "Region" },
    { key: "state", header: "State" },
    { key: "key", header: "Key" },
  ]);
  assert.equal(table.emptyTitle, "No providers");
});

const ACCESS_CASES: readonly {
  readonly capabilities: readonly string[];
  readonly expected: { readProviders: boolean; manageProviders: boolean; editModels: boolean };
}[] = [
  {
    capabilities: ["read_registry", "manage_credentials", "edit_profile"],
    expected: { readProviders: true, manageProviders: true, editModels: true },
  },
  {
    capabilities: ["read_registry", "edit_profile"],
    expected: { readProviders: true, manageProviders: false, editModels: true },
  },
  {
    capabilities: ["read_registry"],
    expected: { readProviders: true, manageProviders: false, editModels: false },
  },
  {
    capabilities: [],
    expected: { readProviders: false, manageProviders: false, editModels: false },
  },
  {
    capabilities: ["manage_credentials"],
    expected: { readProviders: false, manageProviders: true, editModels: false },
  },
];

test("C-ccd3b37c Q3 each access member comes from its own capability", () => {
  for (const { capabilities, expected } of ACCESS_CASES) {
    let got: ReturnType<typeof modelsAccess> | undefined;
    assert.doesNotThrow(() => {
      got = modelsAccess(new Set(capabilities));
    }, `modelsAccess(${capabilities.join(", ")}) must answer`);
    assert.deepEqual(got, expected);
  }
});

const SEARCH_CASES: readonly (readonly [string, string | null])[] = [
  ["?provider=claude", "claude"],
  ["?provider=Bad", null],
  ["", null],
  ["?alias=haiku-fast&provider=x_y", "x_y"],
  ["?provider=claude&provider=router", "claude"],
  ["?provider=Bad&provider=claude", null],
  ["?provider=" + "a".repeat(32), "a".repeat(32)],
  ["?provider=" + "a".repeat(33), null],
];

test("C-ccd3b37c Q4 the first provider value follows the id rule", () => {
  for (const [search, expected] of SEARCH_CASES) {
    let got: string | null | undefined;
    assert.doesNotThrow(() => {
      got = providerIdFromSearch(search);
    }, `providerIdFromSearch(${search}) must answer`);
    assert.equal(got, expected);
  }
});
