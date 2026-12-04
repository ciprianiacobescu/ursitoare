import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';

function H(extra: http.OutgoingHttpHeaders = {}): http.OutgoingHttpHeaders {
  return { host: "llm.fake.test", "content-type": "application/json", ...extra };
}

interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function post(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path, headers, agent: false },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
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

interface SseEvent {
  event: string | null;
  data: unknown;
}

function parseSse(text: string): SseEvent[] {
  const events: SseEvent[] = [];
  for (const block of text.split(/\r?\n\r?\n/)) {
    const lines = block.split(/\r?\n/);
    let event: string | null = null;
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice("data:".length).trim());
      }
    }
    if (dataLines.length === 0) {
      continue;
    }
    const raw = dataLines.join("\n");
    let data: unknown;
    try {
      data = JSON.parse(raw);
    } catch {
      data = raw;
    }
    events.push({ event, data });
  }
  return events;
}

function anthropicStream(
  deltas: readonly string[],
  input: number,
  output: number,
): SseEvent[] {
  return [
    {
      event: "message_start",
      data: {
        type: "message_start",
        message: {
          id: "msg_fake_1",
          type: "message",
          role: "assistant",
          content: [],
          model: "claude-x",
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: input, output_tokens: Math.min(1, output) },
        },
      },
    },
    {
      event: "content_block_start",
      data: {
        type: "content_block_start",
        index: 0,
        content_block: { type: "text", text: "" },
      },
    },
    { event: "ping", data: { type: "ping" } },
    ...deltas.map((text) => ({
      event: "content_block_delta",
      data: {
        type: "content_block_delta",
        index: 0,
        delta: { type: "text_delta", text },
      },
    })),
    {
      event: "content_block_stop",
      data: { type: "content_block_stop", index: 0 },
    },
    {
      event: "message_delta",
      data: {
        type: "message_delta",
        delta: { stop_reason: "end_turn", stop_sequence: null },
        usage: { output_tokens: output },
      },
    },
    { event: "message_stop", data: { type: "message_stop" } },
  ];
}

test("C-5ed9994b A1 buffered Anthropic answer is one message", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(reply.status, 200, "A1 status");
    assert.match(String(reply.headers["content-type"]), /application\/json/, "A1 content type");
    assert.deepEqual(
      JSON.parse(reply.body),
      {
        id: "msg_fake_1",
        type: "message",
        role: "assistant",
        model: "claude-x",
        content: [{ type: "text", text: "hello world" }],
        stop_reason: "end_turn",
        stop_sequence: null,
        usage: { input_tokens: 11, output_tokens: 2 },
      },
      "A1 body",
    );
  } finally {
    await fake.close();
  }
});

test("C-5ed9994b A2 streaming Anthropic answer is nine events", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
    assert.equal(reply.status, 200, "A2 status");
    assert.match(
      String(reply.headers["content-type"]),
      /text\/event-stream/,
      "A2 content type",
    );
    assert.equal(reply.headers["cache-control"], "no-cache", "A2 cache control");

    const events = parseSse(reply.body);
    const expected = anthropicStream(["hell", "o wo", "rld"], 11, 2);
    assert.deepEqual(
      events.map((event) => event.event),
      expected.map((event) => event.event),
      "A2 event names",
    );
    assert.deepEqual(
      events.map((event) => event.data),
      expected.map((event) => event.data),
      "A2 event data",
    );
    const assembled = events
      .map((event) => event.data)
      .filter(
        (data): data is { delta: { text: string } } =>
          typeof data === "object" &&
          data !== null &&
          "delta" in data &&
          typeof (data as { delta?: unknown }).delta === "object",
      )
      .map((data) => data.delta.text)
      .join("");
    assert.equal(assembled, "hello world", "A2 assembled delta text");
  } finally {
    await fake.close();
  }
});

test("C-5ed9994b A3 empty-text Anthropic streams seven events", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const expected = anthropicStream([""], 2, 0);
  for (const fallback of [{ text: "" }, {}] as const) {
    const fake = await start({ fallback });
    try {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
      assert.equal(reply.status, 200, "A3 status");
      assert.match(
        String(reply.headers["content-type"]),
        /text\/event-stream/,
        "A3 content type",
      );
      const events = parseSse(reply.body);
      assert.equal(events.length, 7, "A3 event count");
      assert.deepEqual(
        events.map((event) => event.event),
        expected.map((event) => event.event),
        "A3 event names",
      );
      assert.deepEqual(
        events.map((event) => event.data),
        expected.map((event) => event.data),
        "A3 event data",
      );
    } finally {
      await fake.close();
    }
  }
});

test("C-14b12c08 S6 Anthropic default usage is input 2 and output 3", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "hello world" } });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(reply.status, 200, "S6 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      content: { text: string }[];
      usage: { input_tokens: number; output_tokens: number };
    };
    assert.equal(body.model, "claude-x", "S6 model defaults to the request model");
    assert.equal(body.content[0]?.text, "hello world", "S6 text");
    assert.deepEqual(
      body.usage,
      { input_tokens: 2, output_tokens: 3 },
      "S6 default usage",
    );
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S7 Anthropic explicit usage and model snap-2", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hi", usage: { input: 5, output: 1 }, model: "snap-2" },
  });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(reply.status, 200, "S7 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      content: { text: string }[];
      usage: { input_tokens: number; output_tokens: number };
    };
    assert.equal(body.model, "snap-2", "S7 reported model");
    assert.equal(body.content[0]?.text, "hi", "S7 text");
    assert.deepEqual(body.usage, { input_tokens: 5, output_tokens: 1 }, "S7 explicit usage");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S8 Anthropic stop defaults and is overridden", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly (readonly [string | undefined, string])[] = [
    [undefined, "end_turn"],
    ["max_tokens", "max_tokens"],
  ];
  for (const [stop, expected] of cases) {
    const fake = await start({
      fallback: stop === undefined ? { text: "t" } : { text: "t", stop },
    });
    try {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
      assert.equal(reply.status, 200, "S8 status");
      const body = JSON.parse(reply.body) as { stop_reason: string };
      assert.equal(body.stop_reason, expected, `S8 stop ${String(stop)}`);
    } finally {
      await fake.close();
    }
  }
});
