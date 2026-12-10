/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  keyAction,
  keyBody,
  keyDetail,
  keyText,
  providerRows,
  rotateBody,
  type KeyDraft,
  type ProviderView,
} from "./providers.ts";

assert.equal(typeof keyBody, "function");
assert.equal(typeof rotateBody, "function");
assert.equal(typeof keyAction, "function");
assert.equal(typeof keyText, "function");
assert.equal(typeof keyDetail, "function");
assert.equal(typeof providerRows, "function");

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

function draft(value: string, headerName = ""): KeyDraft {
  return { value, headerName };
}

const MVAL = "Enter the key: 1 to 4096 printable ASCII characters, no spaces.";
const HDR = "Enter a header name of 1 to 64 letters, digits and hyphens.";
const RESERVED = "That header name is reserved.";
const KEY_TEST = "s" + "k-" + "test-" + "123";
const KEY_NEW = "s" + "k-" + "new";

test("C-fca2f8ef K1 key bodies follow the kind and the typed header", () => {
  assert.deepEqual(call(() => keyBody("anthropic", draft(KEY_TEST))), {
    ok: true,
    body: { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: KEY_TEST },
  }, "anthropic gets the fixed header");
  assert.deepEqual(call(() => keyBody("openai_chat", draft(KEY_TEST))), {
    ok: true,
    body: { authScheme: "BEARER_TOKEN", value: KEY_TEST },
  }, "openai_chat gets a bearer token with no header");
  assert.deepEqual(call(() => keyBody("ollama", draft("k"))), {
    ok: true,
    body: { authScheme: "BEARER_TOKEN", value: "k" },
  }, "ollama gets a bearer token with no header");
  assert.deepEqual(call(() => keyBody("openai_chat", draft("k", " api-key "))), {
    ok: true,
    body: { authScheme: "API_KEY_HEADER", headerName: "api-key", value: "k" },
  }, "a typed header wins over the kind and is trimmed");
});

test("C-fca2f8ef K2 the header name is checked before the value", () => {
  const BAD_VALUES: readonly (readonly [string, string])[] = [
    ["a space in the value", "a b"],
    ["an empty value", ""],
    ["4097 characters", "x".repeat(4097)],
  ];
  for (const [label, value] of BAD_VALUES) {
    assert.deepEqual(
      call(() => keyBody("anthropic", draft(value))),
      { ok: false, field: "value", message: MVAL },
      label,
    );
  }
  assert.deepEqual(
    call(() => keyBody("anthropic", draft("k", "Authorization"))),
    { ok: false, field: "headerName", message: RESERVED },
    "a reserved header is refused whatever its case",
  );
  assert.deepEqual(
    call(() => keyBody("anthropic", draft("k", "bad header"))),
    { ok: false, field: "headerName", message: HDR },
    "a malformed header is refused",
  );
  assert.deepEqual(
    call(() => keyBody("anthropic", draft("a b", "bad header"))),
    { ok: false, field: "headerName", message: HDR },
    "the header is named before the value when both are bad",
  );
  const MAX = "x".repeat(4096);
  assert.deepEqual(call(() => keyBody("anthropic", draft(MAX))), {
    ok: true,
    body: { authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: MAX },
  }, "4096 characters are accepted");
});

test("C-fca2f8ef K3 a rotation sends only the value", () => {
  assert.deepEqual(call(() => rotateBody({ value: KEY_NEW, headerName: "ignored" })), {
    ok: true,
    body: { value: KEY_NEW },
  }, "the typed header is never sent on a rotation");
  assert.deepEqual(call(() => rotateBody(draft("a b"))), {
    ok: false,
    field: "value",
    message: MVAL,
  }, "a spaced value is refused");
});

const VIEW1: ProviderView = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  basePath: null,
  local: false,
  region: "us",
  state: "active",
  noKeyNeeded: false,
  credential: null,
};

const VIEW2: ProviderView = {
  id: "router",
  kind: "openai_chat",
  origin: "https://openrouter.ai",
  basePath: "/api/v1",
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  credential: { id: "cred_1", authScheme: "BEARER_TOKEN", headerName: null, keyVersion: 2 },
};

const VIEW3: ProviderView = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  basePath: null,
  local: true,
  region: "local",
  state: "active",
  noKeyNeeded: true,
  credential: {
    id: "cred_2",
    authScheme: "API_KEY_HEADER",
    headerName: "x-ursitoare-placeholder",
    keyVersion: 1,
  },
};

test("C-fca2f8ef K4 the key action, texts and rows follow the credential", () => {
  assert.deepEqual(
    [VIEW1, VIEW2, VIEW3].map((view) => call(() => keyAction(view))),
    ["store", "rotate", "none"],
    "a provider without a credential stores, one with a credential rotates, one needing no key does neither",
  );
  assert.deepEqual(
    [VIEW1, VIEW2, VIEW3].map((view) => call(() => keyText(view))),
    ["No key stored.", "A key is stored (version 2).", "No key needed."],
  );
  assert.deepEqual(
    [VIEW1, VIEW2, VIEW3].map((view) => call(() => keyDetail(view))),
    [null, "Bearer token", null],
  );
  assert.equal(
    call(() => keyDetail({
      ...VIEW2,
      credential: {
        id: "cred_1",
        authScheme: "API_KEY_HEADER",
        headerName: "x-api-key",
        keyVersion: 2,
      },
    })),
    "Header name: x-api-key",
    "an API key shows its header name and never its value",
  );
  assert.deepEqual(call(() => providerRows([VIEW1, VIEW2, VIEW3])), [
    {
      id: "claude",
      kind: "anthropic",
      origin: "https://api.anthropic.com",
      region: "us",
      state: "active",
      key: "No key stored.",
    },
    {
      id: "router",
      kind: "openai_chat",
      origin: "https://openrouter.ai/api/v1",
      region: "eu",
      state: "active",
      key: "A key is stored (version 2).",
    },
    {
      id: "ollama_local",
      kind: "ollama",
      origin: "http://ollama:11434",
      region: "local",
      state: "active",
      key: "No key needed.",
    },
  ]);
});
