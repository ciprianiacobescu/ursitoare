/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";
import { DESCRIBE_PANEL } from "./pages.ts";

for (const scanner of [
  findInlineStyleUse,
  findRawColours,
  findBannedImports,
  findCssImports,
  findPaletteUtilities,
]) {
  assert.equal(typeof scanner, "function");
}
assert.equal(typeof DESCRIBE_PANEL, "object");

const FEATURE_URL = new URL("../features/71-flow-editor.tsx", import.meta.url);
const PANEL_URL = new URL("./DescribePanel.tsx", import.meta.url);
const ASSIST_DIR = new URL("./", import.meta.url);

function read(url: URL): string {
  return existsSync(url) ? readFileSync(url, "utf8") : "";
}

const BANNED_TOKENS: readonly string[] = [
  ["local", "Storage"].join(""),
  ["session", "Storage"].join(""),
  ["con", "sole", "."].join(""),
  ["dangerously", "Set", "InnerHTML"].join(""),
  ["inner", "HTML"].join(""),
  ["sty", "le="].join(""),
];

test("C-8f9b59b0 The sources hold the registration and the rules", () => {
  assert.deepEqual(DESCRIBE_PANEL, {
    id: "describe",
    title: "Describe a flow",
    capability: "author_flow",
  });

  assert.equal(existsSync(FEATURE_URL), true);
  const feature = read(FEATURE_URL);
  const marker = feature.indexOf("export const feature");
  assert.notEqual(marker, -1);
  const registration = feature.slice(0, marker);
  for (const needle of [
    "registerEditorPanel(",
    "DESCRIBE_PANEL.id",
    "DESCRIBE_PANEL.title",
    "DESCRIBE_PANEL.capability",
    'placement: "side"',
    "<DescribePanel",
  ]) {
    assert.ok(registration.includes(needle), `71-flow-editor.tsx registers ${needle} above feature`);
  }

  assert.equal(existsSync(PANEL_URL), true);
  const panel = read(PANEL_URL);
  for (const needle of ["runRounds(", "loadVersion(", "crypto.randomUUID()", "<Form"]) {
    assert.ok(panel.includes(needle), `DescribePanel.tsx holds ${needle}`);
  }

  const tsUrls = readdirSync(ASSIST_DIR)
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".test.ts"))
    .map((name) => new URL(name, ASSIST_DIR));
  const sources: readonly URL[] = [...tsUrls, PANEL_URL, FEATURE_URL];
  for (const url of sources) {
    const text = read(url);
    for (const token of BANNED_TOKENS) {
      assert.equal(text.includes(token), false, `${url.pathname} holds no ${token}`);
    }
    if (url.pathname.endsWith(".tsx")) {
      assert.deepEqual(findInlineStyleUse(text), [], `${url.pathname} has no inline style`);
      assert.deepEqual(findRawColours(text), [], `${url.pathname} has no raw colour`);
      assert.deepEqual(findBannedImports(text), [], `${url.pathname} imports no banned package`);
      assert.deepEqual(findCssImports(text), [], `${url.pathname} imports no css`);
      assert.deepEqual(findPaletteUtilities(text), [], `${url.pathname} has no palette utility`);
    }
  }
});
