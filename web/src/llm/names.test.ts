/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_NAMES } from "./messages.ts";

assert.equal(typeof LLM_NAMES, "object");

const N1: readonly (readonly [string, string])[] = [
  ["heading", "Models"],
  ["providersHeading", "Providers"],
  ["registerForm", "Register provider"],
  ["providerId", "Provider id"],
  ["kind", "Kind"],
  ["origin", "Origin"],
  ["basePath", "Base path"],
  [
    "basePathHint",
    "Optional. Some providers serve under a path, for example /api for OpenRouter, /openai for Groq or /zen for OpenCode Zen.",
  ],
  ["region", "Region"],
  ["local", "Local origin (http or a private address)"],
  ["noKey", "No key needed (local Ollama)"],
  ["chooseKind", "Choose a kind"],
  ["registered", "Provider registered. Open it to store its key."],
  ["providerPanel", "Provider {id}"],
  ["keyForm", "Provider key"],
  ["apiKey", "API key"],
  ["headerName", "Header name"],
  [
    "headerNameHint",
    "Leave empty for the usual header: x-api-key for Anthropic, a bearer token for the others.",
  ],
  ["storeKey", "Store key"],
  ["rotateKey", "Rotate key"],
  ["keyStored", "A key is stored (version {n})."],
  ["noKeyStored", "No key stored."],
  ["noKeyNeeded", "No key needed."],
  ["keyDone", "Key stored."],
  ["keyRotated", "Key rotated."],
  ["providerMissing", "No provider has that id."],
  ["openProfiles", "Open profiles"],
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

test("C-9a4e5247 the names are fixed and no value is a navigation label", () => {
  assert.equal(N1.length, 27, "N1 holds 27 keys");
  for (const [key, value] of N1) {
    assert.equal(LLM_NAMES[key], value, `N1 ${key} has its fixed value`);
  }

  for (const [key, value] of Object.entries(LLM_NAMES)) {
    if (key !== "heading") {
      assert.equal(NAV_LABELS.has(value), false, `N2 ${key} is not a navigation label`);
    }
    assert.equal(value.includes("Ursitoare"), false, `N2 ${key} holds no product name`);
  }
});
