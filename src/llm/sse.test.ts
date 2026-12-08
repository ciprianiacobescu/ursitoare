import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { parseSse } from "./sse.ts";

assert.equal(typeof parseSse, "function");

type SseEvent = { event: string | null; data: string };

const encoder = new TextEncoder();

const TEXT_A = "event: a\ndata: x\n\n:comment\ndata: y\ndata: z\n\n";

function bytesStream(text: string, cuts: readonly number[] | "all" | null = null): ReadableStream<Uint8Array> {
  const bytes = encoder.encode(text);
  const length = bytes.byteLength;
  const ends =
    cuts === "all"
      ? Array.from({ length }, (_, index) => index + 1)
      : (cuts ?? [length]);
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

function chunkEnds(text: string, size: number): number[] {
  const length = encoder.encode(text).byteLength;
  const ends: number[] = [];
  for (let end = size; end < length; end += size) ends.push(end);
  ends.push(length);
  return ends;
}

async function drain(events: AsyncIterable<SseEvent>): Promise<SseEvent[]> {
  const all: SseEvent[] = [];
  for await (const event of events) all.push(event);
  return all;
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

interface RepeatSource {
  body: ReadableStream<Uint8Array>;
  cancellations(): number;
  stop(): void;
}

function repeatSource(text: string): RepeatSource {
  const bytes = encoder.encode(text);
  let controller: ReadableStreamDefaultController<Uint8Array> | undefined;
  let cancelled = 0;
  let closed = false;
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
    },
    pull(c) {
      c.enqueue(bytes);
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
    stop(): void {
      if (!closed && cancelled === 0) {
        controller?.close();
        closed = true;
      }
    },
  };
}

test("C-84ee907a E1 TEXT_A yields two events whole at every byte boundary", async () => {
  const want: SseEvent[] = [
    { event: "a", data: "x" },
    { event: null, data: "y\nz" },
  ];
  assert.equal(TEXT_A.length, 44);
  assert.deepEqual(await settle(drain(attempt(() => parseSse(bytesStream(TEXT_A))))), want);
  for (let cut = 0; cut <= TEXT_A.length; cut += 1) {
    const got = await settle(drain(attempt(() => parseSse(bytesStream(TEXT_A, [cut, TEXT_A.length])))));
    assert.deepEqual(got, want, `cut ${cut}`);
  }
  const single = await settle(drain(attempt(() => parseSse(bytesStream(TEXT_A, "all")))));
  assert.deepEqual(single, want);
});

test("C-84ee907a E2 CRLF and lone CR endings survive one byte chunks", async () => {
  const crlf = await settle(
    drain(attempt(() => parseSse(bytesStream("event: a\r\ndata: x\r\n\r\ndata: q\r\n\r\n", "all")))),
  );
  assert.deepEqual(crlf, [
    { event: "a", data: "x" },
    { event: null, data: "q" },
  ]);
  const cr = await settle(drain(attempt(() => parseSse(bytesStream("data: 1\r\rdata: 2\n\n", "all")))));
  assert.deepEqual(cr, [
    { event: null, data: "1" },
    { event: null, data: "2" },
  ]);
});

test("C-84ee907a E3 multi-byte UTF-8 data survives one byte chunks", async () => {
  const got = await settle(drain(attempt(() => parseSse(bytesStream("data: h\u00e9llo \u20ac\n\n", "all")))));
  assert.deepEqual(got, [{ event: null, data: "h\u00e9llo \u20ac" }]);
});

test("C-84ee907a E4 field colons and multiple data lines join with LF", async () => {
  const rows: readonly (readonly [string, SseEvent[]])[] = [
    ["data:v\n\n", [{ event: null, data: "v" }]],
    ["data\n\n", [{ event: null, data: "" }]],
    ["data:  two\n\n", [{ event: null, data: " two" }]],
    ["data: a\ndata:\ndata: c\n\n", [{ event: null, data: "a\n\nc" }]],
    ["\n\n\ndata: z\n\n", [{ event: null, data: "z" }]],
  ];
  for (const [text, want] of rows) {
    const got = await settle(drain(attempt(() => parseSse(bytesStream(text, "all")))));
    assert.deepEqual(got, want, text);
  }
});

test("C-84ee907a E5 other fields are ignored and unterminated events are dropped", async () => {
  const full = await settle(
    drain(attempt(() => parseSse(bytesStream("id: 7\nretry: 5\nevent: e\ndata: k\n\n", "all")))),
  );
  assert.deepEqual(full, [{ event: "e", data: "k" }]);
  const noData = await settle(drain(attempt(() => parseSse(bytesStream("event: a\n\n", "all")))));
  assert.deepEqual(noData, []);
  const noBlank = await settle(drain(attempt(() => parseSse(bytesStream("data: x\n", "all")))));
  assert.deepEqual(noBlank, []);
  const empty = await settle(drain(attempt(() => parseSse(bytesStream("", "all")))));
  assert.deepEqual(empty, []);
});

test("C-84ee907a E6 an event of 1048569 data characters passes", async () => {
  const text = "data: " + "x".repeat(1048569) + "\n\n";
  const got = await settle(drain(attempt(() => parseSse(bytesStream(text, chunkEnds(text, 65536))))));
  assert.equal(got.length, 1);
  assert.equal(got[0]?.event, null);
  assert.equal(got[0]?.data.length, 1048569);
  assert.deepEqual(got, [{ event: null, data: "x".repeat(1048569) }]);
});

test("C-84ee907a E7 events over the character bound are refused", async () => {
  const over = "data: " + "x".repeat(1048570) + "\n\n";
  await assert.rejects(
    async () => {
      await drain(attempt(() => parseSse(bytesStream(over, chunkEnds(over, 65536)))));
    },
    streamError("event_too_large"),
  );
  const noEnd = "data: " + "x".repeat(1048576);
  await assert.rejects(
    async () => {
      await drain(attempt(() => parseSse(bytesStream(noEnd, chunkEnds(noEnd, 65536)))));
    },
    streamError("event_too_large"),
  );
});

test("C-84ee907a E8 stopping early cancels the source once", async () => {
  const source = repeatSource("data: a\n\ndata: b\n\n");
  try {
    const got: SseEvent[] = [];
    await assert.doesNotReject(
      (async () => {
        for await (const event of attempt(() => parseSse(source.body))) {
          got.push(event);
          break;
        }
      })(),
    );
    assert.deepEqual(got, [{ event: null, data: "a" }]);
    assert.equal(source.cancellations(), 1);
  } finally {
    source.stop();
  }
});

test("C-84ee907a E9 a source error is rethrown as the same object", async () => {
  const marker = new Error("boom");
  let sent = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent) {
        controller.error(marker);
      } else {
        sent = true;
        controller.enqueue(encoder.encode("data: a\n\n"));
      }
    },
  });
  const got: SseEvent[] = [];
  const seen = await rejection(async () => {
    for await (const event of attempt(() => parseSse(body))) got.push(event);
  });
  assert.deepEqual(got, [{ event: null, data: "a" }]);
  assert.equal(seen, marker);
});
