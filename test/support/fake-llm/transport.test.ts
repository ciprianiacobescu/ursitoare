import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import {
  FAKE_LLM_HOST,
  FAKE_LLM_KEY_HEADER,
  FAKE_LLM_ORIGIN,
  SHAPE_PATHS,
  startFakeLlm,
} from "./index.ts";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';
const RQ_C0 =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":false}';
const RQ_R0 =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":false}';
const RQ_O0 =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}],"stream":false}';

const PAD_PREFIX =
  '{"model":"m","max_tokens":1,"messages":[{"role":"user","content":"';
const PAD_SUFFIX = '"}]}';

function pad(bytes: number): string {
  return `${PAD_PREFIX}${"x".repeat(bytes - PAD_PREFIX.length - PAD_SUFFIX.length)}${PAD_SUFFIX}`;
}

function H(extra: http.OutgoingHttpHeaders = {}): http.OutgoingHttpHeaders {
  return { host: "llm.fake.test", "content-type": "application/json", ...extra };
}

interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
}

function request(
  base: string,
  method: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body?: string,
): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const req = http.request(
      { host: url.hostname, port: url.port, method, path, headers, agent: false },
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

function post(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Reply> {
  return request(base, "POST", path, headers, body);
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

function assertPass(reply: Reply, label: string): void {
  assert.equal(reply.status, 404, `${label}: status`);
  assert.deepEqual(JSON.parse(reply.body), { error: "fake_llm_no_rule" }, `${label}: body`);
}

test("C-97461760 T14 constants, SHAPE_PATHS and origin are the wire values", async () => {
  assert.equal(typeof startFakeLlm, "function");
  assert.equal(FAKE_LLM_HOST, "llm.fake.test");
  assert.equal(FAKE_LLM_ORIGIN, "https://llm.fake.test");
  assert.equal(FAKE_LLM_KEY_HEADER, "x-fake-llm-key");
  assert.deepEqual(SHAPE_PATHS, {
    anthropic_messages: "/v1/messages",
    openai_responses: "/v1/responses",
    openai_chat: "/v1/chat/completions",
    ollama_chat: "/api/chat",
  });

  const fake = await start();
  try {
    assert.match(fake.origin, /^http:\/\/127\.0\.0\.1:[0-9]+$/);
  } finally {
    await fake.close();
  }
});

test("C-97461760 T1 to T4 host, path and method refusals come in the order", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const port = new URL(fake.origin).port;

    const evil = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, host: "evil.test" }),
      RQ_A0,
    );
    assert.equal(evil.status, 421, "T1 status");
    assert.deepEqual(JSON.parse(evil.body), { error: "misdirected_request" }, "T1 body");
    assert.equal(evil.headers["x-fake-llm-auth"], "x-api-key", "T1 auth header");

    const wrongPort = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, host: "127.0.0.1:1" }),
      RQ_A0,
    );
    assert.equal(wrongPort.status, 421, "T2 wrong port status");
    assert.deepEqual(
      JSON.parse(wrongPort.body),
      { error: "misdirected_request" },
      "T2 wrong port body",
    );

    const localPort = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, host: `127.0.0.1:${port}` }),
      RQ_A0,
    );
    assertPass(localPort, "T2 listener port host");

    const upperHost = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, host: "LLM.FAKE.TEST" }),
      RQ_A0,
    );
    assertPass(upperHost, "T2 upper-case host");

    const unknownPath = await post(fake.origin, "/v1/nope", H(K_A), RQ_A0);
    assert.equal(unknownPath.status, 404, "T3 unknown path status");
    assert.deepEqual(JSON.parse(unknownPath.body), { error: "not_found" }, "T3 unknown path body");

    const query = await post(fake.origin, "/v1/messages?x=1", H(K_A), RQ_A0);
    assertPass(query, "T3 query is removed");

    const getKnown = await request(fake.origin, "GET", "/v1/messages", H(K_A));
    assert.equal(getKnown.status, 405, "T4 GET known path status");
    assert.equal(getKnown.headers["allow"], "POST", "T4 allow header");
    assert.deepEqual(
      JSON.parse(getKnown.body),
      { error: "method_not_allowed" },
      "T4 GET known path body",
    );

    const getUnknown = await request(fake.origin, "GET", "/v1/nope", H(K_A));
    assert.equal(getUnknown.status, 404, "T4 GET unknown path is a path refusal");
    assert.deepEqual(
      JSON.parse(getUnknown.body),
      { error: "not_found" },
      "T4 GET unknown path body",
    );

    const getEvil = await request(
      fake.origin,
      "GET",
      "/v1/messages",
      H({ ...K_A, host: "evil.test" }),
    );
    assert.equal(getEvil.status, 421, "T4 GET foreign host is a host refusal");
    assert.deepEqual(
      JSON.parse(getEvil.body),
      { error: "misdirected_request" },
      "T4 GET foreign host body",
    );
  } finally {
    await fake.close();
  }
});

test("C-97461760 T5 to T8 credentials are checked and reported", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const two = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, authorization: "Bearer x", "x-ursitoare-call": "run1:n1:1:1" }),
      RQ_A0,
    );
    assert.equal(two.status, 400, "T5 status");
    assert.deepEqual(JSON.parse(two.body), { error: "two_credentials" }, "T5 body");
    assert.equal(two.headers["x-fake-llm-auth"], "x-api-key", "T5 both credentials report x-api-key");
    assert.equal(two.headers["x-fake-llm-call"], "run1:n1:1:1", "T5 call header is echoed");

    const authOnly = await post(
      fake.origin,
      "/v1/messages",
      H({ "anthropic-version": "2023-06-01", authorization: "Bearer x" }),
      RQ_A0,
    );
    assert.equal(authOnly.status, 401, "T6 authorization only status");
    assert.deepEqual(
      JSON.parse(authOnly.body),
      { error: "missing_credential" },
      "T6 authorization only body",
    );
    assert.equal(
      authOnly.headers["x-fake-llm-auth"],
      "authorization",
      "T6 authorization only auth header",
    );

    const emptyKey = await post(
      fake.origin,
      "/v1/messages",
      H({ "x-api-key": "", "anthropic-version": "2023-06-01" }),
      RQ_A0,
    );
    assert.equal(emptyKey.status, 401, "T6 empty key status");
    assert.deepEqual(JSON.parse(emptyKey.body), { error: "missing_credential" }, "T6 empty key body");
    assert.equal(emptyKey.headers["x-fake-llm-auth"], "x-api-key", "T6 empty key auth header");

    const noVersion = await post(
      fake.origin,
      "/v1/messages",
      H({ "x-api-key": "k-a-4f2c" }),
      RQ_A0,
    );
    assert.equal(noVersion.status, 400, "T6 missing version status");
    assert.deepEqual(
      JSON.parse(noVersion.body),
      { error: "missing_anthropic_version" },
      "T6 missing version body",
    );
    assert.equal(noVersion.headers["x-fake-llm-auth"], "x-api-key", "T6 missing version auth header");

    const bearerShapes: readonly (readonly [string, string])[] = [
      ["/v1/chat/completions", RQ_C0],
      ["/v1/responses", RQ_R0],
    ];
    for (const [path, body] of bearerShapes) {
      const noCredential = await post(fake.origin, path, H(), body);
      assert.equal(noCredential.status, 401, `T7 ${path} no credential status`);
      assert.deepEqual(
        JSON.parse(noCredential.body),
        { error: "missing_credential" },
        `T7 ${path} no credential body`,
      );
      assert.equal(
        noCredential.headers["x-fake-llm-auth"],
        "none",
        `T7 ${path} no credential auth header`,
      );

      const emptyBearer = await post(fake.origin, path, H({ authorization: "Bearer " }), body);
      assert.equal(emptyBearer.status, 401, `T7 ${path} empty bearer status`);
      assert.deepEqual(
        JSON.parse(emptyBearer.body),
        { error: "missing_credential" },
        `T7 ${path} empty bearer body`,
      );

      const basic = await post(fake.origin, path, H({ authorization: "Basic abc" }), body);
      assert.equal(basic.status, 401, `T7 ${path} basic status`);
      assert.deepEqual(
        JSON.parse(basic.body),
        { error: "missing_credential" },
        `T7 ${path} basic body`,
      );

      const lower = await post(fake.origin, path, H({ authorization: "bearer lower-1" }), body);
      assertPass(lower, `T7 ${path} lower-case bearer`);
      assert.equal(
        lower.headers["x-fake-llm-auth"],
        "authorization",
        `T7 ${path} lower-case bearer auth header`,
      );
    }

    const ollamaCases: readonly (readonly [http.OutgoingHttpHeaders, string])[] = [
      [{}, "none"],
      [{ "x-fake-llm-key": "PH-7e3a" }, "none"],
      [{ authorization: "Bearer zz" }, "authorization"],
      [{ "x-api-key": "zz" }, "x-api-key"],
    ];
    for (const [extra, authSeen] of ollamaCases) {
      const reply = await post(fake.origin, "/api/chat", H(extra), RQ_O0);
      assertPass(reply, `T8 ollama ${authSeen}`);
      assert.equal(reply.headers["x-fake-llm-auth"], authSeen, `T8 ollama ${authSeen} auth header`);
    }
  } finally {
    await fake.close();
  }
});

test("C-97461760 T9 and T10 strict and non-strict bodies are refused", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const shapes: readonly (readonly [string, http.OutgoingHttpHeaders])[] = [
      ["/v1/messages", K_A],
      ["/v1/chat/completions", K_B],
      ["/v1/responses", K_B],
      ["/api/chat", {}],
    ];
    for (const [path, credential] of shapes) {
      for (const body of ["{", "[]", '{"model":"m"}']) {
        const reply = await post(fake.origin, path, H(credential), body);
        assert.equal(reply.status, 400, `T9 ${path} ${body}: status`);
        assert.deepEqual(
          JSON.parse(reply.body),
          { error: "invalid_body" },
          `T9 ${path} ${body}: body`,
        );
      }
    }

    const anthropicBodies: readonly string[] = [
      '{"model":"m","messages":[{"role":"user","content":"hi"}]}',
      '{"model":"m","messages":[{"role":"user","content":"hi"}],"max_tokens":0}',
      '{"model":"m","max_tokens":1,"messages":[]}',
    ];
    for (const body of anthropicBodies) {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), body);
      assert.equal(reply.status, 400, `T9 anthropic ${body}: status`);
      assert.deepEqual(
        JSON.parse(reply.body),
        { error: "invalid_body" },
        `T9 anthropic ${body}: body`,
      );
    }

    const shapeBodies: readonly (readonly [string, http.OutgoingHttpHeaders, string])[] = [
      [
        "/v1/chat/completions",
        K_B,
        '{"model":"m","messages":[{"role":"user","content":"hi"}],"stream":"yes"}',
      ],
      ["/v1/responses", K_B, '{"model":"m","input":7}'],
      ["/api/chat", {}, '{"messages":[{"role":"user","content":"hi"}]}'],
    ];
    for (const [path, credential, body] of shapeBodies) {
      const reply = await post(fake.origin, path, H(credential), body);
      assert.equal(reply.status, 400, `T9 ${path}: status`);
      assert.deepEqual(JSON.parse(reply.body), { error: "invalid_body" }, `T9 ${path}: body`);
    }
  } finally {
    await fake.close();
  }

  const loose = await start({ strict: false });
  try {
    const passes = await post(
      loose.origin,
      "/v1/messages",
      H(K_A),
      '{"model":"m","messages":[{"role":"user","content":"hi"}]}',
    );
    assertPass(passes, "T10 strict false body without max_tokens");

    for (const body of ["{", "[]"]) {
      const reply = await post(loose.origin, "/v1/messages", H(K_A), body);
      assert.equal(reply.status, 400, `T10 strict false ${body}: status`);
      assert.deepEqual(JSON.parse(reply.body), { error: "invalid_body" }, `T10 strict false ${body}: body`);
    }
  } finally {
    await loose.close();
  }
});

test("C-97461760 T11 and T13 size, body and precedence refusals", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const atCap = await post(fake.origin, "/v1/messages", H(K_A), pad(1048576));
    assertPass(atCap, "T11 exactly the cap passes");

    const overCap = await post(fake.origin, "/v1/messages", H(K_A), pad(1048577));
    assert.equal(overCap.status, 413, "T11 one byte over the cap status");
    assert.deepEqual(JSON.parse(overCap.body), { error: "body_too_large" }, "T11 over cap body");

    const rawOverCap = await post(fake.origin, "/v1/messages", H(K_A), "x".repeat(1048577));
    assert.equal(rawOverCap.status, 413, "T11 non-JSON over the cap status");
    assert.deepEqual(
      JSON.parse(rawOverCap.body),
      { error: "body_too_large" },
      "T11 non-JSON over the cap body",
    );

    const evilFirst = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, authorization: "Bearer x", host: "evil.test" }),
      "{",
    );
    assert.equal(evilFirst.status, 421, "T13 host precedes credentials and body");
    assert.deepEqual(
      JSON.parse(evilFirst.body),
      { error: "misdirected_request" },
      "T13 host first body",
    );

    const credentialsFirst = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, authorization: "Bearer x" }),
      "{",
    );
    assert.equal(credentialsFirst.status, 400, "T13 credentials precede the body");
    assert.deepEqual(
      JSON.parse(credentialsFirst.body),
      { error: "two_credentials" },
      "T13 credentials first body",
    );

    const missingCredentialFirst = await post(fake.origin, "/v1/chat/completions", H(), "{");
    assert.equal(missingCredentialFirst.status, 401, "T13 missing credential precedes the body");
    assert.deepEqual(
      JSON.parse(missingCredentialFirst.body),
      { error: "missing_credential" },
      "T13 missing credential first body",
    );

    const sizeFirst = await post(fake.origin, "/v1/messages", H(K_A), "x".repeat(1048577));
    assert.equal(sizeFirst.status, 413, "T13 size precedes body parsing");
    assert.deepEqual(JSON.parse(sizeFirst.body), { error: "body_too_large" }, "T13 size first body");
  } finally {
    await fake.close();
  }
});

test("C-97461760 T12 a passing request with no rule is 404 fake_llm_no_rule", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
    assert.equal(reply.status, 404, "T12 default fake status");
    assert.deepEqual(JSON.parse(reply.body), { error: "fake_llm_no_rule" }, "T12 default fake body");
    assert.equal(reply.headers["x-fake-llm-call"], undefined, "T12 no call header without one sent");
  } finally {
    await fake.close();
  }

  const noFallback = await start({ fallback: null });
  try {
    const reply = await post(noFallback.origin, "/v1/messages", H(K_A), RQ_A);
    assert.equal(reply.status, 404, "T12 null fallback status");
    assert.deepEqual(
      JSON.parse(reply.body),
      { error: "fake_llm_no_rule" },
      "T12 null fallback body",
    );
  } finally {
    await noFallback.close();
  }
});

test("C-97461760 T15 the diagnostic headers are present and the call header is optional", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assertPass(reply, "T15 passing request");
    assert.equal(reply.headers["x-fake-llm-auth"], "x-api-key", "T15 auth header present");
    assert.equal(reply.headers["x-fake-llm-call"], undefined, "T15 call header absent");
  } finally {
    await fake.close();
  }
});
