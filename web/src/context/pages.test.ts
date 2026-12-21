/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { CONTEXT_PAGES, CONTEXT_TABLES, CONTEXT_TITLES, sourceIdFromSearch } from "./pages.ts";

const ID0 = "ctx_00000000-0000-7000-8000-000000000000";

test("C-fcfd47ec Q1 the entry and the title are fixed", () => {
  assert.deepEqual(CONTEXT_PAGES, [
    {
      id: "admin-context-sources",
      file: "72-admin-context-sources.tsx",
      path: "/admin/context-sources",
      navLabel: "Context sources",
      capability: "register_context_source",
    },
  ]);
  assert.equal(CONTEXT_TITLES.page, "Context sources · Ursitoare");
});

test("C-fcfd47ec Q2 the two tables hold their captions, columns and empty titles", () => {
  assert.equal(CONTEXT_TABLES.sources.caption, "Source list");
  assert.deepEqual(CONTEXT_TABLES.sources.columns, [
    { key: "source", header: "Source", rowHeader: true },
    { key: "title", header: "Title" },
    { key: "team", header: "Team" },
    { key: "dataClass", header: "Data class" },
    { key: "version", header: "Version" },
    { key: "state", header: "State" },
  ]);
  assert.equal(CONTEXT_TABLES.sources.emptyTitle, "No context sources");
  assert.equal(CONTEXT_TABLES.versions.caption, "Version list");
  assert.deepEqual(CONTEXT_TABLES.versions.columns, [
    { key: "version", header: "Version", rowHeader: true },
    { key: "saved", header: "Saved" },
    { key: "savedBy", header: "Saved by" },
    { key: "tokens", header: "Tokens" },
    { key: "state", header: "State" },
  ]);
  assert.equal(CONTEXT_TABLES.versions.emptyTitle, "No versions");
});

test("C-fcfd47ec Q3 the source id is the first well-formed source value", () => {
  assert.doesNotThrow(() => {
    assert.equal(sourceIdFromSearch("?source=" + ID0), ID0);
    assert.equal(sourceIdFromSearch("?other=1&source=" + ID0), ID0);
    assert.equal(sourceIdFromSearch("?source=ctx_x"), null);
    assert.equal(sourceIdFromSearch(""), null);
    assert.equal(sourceIdFromSearch("?source=CTX_00000000-0000-7000-8000-000000000000"), null);
  });
});
