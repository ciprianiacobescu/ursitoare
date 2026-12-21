/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse, findRawColours } from "../kit/contrast.ts";
import { findBannedImports, findCssImports, findPaletteUtilities } from "../ui/rules.ts";

const read = (relative: string): string => {
  const url = new URL(relative, import.meta.url);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};

const FEATURE = read("../features/72-admin-context-sources.tsx");
const PAGE = read("./ContextSourcesPage.tsx");
const SECTION = read("./SourcesSection.tsx");
const PANEL = read("./SourcePanel.tsx");

const holdsAll = (source: string, tokens: readonly string[]): string[] =>
  tokens.filter((token) => !source.includes(token));

test("C-98dea1f4 N3 the feature file registers the entry, the messages and the page", () => {
  assert.deepEqual(
    holdsAll(FEATURE, [
      'id: "admin-context-sources"',
      'path: "/admin/context-sources"',
      'navLabel: "Context sources"',
      'capability: "register_context_source"',
      "registerContextMessages()",
      "<ContextSourcesPage />",
    ]),
    [],
  );
});

test("C-98dea1f4 N4 each page source holds its kit parts and none holds a banned token", () => {
  assert.deepEqual(
    holdsAll(PAGE, ["PageHeader", "sourceIdFromSearch(", "document.title"]),
    [],
    "ContextSourcesPage.tsx",
  );
  assert.deepEqual(
    holdsAll(SECTION, [
      "<Section",
      "<DataTable",
      "<Form",
      "<Field",
      "useMyTeams(",
      "ownerTeamSuggestions(",
      "<datalist",
      "checkRegisterForm(",
      "crypto.randomUUID()",
    ]),
    [],
    "SourcesSection.tsx",
  );
  assert.deepEqual(
    holdsAll(PANEL, [
      "<Section",
      "<DataTable",
      "<Form",
      "<Field",
      "<ConfirmDialog",
      "<pre",
      "checkVersionText(",
      "retireDialogText(",
      "crypto.randomUUID()",
    ]),
    [],
    "SourcePanel.tsx",
  );
  for (const [name, source] of [
    ["ContextSourcesPage.tsx", PAGE],
    ["SourcesSection.tsx", SECTION],
    ["SourcePanel.tsx", PANEL],
  ] as const) {
    assert.ok(source.length > 0, `${name} exists`);
    assert.equal(/(^|[^-\w])disabled=/.test(source), false, `${name} bare disabled=`);
    for (const banned of [
      "dangerouslySetInnerHTML",
      "innerHTML",
      "style=",
      "localStorage",
      "sessionStorage",
      "console.",
    ]) {
      assert.equal(source.includes(banned), false, `${name} holds ${banned}`);
    }
    assert.deepEqual(findInlineStyleUse(source), [], name);
    assert.deepEqual(findPaletteUtilities(source), [], name);
    assert.deepEqual(findCssImports(source), [], name);
    assert.deepEqual(findBannedImports(source), [], name);
    assert.deepEqual(findRawColours(source), [], name);
  }
});
