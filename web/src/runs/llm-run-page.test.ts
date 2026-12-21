/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { findInlineStyleUse } from "../kit/contrast.ts";
import { findCssImports } from "../ui/rules.ts";

const RUN_PAGE_URL = new URL("./RunPage.tsx", import.meta.url);
const LLM_CALLS_URL = new URL("./llm-calls.ts", import.meta.url);
const FEATURES_URL = new URL("../features/", import.meta.url);

const readSource = (url: URL): string => {
  assert.ok(existsSync(url), `${url.pathname} must exist`);
  return existsSync(url) ? readFileSync(url, "utf8") : "";
};

const IMPORT_ALLOWLIST = [
  "./step-renderers.ts",
  "./types.ts",
  "../admin/shared.ts",
  "../api/client.ts",
  "../kit/data/page-fetcher.ts",
  "../ui/tones.ts",
];

const FEATURE_FILES = [
  "10-home.tsx",
  "15-sign-in.tsx",
  "60-admin-users.tsx",
  "61-admin-roles-teams.tsx",
  "62-admin-group-mappings.tsx",
  "63-admin-audit.tsx",
  "64-admin-tool-servers.tsx",
  "65-admin-grants.tsx",
  "66-admin-policies.tsx",
  "67-admin-tool-register.tsx",
  "68-admin-models.tsx",
  "69-admin-profiles.tsx",
  "70-flows.tsx",
  "71-flow-editor.tsx",
  "72-admin-context-sources.tsx",
  "75-flow-graph.tsx",
  "80-runs.tsx",
  "81-run.tsx",
];

test("C-6fd6c518: A mocked run page shows the calls, and a failed read is confined", () => {
  assert.equal(typeof findInlineStyleUse, "function");
  assert.equal(typeof findCssImports, "function");

  const page = readSource(RUN_PAGE_URL);
  assert.ok(page.includes('aria-label="LLM calls"'), "the calls list is named LLM calls");
  assert.ok(page.includes("llmCallsSection("), "the calls section comes from llmCallsSection");
  assert.ok(page.includes("Try again"), "a failed calls read offers Try again");
  assert.deepEqual(findInlineStyleUse(page), [], "the run page has no inline style");
  assert.equal(page.includes("dangerouslySetInnerHTML"), false, "the run page injects no HTML");

  assert.deepEqual(findCssImports(page), [], "the run page imports no stylesheet");

  const calls = readSource(LLM_CALLS_URL);
  const imported = [...calls.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)].map(
    (match) => match[1] ?? "",
  );
  assert.ok(imported.length > 0, "llm-calls.ts has imports to check");
  assert.deepEqual(
    imported.filter((specifier) => !IMPORT_ALLOWLIST.includes(specifier)),
    [],
    "llm-calls.ts imports only the allowed modules",
  );

  const files = readdirSync(FEATURES_URL);
  assert.deepEqual(
    files.filter((name) => name.endsWith(".tsx")).sort(),
    [...FEATURE_FILES].sort(),
    "the feature files are the 17 of before and 72-admin-context-sources.tsx",
  );
  assert.ok(files.includes("index.ts"), "the feature registry stays");
  assert.deepEqual(files.filter((name) => name.endsWith(".css")), [], "no feature stylesheet");
});
