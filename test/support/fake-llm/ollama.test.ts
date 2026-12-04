import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const RQ_O =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}]}';
const RQ_OS =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}],"stream":true}';
const RQ_O0 =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}],"stream":false}';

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

function parseNdjson(text: string): unknown[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line) as unknown);
}

const DELTAS = ["hell", "o wo", "rld"] as const;

function deltaLine(content: string): Record<string, unknown> {
  return {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content },
    done: false,
  };
}

function finalLine(
  content: string,
  promptEvalCount = 11,
  evalCount = 2,
  doneReason = "stop",
): Record<string, unknown> {
  return {
    model: "qwen3:0.6b",
    created_at: "2026-01-01T00:00:00Z",
    message: { role: "assistant", content },
    done: true,
    done_reason: doneReason,
    total_duration: 1,
    load_duration: 1,
    prompt_eval_count: promptEvalCount,
    prompt_eval_duration: 1,
    eval_count: evalCount,
    eval_duration: 1,
  };
}

function streamed(): unknown[] {
  return [...DELTAS.map(deltaLine), finalLine("")];
}

test("C-32e01dd4 O1 O2 Ollama streams four NDJSON lines without stream and with stream true", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const implicit = await post(fake.origin, "/api/chat", H(), RQ_O);
    assert.equal(implicit.status, 200, "O1 status");
    assert.match(
      String(implicit.headers["content-type"]),
      /application\/x-ndjson/,
      "O1 content type",
    );
    assert.deepEqual(parseNdjson(implicit.body), streamed(), "O1 four lines");

    const explicit = await post(fake.origin, "/api/chat", H(), RQ_OS);
    assert.equal(explicit.status, 200, "O2 status");
    assert.match(
      String(explicit.headers["content-type"]),
      /application\/x-ndjson/,
      "O2 content type",
    );
    assert.deepEqual(parseNdjson(explicit.body), streamed(), "O2 four lines");
  } finally {
    await fake.close();
  }
});

test("C-32e01dd4 O3 Ollama stream false answers one JSON object with the whole text", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/api/chat", H(), RQ_O0);
    assert.equal(reply.status, 200, "O3 status");
    assert.match(
      String(reply.headers["content-type"]),
      /application\/json/,
      "O3 content type",
    );
    assert.deepEqual(JSON.parse(reply.body), finalLine("hello world"), "O3 one object");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S6 Ollama default usage is prompt 2 and eval 3", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "hello world" } });
  try {
    const reply = await post(fake.origin, "/api/chat", H(), RQ_O0);
    assert.equal(reply.status, 200, "S6 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      message: { content: string };
      prompt_eval_count: number;
      eval_count: number;
    };
    assert.equal(body.model, "qwen3:0.6b", "S6 model defaults to the request model");
    assert.equal(body.message.content, "hello world", "S6 text");
    assert.equal(body.prompt_eval_count, 2, "S6 default input usage");
    assert.equal(body.eval_count, 3, "S6 default output usage");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S7 Ollama explicit usage and model snap-2", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hi", usage: { input: 5, output: 1 }, model: "snap-2" },
  });
  try {
    const reply = await post(fake.origin, "/api/chat", H(), RQ_O0);
    assert.equal(reply.status, 200, "S7 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      message: { content: string };
      prompt_eval_count: number;
      eval_count: number;
    };
    assert.equal(body.model, "snap-2", "S7 reported model");
    assert.equal(body.message.content, "hi", "S7 text");
    assert.equal(body.prompt_eval_count, 5, "S7 explicit input usage");
    assert.equal(body.eval_count, 1, "S7 explicit output usage");
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S8 Ollama done_reason defaults and follows stop", async () => {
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
      const reply = await post(fake.origin, "/api/chat", H(), RQ_O0);
      assert.equal(reply.status, 200, "S8 status");
      const body = JSON.parse(reply.body) as { done_reason: string };
      assert.equal(body.done_reason, expected, `S8 done_reason ${String(stop)}`);
    } finally {
      await fake.close();
    }
  }
});
