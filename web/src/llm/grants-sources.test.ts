/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";

const LLM_DIR = new URL("./", import.meta.url);
const SECTION_URL = new URL("./GrantsSection.tsx", import.meta.url);
const MODELS_URL = new URL("./ModelsPage.tsx", import.meta.url);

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

test("C-a615a4bc N3 the grant sources hold the required markup and no banned token", () => {
  for (const scanner of [
    findInlineStyleUse,
    findRawColours,
    findBannedImports,
    findCssImports,
    findPaletteUtilities,
  ]) {
    assert.equal(typeof scanner, "function", "the style scanner is a function");
  }

  const section = read(SECTION_URL);
  for (const needle of [
    "canManageGrants(",
    "useSession(",
    "<Section",
    "<DataTable",
    "<Form",
    "<Field",
    "aria-describedby=",
    'LLM_NAMES["grantNote"]',
    "/admin/policies",
  ]) {
    assert.ok(section.includes(needle), `GrantsSection.tsx contains ${needle}`);
  }

  const models = read(MODELS_URL);
  assert.ok(models.includes("<GrantsSection"), "ModelsPage.tsx renders GrantsSection");

  const tsxFiles = readdirSync(LLM_DIR)
    .map((name) => new URL(name, LLM_DIR))
    .filter((url) => url.pathname.endsWith(".tsx"));
  assert.equal(tsxFiles.length >= 4, true, "the page sources exist");

  for (const url of [SECTION_URL, MODELS_URL, ...tsxFiles]) {
    assert.equal(existsSync(url), true, `${url.pathname} exists`);
  }

  for (const url of tsxFiles) {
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
