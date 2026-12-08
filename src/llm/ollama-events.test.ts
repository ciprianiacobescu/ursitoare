import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { ollamaProvider } from "./ollama.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent, LlmResult } from "./types.ts";

assert.equal(typeof ollamaProvider.events, "function");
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

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

async function drain(events: AsyncIterable<LlmEvent>): Promise<LlmEvent[]> {
  const all: LlmEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
}

async function rejection(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error: unknown) {
    return error;
  }
  assert.fail("the call was expected to reject");
}

function mapped(text: string): Promise<LlmEvent[]> {
  return drain(attempt(() => ollamaProvider.events(bytesStream(text, 7))));
}

function collected(text: string): Promise<LlmResult> {
  return collectEvents(attempt(() => ollamaProvider.events(bytesStream(text, 7))));
}

function ol(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ model: "qwen3:0.6b", created_at: "2026-01-01T00:00:00Z", ...extra }) + "\n";
}

function streamError(reason: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_STREAM_INVALID");
    assert.deepEqual(error.details, { reason });
    return true;
  };
}

function errorEvent(marker?: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_STREAM_INVALID");
    assert.deepEqual(error.details, { reason: "error_event" });
    if (marker !== undefined) {
      assert.ok(!error.message.includes(marker), "marker in message");
      assert.ok(!JSON.stringify(error.details).includes(marker), "marker in details");
    }
    return true;
  };
}

test("C-f9ae4427 OV1 maps the documented lines to snapshot, text, usage and stop", async () => {
  const text =
    ol({ message: { role: "assistant", content: "hell" }, done: false }) +
    ol({ message: { role: "assistant", content: "o wo" }, done: false }) +
    ol({ message: { role: "assistant", content: "rld" }, done: false }) +
    ol({
      message: { role: "assistant", content: "" },
      done: true,
      done_reason: "stop",
      total_duration: 1,
      prompt_eval_count: 11,
      eval_count: 2,
    });
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "qwen3:0.6b" },
    { type: "text", delta: "hell" },
    { type: "text", delta: "o wo" },
    { type: "text", delta: "rld" },
    { type: "usage", inputTokens: 11, outputTokens: 2 },
    { type: "stop", reason: "stop" },
  ]);
  assert.deepEqual(await collected(text), {
    text: "hello world",
    snapshotReported: "qwen3:0.6b",
    usage: { inputTokens: 11, outputTokens: 2 },
    stopReason: "stop",
  });
});

test("C-f9ae4427 OV2 reads a length stop and its token counts", async () => {
  const text =
    ol({ message: { content: "t" }, done: false }) +
    ol({
      message: { content: "" },
      done: true,
      done_reason: "length",
      prompt_eval_count: 11,
      eval_count: 18,
    });
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "qwen3:0.6b" },
    { type: "text", delta: "t" },
    { type: "usage", inputTokens: 11, outputTokens: 18 },
    { type: "stop", reason: "length" },
  ]);
  const result = await collected(text);
  assert.deepEqual(result.usage, { inputTokens: 11, outputTokens: 18 });
  assert.equal(result.stopReason, "length");
});

test("C-f9ae4427 OV3 an error line maps to an error event and collect hides the marker", async () => {
  const text = '{"error":"model not found SECRET-PROMPT"}\n';
  assert.deepEqual(await mapped(text), [
    { type: "error", code: "unknown", message: "model not found SECRET-PROMPT" },
  ]);
  await assert.rejects(() => collected(text), errorEvent("SECRET-PROMPT"));
});

test("C-f9ae4427 OV4 invalid counts are null, non objects are skipped and a last line needs no end", async () => {
  const valid =
    ol({ message: { content: "a" }, done: false }) +
    ol({ message: { content: "" }, done: true });
  assert.deepEqual(await mapped(valid), [
    { type: "snapshot", model: "qwen3:0.6b" },
    { type: "text", delta: "a" },
    { type: "usage", inputTokens: null, outputTokens: null },
    { type: "stop", reason: "stop" },
  ]);

  const invalid =
    ol({ message: { content: "a" }, done: false }) +
    "5\n[1]\n" +
    ol({
      message: { content: "" },
      done: true,
      prompt_eval_count: -1,
      eval_count: 1.5,
    });
  assert.deepEqual(await mapped(invalid), [
    { type: "snapshot", model: "qwen3:0.6b" },
    { type: "text", delta: "a" },
    { type: "usage", inputTokens: null, outputTokens: null },
    { type: "stop", reason: "stop" },
  ]);
  assert.equal((await collected(valid)).usage, null);
  assert.equal((await collected(invalid)).usage, null);
});

test("C-f9ae4427 OV5 no stop, bad JSON and no event after the done line", async () => {
  const noStop = await rejection(() => collected(ol({ message: { content: "a" }, done: false })));
  assert.ok(streamError("no_stop")(noStop));

  const badJson = await rejection(() => mapped(ol({ message: { content: "a" }, done: false }) + "{nope\n"));
  assert.ok(streamError("bad_json")(badJson));

  const text =
    ol({ done: true, done_reason: "stop", prompt_eval_count: 1, eval_count: 1 }) +
    ol({ message: { content: "LATE" }, done: false });
  const events = await mapped(text);
  assert.deepEqual(events, [
    { type: "snapshot", model: "qwen3:0.6b" },
    { type: "usage", inputTokens: 1, outputTokens: 1 },
    { type: "stop", reason: "stop" },
  ]);
  assert.ok(!events.some((event) => event.type === "text" && event.delta.includes("LATE")));
});
