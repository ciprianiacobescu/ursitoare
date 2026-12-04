import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmCall, FakeLlmOptions } from "./index.ts";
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
const RQ_C0 =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":false}';
const RQ_R =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":true}';
const RQ_O =
  '{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}]}';

const SCHEMA =
  '{"type":"object","properties":{"vendor":{"type":"string"},"amount":{"type":"number"}},"required":["vendor"]}';

const RB_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true,"temperature":0}';
const RB_C = `{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true},"response_format":{"type":"json_schema","json_schema":{"name":"output","schema":${SCHEMA},"strict":true}}}`;
const RB_R = `{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":true,"text":{"format":{"type":"json_schema","name":"output","schema":${SCHEMA},"strict":true}}}`;
const RB_O = `{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}],"stream":true,"options":{"num_predict":64,"temperature":0},"format":${SCHEMA},"think":false}`;

const PAD_PREFIX = '{"model":"m","max_tokens":1,"messages":[{"role":"user","content":"';
const PAD_SUFFIX = '"}]}';

function pad(bytes: number): string {
  return `${PAD_PREFIX}${"x".repeat(bytes - PAD_PREFIX.length - PAD_SUFFIX.length)}${PAD_SUFFIX}`;
}

function digest(text: string): string {
  return createHash("sha256").update(Buffer.from(text, "utf8")).digest("hex");
}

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

function callsOf(fake: FakeLlm, filter?: { shape?: FakeLlmCall["shape"]; callHeader?: string }): FakeLlmCall[] {
  let captured: FakeLlmCall[] | undefined;
  assert.doesNotThrow(() => {
    captured = fake.calls(filter);
  });
  assert.ok(captured !== undefined, "calls() returned records");
  return captured;
}

const F0_FALLBACK = { text: "hello world", usage: { input: 11, output: 2 } };

test("C-055aab85 Q1 the four adapter-shaped bodies are recorded", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    await post(fake.origin, "/v1/messages", H({ ...K_A, "x-ursitoare-call": "run1:n1:1:1" }), RB_A);
    await post(
      fake.origin,
      "/v1/chat/completions",
      H({ ...K_B, "x-ursitoare-call": "run1:n1:1:2" }),
      RB_C,
    );
    await post(fake.origin, "/v1/responses", H({ ...K_B, "x-ursitoare-call": "run1:n1:1:3" }), RB_R);
    await post(fake.origin, "/api/chat", H({ "x-ursitoare-call": "run1:n1:1:4" }), RB_O);

    const expected: FakeLlmCall[] = [
      {
        seq: 1,
        shape: "anthropic_messages",
        path: "/v1/messages",
        host: "llm.fake.test",
        model: "claude-x",
        stream: true,
        callHeader: "run1:n1:1:1",
        authSeen: "x-api-key",
        bodySha256: digest(RB_A),
        system: "S-A",
        user: "U-A",
        schemaKeys: [],
        ruleId: null,
        status: 200,
      },
      {
        seq: 2,
        shape: "openai_chat",
        path: "/v1/chat/completions",
        host: "llm.fake.test",
        model: "gpt-x",
        stream: true,
        callHeader: "run1:n1:1:2",
        authSeen: "authorization",
        bodySha256: digest(RB_C),
        system: "S-C",
        user: "U-C",
        schemaKeys: ["amount", "vendor"],
        ruleId: null,
        status: 200,
      },
      {
        seq: 3,
        shape: "openai_responses",
        path: "/v1/responses",
        host: "llm.fake.test",
        model: "gpt-r",
        stream: true,
        callHeader: "run1:n1:1:3",
        authSeen: "authorization",
        bodySha256: digest(RB_R),
        system: "S-R",
        user: "U-R",
        schemaKeys: ["amount", "vendor"],
        ruleId: null,
        status: 200,
      },
      {
        seq: 4,
        shape: "ollama_chat",
        path: "/api/chat",
        host: "llm.fake.test",
        model: "qwen3:0.6b",
        stream: true,
        callHeader: "run1:n1:1:4",
        authSeen: "none",
        bodySha256: digest(RB_O),
        system: "S-O",
        user: "U-O",
        schemaKeys: ["amount", "vendor"],
        ruleId: null,
        status: 200,
      },
    ];
    assert.deepEqual(callsOf(fake), expected);
  } finally {
    await fake.close();
  }
});

test("C-055aab85 Q2 content arrays, left-out roles and schemas flatten", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    const anthropicBody =
      '{"model":"m1","max_tokens":5,"system":[{"type":"text","text":"S1"},{"type":"text","text":"S2"}],"messages":[{"role":"user","content":[{"type":"text","text":"a"},{"type":"text","text":"b"}]},{"role":"assistant","content":"skip"},{"role":"user","content":"c"}],"stream":false}';
    const chatBody =
      '{"model":"m2","messages":[{"role":"developer","content":"D1"},{"role":"system","content":"S1"},{"role":"user","content":[{"type":"text","text":"u1"}]},{"role":"assistant","content":"skip"},{"role":"tool","content":"t"}],"stream":false}';
    const responsesInstructions =
      '{"model":"m3","instructions":"I1","input":"plain user","stream":false}';
    const responsesItems =
      '{"model":"m3","input":[{"role":"developer","content":"D2"},{"role":"user","content":[{"type":"input_text","text":"x"},{"type":"input_text","text":"y"}]},{"type":"function_call_output","output":"z"}],"stream":false}';
    const ollamaBody =
      '{"model":"m4","messages":[{"role":"user","content":"U-O"}],"format":"json","stream":false}';

    await post(fake.origin, "/v1/messages", H(K_A), anthropicBody);
    await post(fake.origin, "/v1/chat/completions", H(K_B), chatBody);
    await post(fake.origin, "/v1/responses", H(K_B), responsesInstructions);
    await post(fake.origin, "/v1/responses", H(K_B), responsesItems);
    await post(fake.origin, "/api/chat", H(), ollamaBody);

    assert.deepEqual(
      callsOf(fake).map((call) => [call.shape, call.system, call.user, call.schemaKeys]),
      [
        ["anthropic_messages", "S1S2", "ab\nc", []],
        ["openai_chat", "D1\nS1", "u1", []],
        ["openai_responses", "I1", "plain user", []],
        ["openai_responses", "D2", "xy", []],
        ["ollama_chat", "", "U-O", []],
      ],
    );
  } finally {
    await fake.close();
  }
});

test("C-055aab85 Q3 calls can be filtered by shape and call header", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    await post(fake.origin, "/v1/messages", H({ ...K_A, "x-ursitoare-call": "c1" }), RQ_A0);
    await post(fake.origin, "/v1/chat/completions", H({ ...K_B, "x-ursitoare-call": "c2" }), RQ_C0);
    await post(fake.origin, "/v1/messages", H({ ...K_A, "x-ursitoare-call": "c1" }), RQ_A0);

    assert.deepEqual(
      callsOf(fake, { shape: "anthropic_messages" }).map((call) => call.seq),
      [1, 3],
    );
    assert.deepEqual(
      callsOf(fake, { callHeader: "c1" }).map((call) => call.seq),
      [1, 3],
    );
    assert.deepEqual(callsOf(fake, { shape: "openai_chat", callHeader: "c1" }), []);
    assert.deepEqual(
      callsOf(fake, { callHeader: "c2" }).map((call) => call.seq),
      [2],
    );
    assert.deepEqual(
      callsOf(fake).map((call) => call.seq),
      [1, 2, 3],
    );
  } finally {
    await fake.close();
  }
});

test("C-055aab85 Q4 a mutated copy does not reach the next calls()", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    await post(fake.origin, "/v1/chat/completions", H(K_B), RB_C);
    const first = callsOf(fake)[0];
    assert.ok(first !== undefined, "one record");
    first.model = "x";
    first.schemaKeys.push("z");

    const next = callsOf(fake)[0];
    assert.ok(next !== undefined, "one record after mutation");
    assert.equal(next.model, "gpt-x", "model survives the mutation");
    assert.deepEqual(next.schemaKeys, ["amount", "vendor"], "schemaKeys survive the mutation");
  } finally {
    await fake.close();
  }
});

test("C-055aab85 Q5 and Q6 no credential, placeholder or forged value is recorded", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    const replies = [
      await post(fake.origin, "/v1/messages", H({ ...K_A, "x-forged": "FORGED-1" }), RQ_A),
      await post(fake.origin, "/v1/chat/completions", H({ ...K_B, "x-forged": "FORGED-1" }), RQ_C),
      await post(fake.origin, "/v1/responses", H({ ...K_B, "x-forged": "FORGED-1" }), RQ_R),
      await post(
        fake.origin,
        "/api/chat",
        H({ "x-forged": "FORGED-1", "x-fake-llm-key": "PH-7e3a" }),
        RQ_O,
      ),
    ];
    const records = callsOf(fake);
    assert.equal(records.length, 4, "four records");
    const everything = `${JSON.stringify(records)}\n${JSON.stringify(replies.map((reply) => reply.headers))}`;
    for (const secret of ["k-a-4f2c", "k-b-91d7", "PH-7e3a", "FORGED-1"]) {
      assert.ok(!everything.includes(secret), `no ${secret} in records or answer headers`);
    }

    await fake.close();
    assert.deepEqual(callsOf(fake), records, "calls() still answers after close()");
  } finally {
    await fake.close();
  }
});

test("C-055aab85 Q7 the record keeps the path without query and the lower-cased host", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: F0_FALLBACK });
  try {
    await post(fake.origin, "/v1/messages?x=1", H({ ...K_A, host: "LLM.FAKE.TEST" }), RQ_A0);
    const record = callsOf(fake)[0];
    assert.ok(record !== undefined, "one record");
    assert.equal(record.path, "/v1/messages", "query removed");
    assert.equal(record.host, "llm.fake.test", "host lower-cased");
  } finally {
    await fake.close();
  }
});

test("C-055aab85 T1 a foreign host records nothing", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const reply = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, host: "evil.test" }),
      RQ_A0,
    );
    assert.equal(reply.status, 421);
    assert.deepEqual(callsOf(fake), []);
  } finally {
    await fake.close();
  }
});

test("C-055aab85 T5 a refused request is recorded with empty prompt facts", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const reply = await post(
      fake.origin,
      "/v1/messages",
      H({ ...K_A, authorization: "Bearer x", "x-ursitoare-call": "run1:n1:1:1" }),
      RQ_A0,
    );
    assert.equal(reply.status, 400);
    assert.deepEqual(callsOf(fake), [
      {
        seq: 1,
        shape: "anthropic_messages",
        path: "/v1/messages",
        host: "llm.fake.test",
        model: "",
        stream: false,
        callHeader: "run1:n1:1:1",
        authSeen: "x-api-key",
        bodySha256: digest(RQ_A0),
        system: "",
        user: "",
        schemaKeys: [],
        ruleId: null,
        status: 400,
      },
    ]);
  } finally {
    await fake.close();
  }
});

test("C-055aab85 T10 a non-strict body is still recorded", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ strict: false });
  try {
    const body = '{"model":"m","messages":[{"role":"user","content":"hi"}]}';
    const reply = await post(fake.origin, "/v1/messages", H(K_A), body);
    assert.equal(reply.status, 404);
    const record = callsOf(fake)[0];
    assert.ok(record !== undefined, "one record");
    assert.equal(record.model, "m", "model recorded");
  } finally {
    await fake.close();
  }
});

test("C-055aab85 T11 a body over the cap records the empty-body digest", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), pad(1048577));
    assert.equal(reply.status, 413);
    const record = callsOf(fake)[0];
    assert.ok(record !== undefined, "one record");
    assert.equal(record.status, 413, "status recorded");
    assert.equal(record.bodySha256, digest(""), "the empty body is hashed");
  } finally {
    await fake.close();
  }
});

test("C-055aab85 T12 a no-rule answer is recorded with ruleId null", async () => {
  assert.equal(typeof startFakeLlm, "function");
  for (const fallback of [undefined, null] as const) {
    const fake = await start(fallback === undefined ? {} : { fallback });
    try {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
      assert.equal(reply.status, 404);
      assert.equal(reply.headers["x-fake-llm-call"], undefined, "no call header without one sent");
      const record = callsOf(fake)[0];
      assert.ok(record !== undefined, "one record");
      assert.equal(record.status, 404, "status");
      assert.equal(record.ruleId, null, "ruleId");
      assert.equal(record.model, "claude-x", "model");
    } finally {
      await fake.close();
    }
  }
});
