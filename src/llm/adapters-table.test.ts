import assert from "node:assert/strict";
import { test } from "node:test";

import { defaultAdapters } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { ollamaProvider } from "./ollama.ts";
import { openaiChatProvider } from "./openai-chat.ts";
import { openaiResponsesProvider } from "./openai-responses.ts";
import type { LlmProviderKind } from "./providers.ts";
import type { LlmProvider } from "./types.ts";

assert.equal(typeof defaultAdapters, "function");

const KEYS: readonly LlmProviderKind[] = ["anthropic", "ollama", "openai_chat", "openai_responses"];

const EXPECTED: Readonly<Record<LlmProviderKind, LlmProvider>> = {
  anthropic: anthropicProvider,
  ollama: ollamaProvider,
  openai_chat: openaiChatProvider,
  openai_responses: openaiResponsesProvider,
};

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

test("C-ad105f96 T1 the default adapter table holds all four kinds", () => {
  const first = attempt(() => defaultAdapters());
  const second = attempt(() => defaultAdapters());

  assert.deepEqual(Object.keys(first).sort(), [...KEYS].sort());
  for (const key of KEYS) {
    const actual = first[key];
    assert.equal(actual, EXPECTED[key], `${key} is the named provider`);
    assert.equal(actual?.kind, key, `${key} is keyed by its kind`);
  }
  assert.notEqual(first, second, "each call gives a new table");
});

test("C-ad105f96 T2 the index exports the new and existing names", async () => {
  const mod = (await import("./index.ts")) as unknown as Record<string, unknown>;

  for (const name of ["parseNdjson", "capabilitiesOf", "assertCapabilities"]) {
    assert.equal(typeof mod[name], "function", `${name} is exported`);
  }

  for (const [name, expected] of Object.entries({
    ollamaProvider,
    openaiChatProvider,
    openaiResponsesProvider,
  })) {
    const exported = mod[name];
    assert.equal(exported, expected, `${name} is exported`);
    const provider = exported as LlmProvider | undefined;
    assert.equal(typeof provider?.build, "function", `${name}.build is a function`);
    assert.equal(typeof provider?.events, "function", `${name}.events is a function`);
  }

  for (const name of [
    "collectEvents",
    "parseSse",
    "invokeLlmRequest",
    "prepareCall",
    "sendCall",
    "callProvider",
    "defaultAdapters",
  ]) {
    assert.equal(typeof mod[name], "function", `${name} is still exported`);
  }
  assert.equal(mod["anthropicProvider"], anthropicProvider, "anthropicProvider is still exported");
});
