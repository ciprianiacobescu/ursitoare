import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { ollamaProvider } from "./ollama.ts";
import type { BuiltRequest, LlmRequest } from "./types.ts";

assert.equal(typeof ollamaProvider.build, "function");

const HO = {
  "content-type": "application/json",
  accept: "application/x-ndjson",
};

const FREE = "free-model-x";
const TINY = "tinyllama";
const QW = "qwen3:0.6b";

const SCHEMA_S = {
  type: "object",
  properties: {
    vendor: { type: "string" },
    amount: { type: "number" },
  },
  required: ["vendor"],
};

const decoder = new TextDecoder();

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

function bodyText(body: Uint8Array): string {
  return decoder.decode(body);
}

function digest(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

function built(req: LlmRequest): BuiltRequest {
  return attempt(() => ollamaProvider.build(req));
}

function requestInvalid(field: string, reason: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_REQUEST_INVALID");
    assert.deepEqual(error.details, { field, reason });
    return true;
  };
}

function rq(over: Partial<LlmRequest> = {}): LlmRequest {
  return {
    model: FREE,
    system: "S-A",
    messages: [{ role: "user", content: "U-A" }],
    maxTokens: 64,
    ...over,
  };
}

const SYSTEM_SA = { role: "system", content: "S-A" } as const;
const USER_UA = { role: "user", content: "U-A" } as const;

const OB1_BODY = {
  model: TINY,
  messages: [SYSTEM_SA, USER_UA],
  stream: true,
  options: { num_predict: 64 },
};

test("C-19f9928c OB1 builds the exact Ollama request with its headers and bytes", () => {
  const result = built(rq());
  assert.equal(result.method, "POST");
  assert.equal(result.path, "/api/chat");
  assert.deepEqual(result.headers, HO);
  assert.equal(Object.keys(result.headers).length, 2);
  assert.equal(bodyText(result.body), JSON.stringify(OB1_BODY));
  assert.equal(result.body.byteLength, 143);
});

test("C-19f9928c OB2 places temperature inside options", () => {
  const result = built(rq({ temperature: 0 }));
  const expected = {
    ...OB1_BODY,
    options: { num_predict: 64, temperature: 0 },
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 159);
});

test("C-19f9928c OB3 adds think false last for a reasoning model", () => {
  const result = built(rq({ model: QW }));
  const expected = {
    model: QW,
    messages: [SYSTEM_SA, USER_UA],
    stream: true,
    options: { num_predict: 64 },
    think: false,
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.deepEqual(Object.keys(JSON.parse(bodyText(result.body)) as object).at(-1), "think");
});

test("C-19f9928c OB4 puts format before think and matches the fake record digest", () => {
  const result = built(rq({ model: QW, temperature: 0, jsonSchema: SCHEMA_S }));
  const expected = {
    model: QW,
    messages: [SYSTEM_SA, USER_UA],
    stream: true,
    options: { num_predict: 64, temperature: 0 },
    format: SCHEMA_S,
    think: false,
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  const keys = Object.keys(JSON.parse(bodyText(result.body)) as object);
  assert.deepEqual(keys.slice(-2), ["format", "think"]);
  const substituted = bodyText(result.body)
    .replaceAll("S-A", "S-O")
    .replaceAll("U-A", "U-O");
  assert.equal(
    digest(substituted),
    "e9f09055f0c3a372217d8f10003f929bcfb282bcc1887aeadff016fa01d8427c",
  );
});

test("C-19f9928c OB5 sends format without think for a non reasoning model", () => {
  const result = built(rq({ jsonSchema: SCHEMA_S }));
  const expected = {
    ...OB1_BODY,
    format: SCHEMA_S,
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 261);
  const parsed = JSON.parse(bodyText(result.body)) as { think?: unknown };
  assert.equal(parsed.think, undefined);
});

test("C-19f9928c OB6 omits an empty system and keeps messages and options in order", () => {
  const noSystem = built(rq({ system: "" }));
  const expectedNoSystem = {
    model: TINY,
    messages: [USER_UA],
    stream: true,
    options: { num_predict: 64 },
  };
  assert.equal(bodyText(noSystem.body), JSON.stringify(expectedNoSystem));
  assert.equal(noSystem.body.byteLength, 109);

  const threeMessages = built(
    rq({
      temperature: 0.5,
      messages: [
        { role: "user", content: "U1" },
        { role: "assistant", content: "A1" },
        { role: "user", content: "U2" },
      ],
    }),
  );
  const expectedThreeMessages = {
    model: TINY,
    messages: [
      SYSTEM_SA,
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
    stream: true,
    options: { num_predict: 64, temperature: 0.5 },
  };
  assert.equal(bodyText(threeMessages.body), JSON.stringify(expectedThreeMessages));
  assert.equal(threeMessages.body.byteLength, 227);
  assert.deepEqual(Object.keys(JSON.parse(bodyText(threeMessages.body)) as object), [
    "model",
    "messages",
    "stream",
    "options",
  ]);
  assert.deepEqual(
    (JSON.parse(bodyText(threeMessages.body)) as { messages: unknown[] }).messages.slice(1),
    [
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
  );
});

test("C-19f9928c V1 to V3 refuse a bad request with its field and reason", () => {
  assert.throws(() => ollamaProvider.build(rq({ messages: [] })), requestInvalid("messages", "empty"));
  for (const maxTokens of [0, 1.5, -1]) {
    assert.throws(
      () => ollamaProvider.build(rq({ maxTokens })),
      requestInvalid("maxTokens", "bad_value"),
    );
  }
  for (const temperature of [2.5, Number.NaN, -0.1]) {
    assert.throws(
      () => ollamaProvider.build(rq({ temperature })),
      requestInvalid("temperature", "bad_value"),
    );
  }
  const boundary = built(rq({ temperature: 2 }));
  assert.equal(
    bodyText(boundary.body),
    JSON.stringify({
      ...OB1_BODY,
      options: { num_predict: 64, temperature: 2 },
    }),
  );
});

test("C-19f9928c V4 no built body carries a tool member or a credential header", () => {
  const requests: LlmRequest[] = [
    rq(),
    rq({ temperature: 0 }),
    rq({ model: QW }),
    rq({ model: QW, temperature: 0, jsonSchema: SCHEMA_S }),
    rq({ jsonSchema: SCHEMA_S }),
    rq({ system: "" }),
    rq({
      temperature: 0.5,
      messages: [
        { role: "user", content: "U1" },
        { role: "assistant", content: "A1" },
        { role: "user", content: "U2" },
      ],
    }),
  ];
  const forbiddenBody = ["tools", "tool_choice", "functions", "mcp_servers", "web_search", "file_search"];
  const forbiddenHeaders = ["authorization", "x-api-key", "x-ursitoare-placeholder", "cookie"];
  for (const request of requests) {
    const result = built(request);
    const text = bodyText(result.body);
    for (const forbidden of forbiddenBody) {
      assert.ok(!text.includes(forbidden), `body holds ${forbidden}`);
    }
    const names = Object.keys(result.headers).map((name) => name.toLowerCase());
    for (const forbidden of forbiddenHeaders) {
      assert.ok(!names.includes(forbidden), `header ${forbidden}`);
    }
    assert.ok(Object.isFrozen(result.headers), "headers are frozen");
  }
});
