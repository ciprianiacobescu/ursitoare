import assert from "node:assert/strict";
import { test } from "node:test";

import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent } from "./types.ts";

assert.equal(typeof anthropicProvider.events, "function");
assert.equal(typeof collectEvents, "function");

const encoder = new TextEncoder();

function bytesStream(text: string, size: number): ReadableStream<Uint8Array> {
  const bytes = encoder.encode(text);
  const length = bytes.byteLength;
  const ends: number[] = [];
  for (let end = size; end < length; end += size) ends.push(end);
  ends.push(length);
  let offset = 0;
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index >= ends.length) {
        controller.close();
        return;
      }
      const end = Math.min(ends[index] ?? length, length);
      controller.enqueue(bytes.subarray(offset, end));
      offset = end;
      index += 1;
    },
  });
}

function ev(type: string, data: unknown): string {
  return "event: " + type + "\ndata: " + JSON.stringify(data) + "\n\n";
}

const NINE =
  ev("message_start", {
    type: "message_start",
    message: {
      id: "msg_fake_1",
      type: "message",
      role: "assistant",
      content: [],
      model: "claude-x",
      stop_reason: null,
      stop_sequence: null,
      usage: { input_tokens: 11, output_tokens: 1 },
    },
  }) +
  ev("content_block_start", {
    type: "content_block_start",
    index: 0,
    content_block: { type: "text", text: "" },
  }) +
  ev("ping", { type: "ping" }) +
  ev("content_block_delta", {
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text: "hell" },
  }) +
  ev("content_block_delta", {
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text: "o wo" },
  }) +
  ev("content_block_delta", {
    type: "content_block_delta",
    index: 0,
    delta: { type: "text_delta", text: "rld" },
  }) +
  ev("content_block_stop", { type: "content_block_stop", index: 0 }) +
  ev("message_delta", {
    type: "message_delta",
    delta: { stop_reason: "end_turn", stop_sequence: null },
    usage: { output_tokens: 2 },
  }) +
  ev("message_stop", { type: "message_stop" });

const V1_EVENTS: LlmEvent[] = [
  { type: "snapshot", model: "claude-x" },
  { type: "usage", inputTokens: 11, outputTokens: 1 },
  { type: "text", delta: "hell" },
  { type: "text", delta: "o wo" },
  { type: "text", delta: "rld" },
  { type: "usage", inputTokens: null, outputTokens: 2 },
  { type: "stop", reason: "end_turn" },
];

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

async function settle<T>(promise: Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await promise;
  });
  assert.ok(value !== undefined, "the promise resolved");
  return value as T;
}

async function drain(events: AsyncIterable<LlmEvent>): Promise<LlmEvent[]> {
  const all: LlmEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

async function mapped(text: string): Promise<LlmEvent[]> {
  const iterable = attempt(() => anthropicProvider.events(bytesStream(text, 7)));
  return settle(drain(iterable));
}

test("C-2d566a1f V1 the documented stream maps to seven ordered events", async () => {
  assert.deepEqual(await mapped(NINE), V1_EVENTS);
});

test("C-2d566a1f V2 provider error events map to code and message", async () => {
  const text =
    ev("error", { type: "error", error: { type: "overloaded_error", message: "m" } }) +
    ev("error", { type: "error" });
  assert.deepEqual(await mapped(text), [
    { type: "error", code: "overloaded_error", message: "m" },
    { type: "error", code: "unknown", message: "" },
  ]);
});

test("C-2d566a1f V3 other event types and non objects are skipped", async () => {
  const text =
    ev("ping", { type: "ping" }) +
    ev("content_block_start", {
      type: "content_block_start",
      index: 0,
      content_block: { type: "text", text: "" },
    }) +
    ev("content_block_stop", { type: "content_block_stop", index: 0 }) +
    ev("message_stop", { type: "message_stop" }) +
    ev("zzz", { type: "zzz" }) +
    ev("content_block_delta", {
      type: "content_block_delta",
      index: 0,
      delta: { type: "input_json_delta", partial_json: "" },
    }) +
    "event: x\ndata: 5\n\n";
  assert.deepEqual(await mapped(text), []);
});

test("C-2d566a1f V4 a data line that is not JSON is refused", async () => {
  await assert.rejects(
    async () => {
      await drain(attempt(() => anthropicProvider.events(bytesStream("event: x\ndata: {nope\n\n", 7))));
    },
    (error: unknown): boolean => {
      assert.ok(error instanceof LlmError, "an LlmError");
      assert.equal(error.code, "LLM_STREAM_INVALID");
      assert.deepEqual(error.details, { reason: "bad_json" });
      return true;
    },
  );
});

test("C-2d566a1f V5 invalid token counts become null and no stop is inferred", async () => {
  const withCounts =
    ev("message_start", {
      type: "message_start",
      message: { model: "m", usage: { input_tokens: -1, output_tokens: 1.5 } },
    }) +
    ev("message_delta", {
      type: "message_delta",
      delta: { stop_reason: null, stop_sequence: null },
      usage: { output_tokens: "3" },
    });
  assert.deepEqual(await mapped(withCounts), [
    { type: "snapshot", model: "m" },
    { type: "usage", inputTokens: null, outputTokens: null },
    { type: "usage", inputTokens: null, outputTokens: null },
  ]);

  const withStop =
    ev("message_start", { type: "message_start" }) +
    ev("message_delta", {
      type: "message_delta",
      delta: { stop_reason: "max_tokens", stop_sequence: null },
    });
  assert.deepEqual(await mapped(withStop), [{ type: "stop", reason: "max_tokens" }]);
});

test("C-2d566a1f V6 collecting the mapped stream gives the folded result", async () => {
  const iterable = attempt(() => anthropicProvider.events(bytesStream(NINE, 7)));
  const result = await settle(collectEvents(iterable));
  assert.deepEqual(result, {
    text: "hello world",
    snapshotReported: "claude-x",
    usage: { inputTokens: 11, outputTokens: 2 },
    stopReason: "end_turn",
  });
});
