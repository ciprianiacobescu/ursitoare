import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { loadTranscripts, loadTranscriptsFrom, replyOfTranscript, sanitise } from "./transcripts.ts";
import type { Transcript } from "./transcripts.ts";
import type { LlmShape } from "./index.ts";

const COMMITTED = fileURLToPath(new URL("./transcripts/", import.meta.url));

type Attempt<T> = { value: T } | { thrown: unknown };

function attempt<T>(fn: () => T): Attempt<T> {
  try {
    return { value: fn() };
  } catch (thrown) {
    return { thrown };
  }
}

function valueOf<T>(result: Attempt<T>, label: string): T {
  assert.ok("value" in result, `${label} threw`);
  return result.value;
}

function loadFrom(dir: string): Transcript[] {
  return valueOf(attempt(() => loadTranscriptsFrom(dir)), "loadTranscriptsFrom");
}

const TA_EVENTS: readonly unknown[] = [
  {
    type: "message_start",
    message: {
      id: "REDACTED",
      type: "message",
      role: "assistant",
      model: "claude-sonnet-4-5-20250929",
      content: [],
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 9, output_tokens: 1 },
    },
  },
  { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
  { type: "ping" },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Hello" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: " there" } },
  { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "!" } },
  { type: "content_block_stop", index: 0 },
  {
    type: "message_delta",
    delta: { stop_reason: "end_turn", stop_sequence: null },
    usage: { output_tokens: 3 },
  },
  { type: "message_stop" },
];

const TO_EVENTS: readonly unknown[] = [
  {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content: "Hello" },
    done: false,
  },
  {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content: " there" },
    done: false,
  },
  {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content: "!" },
    done: false,
  },
  {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content: "" },
    done: true,
    done_reason: "stop",
    total_duration: 1,
    load_duration: 1,
    prompt_eval_count: 12,
    prompt_eval_duration: 1,
    eval_count: 6,
    eval_duration: 1,
  },
];

function ta(): Transcript {
  return {
    version: 1,
    name: "anthropic_messages-hello",
    shape: "anthropic_messages",
    provenance: "documented",
    request: {
      model: "claude-sonnet-4-5",
      stream: true,
      body: {
        model: "claude-sonnet-4-5",
        max_tokens: 16,
        messages: [{ role: "user", content: "Say hello." }],
        stream: true,
      },
    },
    response: {
      status: 200,
      events: TA_EVENTS,
      usage: { input: 9, output: 3 },
      text: "Hello there!",
    },
  };
}

function to(): Transcript {
  return {
    version: 1,
    name: "ollama_chat-hello",
    shape: "ollama_chat",
    provenance: "documented",
    request: {
      model: "qwen3:0.6b",
      stream: true,
      body: {
        model: "qwen3:0.6b",
        messages: [{ role: "user", content: "Say hello." }],
        stream: true,
        options: { num_predict: 16 },
      },
    },
    response: {
      status: 200,
      events: TO_EVENTS,
      usage: { input: 12, output: 6 },
      text: "Hello there!",
    },
  };
}

interface ExpectedRow {
  name: string;
  shape: LlmShape;
  model: string;
  reportedModel: string;
  body: unknown;
  events: number;
  text: string;
  usage: { input: number; output: number } | null;
}

const ROWS: readonly ExpectedRow[] = [
  {
    name: "anthropic_messages-hello",
    shape: "anthropic_messages",
    model: "claude-sonnet-4-5",
    reportedModel: "claude-sonnet-4-5-20250929",
    body: {
      model: "claude-sonnet-4-5",
      max_tokens: 16,
      messages: [{ role: "user", content: "Say hello." }],
      stream: true,
    },
    events: 9,
    text: "Hello there!",
    usage: { input: 9, output: 3 },
  },
  {
    name: "ollama_chat-hello",
    shape: "ollama_chat",
    model: "qwen3:0.6b",
    reportedModel: "qwen3:0.6b",
    body: {
      model: "qwen3:0.6b",
      messages: [{ role: "user", content: "Say hello." }],
      stream: true,
      options: { num_predict: 16 },
    },
    events: 4,
    text: "Hello there!",
    usage: { input: 12, output: 6 },
  },
  {
    name: "openai_chat-hello",
    shape: "openai_chat",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    body: {
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Say hello." }],
      max_tokens: 16,
      stream: true,
      stream_options: { include_usage: true },
    },
    events: 7,
    text: "Hello there!",
    usage: { input: 10, output: 4 },
  },
  {
    name: "openai_chat-no-usage",
    shape: "openai_chat",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    body: {
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: "Say hello." }],
      max_tokens: 16,
      stream: true,
    },
    events: 5,
    text: "Hi!",
    usage: null,
  },
  {
    name: "openai_responses-hello",
    shape: "openai_responses",
    model: "gpt-4o-mini",
    reportedModel: "gpt-4o-mini-2024-07-18",
    body: {
      model: "gpt-4o-mini",
      input: [{ role: "user", content: "Say hello." }],
      max_output_tokens: 16,
      stream: true,
    },
    events: 11,
    text: "Hello there!",
    usage: { input: 11, output: 5 },
  },
];

interface MutableTranscript {
  version: number;
  name: string;
  shape: string;
  provenance: string;
  request: { model: string; stream: boolean; body: Record<string, unknown> };
  response: {
    status: number;
    events: unknown[];
    usage: { input: number; output: number } | null;
    text: string;
  };
}

function mutableTa(): MutableTranscript {
  return structuredClone(ta()) as unknown as MutableTranscript;
}

interface BadCase {
  file: string;
  text: string;
  member: string;
}

function badCases(): BadCase[] {
  const file = "anthropic_messages-hello.json";
  const make = (name: string, member: string, mutate: (value: MutableTranscript) => void): BadCase => {
    const value = mutableTa();
    mutate(value);
    return { file: name, text: JSON.stringify(value), member };
  };
  return [
    { file, text: "{", member: "json" },
    { file, text: "[]", member: "json" },
    make(file, "version", (value) => {
      value.version = 2;
    }),
    make(file, "name", (value) => {
      value.name = "anthropic_messages-other";
    }),
    make("hello.json", "name", (value) => {
      value.name = "hello";
    }),
    make("anthropic_messages-Bad_Name.json", "name", (value) => {
      value.name = "anthropic_messages-Bad_Name";
    }),
    make(file, "shape", (value) => {
      value.shape = "openai_chat";
    }),
    make(file, "provenance", (value) => {
      value.provenance = "made-up";
    }),
    make(file, "request.model", (value) => {
      value.request.model = "";
    }),
    make(file, "request.stream", (value) => {
      value.request.stream = false;
    }),
    make(file, "request.body", (value) => {
      value.request.body.model = "other";
    }),
    make(file, "response.status", (value) => {
      value.response.status = 429;
    }),
    make(file, "response.events", (value) => {
      value.response.events = [];
    }),
    make(file, "response.text", (value) => {
      value.response.text = "Hello there?";
    }),
    make(file, "response.usage", (value) => {
      value.response.usage = { input: 9, output: 4 };
    }),
    make(file, "response.usage", (value) => {
      value.response.usage = null;
    }),
  ];
}

test("C-1d5694c2 L1 the loader returns the five committed transcripts in order", () => {
  assert.equal(typeof loadTranscripts, "function");
  assert.equal(typeof sanitise, "function");
  assert.equal(typeof replyOfTranscript, "function");
  const loaded = valueOf(attempt(() => loadTranscripts()), "loadTranscripts");
  assert.equal(loaded.length, ROWS.length);
  for (let index = 0; index < ROWS.length; index += 1) {
    const expected = ROWS[index];
    const actual = loaded[index];
    assert.ok(expected !== undefined && actual !== undefined);
    assert.equal(actual.name, expected.name);
    assert.equal(actual.version, 1);
    assert.equal(actual.provenance, "documented");
    assert.equal(actual.shape, expected.shape);
    assert.equal(actual.request.model, expected.model);
    assert.equal(actual.request.stream, true);
    assert.deepEqual(actual.request.body, expected.body);
    assert.equal(actual.response.status, 200);
    assert.equal(actual.response.events.length, expected.events);
    assert.equal(actual.response.text, expected.text);
    assert.deepEqual(actual.response.usage, expected.usage);
    const reported = valueOf(attempt(() => replyOfTranscript(actual)), "replyOfTranscript");
    assert.equal(reported.model, expected.reportedModel);
    const text = readFileSync(join(COMMITTED, `${actual.name}.json`), "utf8");
    assert.equal(sanitise(text, []), text);
  }
});

test("C-412aa765 L2 each malformed file is refused by its member", (t) => {
  assert.equal(typeof loadTranscriptsFrom, "function");
  for (const bad of badCases()) {
    const dir = mkdtempSync(join(tmpdir(), "transcripts-l2-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    writeFileSync(join(dir, bad.file), bad.text);
    const result = attempt(() => loadTranscriptsFrom(dir));
    assert.ok("thrown" in result, `${bad.file}: expected a refusal for ${bad.member}`);
    const thrown = result.thrown;
    assert.ok(thrown instanceof RangeError, `${bad.file}: expected a RangeError`);
    assert.equal(thrown.message, `${bad.file}: ${bad.member}`);
  }
});

test("C-412aa765 L3 empty and non transcript directories load nothing", (t) => {
  assert.equal(typeof loadTranscriptsFrom, "function");
  const empty = mkdtempSync(join(tmpdir(), "transcripts-empty-"));
  t.after(() => rmSync(empty, { recursive: true, force: true }));
  assert.deepEqual(loadFrom(empty), []);
  const other = mkdtempSync(join(tmpdir(), "transcripts-other-"));
  t.after(() => rmSync(other, { recursive: true, force: true }));
  writeFileSync(join(other, "README.txt"), "not a transcript");
  assert.deepEqual(loadFrom(other), []);
});

test("C-412aa765 L3 a missing directory is refused", (t) => {
  assert.equal(typeof loadTranscriptsFrom, "function");
  const parent = mkdtempSync(join(tmpdir(), "transcripts-missing-"));
  t.after(() => rmSync(parent, { recursive: true, force: true }));
  const result = attempt(() => loadTranscriptsFrom(join(parent, "nope")));
  assert.ok("thrown" in result, "a missing directory is refused");
  const thrown = result.thrown;
  assert.ok(thrown instanceof RangeError, "the refusal is a RangeError");
  assert.equal(thrown.message, "transcripts: directory not found");
});

test("C-412aa765 L3 a recorded file loads with recorded provenance", (t) => {
  assert.equal(typeof loadTranscriptsFrom, "function");
  const dir = mkdtempSync(join(tmpdir(), "transcripts-recorded-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const value = ta();
  writeFileSync(join(dir, `${value.name}.json`), JSON.stringify({ ...value, provenance: "recorded" }));
  const loaded = loadFrom(dir);
  assert.equal(loaded.length, 1);
  assert.equal(loaded[0]?.provenance, "recorded");
});

test("C-46b88a40 Z5 sanitise leaves the committed files unchanged", () => {
  assert.equal(typeof sanitise, "function");
  assert.equal(typeof loadTranscripts, "function");
  const loaded = valueOf(attempt(() => loadTranscripts()), "loadTranscripts");
  assert.equal(loaded.length, 5);
  for (const transcript of loaded) {
    const text = readFileSync(join(COMMITTED, `${transcript.name}.json`), "utf8");
    assert.equal(sanitise(text, []), text);
  }
});

test("C-40178f58 O3 a transcript with no text event uses the request model", () => {
  assert.equal(typeof replyOfTranscript, "function");
  const base = ta();
  const noText: Transcript = {
    ...base,
    response: { ...base.response, events: [{ type: "message_stop" }], text: "", usage: null },
  };
  const reply = valueOf(attempt(() => replyOfTranscript(noText)), "replyOfTranscript");
  assert.deepEqual(reply, { text: "", model: "claude-sonnet-4-5", chunks: 1 });
});

test("C-40178f58 O3 a transcript with 1001 text events caps the deltas", () => {
  assert.equal(typeof replyOfTranscript, "function");
  const base = to();
  const events = Array.from({ length: 1001 }, () => ({
    model: "m",
    message: { role: "assistant", content: "x" },
    done: false,
  }));
  const many: Transcript = {
    ...base,
    response: { ...base.response, events, text: "x".repeat(1001) },
  };
  const reply = valueOf(attempt(() => replyOfTranscript(many)), "replyOfTranscript");
  assert.equal(reply.chunks, 1000);
  assert.equal(reply.model, "m");
  assert.equal(reply.text, "x".repeat(1001));
});
