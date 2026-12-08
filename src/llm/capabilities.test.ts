import assert from "node:assert/strict";
import { test } from "node:test";

import { assertCapabilities, capabilitiesOf } from "./capabilities.ts";
import { LlmError } from "./errors.ts";
import type { LlmProviderKind } from "./providers.ts";

assert.equal(typeof capabilitiesOf, "function");
assert.equal(typeof assertCapabilities, "function");

interface Caps {
  strictSchema: boolean;
  tools: boolean;
  reasoning: boolean;
  caching: boolean;
  toolChoice: boolean;
}

function caps(
  strictSchema: boolean,
  tools: boolean,
  reasoning: boolean,
  caching: boolean,
  toolChoice: boolean,
): Caps {
  return { strictSchema, tools, reasoning, caching, toolChoice };
}

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

function thrown(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error: unknown) {
    return error;
  }
  assert.fail("the call was expected to throw");
}

function kindInvalid(error: unknown): boolean {
  assert.ok(error instanceof LlmError, "an LlmError");
  assert.equal(error.code, "LLM_REQUEST_INVALID");
  assert.deepEqual(error.details, { field: "kind", reason: "bad_value" });
  return true;
}

function missing(capability: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_CAPABILITY_MISSING");
    assert.deepEqual(error.details, { capability });
    return true;
  };
}

test("C-74ad6e65 K1 the anthropic row is answered by kind", () => {
  assert.deepEqual(attempt(() => capabilitiesOf("anthropic", "claude-x")), caps(false, true, true, true, true));
});

test("C-74ad6e65 K2 the openai chat row and its strict model prefixes", () => {
  assert.deepEqual(
    attempt(() => capabilitiesOf("openai_chat", "unknown-model")),
    caps(false, true, false, false, true),
  );
  assert.deepEqual(attempt(() => capabilitiesOf("openai_chat", "gpt-4o")), caps(false, true, false, false, true));
  assert.deepEqual(
    attempt(() => capabilitiesOf("openai_chat", "gpt-4o-mini")),
    caps(true, true, false, false, true),
  );
  assert.deepEqual(
    attempt(() => capabilitiesOf("openai_chat", "gpt-4o-mini-2024-07-18")),
    caps(true, true, false, false, true),
  );
  assert.deepEqual(
    attempt(() => capabilitiesOf("openai_chat", "gpt-4o-2024-08-06")),
    caps(true, true, false, false, true),
  );
});

test("C-74ad6e65 K3 the openai responses row and its strict model prefix", () => {
  assert.deepEqual(attempt(() => capabilitiesOf("openai_responses", "x")), caps(false, true, true, true, true));
  assert.deepEqual(
    attempt(() => capabilitiesOf("openai_responses", "gpt-4o-mini")),
    caps(true, true, true, true, true),
  );
});

test("C-74ad6e65 K4 the ollama row and the qwen3 prefix", () => {
  assert.deepEqual(attempt(() => capabilitiesOf("ollama", "tinyllama")), caps(true, false, false, false, false));
  assert.deepEqual(attempt(() => capabilitiesOf("ollama", "qwen3:8b")), caps(true, false, false, false, false));
  assert.deepEqual(attempt(() => capabilitiesOf("ollama", "qwen3:0.6b")), caps(true, true, true, false, false));
  assert.deepEqual(
    attempt(() => capabilitiesOf("ollama", "qwen3:0.6b-q4")),
    caps(true, true, true, false, false),
  );
});

test("C-74ad6e65 K5 an unknown kind is refused and each answer is a copy", () => {
  assert.ok(kindInvalid(thrown(() => capabilitiesOf("__proto__" as LlmProviderKind, "x"))));
  assert.ok(kindInvalid(thrown(() => capabilitiesOf("constructor" as LlmProviderKind, "x"))));

  const first = attempt(() => capabilitiesOf("ollama", "tinyllama"));
  first.tools = true;
  const second = attempt(() => capabilitiesOf("ollama", "tinyllama"));
  assert.deepEqual(second, caps(true, false, false, false, false));
});

test("C-74ad6e65 K6 a missing capability is refused in the fixed order", () => {
  assert.ok(
    missing("tools")(thrown(() => assertCapabilities("ollama", "tinyllama", { tools: true }))),
  );
  assert.ok(
    missing("tools")(
      thrown(() => assertCapabilities("ollama", "tinyllama", { strictSchema: true, tools: true })),
    ),
  );
  assert.ok(
    missing("strictSchema")(
      thrown(() => assertCapabilities("anthropic", "c", { strictSchema: true, tools: true })),
    ),
  );
  assert.ok(
    missing("caching")(
      thrown(() => assertCapabilities("ollama", "qwen3:0.6b", { toolChoice: true, caching: true })),
    ),
  );
});

test("C-74ad6e65 K7 a met or unset capability requirement returns", () => {
  assert.doesNotThrow(() => assertCapabilities("ollama", "qwen3:0.6b", { tools: true, reasoning: true }));
  assert.doesNotThrow(() => assertCapabilities("ollama", "tinyllama", {}));
  assert.doesNotThrow(() => assertCapabilities("ollama", "tinyllama", { tools: false }));
});
