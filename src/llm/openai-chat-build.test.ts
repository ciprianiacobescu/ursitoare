import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import { openaiChatProvider } from "./openai-chat.ts";
import type { BuiltRequest, LlmRequest } from "./types.ts";

assert.equal(typeof openaiChatProvider.build, "function");

const HC = {
  "content-type": "application/json",
  accept: "text/event-stream",
};

const FREE = "free-model-x";

const SCHEMA_S = {
  type: "object",
  properties: {
    vendor: { type: "string" },
    amount: { type: "number" },
  },
  required: ["vendor"],
};

const PARA = "Reply with one JSON object and no other text. The object must match this JSON Schema: ";
const SYS_S = "S-A\n\n" + PARA + JSON.stringify(SCHEMA_S);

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
  return attempt(() => openaiChatProvider.build(req));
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

const CB1_BODY = {
  model: FREE,
  messages: [SYSTEM_SA, USER_UA],
  max_tokens: 64,
  stream: true,
  stream_options: { include_usage: true },
};

test("C-6a9f7cf2 CB1 builds the exact Chat request with its headers and bytes", () => {
  const result = built(rq());
  assert.equal(result.method, "POST");
  assert.equal(result.path, "/v1/chat/completions");
  assert.deepEqual(result.headers, HC);
  assert.equal(Object.keys(result.headers).length, 2);
  assert.equal(bodyText(result.body), JSON.stringify(CB1_BODY));
  assert.equal(result.body.byteLength, 173);
});

test("C-6a9f7cf2 CB2 places temperature last in the body", () => {
  const result = built(rq({ temperature: 0 }));
  const expected = { ...CB1_BODY, temperature: 0 };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 189);
  assert.deepEqual(Object.keys(JSON.parse(bodyText(result.body)) as object).at(-1), "temperature");
});

test("C-6a9f7cf2 CB3 adds a strict response format last for a capable model", () => {
  const result = built(rq({ model: "gpt-4o-mini", jsonSchema: SCHEMA_S }));
  const expected = {
    model: "gpt-4o-mini",
    messages: [SYSTEM_SA, USER_UA],
    max_tokens: 64,
    stream: true,
    stream_options: { include_usage: true },
    response_format: {
      type: "json_schema",
      json_schema: { name: "output", schema: SCHEMA_S, strict: true },
    },
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 377);
  const substituted = bodyText(result.body)
    .replaceAll("gpt-4o-mini", "gpt-x")
    .replaceAll("S-A", "S-C")
    .replaceAll("U-A", "U-C");
  assert.equal(
    digest(substituted),
    "3f16f68b3ab7166c0311a6b338463225079bb845e2a0fe9d37e8925b984f0d5a",
  );
});

test("C-6a9f7cf2 CB4 puts the schema paragraph into the system for a model without strict schema", () => {
  const request = rq({ jsonSchema: SCHEMA_S });
  const result = built(request);
  const expected = {
    ...CB1_BODY,
    messages: [{ role: "system", content: SYS_S }, USER_UA],
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 393);
  const parsed = JSON.parse(bodyText(result.body)) as { system?: unknown; messages: { content: string }[] };
  const anthropic = anthropicProvider.build(request);
  const anthropicSystem = (JSON.parse(bodyText(anthropic.body)) as { system: string }).system;
  assert.equal(anthropicSystem, SYS_S);
  assert.equal(parsed.messages[0]?.content, anthropicSystem);
  assert.equal(parsed.system, undefined);
});

test("C-6a9f7cf2 CB5 omits an empty system message and keeps a lone paragraph when a schema is set", () => {
  const noSystem = built(rq({ system: "" }));
  const expectedNoSystem = {
    model: FREE,
    messages: [USER_UA],
    max_tokens: 64,
    stream: true,
    stream_options: { include_usage: true },
  };
  assert.equal(bodyText(noSystem.body), JSON.stringify(expectedNoSystem));
  assert.equal(noSystem.body.byteLength, 139);

  const paragraphOnly = built(rq({ system: "", jsonSchema: { type: "object" } }));
  const expectedParagraphOnly = {
    model: FREE,
    messages: [{ role: "system", content: PARA + '{"type":"object"}' }, USER_UA],
    max_tokens: 64,
    stream: true,
    stream_options: { include_usage: true },
  };
  assert.equal(bodyText(paragraphOnly.body), JSON.stringify(expectedParagraphOnly));
  assert.equal(paragraphOnly.body.byteLength, 277);
});

test("C-6a9f7cf2 CB6 keeps temperature before the response format and the messages in order", () => {
  const withSchema = built(rq({ model: "gpt-4o-mini", temperature: 0.5, jsonSchema: SCHEMA_S }));
  const keys = Object.keys(JSON.parse(bodyText(withSchema.body)) as object);
  assert.deepEqual(keys.slice(-3), ["stream_options", "temperature", "response_format"]);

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
  const expected = {
    model: FREE,
    messages: [
      SYSTEM_SA,
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
    max_tokens: 64,
    stream: true,
    stream_options: { include_usage: true },
    temperature: 0.5,
  };
  assert.equal(bodyText(threeMessages.body), JSON.stringify(expected));
  assert.equal(threeMessages.body.byteLength, 257);
  assert.deepEqual(
    (JSON.parse(bodyText(threeMessages.body)) as { messages: unknown[] }).messages.slice(1),
    [
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
  );
});

test("C-6a9f7cf2 V1 to V3 refuse a bad request with its field and reason", () => {
  assert.throws(() => openaiChatProvider.build(rq({ messages: [] })), requestInvalid("messages", "empty"));
  for (const maxTokens of [0, 1.5, -1]) {
    assert.throws(
      () => openaiChatProvider.build(rq({ maxTokens })),
      requestInvalid("maxTokens", "bad_value"),
    );
  }
  for (const temperature of [2.5, Number.NaN, -0.1]) {
    assert.throws(
      () => openaiChatProvider.build(rq({ temperature })),
      requestInvalid("temperature", "bad_value"),
    );
  }
  const boundary = built(rq({ temperature: 2 }));
  assert.equal(bodyText(boundary.body), JSON.stringify({ ...CB1_BODY, temperature: 2 }));
});

test("C-6a9f7cf2 V4 no built body carries a tool member or a credential header", () => {
  const requests: LlmRequest[] = [
    rq(),
    rq({ temperature: 0 }),
    rq({ model: "gpt-4o-mini", jsonSchema: SCHEMA_S }),
    rq({ jsonSchema: SCHEMA_S }),
    rq({ system: "" }),
    rq({ system: "", jsonSchema: { type: "object" } }),
    rq({ model: "gpt-4o-mini", temperature: 0.5, jsonSchema: SCHEMA_S }),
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
