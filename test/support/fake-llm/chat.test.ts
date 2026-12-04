import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

const RQ_C =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true}}';
const RQ_C1 =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true}';
const RQ_C0 =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":false}';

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

function chatChunk(fields: Record<string, unknown>): Record<string, unknown> {
  return {
    id: "chatcmpl-fake-1",
    object: "chat.completion.chunk",
    created: 1700000000,
    model: "gpt-x",
    ...fields,
  };
}

const DELTAS = ["hell", "o wo", "rld"] as const;

const USAGE = { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 };

function withUsage(): unknown[] {
  return [
    chatChunk({
      choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }],
      usage: null,
    }),
    ...DELTAS.map((text) =>
      chatChunk({
        choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
        usage: null,
      }),
    ),
    chatChunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage: null }),
    chatChunk({ choices: [], usage: USAGE }),
    "[DONE]",
  ];
}

function withoutUsage(): unknown[] {
  return [
    chatChunk({
      choices: [{ index: 0, delta: { role: "assistant", content: "" }, finish_reason: null }],
    }),
    ...DELTAS.map((text) =>
      chatChunk({
        choices: [{ index: 0, delta: { content: text }, finish_reason: null }],
      }),
    ),
    chatChunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }] }),
    "[DONE]",
  ];
}

test("C-ae11ba64 C1 buffered Chat answer is one completion", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(reply.status, 200, "C1 status");
    assert.match(String(reply.headers["content-type"]), /application\/json/, "C1 content type");
    assert.deepEqual(
      JSON.parse(reply.body),
      {
        id: "chatcmpl-fake-1",
        object: "chat.completion",
        created: 1700000000,
        model: "gpt-x",
        choices: [
          {
            index: 0,
            message: { role: "assistant", content: "hello world", refusal: null },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 },
      },
      "C1 body",
    );
  } finally {
    await fake.close();
  }
});

test("C-ae11ba64 C2 streaming Chat with usage is seven records", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C);
    assert.equal(reply.status, 200, "C2 status");
    assert.match(
      String(reply.headers["content-type"]),
      /text\/event-stream/,
      "C2 content type",
    );

    const records = parseSse(reply.body);
    assert.deepEqual(
      records.map((record) => record.event),
      records.map(() => null),
      "C2 no event line",
    );
    assert.deepEqual(
      records.map((record) => record.data),
      withUsage(),
      "C2 records",
    );
  } finally {
    await fake.close();
  }
});

test("C-ae11ba64 C3 streaming Chat without usage is six records and no usage text", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C1);
    assert.equal(reply.status, 200, "C3 status");
    assert.match(
      String(reply.headers["content-type"]),
      /text\/event-stream/,
      "C3 content type",
    );

    const records = parseSse(reply.body);
    assert.deepEqual(
      records.map((record) => record.event),
      records.map(() => null),
      "C3 no event line",
    );
    assert.deepEqual(
      records.map((record) => record.data),
      withoutUsage(),
      "C3 records",
    );
    assert.equal(reply.body.includes("usage"), false, "C3 no usage text anywhere");
  } finally {
    await fake.close();
  }
});

test("C-ae11ba64 C4 Chat finish_reason carries the reply stop", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "t", stop: "length" } });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(reply.status, 200, "C4 status");
    const body = JSON.parse(reply.body) as {
      choices: { finish_reason: string }[];
    };
    assert.equal(body.choices[0]?.finish_reason, "length", "C4 finish_reason length");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S6 Chat default usage is prompt 2 and completion 3", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "hello world" } });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(reply.status, 200, "S6 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      choices: { message: { content: string } }[];
      usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
    };
    assert.equal(body.model, "gpt-x", "S6 model defaults to the request model");
    assert.equal(body.choices[0]?.message.content, "hello world", "S6 text");
    assert.deepEqual(
      body.usage,
      { prompt_tokens: 2, completion_tokens: 3, total_tokens: 5 },
      "S6 default usage",
    );
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S7 Chat explicit usage and model snap-2", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hi", usage: { input: 5, output: 1 }, model: "snap-2" },
  });
  try {
    const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(reply.status, 200, "S7 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      choices: { message: { content: string } }[];
      usage: { prompt_tokens: number; completion_tokens: number };
    };
    assert.equal(body.model, "snap-2", "S7 reported model");
    assert.equal(body.choices[0]?.message.content, "hi", "S7 text");
    assert.equal(body.usage.prompt_tokens, 5, "S7 explicit input usage");
    assert.equal(body.usage.completion_tokens, 1, "S7 explicit output usage");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S8 Chat stop defaults and is overridden", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly (readonly [string | undefined, string])[] = [
    [undefined, "stop"],
    ["length", "length"],
  ];
  for (const [stop, expected] of cases) {
    const fake = await start({
      fallback: stop === undefined ? { text: "t" } : { text: "t", stop },
    });
    try {
      const reply = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
      assert.equal(reply.status, 200, "S8 status");
      const body = JSON.parse(reply.body) as {
        choices: { finish_reason: string }[];
      };
      assert.equal(body.choices[0]?.finish_reason, expected, `S8 stop ${String(stop)}`);
    } finally {
      await fake.close();
    }
  }
});
