import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import { openaiResponsesProvider } from "./openai-responses.ts";
import type { BuiltRequest, LlmRequest } from "./types.ts";

assert.equal(typeof openaiResponsesProvider.build, "function");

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
  return attempt(() => openaiResponsesProvider.build(req));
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

const USER_UA = { role: "user", content: "U-A" } as const;

const RB1_BODY = {
  model: FREE,
  instructions: "S-A",
  input: [USER_UA],
  max_output_tokens: 64,
  stream: true,
};

test("C-f5f2d0cd RB1 builds the exact Responses request with its headers and bytes", () => {
  const result = built(rq());
  assert.equal(result.method, "POST");
  assert.equal(result.path, "/v1/responses");
  assert.deepEqual(result.headers, HC);
  assert.equal(Object.keys(result.headers).length, 2);
  assert.equal(bodyText(result.body), JSON.stringify(RB1_BODY));
  assert.equal(result.body.byteLength, 124);
});

test("C-f5f2d0cd RB2 places temperature last in the body", () => {
  const result = built(rq({ temperature: 0 }));
  const expected = { ...RB1_BODY, temperature: 0 };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 140);
  assert.deepEqual(Object.keys(JSON.parse(bodyText(result.body)) as object).at(-1), "temperature");
});

test("C-f5f2d0cd RB3 adds a strict text format last for a capable model", () => {
  const result = built(rq({ model: "gpt-4o-mini", jsonSchema: SCHEMA_S }));
  const expected = {
    model: "gpt-4o-mini",
    instructions: "S-A",
    input: [USER_UA],
    max_output_tokens: 64,
    stream: true,
    text: {
      format: { type: "json_schema", name: "output", schema: SCHEMA_S, strict: true },
    },
  };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 312);
  const substituted = bodyText(result.body)
    .replaceAll("gpt-4o-mini", "gpt-r")
    .replaceAll("S-A", "S-R")
    .replaceAll("U-A", "U-R");
  assert.equal(
    digest(substituted),
    "b96bc42285458cbd6649ef98b34a280827515d0ae29b0cf60c001f1d077532dc",
  );
});

test("C-f5f2d0cd RB4 puts the schema paragraph into instructions without a text member", () => {
  const request = rq({ jsonSchema: SCHEMA_S });
  const result = built(request);
  const expected = { ...RB1_BODY, instructions: SYS_S };
  assert.equal(bodyText(result.body), JSON.stringify(expected));
  assert.equal(result.body.byteLength, 344);
  const parsed = JSON.parse(bodyText(result.body)) as { instructions?: unknown; text?: unknown };
  const anthropic = anthropicProvider.build(request);
  const anthropicSystem = (JSON.parse(bodyText(anthropic.body)) as { system: string }).system;
  assert.equal(anthropicSystem, SYS_S);
  assert.equal(parsed.instructions, anthropicSystem);
  assert.equal(parsed.text, undefined);
});

test("C-f5f2d0cd RB5 omits empty instructions and keeps the input items in order", () => {
  const noInstructions = built(rq({ system: "" }));
  const expectedNoInstructions = {
    model: FREE,
    input: [USER_UA],
    max_output_tokens: 64,
    stream: true,
  };
  assert.equal(bodyText(noInstructions.body), JSON.stringify(expectedNoInstructions));
  assert.equal(noInstructions.body.byteLength, 103);

  const paragraphOnly = built(rq({ system: "", jsonSchema: { type: "object" } }));
  const expectedParagraphOnly = {
    model: FREE,
    instructions: PARA + '{"type":"object"}',
    input: [USER_UA],
    max_output_tokens: 64,
    stream: true,
  };
  assert.equal(bodyText(paragraphOnly.body), JSON.stringify(expectedParagraphOnly));
  assert.equal(paragraphOnly.body.byteLength, 228);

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
    model: FREE,
    instructions: "S-A",
    input: [
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
    max_output_tokens: 64,
    stream: true,
    temperature: 0.5,
  };
  assert.equal(bodyText(threeMessages.body), JSON.stringify(expectedThreeMessages));
  assert.equal(threeMessages.body.byteLength, 208);
  assert.deepEqual(Object.keys(JSON.parse(bodyText(threeMessages.body)) as object).at(-1), "temperature");
  assert.deepEqual(
    (JSON.parse(bodyText(threeMessages.body)) as { input: unknown[] }).input,
    [
      { role: "user", content: "U1" },
      { role: "assistant", content: "A1" },
      { role: "user", content: "U2" },
    ],
  );
});

test("C-f5f2d0cd V1 to V3 refuse a bad request with its field and reason", () => {
  assert.throws(() => openaiResponsesProvider.build(rq({ messages: [] })), requestInvalid("messages", "empty"));
  for (const maxTokens of [0, 1.5, -1]) {
    assert.throws(
      () => openaiResponsesProvider.build(rq({ maxTokens })),
      requestInvalid("maxTokens", "bad_value"),
    );
  }
  for (const temperature of [2.5, Number.NaN, -0.1]) {
    assert.throws(
      () => openaiResponsesProvider.build(rq({ temperature })),
      requestInvalid("temperature", "bad_value"),
    );
  }
  const boundary = built(rq({ temperature: 2 }));
  assert.equal(bodyText(boundary.body), JSON.stringify({ ...RB1_BODY, temperature: 2 }));
});

test("C-f5f2d0cd V4 no built body carries a tool member or a credential header", () => {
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
