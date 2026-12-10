/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";

const LLM_DIR = new URL("./", import.meta.url);
const ALIASES_URL = new URL("./AliasesSection.tsx", import.meta.url);
const PANEL_URL = new URL("./ProviderPanel.tsx", import.meta.url);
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

test("C-2b2b3e6e N4 the alias sources hold the required kit markup", () => {
  const aliases = read(ALIASES_URL);
  for (const needle of ["<Section", "<DataTable", "<Form", "<Field"]) {
    assert.ok(aliases.includes(needle), `AliasesSection.tsx contains ${needle}`);
  }

  const panel = read(PANEL_URL);
  assert.ok(panel.includes("<ConfirmDialog"), "ProviderPanel.tsx uses ConfirmDialog");
  assert.ok(
    panel.includes('LLM_NAMES["regionApply"]'),
    "ProviderPanel.tsx names the region action",
  );

  const models = read(MODELS_URL);
  assert.ok(models.includes("<AliasesSection"), "ModelsPage.tsx renders AliasesSection");
});

test("C-2b2b3e6e N4 no alias source holds a banned token or a rule hit", () => {
  for (const url of [ALIASES_URL, PANEL_URL, MODELS_URL]) {
    assert.equal(existsSync(url), true, `${url.pathname} exists`);
  }

  const tsxFiles = readdirSync(LLM_DIR)
    .map((name) => new URL(name, LLM_DIR))
    .filter((url) => url.pathname.endsWith(".tsx"));
  const sources = [ALIASES_URL, PANEL_URL, MODELS_URL, ...tsxFiles];

  for (const url of sources) {
    const text = read(url);
    for (const token of BANNED_TOKENS) {
      assert.equal(text.includes(token), false, `${url.pathname} holds no ${token}`);
    }
    assert.equal(text.includes("disabled="), false, `${url.pathname} has no disabled=`);
    assert.deepEqual(findInlineStyleUse(text), [], `${url.pathname} has no inline style`);
    assert.deepEqual(
      findPaletteUtilities(text),
      [],
      `${url.pathname} has no palette utility`,
    );
    assert.deepEqual(findCssImports(text), [], `${url.pathname} imports no css`);
    assert.deepEqual(findBannedImports(text), [], `${url.pathname} imports no banned package`);
    assert.deepEqual(findRawColours(text), [], `${url.pathname} has no raw colour`);
  }
});
