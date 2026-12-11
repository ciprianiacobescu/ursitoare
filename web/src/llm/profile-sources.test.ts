/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";

const FEATURE_URL = new URL("../features/69-admin-profiles.tsx", import.meta.url);
const PAGE_URL = new URL("./ProfilesPage.tsx", import.meta.url);
const PANEL_URL = new URL("./ProfilePanel.tsx", import.meta.url);
const PENDING_URL = new URL("./PendingSection.tsx", import.meta.url);
const LLM_DIR = new URL("./", import.meta.url);

function read(url: URL): string {
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

const BANNED_TOKENS: readonly string[] = [
  ["local", "Storage"].join(""),
  ["session", "Storage"].join(""),
  ["con", "sole", "."].join(""),
  ["dangerously", "Set", "InnerHTML"].join(""),
  ["sty", "le="].join(""),
];

test("C-de173ea4 N3 N4 the profile sources hold the required markup and no banned token", () => {
  for (const scanner of [
    findInlineStyleUse,
    findRawColours,
    findBannedImports,
    findCssImports,
    findPaletteUtilities,
  ]) {
    assert.equal(typeof scanner, "function", "the style scanner is a function");
  }

  const feature = read(FEATURE_URL);
  for (const needle of [
    'id: "admin-profiles"',
    'path: "/admin/models/profiles"',
    'capability: "edit_profile"',
    "registerLlmMessages()",
    "<ProfilesPage />",
  ]) {
    assert.ok(feature.includes(needle), `69-admin-profiles.tsx contains ${needle}`);
  }
  assert.equal(feature.includes("navLabel"), false, "the feature file has no navLabel");

  const page = read(PAGE_URL);
  for (const needle of [
    "/admin/models",
    'LLM_NAMES["openModels"]',
    "useSession(",
    "PageHeader",
    "<Section",
    "<DataTable",
    "<Form",
    "<Field",
  ]) {
    assert.ok(page.includes(needle), `ProfilesPage.tsx contains ${needle}`);
  }

  const panel = read(PANEL_URL);
  for (const needle of ["<Form", 'LLM_NAMES["profileMoveForm"]', "reviewHref("]) {
    assert.ok(panel.includes(needle), `ProfilePanel.tsx contains ${needle}`);
  }

  const pending = read(PENDING_URL);
  for (const needle of [
    "<ConfirmDialog",
    "<DataTable",
    "aria-describedby=",
    'LLM_NAMES["confirmFor"]',
  ]) {
    assert.ok(pending.includes(needle), `PendingSection.tsx contains ${needle}`);
  }

  const tsxFiles = readdirSync(LLM_DIR)
    .map((name) => new URL(name, LLM_DIR))
    .filter((url) => url.pathname.endsWith(".tsx"));
  const sources = [...tsxFiles, FEATURE_URL];
  for (const url of sources) {
    const text = read(url);
    for (const token of BANNED_TOKENS) {
      assert.equal(text.includes(token), false, `${url.pathname} holds no ${token}`);
    }
    assert.equal(text.includes("disabled="), false, `${url.pathname} has no disabled=`);
    assert.deepEqual(findInlineStyleUse(text), [], `${url.pathname} has no inline style`);
    assert.deepEqual(findPaletteUtilities(text), [], `${url.pathname} has no palette utility`);
    assert.deepEqual(findCssImports(text), [], `${url.pathname} imports no css`);
    assert.deepEqual(findBannedImports(text), [], `${url.pathname} imports no banned package`);
    assert.deepEqual(findRawColours(text), [], `${url.pathname} has no raw colour`);
  }
});
