import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { defaultAdapters } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import type { LlmRequest } from "./types.ts";

assert.equal(typeof anthropicProvider.build, "function");
assert.equal(typeof defaultAdapters, "function");

const HDR = {
  "content-type": "application/json",
  accept: "text/event-stream",
  "anthropic-version": "2023-06-01",
};

const RQ: LlmRequest = {
  model: "claude-x",
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 64,
};

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';

const SCHEMA_S = {
  type: "object",
  properties: {
    vendor: { type: "string" },
    amount: { type: "number" },
  },
  required: ["vendor"],
};

const D_A = "4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06";
const D_TEMP = "3dd3c93aef596ceee6cd332ec77992a55e7af58677a1c678c3fb078e47ec7de6";
const D_SCHEMA = "b0efeb8d7fdf6f500f46acc97e906307f3aeed1f328b3b8150e00bdda76791d8";
const D_THREE = "89e42a8ddb8d4be478911540907cec902779b74d1042449769b553d1bbf5619f";

const SCHEMA_PARAGRAPH =
  "Reply with one JSON object and no other text. The object must match this JSON Schema: ";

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

function digest(body: Uint8Array): string {
  return createHash("sha256").update(body).digest("hex");
}

function requestInvalid(field: string, reason: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_REQUEST_INVALID");
    assert.deepEqual(error.details, { field, reason });
    return true;
  };
}

test("C-787a637c B1 builds the exact Anthropic request with its headers and digest", () => {
  const built = attempt(() => anthropicProvider.build(RQ));
  assert.equal(built.method, "POST");
  assert.equal(built.path, "/v1/messages");
  assert.deepEqual(built.headers, HDR);
  assert.equal(Object.keys(built.headers).length, 3);
  assert.equal(bodyText(built.body), RQ_A);
  assert.equal(built.body.byteLength, 110);
  assert.equal(digest(built.body), D_A);
});

test("C-787a637c B2 places temperature last in the body", () => {
  const built = attempt(() => anthropicProvider.build({ ...RQ, temperature: 0 }));
  assert.equal(bodyText(built.body), RQ_A.slice(0, -1) + ',"temperature":0}');
  assert.equal(digest(built.body), D_TEMP);
  assert.deepEqual(Object.keys(JSON.parse(bodyText(built.body))), [
    "model",
    "max_tokens",
    "system",
    "messages",
    "stream",
    "temperature",
  ]);
});

test("C-787a637c B3 adds the schema paragraph and schema JSON to the system", () => {
  const built = attempt(() => anthropicProvider.build({ ...RQ, jsonSchema: SCHEMA_S }));
  const parsed = JSON.parse(bodyText(built.body)) as { system: string };
  assert.equal(
    parsed.system,
    "S-A\n\n" + SCHEMA_PARAGRAPH + JSON.stringify(SCHEMA_S),
  );
  assert.equal(digest(built.body), D_SCHEMA);
});

test("C-787a637c B4 an empty system has no leading line end and a null schema adds nothing", () => {
  const withSchema = attempt(() =>
    anthropicProvider.build({ ...RQ, system: "", jsonSchema: { type: "object" } }),
  );
  const withSchemaText = bodyText(withSchema.body);
  assert.equal(
    JSON.parse(withSchemaText).system,
    SCHEMA_PARAGRAPH + '{"type":"object"}',
  );
  assert.ok(!withSchemaText.includes('"system":"\\n'));

  const withNull = attempt(() => anthropicProvider.build({ ...RQ, jsonSchema: null }));
  assert.equal(bodyText(withNull.body), RQ_A);
});

test("C-787a637c B5 keeps three messages in order with temperature last", () => {
  const built = attempt(() =>
    anthropicProvider.build({
      model: "claude-x",
      system: "S-A",
      messages: [
        { role: "user", content: "U1" },
        { role: "assistant", content: "A1" },
        { role: "user", content: "U2" },
      ],
      maxTokens: 64,
      temperature: 0.5,
    }),
  );
  assert.deepEqual(JSON.parse(bodyText(built.body)).messages, [
    { role: "user", content: "U1" },
    { role: "assistant", content: "A1" },
    { role: "user", content: "U2" },
  ]);
  assert.equal(digest(built.body), D_THREE);
});

test("C-787a637c B6 no tool member or credential header appears in any built request", () => {
  const requests = [
    RQ,
    { ...RQ, temperature: 0 },
    { ...RQ, jsonSchema: SCHEMA_S },
    { ...RQ, system: "", jsonSchema: { type: "object" } },
    {
      model: "claude-x",
      system: "S-A",
      messages: [
        { role: "user", content: "U1" },
        { role: "assistant", content: "A1" },
        { role: "user", content: "U2" },
      ],
      maxTokens: 64,
      temperature: 0.5,
    },
  ] satisfies LlmRequest[];
  const bodies: string[] = [];
  for (const request of requests) {
    const built = attempt(() => anthropicProvider.build(request));
    const text = bodyText(built.body);
    bodies.push(text);
    assert.deepEqual(Object.keys(JSON.parse(text)), [
      "model",
      "max_tokens",
      "system",
      "messages",
      "stream",
      ...(request.temperature === undefined ? [] : ["temperature"]),
    ]);
    assert.deepEqual(
      Object.keys(built.headers)
        .map((name) => name.toLowerCase())
        .sort(),
      ["accept", "anthropic-version", "content-type"],
    );
  }
  for (const text of bodies) {
    for (const forbidden of ["tools", "tool_choice", "mcp_servers", "container", "web_search"]) {
      assert.ok(!text.includes(forbidden), `body holds ${forbidden}`);
    }
  }
});

test("C-787a637c B7 an invalid request is refused with its field and reason", () => {
  assert.throws(
    () => anthropicProvider.build({ ...RQ, messages: [] }),
    requestInvalid("messages", "empty"),
  );
  for (const maxTokens of [0, 1.5, -1]) {
    assert.throws(
      () => anthropicProvider.build({ ...RQ, maxTokens }),
      requestInvalid("maxTokens", "bad_value"),
    );
  }
  for (const temperature of [1.5, Number.NaN, -0.1]) {
    assert.throws(
      () => anthropicProvider.build({ ...RQ, temperature }),
      requestInvalid("temperature", "bad_value"),
    );
  }
});

test("C-787a637c B8 the adapter table holds the Anthropic provider twice over", () => {
  const first = attempt(() => defaultAdapters());
  const second = attempt(() => defaultAdapters());
  assert.equal(first.anthropic, anthropicProvider);
  assert.equal(second.anthropic, anthropicProvider);
  assert.equal(first.anthropic?.kind, "anthropic");
  assert.notEqual(first, second);
});
