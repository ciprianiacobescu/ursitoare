import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { openaiResponsesProvider } from "./openai-responses.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent, LlmResult } from "./types.ts";

assert.equal(typeof openaiResponsesProvider.events, "function");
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
  return drain(attempt(() => openaiResponsesProvider.events(bytesStream(text, 7))));
}

function collected(text: string): Promise<LlmResult> {
  return collectEvents(attempt(() => openaiResponsesProvider.events(bytesStream(text, 7))));
}

function data(value: unknown): string {
  return "data: " + JSON.stringify(value) + "\n\n";
}

function rawData(text: string): string {
  return "data: " + text + "\n\n";
}

function ev(type: string, o: Record<string, unknown> = {}): string {
  return "event: " + type + "\n" + data({ type, ...o });
}

function RESP(status: string, over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "r1",
    object: "response",
    status,
    model: "gpt-r",
    output: [],
    usage: { input_tokens: 11, output_tokens: 2, total_tokens: 13 },
    ...over,
  };
}

function created(): string {
  return ev("response.created", { response: RESP("in_progress", { usage: null }) });
}

function delta(text: string): string {
  return ev("response.output_text.delta", { delta: text });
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

test("C-6f1fef33 RV1 maps the documented events to snapshot, text, usage and stop", async () => {
  const text =
    created() +
    ev("response.in_progress", { response: RESP("in_progress", { usage: null }) }) +
    ev("response.output_item.added", { output_index: 0 }) +
    ev("response.content_part.added", { output_index: 0, content_index: 0 }) +
    delta("hell") +
    delta("o wo") +
    delta("rld") +
    ev("response.output_text.done", { text: "hello world" }) +
    ev("response.content_part.done", {}) +
    ev("response.output_item.done", {}) +
    ev("response.completed", { response: RESP("completed") });
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "gpt-r" },
    { type: "text", delta: "hell" },
    { type: "text", delta: "o wo" },
    { type: "text", delta: "rld" },
    { type: "usage", inputTokens: 11, outputTokens: 2 },
    { type: "stop", reason: "completed" },
  ]);
  assert.deepEqual(await collected(text), {
    text: "hello world",
    snapshotReported: "gpt-r",
    usage: { inputTokens: 11, outputTokens: 2 },
    stopReason: "completed",
  });
});

test("C-6f1fef33 RV2 maps incomplete with a reason and with no reason", async () => {
  const withReason =
    created() +
    delta("t") +
    ev("response.incomplete", {
      response: RESP("incomplete", {
        usage: { input_tokens: 2, output_tokens: 1 },
        incomplete_details: { reason: "length" },
      }),
    });
  assert.deepEqual(await mapped(withReason), [
    { type: "snapshot", model: "gpt-r" },
    { type: "text", delta: "t" },
    { type: "usage", inputTokens: 2, outputTokens: 1 },
    { type: "stop", reason: "length" },
  ]);
  assert.equal((await collected(withReason)).stopReason, "length");

  const withoutReason = ev("response.incomplete", { response: RESP("incomplete") });
  assert.deepEqual(await mapped(withoutReason), [
    { type: "usage", inputTokens: 11, outputTokens: 2 },
    { type: "stop", reason: "incomplete" },
  ]);
});

test("C-6f1fef33 RV3 failed and error events map and collect hides the marker", async () => {
  const failed = ev("response.failed", {
    response: RESP("failed", { error: { code: "server_error", message: "m SECRET-PROMPT" } }),
  });
  assert.deepEqual(await mapped(failed), [
    { type: "error", code: "server_error", message: "m SECRET-PROMPT" },
  ]);
  await assert.rejects(() => collected(failed), errorEvent("SECRET-PROMPT"));

  const topLevel = ev("error", { code: null, message: "m", param: null });
  assert.deepEqual(await mapped(topLevel), [{ type: "error", code: "unknown", message: "m" }]);
  await assert.rejects(() => collected(topLevel), errorEvent());

  const noError = ev("response.failed", { response: RESP("failed") });
  assert.deepEqual(await mapped(noError), [{ type: "error", code: "unknown", message: "" }]);
  await assert.rejects(() => collected(noError), errorEvent());
});

test("C-6f1fef33 RV4 unknown types, non objects and empty deltas are skipped", async () => {
  const text =
    ev("response.reasoning_text.delta", { delta: "think" }) +
    ev("response.refusal.delta", { delta: "no" }) +
    ev("response.queued", {}) +
    ev("zzz", {}) +
    rawData("5") +
    ev("response.output_text.delta", { delta: "" });
  assert.deepEqual(await mapped(text), []);
  await assert.rejects(() => collected(text), streamError("no_stop"));
});

test("C-6f1fef33 RV5 invalid counts, no stop and bad JSON are judged", async () => {
  const noStop = created() + delta("a");
  assert.deepEqual(await mapped(noStop), [
    { type: "snapshot", model: "gpt-r" },
    { type: "text", delta: "a" },
  ]);
  await assert.rejects(() => collected(noStop), streamError("no_stop"));

  const badCounts = ev("response.completed", {
    response: { status: "completed", usage: { input_tokens: -1, output_tokens: "3" } },
  });
  assert.deepEqual(await mapped(badCounts), [
    { type: "usage", inputTokens: null, outputTokens: null },
    { type: "stop", reason: "completed" },
  ]);
  assert.equal((await collected(badCounts)).usage, null);

  const noUsage = ev("response.completed", { response: { status: "completed" } });
  assert.deepEqual(await mapped(noUsage), [{ type: "stop", reason: "completed" }]);

  const badJson = await rejection(() => mapped("event: x\n" + rawData("{nope")));
  assert.ok(streamError("bad_json")(badJson));
});
