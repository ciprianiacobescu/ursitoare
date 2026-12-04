import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions, FakeLlmReply, FakeLlmRule } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

const RQ_A0 =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":false}';
const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const RQ_A_ADDED =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"ADDED"}],"stream":false}';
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
        const parts: Buffer[] = [];
        res.on("data", (chunk: Buffer) => parts.push(chunk));
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: Buffer.concat(parts).toString("utf8"),
          });
        });
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

interface Ended {
  status: number;
  aborted: boolean;
  error: string | null;
}

function postUntilEnd(
  base: string,
  path: string,
  headers: http.OutgoingHttpHeaders,
  body: string,
): Promise<Ended> {
  return new Promise((resolve) => {
    const url = new URL(base);
    let status = 0;
    let aborted = false;
    let error: string | null = null;
    let settled = false;
    const finish = (): void => {
      if (settled) {
        return;
      }
      settled = true;
      resolve({ status, aborted, error });
    };
    const req = http.request(
      { host: url.hostname, port: url.port, method: "POST", path, headers, agent: false },
      (res) => {
        status = res.statusCode ?? 0;
        res.resume();
        res.on("aborted", () => {
          aborted = true;
          finish();
        });
        res.on("end", finish);
        res.on("close", finish);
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

function refusedConnection(origin: string): Promise<boolean> {
  return new Promise((resolve) => {
    const url = new URL(origin);
    const req = http.request({
      host: url.hostname,
      port: url.port,
      method: "POST",
      path: "/v1/messages",
      headers: H(K_A),
    });
    req.on("error", (cause: NodeJS.ErrnoException) => resolve(cause.code === "ECONNREFUSED"));
    req.on("response", (res) => {
      res.resume();
      resolve(false);
    });
    req.end(RQ_A0);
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

function assertRangeError(call: () => void, member: string, label: string): void {
  assert.throws(
    call,
    (error: unknown): boolean => {
      assert.ok(error instanceof RangeError, `${label}: RangeError`);
      assert.ok(error.message.includes(member), `${label}: message names ${member}`);
      return true;
    },
    `${label}: rejects`,
  );
}

async function assertStartRejects(
  opts: FakeLlmOptions,
  member: string,
  label: string,
): Promise<void> {
  const started = await attempt(() => startFakeLlm(opts));
  if (!isThrown(started)) {
    await started.close();
    assert.fail(`${label}: startFakeLlm accepted invalid options`);
  }
  const error = started.thrown;
  assert.ok(error instanceof RangeError, `${label}: RangeError`);
  assert.ok(error.message.includes(member), `${label}: message names ${member}`);
}

interface SseEvent {
  name: string | null;
  data: Record<string, unknown>;
}

function sseEvents(body: string): SseEvent[] {
  const events: SseEvent[] = [];
  for (const record of body.split(/\r?\n\r?\n/)) {
    if (record.trim() === "") {
      continue;
    }
    let name: string | null = null;
    let dataText: string | null = null;
    for (const line of record.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        name = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        dataText = line.slice("data:".length).trim();
      }
    }
    if (dataText === null) {
      continue;
    }
    const parsed: unknown = JSON.parse(dataText);
    assert.ok(typeof parsed === "object" && parsed !== null, "SSE data is an object");
    events.push({ name, data: parsed as Record<string, unknown> });
  }
  return events;
}

function anthropicText(reply: Reply): string {
  const body = JSON.parse(reply.body) as { content: { text: string }[] };
  const first = body.content[0];
  assert.ok(first !== undefined, "anthropic content has a text part");
  return first.text;
}

function timeoutCount(): number {
  return process.getActiveResourcesInfo().filter((kind) => kind === "Timeout").length;
}

async function until(predicate: () => boolean, label: string): Promise<void> {
  for (let iteration = 0; iteration < 2000; iteration += 1) {
    if (predicate()) {
      return;
    }
    await new Promise<void>((resolve) => setImmediate(resolve));
  }
  assert.fail(`${label}: condition did not hold`);
}

test("C-c905d1cc L1 reset restores start rules counters seq and defaults", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    rules: [{ id: "s", when: {}, reply: { text: "start" }, times: 1 }],
    fallback: null,
  });
  assert.equal(typeof fake.addRule, "function");
  assert.equal(typeof fake.setDefaults, "function");
  assert.equal(typeof fake.reset, "function");
  assert.equal(typeof fake.calls, "function");
  assert.equal(typeof fake.close, "function");
  try {
    fake.addRule({ id: "added", when: { userIncludes: "ADDED" }, reply: { text: "added" } });
    const first = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(first.status, 200, "L1 first answer status");
    assert.equal(anthropicText(first), "start", "L1 first answer text");
    assert.deepEqual(
      fake.calls().map((call) => ({ seq: call.seq, ruleId: call.ruleId })),
      [{ seq: 1, ruleId: "s" }],
      "L1 first record",
    );

    fake.setDefaults({ cadenceMs: 400 });
    const reset = await attempt(() => fake.reset());
    assert.ok(!isThrown(reset), `L1 reset resolved: ${isThrown(reset) ? String(reset.thrown) : ""}`);
    assert.deepEqual(fake.calls(), [], "L1 reset clears the records");

    const sentAt = Date.now();
    const stream = await post(fake.origin, "/v1/messages", H(K_A), RQ_A);
    const elapsed = Date.now() - sentAt;
    assert.equal(stream.status, 200, "L1 stream status");
    const events = sseEvents(stream.body);
    assert.deepEqual(
      events.map((event) => event.name),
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
      "L1 stream has nine events in order",
    );
    assert.ok(elapsed < 1500, `L1 cleared cadence keeps the stream under 1500 ms (${String(elapsed)})`);
    const deltaText = events
      .filter((event) => event.name === "content_block_delta")
      .map((event) => (event.data.delta as { text: string }).text)
      .join("");
    assert.equal(deltaText, "start", "L1 stream says start");
    assert.deepEqual(
      fake.calls().map((call) => ({ seq: call.seq, ruleId: call.ruleId })),
      [{ seq: 1, ruleId: "s" }],
      "L1 seq restarts at 1 and the start rule is back",
    );

    const retired = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(retired.status, 404, "L1 start rule retires again");
    assert.deepEqual(JSON.parse(retired.body), { error: "fake_llm_no_rule" }, "L1 retired body");

    const dropped = await post(fake.origin, "/v1/messages", H(K_A), RQ_A_ADDED);
    assert.equal(dropped.status, 404, "L1 added rule was dropped by reset");
    assert.deepEqual(JSON.parse(dropped.body), { error: "fake_llm_no_rule" }, "L1 dropped body");
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L2 close resolves twice frees the port and ends a delayed request", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "x", headerDelayMs: 60000 } });
  assert.equal(typeof fake.close, "function");
  assert.equal(typeof fake.calls, "function");
  try {
    const baseline = timeoutCount();
    const pending = postUntilEnd(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    await until(() => fake.calls().length === 1, "L2 delayed request recorded");
    const during = timeoutCount();
    assert.ok(during >= baseline + 1, "L2 the pending delay holds a timer");

    const first = await attempt(() => fake.close());
    const second = await attempt(() => fake.close());
    assert.ok(!isThrown(first), "L2 the first close resolves");
    assert.ok(!isThrown(second), "L2 the second close resolves");

    const outcome = await pending;
    assert.equal(outcome.status, 0, "L2 the pending request has no status line");
    assert.ok(outcome.aborted || outcome.error !== null, "L2 the pending request ends");
    assert.equal(await refusedConnection(fake.origin), true, "L2 the port refuses a connection");
    assert.deepEqual(
      fake.calls().map((call) => call.seq),
      [1],
      "L2 calls answers after close",
    );

    let after = timeoutCount();
    for (let iteration = 0; iteration < 50 && after >= during; iteration += 1) {
      await new Promise<void>((resolve) => setImmediate(resolve));
      after = timeoutCount();
    }
    assert.ok(after < during, "L2 close wakes the pending delay timer");
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L3 failed addRule and setDefaults leave the S1 answers unchanged", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    rules: [
      { id: "r1", when: { userIncludes: "U-A" }, reply: { text: "first" } },
      { id: "r2", when: {}, reply: { text: "second" } },
    ],
  });
  assert.equal(typeof fake.addRule, "function");
  assert.equal(typeof fake.setDefaults, "function");
  assert.equal(typeof fake.calls, "function");
  assert.equal(typeof fake.close, "function");
  try {
    assert.throws(
      () => fake.addRule({ id: "r1", when: {}, reply: { text: "again" } }),
      RangeError,
      "L3 a duplicate addRule id fails",
    );
    assertRangeError(
      () => fake.setDefaults({ cadenceMs: 10001 }),
      "cadenceMs",
      "L3 a bad setDefaults fails",
    );

    const first = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(first.status, 200, "L3 first answer status");
    assert.equal(anthropicText(first), "first", "L3 first answer unchanged");
    const second = await post(fake.origin, "/v1/chat/completions", H(K_B), RQ_C0);
    assert.equal(second.status, 200, "L3 second answer status");
    const chat = JSON.parse(second.body) as { choices: { message: { content: string } }[] };
    assert.equal(chat.choices[0]?.message.content, "second", "L3 second answer unchanged");
    assert.deepEqual(
      fake.calls().map((call) => call.ruleId),
      ["r1", "r2"],
      "L3 rule ids unchanged",
    );
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L4 bad reply members throw RangeError naming the member", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "ok" } });
  assert.equal(typeof fake.addRule, "function");
  assert.equal(typeof fake.calls, "function");
  assert.equal(typeof fake.close, "function");
  const badReplies: readonly { member: string; reply: FakeLlmReply }[] = [
    { member: "usage", reply: { usage: { input: -1, output: 0 } } },
    { member: "usage", reply: { usage: { input: 1.5, output: 0 } } },
    { member: "usage", reply: { usage: { input: 0, output: 10000001 } } },
    { member: "chunks", reply: { chunks: 0 } },
    { member: "chunks", reply: { chunks: 1001 } },
    { member: "cadenceMs", reply: { cadenceMs: 10001 } },
    { member: "headerDelayMs", reply: { headerDelayMs: 120001 } },
    { member: "dropAfterEvents", reply: { dropAfterEvents: -1 } },
    { member: "dropAfterEvents", reply: { dropAfterEvents: 100001 } },
    { member: "status", reply: { status: 399 } },
    { member: "status", reply: { status: 600 } },
    { member: "text", reply: { text: "x", json: { a: 1 } } },
    { member: "model", reply: { model: "" } },
    { member: "stop", reply: { stop: "" } },
  ];
  try {
    badReplies.forEach((entry, index) => {
      assertRangeError(
        () => fake.addRule({ id: `bad-reply-${String(index)}`, when: {}, reply: entry.reply }),
        entry.member,
        `L4 reply ${String(index)} (${entry.member})`,
      );
    });
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(anthropicText(reply), "ok", "L4 next answer unchanged after bad replies");
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L4 bad rule members throw RangeError naming the member", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "ok" } });
  assert.equal(typeof fake.addRule, "function");
  assert.equal(typeof fake.calls, "function");
  assert.equal(typeof fake.close, "function");
  try {
    assertRangeError(
      () => fake.addRule({ id: "bad-times-0", when: {}, reply: { text: "x" }, times: 0 }),
      "times",
      "L4 times zero",
    );
    assertRangeError(
      () => fake.addRule({ id: "bad-times-big", when: {}, reply: { text: "x" }, times: 1000001 }),
      "times",
      "L4 times too large",
    );
    const badFoo = { id: "bad-when-foo", when: { foo: "x" }, reply: { text: "x" } };
    assertRangeError(
      () => fake.addRule(badFoo as unknown as FakeLlmRule),
      "when",
      "L4 unknown when member",
    );
    const badShape = { id: "bad-when-shape", when: { shape: "nope" }, reply: { text: "x" } };
    assertRangeError(
      () => fake.addRule(badShape as unknown as FakeLlmRule),
      "when",
      "L4 unknown shape in when",
    );
    assertRangeError(
      () => fake.addRule({ id: "bad-reply-list", when: {}, reply: [] }),
      "reply",
      "L4 empty reply list",
    );
    assertRangeError(
      () => fake.addRule({ id: "Bad Id", when: {}, reply: { text: "x" } }),
      "id",
      "L4 malformed id",
    );
    const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
    assert.equal(anthropicText(reply), "ok", "L4 next answer unchanged after bad rules");
    assert.deepEqual(fake.calls().map((call) => call.ruleId), [null], "L4 no bad rule was added");
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L4 bad setDefaults values throw and leave the next answer unchanged", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "ok" } });
  assert.equal(typeof fake.setDefaults, "function");
  assert.equal(typeof fake.calls, "function");
  assert.equal(typeof fake.close, "function");
  try {
    const badDefaults: readonly { value: { headerDelayMs?: number; cadenceMs?: number }; member: string }[] = [
      { value: { cadenceMs: 10001 }, member: "cadenceMs" },
      { value: { headerDelayMs: -1 }, member: "headerDelayMs" },
    ];
    for (const entry of badDefaults) {
      assertRangeError(() => fake.setDefaults(entry.value), entry.member, `L4 default ${entry.member}`);
      const reply = await post(fake.origin, "/v1/messages", H(K_A), RQ_A0);
      assert.equal(reply.status, 200, "L4 answer status after a failed default");
      assert.equal(anthropicText(reply), "ok", "L4 answer unchanged after a failed default");
    }
  } finally {
    await fake.close();
  }
});

test("C-c905d1cc L4 startFakeLlm rejects bad options and accepts boundaries", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const badRule = { id: "bad-rule", when: {}, reply: { text: "x" }, times: 0 };
  await assertStartRejects(
    { rules: [badRule as unknown as FakeLlmRule] },
    "times",
    "L4 start with a bad rule",
  );
  await assertStartRejects({ fallback: { chunks: 0 } }, "chunks", "L4 start with a bad fallback");

  const accepted = await attempt(() =>
    startFakeLlm({
      fallback: {
        text: "x",
        chunks: 1000,
        cadenceMs: 10000,
        headerDelayMs: 120000,
        status: 400,
      },
      rules: [{ id: "times-one", when: {}, reply: { text: "x" }, times: 1 }],
    }),
  );
  if (isThrown(accepted)) {
    assert.fail(`L4 boundary values were rejected: ${String(accepted.thrown)}`);
  }
  await accepted.close();

  const lastStatus = await attempt(() => startFakeLlm({ fallback: { text: "x", status: 599 } }));
  if (isThrown(lastStatus)) {
    assert.fail(`L4 status 599 was rejected: ${String(lastStatus.thrown)}`);
  }
  await lastStatus.close();
});
