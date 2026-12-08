import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import { parseNdjson } from "./ndjson.ts";

assert.equal(typeof parseNdjson, "function");

const encoder = new TextEncoder();

const TEXT_N1 = '{"a":1}\n\n[2]\n"s"\nnull\n5\n';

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

async function drain(values: AsyncIterable<unknown>): Promise<unknown[]> {
  const all: unknown[] = [];
  for await (const value of values) all.push(value);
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

test("C-240f1d1e N1 five values at every two-chunk cut and one byte per chunk", async () => {
  const want: unknown[] = [{ a: 1 }, [2], "s", null, 5];
  const length = encoder.encode(TEXT_N1).byteLength;
  assert.equal(length, 24);
  for (let cut = 0; cut <= length; cut += 1) {
    const got: unknown[] = await settle(
      drain(attempt(() => parseNdjson(bytesStream(TEXT_N1, [cut, length])))),
    );
    assert.deepEqual(got, want, `cut ${cut}`);
  }
  const single = await settle(drain(attempt(() => parseNdjson(bytesStream(TEXT_N1, "all")))));
  assert.deepEqual(single, want);
});

test("C-240f1d1e N2 CRLF and multi-byte text at one byte per chunk", async () => {
  const crlf = await settle(
    drain(attempt(() => parseNdjson(bytesStream('{"a":1}\r\n\r\n{"b":2}\r\n', "all")))),
  );
  assert.deepEqual(crlf, [{ a: 1 }, { b: 2 }]);
  const multibyte = await settle(
    drain(attempt(() => parseNdjson(bytesStream('{"h":"h\u00e9llo \u20ac"}\n', "all")))),
  );
  assert.deepEqual(multibyte, [{ h: "h\u00e9llo \u20ac" }]);
});

test("C-240f1d1e N3 unterminated last line, empty and blank input", async () => {
  const noFinalEnd = await settle(
    drain(attempt(() => parseNdjson(bytesStream('{"a":1}\n{"b":2}', chunkEnds('{"a":1}\n{"b":2}', 3))))),
  );
  assert.deepEqual(noFinalEnd, [{ a: 1 }, { b: 2 }]);
  const empty = await settle(drain(attempt(() => parseNdjson(bytesStream("", "all")))));
  assert.deepEqual(empty, []);
  const blank = await settle(drain(attempt(() => parseNdjson(bytesStream("\n\n", "all")))));
  assert.deepEqual(blank, []);
});

test("C-240f1d1e N4 bad JSON ends the iteration after earlier values", async () => {
  const got: unknown[] = [];
  const body = attempt(() => parseNdjson(bytesStream('{"a":1}\n{nope\n{"c":3}\n', "all")));
  const seen = await rejection(async () => {
    for await (const value of body) got.push(value);
  });
  assert.deepEqual(got, [{ a: 1 }]);
  assert.ok(streamError("bad_json")(seen));

  const noValues: unknown[] = [];
  const truncated = attempt(() => parseNdjson(bytesStream('{"a":', "all")));
  const truncatedError = await rejection(async () => {
    for await (const value of truncated) noValues.push(value);
  });
  assert.deepEqual(noValues, []);
  assert.ok(streamError("bad_json")(truncatedError));
});

test("C-240f1d1e N5 a line of 1048576 passes and 1048577 is too large", async () => {
  const longest = '"' + "x".repeat(1048574) + '"';
  assert.equal(longest.length, 1048576);

  const lf = longest + "\n";
  const lfValues = await settle(
    drain(attempt(() => parseNdjson(bytesStream(lf, chunkEnds(lf, 65536))))),
  );
  assert.deepEqual(lfValues, ["x".repeat(1048574)]);

  const crlf = longest + "\r\n";
  const crlfValues = await settle(
    drain(attempt(() => parseNdjson(bytesStream(crlf, chunkEnds(crlf, 65536))))),
  );
  assert.deepEqual(crlfValues, ["x".repeat(1048574)]);

  const tooLongLine = '"' + "x".repeat(1048575) + '"' + "\n";
  const tooLong = await rejection(async () => {
    await drain(attempt(() => parseNdjson(bytesStream(tooLongLine, chunkEnds(tooLongLine, 65536)))));
  });
  assert.ok(streamError("line_too_large")(tooLong));

  const noEnd = "x".repeat(1048577);
  const noEndError = await rejection(async () => {
    await drain(attempt(() => parseNdjson(bytesStream(noEnd, chunkEnds(noEnd, 65536)))));
  });
  assert.ok(streamError("line_too_large")(noEndError));
});

test("C-240f1d1e N6 stopping early cancels the source once", async () => {
  const source = repeatSource('{"a":1}\n{"a":2}\n');
  try {
    const got: unknown[] = [];
    await assert.doesNotReject(async () => {
      for await (const value of attempt(() => parseNdjson(source.body))) {
        got.push(value);
        break;
      }
    });
    assert.deepEqual(got, [{ a: 1 }]);
    assert.equal(source.cancellations(), 1);
  } finally {
    source.stop();
  }
});

test("C-240f1d1e N7 a source error is rethrown as the same object", async () => {
  const marker = new Error("boom");
  let sent = false;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent) {
        controller.error(marker);
      } else {
        sent = true;
        controller.enqueue(encoder.encode('{"a":1}\n'));
      }
    },
  });
  const got: unknown[] = [];
  const seen = await rejection(async () => {
    for await (const value of attempt(() => parseNdjson(body))) got.push(value);
  });
  assert.deepEqual(got, [{ a: 1 }]);
  assert.equal(seen, marker);
});
