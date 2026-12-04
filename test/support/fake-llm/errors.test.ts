import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const API_KEY = "k" + "-" + "a-" + "4f" + "2c";
const BEARER_TOKEN = "k" + "-" + "b-" + "91" + "d7";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": API_KEY,
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer " + BEARER_TOKEN };

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"SECRET-PROMPT"}],"stream":true}';
const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';
const RQ_C =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"SECRET-PROMPT"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true}}';
const RQ_R =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"SECRET-PROMPT"}],"max_output_tokens":64,"stream":true}';
const RQ_O =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"SECRET-PROMPT"}],"stream":true}';

function H(extra: http.OutgoingHttpHeaders = {}): http.OutgoingHttpHeaders {
  return { host: "llm.fake.test", "content-type": "application/json", ...extra };
}

interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  sentAt: number;
  statusAt: number;
}

function post(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const sentAt = Date.now();
    let statusAt = 0;
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path, headers, agent: false },
      (res) => {
        statusAt = Date.now();
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
            sentAt,
            statusAt,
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

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

function contentType(reply: Reply): string {
  return String(reply.headers["content-type"] ?? "");
}

function keepsPrompt(reply: Reply): boolean {
  return (
    reply.body.includes("SECRET-PROMPT") || JSON.stringify(reply.headers).includes("SECRET-PROMPT")
  );
}

const E1_BODY: unknown = {
  type: "error",
  error: { type: "overloaded_error", message: "fake llm error 529" },
};

test("C-1c7aee84 E1 E4 status replies are JSON errors in four shapes", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly {
    name: string;
    path: string;
    headers: http.OutgoingHttpHeaders;
    body: string;
    status: number;
    expected: unknown;
  }[] = [
    {
      name: "E1",
      path: "/v1/messages",
      headers: H(K_A),
      body: RQ_A,
      status: 529,
      expected: E1_BODY,
    },
    {
      name: "E2",
      path: "/v1/chat/completions",
      headers: H(K_B),
      body: RQ_C,
      status: 429,
      expected: {
        error: { message: "fake llm error 429", type: "rate_limit_error", param: null, code: null },
      },
    },
    {
      name: "E3",
      path: "/v1/responses",
      headers: H(K_B),
      body: RQ_R,
      status: 401,
      expected: {
        error: { message: "fake llm error 401", type: "invalid_request_error", param: null, code: null },
      },
    },
    {
      name: "E4",
      path: "/api/chat",
      headers: H(),
      body: RQ_O,
      status: 500,
      expected: { error: "fake llm error 500" },
    },
  ];
  for (const entry of cases) {
    const fake = await start({ fallback: { status: entry.status } });
    try {
      const reply = await post(fake.origin, entry.path, entry.headers, entry.body);
      assert.equal(reply.status, entry.status, `${entry.name} status`);
      assert.match(contentType(reply), /application\/json/, `${entry.name} JSON content type`);
      assert.doesNotMatch(contentType(reply), /event-stream/, `${entry.name} is not a stream`);
      assert.doesNotMatch(reply.body, /^event:|^data:/m, `${entry.name} has no events`);
      assert.deepEqual(parseBody(reply.body), entry.expected, `${entry.name} body`);
      assert.equal(keepsPrompt(reply), false, `${entry.name} holds no prompt text`);
    } finally {
      await fake.close();
    }
  }
});

test("C-1c7aee84 E5 Anthropic error type follows the status", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly (readonly [number, string])[] = [
    [400, "invalid_request_error"],
    [401, "authentication_error"],
    [403, "permission_error"],
    [404, "not_found_error"],
    [429, "rate_limit_error"],
    [500, "api_error"],
    [529, "overloaded_error"],
  ];
  for (const [status, type] of cases) {
    const fake = await start({ fallback: { status } });
    try {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
      assert.equal(reply.status, status, `E5 anthropic ${String(status)} status`);
      assert.deepEqual(
        parseBody(reply.body),
        { type: "error", error: { type, message: `fake llm error ${String(status)}` } },
        `E5 anthropic ${String(status)} body`,
      );
      assert.equal(keepsPrompt(reply), false, `E5 anthropic ${String(status)} holds no prompt`);
    } finally {
      await fake.close();
    }
  }
});

test("C-1c7aee84 E5 OpenAI error type follows the status", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly (readonly [number, string])[] = [
    [400, "invalid_request_error"],
    [401, "invalid_request_error"],
    [403, "invalid_request_error"],
    [404, "invalid_request_error"],
    [429, "rate_limit_error"],
    [500, "server_error"],
  ];
  for (const [status, type] of cases) {
    const fake = await start({ fallback: { status } });
    try {
      const shapes = [
        { name: "chat", path: "/v1/chat/completions", body: RQ_C },
        { name: "responses", path: "/v1/responses", body: RQ_R },
      ] as const;
      for (const shape of shapes) {
        const reply = await post(fake.origin, shape.path, H(K_B), shape.body);
        assert.equal(reply.status, status, `E5 ${shape.name} ${String(status)} status`);
        assert.match(
          contentType(reply),
          /application\/json/,
          `E5 ${shape.name} ${String(status)} JSON content type`,
        );
        assert.deepEqual(
          parseBody(reply.body),
          {
            error: {
              message: `fake llm error ${String(status)}`,
              type,
              param: null,
              code: null,
            },
          },
          `E5 ${shape.name} ${String(status)} body`,
        );
        assert.equal(
          keepsPrompt(reply),
          false,
          `E5 ${shape.name} ${String(status)} holds no prompt`,
        );
      }
    } finally {
      await fake.close();
    }
  }
});

test("C-1c7aee84 E6 a buffered delayed error keeps its body after the delay", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { status: 529, headerDelayMs: 150 } });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(reply.status, 529, "E6 buffered status");
    assert.ok(reply.statusAt - reply.sentAt >= 75, "E6 buffered status line is delayed");
    assert.match(contentType(reply), /application\/json/, "E6 buffered JSON content type");
    assert.deepEqual(parseBody(reply.body), E1_BODY, "E6 buffered body");
    assert.equal(keepsPrompt(reply), false, "E6 buffered answer holds no prompt");
  } finally {
    await fake.close();
  }

  const streamed = await start({ fallback: { status: 529, headerDelayMs: 150 } });
  try {
    const reply = await post(streamed.origin, "/v1/messages", H(K_A), RQ_A);
    assert.equal(reply.status, 529, "E6 stream status");
    assert.ok(reply.statusAt - reply.sentAt >= 75, "E6 stream status line is delayed");
    assert.match(contentType(reply), /application\/json/, "E6 stream JSON content type");
    assert.deepEqual(parseBody(reply.body), E1_BODY, "E6 stream body");
    assert.equal(keepsPrompt(reply), false, "E6 stream answer holds no prompt");
  } finally {
    await streamed.close();
  }
});
