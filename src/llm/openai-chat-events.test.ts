import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { openaiChatProvider } from "./openai-chat.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent, LlmResult } from "./types.ts";

assert.equal(typeof openaiChatProvider.events, "function");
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

interface CountingSource {
  body: ReadableStream<Uint8Array>;
  cancellations(): number;
}

function openSource(text: string): CountingSource {
  const bytes = encoder.encode(text);
  let cancelled = 0;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (let offset = 0; offset < bytes.byteLength; offset += 7) {
        controller.enqueue(bytes.subarray(offset, Math.min(offset + 7, bytes.byteLength)));
      }
    },
    cancel() {
      cancelled += 1;
    },
  });
  return {
    body,
    cancellations(): number {
      return cancelled;
    },
  };
}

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

async function rejection(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error: unknown) {
    return error;
  }
  assert.fail("the call was expected to reject");
}

function mapped(text: string): Promise<LlmEvent[]> {
  return drain(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));
}

function collected(text: string): Promise<LlmResult> {
  return collectEvents(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));
}

function data(value: unknown): string {
  return "data: " + JSON.stringify(value) + "\n\n";
}

function rawData(text: string): string {
  return "data: " + text + "\n\n";
}

interface Delta {
  readonly [member: string]: unknown;
}

function ch(delta: Delta, finish: string | null = null, extra: Record<string, unknown> = {}): string {
  return data({
    id: "c1",
    object: "chat.completion.chunk",
    created: 1,
    model: "gpt-x",
    choices: [{ index: 0, delta, finish_reason: finish }],
    usage: null,
    ...extra,
  });
}

const USAGE = data({
  id: "c1",
  object: "chat.completion.chunk",
  created: 1,
  model: "gpt-x",
  choices: [],
  usage: { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 },
});

const DONE = "data: [DONE]\n\n";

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

test("C-bd5f2d6f CV1 maps the documented chunks to snapshot, text, stop and usage", async () => {
  const text =
    ch({ role: "assistant", content: "" }) +
    ch({ content: "hell" }) +
    ch({ content: "o wo" }) +
    ch({ content: "rld" }) +
    ch({}, "stop") +
    USAGE +
    DONE;
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "hell" },
    { type: "text", delta: "o wo" },
    { type: "text", delta: "rld" },
    { type: "stop", reason: "stop" },
    { type: "usage", inputTokens: 11, outputTokens: 2 },
  ]);
  assert.deepEqual(await collected(text), {
    text: "hello world",
    snapshotReported: "gpt-x",
    usage: { inputTokens: 11, outputTokens: 2 },
    stopReason: "stop",
  });
});

test("C-bd5f2d6f CV2 a stream with no usage chunk collects usage null", async () => {
  const text =
    ch({ role: "assistant", content: "" }) +
    ch({ content: "a" }) +
    ch({}, "stop") +
    DONE;
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "a" },
    { type: "stop", reason: "stop" },
  ]);
  assert.equal((await collected(text)).usage, null);
});

test("C-bd5f2d6f CV3 order is text, usage then stop within one record", async () => {
  const noUsage = ch({ content: "t" }) + ch({}, "length") + DONE;
  assert.deepEqual(await mapped(noUsage), [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "t" },
    { type: "stop", reason: "length" },
  ]);

  const oneRecord =
    ch({ content: "a" }, "stop", { usage: { prompt_tokens: 5, completion_tokens: 1 } }) + DONE;
  assert.deepEqual(await mapped(oneRecord), [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "a" },
    { type: "usage", inputTokens: 5, outputTokens: 1 },
    { type: "stop", reason: "stop" },
  ]);
});

test("C-bd5f2d6f CV4 error chunks map to error events and collect throws without the marker", async () => {
  const typed = data({
    error: { message: "m SECRET-PROMPT", type: "rate_limit_error", param: null, code: null },
  });
  assert.deepEqual(await mapped(typed), [
    { type: "error", code: "rate_limit_error", message: "m SECRET-PROMPT" },
  ]);
  await assert.rejects(() => collected(typed), errorEvent("SECRET-PROMPT"));

  const stringError = data({ error: "boom" });
  assert.deepEqual(await mapped(stringError), [{ type: "error", code: "unknown", message: "boom" }]);
  await assert.rejects(() => collected(stringError), errorEvent());

  const messageOnly = data({ error: { message: "x" } });
  assert.deepEqual(await mapped(messageOnly), [{ type: "error", code: "unknown", message: "x" }]);
  await assert.rejects(() => collected(messageOnly), errorEvent());
});

test("C-bd5f2d6f CV5 comments, empty deltas and non objects are skipped", async () => {
  const roleWithoutModel = data({
    id: "c1",
    object: "chat.completion.chunk",
    created: 1,
    choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }],
    usage: null,
  });
  const text =
    ": keepalive\n\n" +
    roleWithoutModel +
    ch({ reasoning_content: "think" }) +
    ch({ content: "" }) +
    data({ id: "c", choices: [] }) +
    rawData("5") +
    ch({ content: "ok" }) +
    ch({}, "stop") +
    DONE;
  assert.deepEqual(await mapped(text), [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "ok" },
    { type: "stop", reason: "stop" },
  ]);
});

test("C-bd5f2d6f CV6 DONE ends the stream and stopping early cancels the source once", async () => {
  const late = ch({ content: "a" }) + ch({}, "stop") + DONE + ch({ content: "LATE" });
  const events = await mapped(late);
  assert.deepEqual(events, [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "a" },
    { type: "stop", reason: "stop" },
  ]);
  assert.ok(!events.some((event) => event.type === "text" && event.delta.includes("LATE")));

  const source = openSource(ch({ content: "a" }) + ch({ content: "a" }) + DONE);
  const early = await settle(drain(attempt(() => openaiChatProvider.events(source.body))));
  assert.deepEqual(early, [
    { type: "snapshot", model: "gpt-x" },
    { type: "text", delta: "a" },
    { type: "text", delta: "a" },
  ]);
  assert.equal(source.cancellations(), 1);
});

test("C-bd5f2d6f CV7 bad JSON, a missing DONE and a cut stream are judged", async () => {
  const badJson = await rejection(() => mapped(ch({ content: "a" }) + rawData("{nope")));
  assert.ok(streamError("bad_json")(badJson));

  const stopped = await collected(ch({ content: "a" }) + ch({}, "stop"));
  assert.equal(stopped.text, "a");
  assert.equal(stopped.stopReason, "stop");

  const noStop = await rejection(() => collected(ch({ content: "a" }) + DONE));
  assert.ok(streamError("no_stop")(noStop));
});

test("C-bd5f2d6f CV8 invalid token counts are null and only the first model snapshots", async () => {
  const invalidUsage = data({
    id: "c1",
    object: "chat.completion.chunk",
    created: 1,
    model: "gpt-x",
    choices: [],
    usage: { prompt_tokens: -1, completion_tokens: 1.5 },
  });
  const text = ch({ content: "a" }) + ch({}, "stop") + invalidUsage + DONE;
  const events = await mapped(text);
  assert.deepEqual(events.at(-1), { type: "usage", inputTokens: null, outputTokens: null });
  assert.equal((await collected(text)).usage, null);

  const twoModels =
    rawData('{"model":"m1","choices":[{"delta":{"content":"a"}}]}') +
    rawData('{"model":"m2","choices":[{"delta":{},"finish_reason":"stop"}]}');
  const snapshots = (await mapped(twoModels)).filter((event) => event.type === "snapshot");
  assert.deepEqual(snapshots, [{ type: "snapshot", model: "m1" }]);
});
