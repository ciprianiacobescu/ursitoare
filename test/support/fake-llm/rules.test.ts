import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions, FakeLlmRule } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';
const RQ_C0 =
  '{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":false}';
const RQ_R0 =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":false}';

const SCHEMA =
  '{"type":"object","properties":{"vendor":{"type":"string"},"amount":{"type":"number"}},"required":["vendor"]}';
const RB_C = `{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":false,"response_format":{"type":"json_schema","json_schema":{"name":"output","schema":${SCHEMA},"strict":true}}}`;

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

async function assertStartRejects(opts: FakeLlmOptions, label: string): Promise<void> {
  const started = await attempt(() => startFakeLlm(opts));
  if (!isThrown(started)) {
    await started.close();
    assert.fail(`${label}: startFakeLlm accepted an invalid option`);
  }
  assert.ok(started.thrown instanceof RangeError, `${label}: RangeError`);
}

function anthropicText(reply: Reply): string {
  const body = JSON.parse(reply.body) as { content: { text: string }[] };
  const first = body.content[0];
  assert.ok(first !== undefined, "anthropic content has a text part");
  return first.text;
}

function chatText(reply: Reply): string {
  const body = JSON.parse(reply.body) as { choices: { message: { content: string } }[] };
  const first = body.choices[0];
  assert.ok(first !== undefined, "chat has a choice");
  return first.message.content;
}

function ruleIds(fake: FakeLlm): (string | null)[] {
  let captured: (string | null)[] | undefined;
  assert.doesNotThrow(() => {
    captured = fake.calls().map((call) => call.ruleId);
  });
  assert.ok(captured !== undefined, "calls() returned records");
  return captured;
}

test("C-c63f2eff S1 the first matching rule answers and ruleId names it", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    rules: [
      { id: "r1", when: { userIncludes: "U-A" }, reply: { text: "first" } },
      { id: "r2", when: {}, reply: { text: "second" } },
    ],
  });
  try {
    const anthropic = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(anthropic.status, 200, "S1 anthropic status");
    assert.equal(anthropicText(anthropic), "first", "S1 anthropic text");

    const chat = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(chat.status, 200, "S1 chat status");
    assert.equal(chatText(chat), "second", "S1 chat text");

    assert.deepEqual(ruleIds(fake), ["r1", "r2"], "S1 ruleId in the records");
  } finally {
    await fake.close();
  }
});

test("C-c63f2eff S2 a reply list answers one two two", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    rules: [{ id: "lst", when: {}, reply: [{ text: "one" }, { text: "two" }] }],
  });
  try {
    const texts: string[] = [];
    for (let call = 0; call < 3; call += 1) {
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
      assert.equal(reply.status, 200, `S2 call ${String(call)} status`);
      texts.push(anthropicText(reply));
    }
    assert.deepEqual(texts, ["one", "two", "two"], "S2 reply list");
    assert.deepEqual(ruleIds(fake), ["lst", "lst", "lst"], "S2 ruleId stays lst");
  } finally {
    await fake.close();
  }
});

test("C-c63f2eff S3 times one retires a rule and the next rule answers", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    rules: [
      { id: "once", when: {}, reply: { text: "first-only" }, times: 1 },
      { id: "rest", when: {}, reply: { text: "rest" } },
    ],
  });
  try {
    const first = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(first.status, 200, "S3 first status");
    assert.equal(anthropicText(first), "first-only", "S3 first text");

    const second = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(second.status, 200, "S3 second status");
    assert.equal(anthropicText(second), "rest", "S3 second text");

    assert.deepEqual(ruleIds(fake), ["once", "rest"], "S3 retired rule is skipped");
  } finally {
    await fake.close();
  }
});

test("C-c63f2eff S4 schema model and system rules match and an added rule answers", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: null,
    rules: [
      { id: "by-schema", when: { schemaHasKey: "vendor" }, reply: { text: "S-vendor" } },
      { id: "by-model", when: { model: "gpt-x" }, reply: { text: "S-model" } },
      { id: "by-system", when: { systemIncludes: "S-R" }, reply: { text: "S-sys" } },
    ],
  });
  try {
    const schema = await post(fake.origin, "/v1/chat/completions", H(K_B), RB_C);
    assert.equal(schema.status, 200, "S4 schema status");
    assert.equal(chatText(schema), "S-vendor", "S4 schemaHasKey matches");

    const model = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(model.status, 200, "S4 model status");
    assert.equal(chatText(model), "S-model", "S4 model matches");

    const system = await post(fake.origin, "/v1/responses", H(K_B), RQ_R0);
    assert.equal(system.status, 200, "S4 system status");
    const systemBody = JSON.parse(system.body) as {
      output: { content: { text: string }[] }[];
    };
    assert.equal(
      systemBody.output[0]?.content[0]?.text,
      "S-sys",
      "S4 systemIncludes matches",
    );

    const noRule = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(noRule.status, 404, "S4 no rule status");
    assert.deepEqual(JSON.parse(noRule.body), { error: "fake_llm_no_rule" }, "S4 no rule body");

    fake.addRule({ id: "late", when: {}, reply: { text: "late" } });
    const added = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(added.status, 200, "S4 added status");
    assert.equal(anthropicText(added), "late", "S4 added rule answers");

    const stillModel = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(stillModel.status, 200, "S4 still model status");
    assert.equal(chatText(stillModel), "S-model", "S4 start rule still answers first");

    assert.deepEqual(
      ruleIds(fake),
      ["by-schema", "by-model", "by-system", null, "late", "by-model"],
      "S4 ruleId per record",
    );
  } finally {
    await fake.close();
  }
});

test("C-c63f2eff S4 duplicate and malformed rule ids throw RangeError", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start();
  try {
    fake.addRule({ id: "late", when: {}, reply: { text: "late" } });
    assert.throws(
      () => fake.addRule({ id: "late", when: {}, reply: { text: "again" } }),
      RangeError,
      "S4 duplicate addRule id",
    );
    for (const bad of ["Bad Id", "1x", "a".repeat(65)]) {
      assert.throws(
        () => fake.addRule({ id: bad, when: {}, reply: { text: "x" } }),
        RangeError,
        `S4 malformed addRule id ${bad}`,
      );
    }
    assert.doesNotThrow(
      () => fake.addRule({ id: "a".repeat(64), when: {}, reply: { text: "x" } }),
      "S4 a 64 character id is accepted",
    );
  } finally {
    await fake.close();
  }

  const badStartRules: FakeLlmRule[][] = [
    [{ id: "Bad Id", when: {}, reply: { text: "x" } }],
    [
      { id: "dup", when: {}, reply: { text: "one" } },
      { id: "dup", when: {}, reply: { text: "two" } },
    ],
  ];
  for (const rules of badStartRules) {
    await assertStartRejects({ rules }, "S4 startFakeLlm rule ids");
  }
});

test("C-14b12c08 S5 a json reply answers the stringified text and its usage", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { json: { vendor: "Acme", amount: 12.5 } } });
  try {
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(reply.status, 200, "S5 status");
    const body = JSON.parse(reply.body) as {
      content: { text: string }[];
      usage: { input_tokens: number; output_tokens: number };
    };
    assert.equal(
      body.content[0]?.text,
      '{"vendor":"Acme","amount":12.5}',
      "S5 json text",
    );
    assert.deepEqual(
      body.usage,
      { input_tokens: 2, output_tokens: 8 },
      "S5 json default usage",
    );
  } finally {
    await fake.close();
  }
});
