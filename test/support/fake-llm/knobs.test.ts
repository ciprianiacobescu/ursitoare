import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';
const RQ_C =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true}}';
const RQ_R =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":true}';
const RQ_O =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}]}';

function H(extra: http.OutgoingHttpHeaders = {}): http.OutgoingHttpHeaders {
  return { host: "llm.fake.test", "content-type": "application/json", ...extra };
}

interface Arrival {
  at: number;
  text: string;
}

interface TimedReply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  sentAt: number;
  statusAt: number;
  arrivals: Arrival[];
  aborted: boolean;
  error: string | null;
  cleanEnd: boolean;
}

type Delimiter = "\n\n" | "\n" | null;

function timedPost(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
  delimiter: Delimiter,
): Promise<TimedReply> {
  return new Promise((resolve) => {
    const url = new URL(base);
    const sentAt = Date.now();
    let status = 0;
    let responseHeaders: http.IncomingHttpHeaders = {};
    let statusAt = 0;
    const pieces: string[] = [];
    const arrivals: Arrival[] = [];
    let buffer = "";
    let settled = false;
    let aborted = false;
    let cleanEnd = false;
    let error: string | null = null;
    const finish = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve({
        status,
        headers: responseHeaders,
        body: pieces.join(""),
        sentAt,
        statusAt,
        arrivals,
        aborted,
        error,
        cleanEnd,
      });
    };
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path, headers, agent: false },
      (res) => {
        status = res.statusCode ?? 0;
        responseHeaders = res.headers;
        statusAt = Date.now();
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          pieces.push(chunk);
          if (delimiter === null) {
            return;
          }
          buffer += chunk;
          let index = buffer.indexOf(delimiter);
          while (index !== -1) {
            arrivals.push({ at: Date.now(), text: buffer.slice(0, index) });
            buffer = buffer.slice(index + delimiter.length);
            index = buffer.indexOf(delimiter);
          }
        });
        res.on("end", () => {
          cleanEnd = true;
          finish();
        });
        res.on("aborted", () => {
          aborted = true;
          finish();
        });
        res.on("close", () => {
          if (!cleanEnd) {
            aborted = true;
          }
          finish();
        });
        res.on("error", (cause: Error) => {
          error = cause.message;
          finish();
        });
      },
    );
    req.on("error", (cause: Error) => {
      error = cause.message;
      finish();
    });
    req.end(body);
  });
}

type Attempted<T> = T | { thrown: unknown };

async function attempt<T>(call: () => Promise<T> | T): Promise<Attempted<T>> {
  try {
    return await call();
  } catch (thrown) {
    return { thrown };
  }
}

function isThrown<T>(value: Attempted<T>): value is { thrown: unknown } {
  return typeof value === "object" && value !== null && "thrown" in value;
}

async function start(opts?: FakeLlmOptions): Promise<FakeLlm> {
  const started = await attempt(() => startFakeLlm(opts));
  if (isThrown(started)) {
    assert.fail(`startFakeLlm threw: ${String(started.thrown)}`);
  }
  return started;
}

async function setDefault(
  fake: FakeLlm,
  defaults: { headerDelayMs?: number; cadenceMs?: number },
  label: string,
): Promise<void> {
  const result = await attempt(() => fake.setDefaults(defaults));
  if (isThrown(result)) {
    assert.fail(`${label}: setDefaults threw ${String(result.thrown)}`);
  }
}

interface ParsedEvent {
  event: string | null;
  data: unknown;
  at: number;
}

function parseEvents(reply: TimedReply, mode: "sse" | "ndjson"): ParsedEvent[] {
  const events: ParsedEvent[] = [];
  for (const arrival of reply.arrivals) {
    if (mode === "ndjson") {
      events.push({ event: null, data: JSON.parse(arrival.text), at: arrival.at });
      continue;
    }
    let event: string | null = null;
    let dataText: string | null = null;
    for (const line of arrival.text.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        dataText = line.slice("data:".length).trim();
      }
    }
    if (dataText === null) {
      continue;
    }
    let data: unknown;
    try {
      data = JSON.parse(dataText);
    } catch {
      data = dataText;
    }
    events.push({ event, data, at: arrival.at });
  }
  return events;
}

function anthropicDeltas(events: readonly ParsedEvent[]): string[] {
  const texts: string[] = [];
  for (const event of events) {
    if (event.event !== "content_block_delta") {
      continue;
    }
    const data = event.data as { delta: { text: string } };
    texts.push(data.delta.text);
  }
  return texts;
}

function responsesDeltas(events: readonly ParsedEvent[]): string[] {
  const texts: string[] = [];
  for (const event of events) {
    if (event.event !== "response.output_text.delta") {
      continue;
    }
    const data = event.data as { delta: string };
    texts.push(data.delta);
  }
  return texts;
}

function ollamaDeltas(events: readonly ParsedEvent[]): string[] {
  const texts: string[] = [];
  for (const event of events) {
    const data = event.data as { done?: boolean; message?: { content?: string } };
    if (data.done === false && typeof data.message?.content === "string") {
      texts.push(data.message.content);
    }
  }
  return texts;
}

function chatDeltas(events: readonly ParsedEvent[]): string[] {
  const texts: string[] = [];
  for (const event of events) {
    const data = event.data;
    if (typeof data !== "object" || data === null || !("choices" in data)) {
      continue;
    }
    const choices = (data as { choices: { delta: { role?: unknown; content?: unknown } }[] }).choices;
    const first = choices[0];
    if (first === undefined) {
      continue;
    }
    if (first.delta.role === undefined && typeof first.delta.content === "string") {
      texts.push(first.delta.content);
    }
  }
  return texts;
}

function span(events: readonly ParsedEvent[]): number {
  const first = events[0];
  const last = events[events.length - 1];
  assert.ok(first !== undefined && last !== undefined, "events have a first and a last");
  return last.at - first.at;
}

test("C-05f9b55f K1 chunks split text and set event counts on four shapes", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly {
    text: string;
    chunks: number;
    deltas: readonly string[];
    counts: readonly [number, number, number, number];
  }[] = [
    { text: "hello world", chunks: 3, deltas: ["hell", "o wo", "rld"], counts: [9, 7, 11, 4] },
    { text: "hello world", chunks: 1, deltas: ["hello world"], counts: [7, 5, 9, 2] },
    { text: "ab", chunks: 5, deltas: ["a", "b"], counts: [8, 6, 10, 3] },
    { text: "", chunks: 3, deltas: [""], counts: [7, 5, 9, 2] },
    { text: "a😀b", chunks: 3, deltas: ["a", "😀", "b"], counts: [9, 7, 11, 4] },
    { text: "abcdefg", chunks: 4, deltas: ["ab", "cd", "ef", "g"], counts: [10, 8, 12, 5] },
  ];
  for (const entry of cases) {
    const fake = await start({ fallback: { text: entry.text, chunks: entry.chunks } });
    try {
      const anthropic = parseEvents(
        await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n"),
        "sse",
      );
      const chat = parseEvents(
        await timedPost(fake.origin, "/v1/chat/completions", H(K_B), RQ_C, "\n\n"),
        "sse",
      );
      const responses = parseEvents(
        await timedPost(fake.origin, "/v1/responses", H(K_B), RQ_R, "\n\n"),
        "sse",
      );
      const ollama = parseEvents(
        await timedPost(fake.origin, "/api/chat", H(), RQ_O, "\n"),
        "ndjson",
      );
      assert.deepEqual(
        anthropicDeltas(anthropic),
        entry.deltas,
        `K1 anthropic deltas ${String(entry.chunks)} ${entry.text}`,
      );
      assert.deepEqual(
        chatDeltas(chat),
        entry.deltas,
        `K1 chat deltas ${String(entry.chunks)} ${entry.text}`,
      );
      assert.deepEqual(
        responsesDeltas(responses),
        entry.deltas,
        `K1 responses deltas ${String(entry.chunks)} ${entry.text}`,
      );
      assert.deepEqual(
        ollamaDeltas(ollama),
        entry.deltas,
        `K1 ollama deltas ${String(entry.chunks)} ${entry.text}`,
      );
      assert.deepEqual(
        [anthropic.length, chat.length, responses.length, ollama.length],
        [...entry.counts],
        `K1 event counts ${String(entry.chunks)} ${entry.text}`,
      );
    } finally {
      await fake.close();
    }
  }
});

test("C-05f9b55f K2 cadence paces the stream events", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "abcdefg", chunks: 4, cadenceMs: 60 } });
  try {
    const reply = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    const events = parseEvents(reply, "sse");
    assert.equal(events.length, 10, "K2 event count");
    assert.ok(span(events) >= 270, `K2 cadence span ${String(span(events))}`);
  } finally {
    await fake.close();
  }
});

test("C-05f9b55f K3 headerDelayMs delays the status line", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "x", headerDelayMs: 150 } });
  try {
    const stream = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    assert.ok(stream.statusAt - stream.sentAt >= 75, "K3 stream status delay");
    const buffered = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A0, null);
    assert.ok(buffered.statusAt - buffered.sentAt >= 75, "K3 buffered status delay");
  } finally {
    await fake.close();
  }

  const withDefault = await start({ fallback: { text: "x" } });
  try {
    assert.equal(typeof withDefault.setDefaults, "function");
    await setDefault(withDefault, { headerDelayMs: 150 }, "K3");
    const reply = await timedPost(withDefault.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    assert.ok(reply.statusAt - reply.sentAt >= 75, "K3 default status delay");
  } finally {
    await withDefault.close();
  }
});

test("C-05f9b55f K4 K5 dropAfterEvents cuts at k and leaves whole answers at or past the end", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const two = await start({ fallback: { text: "abcdefg", dropAfterEvents: 2 } });
  try {
    const reply = await timedPost(two.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    const events = parseEvents(reply, "sse");
    assert.equal(reply.status, 200, "K4 drop 2 status");
    assert.deepEqual(
      events.map((event) => event.event),
      ["message_start", "content_block_start"],
      "K4 drop 2 delivers exactly two events",
    );
    assert.equal(reply.aborted, true, "K4 drop 2 aborts the connection");
    assert.ok(
      !events.some((event) => event.event === "message_stop"),
      "K4 drop 2 has no message_stop",
    );
  } finally {
    await two.close();
  }

  const zero = await start({ fallback: { text: "abcdefg", dropAfterEvents: 0 } });
  try {
    const reply = await timedPost(zero.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    assert.equal(reply.status, 0, "K4 drop 0 has no status line");
    assert.equal(reply.arrivals.length, 0, "K4 drop 0 has no event");
    assert.ok(reply.error !== null || reply.aborted, "K4 drop 0 ends with an error");
  } finally {
    await zero.close();
  }

  const chatThree = await start({ fallback: { text: "abcdefg", dropAfterEvents: 3 } });
  try {
    const reply = await timedPost(chatThree.origin, "/v1/chat/completions", H(K_B), RQ_C, "\n\n");
    const events = parseEvents(reply, "sse");
    assert.equal(reply.status, 200, "K4 chat drop 3 status");
    assert.equal(events.length, 3, "K4 chat drop 3 records");
    assert.ok(
      events.every((event) => event.event === null),
      "K4 chat drop 3 has no event line",
    );
    assert.equal(reply.aborted, true, "K4 chat drop 3 aborts the connection");
  } finally {
    await chatThree.close();
  }

  for (const dropAfterEvents of [9, 100]) {
    const fake = await start({ fallback: { text: "abcdefg", dropAfterEvents } });
    try {
      const reply = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
      const events = parseEvents(reply, "sse");
      assert.equal(reply.status, 200, `K5 drop ${String(dropAfterEvents)} status`);
      assert.deepEqual(
        events.map((event) => event.event),
        [
          "message_start",
          "content_block_start",
          "ping",
          "content_block_delta",
          "content_block_delta",
          "content_block_delta",
          "content_block_stop",
          "message_delta",
          "message_stop",
        ],
        `K5 drop ${String(dropAfterEvents)} delivers all nine events`,
      );
      assert.equal(reply.aborted, false, `K5 drop ${String(dropAfterEvents)} ends cleanly`);
    } finally {
      await fake.close();
    }
  }

  const buffered = await start({ fallback: { text: "abcdefg", dropAfterEvents: 2 } });
  try {
    const reply = await timedPost(buffered.origin, "/v1/messages", H(K_A), RQ_A0, null);
    assert.equal(reply.status, 200, "K5 buffered status");
    const body = JSON.parse(reply.body) as { content: { text: string }[] };
    assert.equal(body.content[0]?.text, "abcdefg", "K5 buffered answer is whole");
  } finally {
    await buffered.close();
  }
});

test("C-05f9b55f K6 setDefaults cadence paces and a reply cadence overrides it", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "abcdefg" } });
  try {
    assert.equal(typeof fake.setDefaults, "function");
    await setDefault(fake, { cadenceMs: 60 }, "K6 default");
    const first = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    const events = parseEvents(first, "sse");
    assert.equal(events.length, 9, "K6 default event count");
    assert.ok(span(events) >= 240, `K6 default span ${String(span(events))}`);
  } finally {
    await fake.close();
  }

  const override = await start({ fallback: { text: "abcdefg", cadenceMs: 200 } });
  try {
    assert.equal(typeof override.setDefaults, "function");
    await setDefault(override, { cadenceMs: 60 }, "K6 override");
    const reply = await timedPost(override.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    const events = parseEvents(reply, "sse");
    assert.equal(events.length, 9, "K6 override event count");
    assert.ok(span(events) >= 800, `K6 override span ${String(span(events))}`);
  } finally {
    await override.close();
  }
});

test("C-05f9b55f K7 two setDefaults calls merge", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "abcdefg" } });
  try {
    assert.equal(typeof fake.setDefaults, "function");
    await setDefault(fake, { cadenceMs: 60 }, "K7 cadence");
    await setDefault(fake, { headerDelayMs: 150 }, "K7 header delay");
    const reply = await timedPost(fake.origin, "/v1/messages", H(K_A), RQ_A, "\n\n");
    assert.ok(reply.statusAt - reply.sentAt >= 75, "K7 merged status delay");
    const events = parseEvents(reply, "sse");
    assert.equal(events.length, 9, "K7 event count");
    assert.ok(span(events) >= 240, `K7 merged span ${String(span(events))}`);
  } finally {
    await fake.close();
  }
});
