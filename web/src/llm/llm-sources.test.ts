/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";

const FEATURE_URL = new URL("../features/68-admin-models.tsx", import.meta.url);
const MODELS_URL = new URL("./ModelsPage.tsx", import.meta.url);
const SECTION_URL = new URL("./ProvidersSection.tsx", import.meta.url);
const PANEL_URL = new URL("./ProviderPanel.tsx", import.meta.url);
const LLM_DIR = new URL("./", import.meta.url);

function read(url: URL): string {
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

function elementWith(source: string, marker: string): string {
  const at = source.indexOf(marker);
  if (at === -1) return "";
  const start = source.lastIndexOf("<", at);
  const close = source.indexOf("/>", at);
  const end = close === -1 ? source.indexOf(">", at) : close + 2;
  return start === -1 || end === -1 ? "" : source.slice(start, end);
}

const BANNED_TOKENS: readonly string[] = [
  ["local", "Storage"].join(""),
  ["session", "Storage"].join(""),
  ["con", "sole", "."].join(""),
  ["dangerously", "Set", "InnerHTML"].join(""),
  ["sty", "le="].join(""),
];

test("C-9a4e5247 N3 the models feature file registers the page", () => {
  const feature = read(FEATURE_URL);
  for (const needle of [
    'id: "admin-models"',
    'path: "/admin/models"',
    'navLabel: "Models"',
    'capability: "edit_profile"',
    "registerLlmMessages()",
    "<ModelsPage />",
  ]) {
    assert.ok(feature.includes(needle), `68-admin-models.tsx contains ${needle}`);
  }
});

test("C-9a4e5247 N4 the page sources hold the required markup", () => {
  const models = read(MODELS_URL);
  for (const needle of [
    "/admin/models/profiles",
    'LLM_NAMES["openProfiles"]',
    "useSession(",
    "PageHeader",
  ]) {
    assert.ok(models.includes(needle), `ModelsPage.tsx contains ${needle}`);
  }

  const section = read(SECTION_URL);
  for (const needle of ["<Section", "<DataTable", "<Form", "<Field"]) {
    assert.ok(section.includes(needle), `ProvidersSection.tsx contains ${needle}`);
  }

  const panel = read(PANEL_URL);
  assert.ok(panel.includes("ref="), "ProviderPanel.tsx holds the key input ref");
  const keyInput = elementWith(panel, 'type="password"');
  assert.notEqual(keyInput, "", "ProviderPanel.tsx has the password key input");
  assert.ok(keyInput.includes('autoComplete="off"'), "the key input turns autocomplete off");
  assert.equal(keyInput.includes("value="), false, "the key input holds no value=");
});

test("C-9a4e5247 N4 no page source holds a banned token or a rule hit", () => {
  for (const url of [MODELS_URL, SECTION_URL, PANEL_URL]) {
    assert.equal(existsSync(url), true, `${url.pathname} exists`);
  }

  const llmFiles = readdirSync(LLM_DIR).map((name) => new URL(name, LLM_DIR));
  const sources: { url: URL; text: string }[] = [
    ...llmFiles.map((url) => ({ url, text: read(url) })),
    { url: FEATURE_URL, text: read(FEATURE_URL) },
  ];

  for (const { url, text } of sources) {
    for (const token of BANNED_TOKENS) {
      assert.equal(text.includes(token), false, `${url.pathname} holds no ${token}`);
    }
  }

  const tsxFiles = llmFiles.filter((url) => url.pathname.endsWith(".tsx"));
  assert.equal(tsxFiles.length >= 3, true, "the three page sources exist");
  for (const url of [...tsxFiles, FEATURE_URL]) {
    const text = read(url);
    assert.equal(text.includes("disabled="), false, `${url.pathname} has no disabled=`);
    assert.deepEqual(findInlineStyleUse(text), [], `${url.pathname} has no inline style`);
    assert.deepEqual(findPaletteUtilities(text), [], `${url.pathname} has no palette utility`);
    assert.deepEqual(findCssImports(text), [], `${url.pathname} imports no css`);
    assert.deepEqual(findBannedImports(text), [], `${url.pathname} imports no banned package`);
    assert.deepEqual(findRawColours(text), [], `${url.pathname} has no raw colour`);
  }
});
