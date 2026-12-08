import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { collectEvents } from "./types.ts";
import type { LlmEvent, LlmResult } from "./types.ts";

assert.equal(typeof collectEvents, "function");

function S(model: string): LlmEvent {
  return { type: "snapshot", model };
}

function T(delta: string): LlmEvent {
  return { type: "text", delta };
}

function U(inputTokens: number | null, outputTokens: number | null): LlmEvent {
  return { type: "usage", inputTokens, outputTokens };
}

function P(reason: string): LlmEvent {
  return { type: "stop", reason };
}

const X: LlmEvent = { type: "error", code: "overloaded_error", message: "Overloaded SECRET-PROMPT" };

function eventsOf(items: readonly LlmEvent[]): AsyncIterable<LlmEvent> {
  return (async function* (): AsyncGenerator<LlmEvent> {
    for (const item of items) yield item;
  })();
}

async function settle<T>(promise: Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await promise;
  });
  assert.ok(value !== undefined, "the promise resolved");
  return value as T;
}

async function rejection(fn: () => Promise<unknown>): Promise<unknown> {
  try {
    await fn();
  } catch (error: unknown) {
    return error;
  }
  assert.fail("the call was expected to reject");
}

function streamError(reason: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.ok(error instanceof LlmError, "an LlmError");
    assert.equal(error.code, "LLM_STREAM_INVALID");
    assert.deepEqual(error.details, { reason });
    return true;
  };
}

test("C-6e19a6b7 C1 deltas snapshot usage and stop fold into one result", async () => {
  const result = await settle(
    collectEvents(
      eventsOf([S("claude-x"), U(11, 1), T("hell"), T("o wo"), T("rld"), U(null, 2), P("end_turn")]),
    ),
  );
  const want: LlmResult = {
    text: "hello world",
    snapshotReported: "claude-x",
    usage: { inputTokens: 11, outputTokens: 2 },
    stopReason: "end_turn",
  };
  assert.deepEqual(result, want);
});

test("C-6e19a6b7 C2 the later snapshot wins and partial usage is dropped", async () => {
  const result = await settle(collectEvents(eventsOf([S("a"), S("b"), T("x"), P("stop")])));
  assert.deepEqual(result, {
    text: "x",
    snapshotReported: "b",
    usage: null,
    stopReason: "stop",
  });
});

test("C-6e19a6b7 C3 text without a snapshot or usage still stops", async () => {
  const result = await settle(collectEvents(eventsOf([T("a"), P("end_turn")])));
  assert.deepEqual(result, {
    text: "a",
    snapshotReported: null,
    usage: null,
    stopReason: "end_turn",
  });
});

test("C-6e19a6b7 C4 usage missing a field is null", async () => {
  const result = await settle(collectEvents(eventsOf([U(null, 9), P("max_tokens")])));
  assert.deepEqual(result, {
    text: "",
    snapshotReported: null,
    usage: null,
    stopReason: "max_tokens",
  });
});

test("C-6e19a6b7 C5 an error event is refused without provider text", async () => {
  await assert.rejects(
    collectEvents(eventsOf([S("m"), U(3, 1), X])),
    (error: unknown): boolean => {
      assert.ok(error instanceof LlmError, "an LlmError");
      assert.equal(error.code, "LLM_STREAM_INVALID");
      assert.deepEqual(error.details, { reason: "error_event" });
      assert.ok(!error.message.includes("SECRET-PROMPT"));
      assert.ok(!error.message.includes("overloaded_error"));
      assert.ok(!JSON.stringify(error.details).includes("SECRET-PROMPT"));
      assert.ok(!JSON.stringify(error.details).includes("overloaded_error"));
      return true;
    },
  );
});

test("C-6e19a6b7 C6 events that end without a stop are refused", async () => {
  await assert.rejects(collectEvents(eventsOf([S("m"), T("a")])), streamError("no_stop"));
});

test("C-6e19a6b7 C7 an empty event stream is refused", async () => {
  await assert.rejects(collectEvents(eventsOf([])), streamError("no_stop"));
});

test("C-6e19a6b7 C8 a source error is rethrown as the same object", async () => {
  const marker = new LlmError("LLM_UNAVAILABLE", "idle", { stage: "idle" });
  async function* failing(): AsyncGenerator<LlmEvent> {
    yield T("a");
    throw marker;
  }
  const seen = await rejection(async () => {
    await collectEvents(failing());
  });
  assert.equal(seen, marker);
});
