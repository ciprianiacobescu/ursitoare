import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { cassetteKey, cassetteOf } from "./cassette.ts";
import type { Cassette, CassetteEntry } from "./cassette.ts";
import type { FakeLlm, FakeLlmOptions, LlmShape } from "./index.ts";
import { SHAPE_PATHS, startFakeLlm } from "./index.ts";
import { loadTranscripts } from "./transcripts.ts";
import type { Transcript } from "./transcripts.ts";

const encoder = new TextEncoder();

const K_A: http.OutgoingHttpHeaders = {
  "x-api-key": "k-a-4f2c",
  "anthropic-version": "2023-06-01",
};
const K_B: http.OutgoingHttpHeaders = { authorization: "Bearer k-b-91d7" };

function H(extra: http.OutgoingHttpHeaders = {}): http.OutgoingHttpHeaders {
  return { host: "llm.fake.test", "content-type": "application/json", ...extra };
}

function credentialOf(shape: LlmShape): http.OutgoingHttpHeaders {
  if (shape === "anthropic_messages") {
    return K_A;
  }
  if (shape === "ollama_chat") {
    return {};
  }
  return K_B;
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

function options(extra: Record<string, unknown>): FakeLlmOptions {
  return extra as unknown as FakeLlmOptions;
}

async function start(opts?: FakeLlmOptions): Promise<FakeLlm> {
  const started = await attempt(() => startFakeLlm(opts));
  if (isThrown(started)) {
    assert.fail(`startFakeLlm threw: ${String(started.thrown)}`);
  }
  return started;
}

function must<T>(value: T | undefined): T {
  assert.ok(value !== undefined);
  return value;
}

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(typeof value === "object" && value !== null && !Array.isArray(value));
  return value as Record<string, unknown>;
}

function asList(value: unknown): unknown[] {
  assert.ok(Array.isArray(value));
  return value;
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

function parseNdjson(text: string): unknown[] {
  return text
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "")
    .map((line) => JSON.parse(line) as unknown);
}

function anthropicDeltas(body: string): unknown[] {
  return parseSse(body)
    .map((entry) => entry.data)
    .filter((data) => asRecord(data)["type"] === "content_block_delta")
    .map((data) => asRecord(asRecord(data)["delta"])["text"]);
}

function anthropicText(body: string): unknown {
  const parsed = asRecord(JSON.parse(body));
  return asRecord(must(asList(parsed["content"])[0]))["text"];
}

function chatText(body: string): unknown {
  const parsed = asRecord(JSON.parse(body));
  return asRecord(asRecord(must(asList(parsed["choices"])[0]))["message"])["content"];
}

const transcripts = loadTranscripts();

function transcript(name: string): Transcript {
  const found = transcripts.find((candidate) => candidate.name === name);
  assert.ok(found !== undefined, name);
  return found;
}

const T_A = transcript("anthropic_messages-hello");
const T_O = transcript("ollama_chat-hello");
const T_C = transcript("openai_chat-hello");
const T_N = transcript("openai_chat-no-usage");
const T_R = transcript("openai_responses-hello");

const BODY_A = JSON.stringify(T_A.request.body);
const AB0 = BODY_A.replace('"stream":true', '"stream":false');
const FAIL0 =
  '{"model":"claude-sonnet-4-5","max_tokens":16,"messages":[{"role":"user","content":"Fail."}],"stream":false}';

const E0: CassetteEntry = {
  key: cassetteKey("anthropic_messages", encoder.encode(AB0)),
  shape: "anthropic_messages",
  model: "claude-sonnet-4-5",
  reply: { text: "Hello there!", usage: { input: 9, output: 3 } },
  provenance: "documented",
};
const E529: CassetteEntry = {
  key: cassetteKey("anthropic_messages", encoder.encode(FAIL0)),
  shape: "anthropic_messages",
  model: "claude-sonnet-4-5",
  reply: { status: 529 },
  provenance: "documented",
};
const CX: Cassette = {
  version: 1,
  entries: [...cassetteOf(transcripts).entries, E0, E529],
};

test("C-9d505c1f F1 hits answer every shape in its own stream mode", async () => {
  const fake = await start(options({ cassette: CX }));
  try {
    const replies = new Map<string, Reply>();
    for (const item of transcripts) {
      const reply = await post(
        fake.origin,
        SHAPE_PATHS[item.shape],
        H(credentialOf(item.shape)),
        JSON.stringify(item.request.body),
      );
      replies.set(item.name, reply);
      assert.equal(reply.status, 200, `${item.name} status`);
    }

    const anthropic = must(replies.get(T_A.name));
    assert.match(String(anthropic.headers["content-type"]), /^text\/event-stream/);
    assert.equal(anthropic.headers["x-fake-llm-auth"], "x-api-key");
    const anthropicEvents = parseSse(anthropic.body);
    assert.equal(anthropicEvents.length, 9);
    const anthropicData = anthropicEvents.map((entry) => entry.data);
    assert.deepEqual(
      anthropicData.map((data) => asRecord(data)["type"]),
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
    );
    assert.deepEqual(anthropicDeltas(anthropic.body), ["Hell", "o th", "ere!"]);
    const startMessage = asRecord(asRecord(must(anthropicData[0]))["message"]);
    assert.equal(startMessage["model"], "claude-sonnet-4-5-20250929");
    assert.deepEqual(asRecord(startMessage["usage"]), {
      input_tokens: 9,
      output_tokens: 1,
    });
    const messageDelta = asRecord(
      must(anthropicData.find((data) => asRecord(data)["type"] === "message_delta")),
    );
    assert.deepEqual(asRecord(messageDelta["usage"]), { output_tokens: 3 });

    const noUsage = must(replies.get(T_N.name));
    assert.match(String(noUsage.headers["content-type"]), /^text\/event-stream/);
    const noUsageEvents = parseSse(noUsage.body);
    assert.equal(noUsageEvents.length, 5);
    assert.equal(noUsage.body.includes('"usage"'), false, "no usage text");
    for (const entry of noUsageEvents) {
      if (entry.data === "[DONE]") {
        continue;
      }
      assert.equal(asRecord(entry.data)["model"], "gpt-4o-mini-2024-07-18");
    }

    assert.equal(parseSse(must(replies.get(T_C.name)).body).length, 7);

    const responsesEvents = parseSse(must(replies.get(T_R.name)).body);
    assert.equal(responsesEvents.length, 11);
    const completed = asRecord(must(responsesEvents[responsesEvents.length - 1]).data);
    assert.equal(completed["type"], "response.completed");
    assert.deepEqual(asRecord(asRecord(completed["response"])["usage"]), {
      input_tokens: 11,
      output_tokens: 5,
      total_tokens: 16,
    });

    const ollama = must(replies.get(T_O.name));
    assert.match(String(ollama.headers["content-type"]), /^application\/x-ndjson/);
    const ollamaEvents = parseNdjson(ollama.body);
    assert.equal(ollamaEvents.length, 4);
    const ollamaFinal = asRecord(ollamaEvents[ollamaEvents.length - 1]);
    assert.equal(ollamaFinal["prompt_eval_count"], 12);
    assert.equal(ollamaFinal["eval_count"], 6);
  } finally {
    await fake.close();
  }
});

test("C-9d505c1f F2 a buffered hit and an error entry answer the request's shape", async () => {
  const fake = await start(options({ cassette: CX }));
  try {
    const buffered = await post(fake.origin, "/v1/messages", H(K_A), AB0);
    assert.equal(buffered.status, 200);
    assert.match(String(buffered.headers["content-type"]), /^application\/json/);
    const parsed = asRecord(JSON.parse(buffered.body));
    assert.equal(parsed["model"], "claude-sonnet-4-5");
    assert.equal(anthropicText(buffered.body), "Hello there!");
    assert.deepEqual(asRecord(parsed["usage"]), {
      input_tokens: 9,
      output_tokens: 3,
    });

    const streamed = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(streamed.status, 200);
    assert.match(String(streamed.headers["content-type"]), /^text\/event-stream/);
    assert.deepEqual(anthropicDeltas(streamed.body), ["Hell", "o th", "ere!"]);

    const overloaded = await post(fake.origin, "/v1/messages", H(K_A), FAIL0);
    assert.equal(overloaded.status, 529);
    assert.deepEqual(JSON.parse(overloaded.body), {
      type: "error",
      error: { type: "overloaded_error", message: "fake llm error 529" },
    });
  } finally {
    await fake.close();
  }
});

test("C-9d505c1f F3 a hit answers ahead of a matching rule", async () => {
  const fake = await start(
    options({
      cassette: CX,
      rules: [{ id: "r1", when: {}, reply: { text: "from-rule" } }],
      fallback: { text: "fb" },
    }),
  );
  try {
    const hit = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(hit.status, 200);
    assert.deepEqual(anthropicDeltas(hit.body), ["Hell", "o th", "ere!"]);

    const miss = await post(
      fake.origin,
      "/v1/messages",
      H(K_A),
      BODY_A.replace("Say hello.", "Say bye."),
    );
    assert.equal(miss.status, 200);
    assert.deepEqual(anthropicDeltas(miss.body).join(""), "from-rule");

    const calls = fake.calls();
    assert.equal(calls.length, 2);
    const first = must(calls[0]);
    assert.equal(first.seq, 1);
    assert.equal(first.ruleId, null);
    assert.equal(first.status, 200);
    assert.equal(first.stream, true);
    assert.equal(first.model, "claude-sonnet-4-5");
    assert.equal(first.user, "Say hello.");
    const second = must(calls[1]);
    assert.equal(second.seq, 2);
    assert.equal(second.ruleId, "r1");
  } finally {
    await fake.close();
  }
});

test("C-576f5c3e F4 F5 a changed request is a 409 miss and the refusals keep their status", async () => {
  const rule = { id: "r1", when: {}, reply: { text: "from-rule" } };
  const fake = await start(
    options({ cassette: CX, cassetteOnly: true, rules: [rule], fallback: { text: "fb" } }),
  );
  try {
    const changedModel = BODY_A.replace("claude-sonnet-4-5", "claude-sonnet-4-6");
    const modelMiss = await post(fake.origin, "/v1/messages", H(K_A), changedModel);
    assert.equal(modelMiss.status, 409);
    assert.match(String(modelMiss.headers["content-type"]), /^application\/json/);
    assert.equal(modelMiss.headers["x-fake-llm-auth"], "x-api-key");
    assert.deepEqual(JSON.parse(modelMiss.body), {
      error: "cassette_miss",
      key: "831fcf18cd26ebe87490b333d7cbd64f23de66da775e1f6093c7be65c92f1e7c",
    });
    assert.equal(
      cassetteKey("anthropic_messages", encoder.encode(changedModel)),
      "831fcf18cd26ebe87490b333d7cbd64f23de66da775e1f6093c7be65c92f1e7c",
    );
    assert.notEqual(
      cassetteKey("anthropic_messages", encoder.encode(BODY_A)),
      "831fcf18cd26ebe87490b333d7cbd64f23de66da775e1f6093c7be65c92f1e7c",
    );

    const changedPrompt = await post(
      fake.origin,
      "/v1/messages",
      H(K_A),
      BODY_A.replace("Say hello.", "Say hello!"),
    );
    assert.equal(changedPrompt.status, 409);
    const addedParameter = await post(
      fake.origin,
      "/v1/messages",
      H(K_A),
      BODY_A.replace(/\}$/, ',"temperature":0}'),
    );
    assert.equal(addedParameter.status, 409);
    const promptKey = asRecord(JSON.parse(changedPrompt.body))["key"];
    const parameterKey = asRecord(JSON.parse(addedParameter.body))["key"];
    assert.notEqual(promptKey, parameterKey);

    const hit = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(hit.status, 200);
    assert.deepEqual(anthropicDeltas(hit.body), ["Hell", "o th", "ere!"]);
    for (const answer of [modelMiss, changedPrompt, addedParameter]) {
      assert.equal(answer.body.includes("from-rule"), false);
      assert.equal(answer.body.includes("fb"), false);
    }

    const first = must(fake.calls()[0]);
    assert.equal(first.seq, 1);
    assert.equal(first.status, 409);
    assert.equal(first.ruleId, null);
    assert.equal(first.model, "claude-sonnet-4-6");
    assert.equal(first.stream, true);
    assert.equal(first.user, "Say hello.");
  } finally {
    await fake.close();
  }

  const refusalFake = await start(
    options({ cassette: CX, cassetteOnly: true, rules: [rule], fallback: { text: "fb" } }),
  );
  try {
    const noCredential = await post(
      refusalFake.origin,
      "/v1/chat/completions",
      H(),
      '{"model":"m","messages":[{"role":"user","content":"hi"}]}',
    );
    assert.equal(noCredential.status, 401);
    assert.deepEqual(JSON.parse(noCredential.body), { error: "missing_credential" });

    const badBody = await post(refusalFake.origin, "/v1/chat/completions", H(K_B), "{");
    assert.equal(badBody.status, 400);
    assert.deepEqual(JSON.parse(badBody.body), { error: "invalid_body" });

    const foreign = await post(
      refusalFake.origin,
      "/v1/messages",
      { ...H(K_A), host: "evil.test" },
      BODY_A,
    );
    assert.equal(foreign.status, 421);
    assert.deepEqual(JSON.parse(foreign.body), { error: "misdirected_request" });

    assert.equal(refusalFake.calls().some((call) => call.status === 409), false);
  } finally {
    await refusalFake.close();
  }
});

test("C-576f5c3e F6 cassetteOnly without a cassette misses and an unkeyable body has a null key", async () => {
  const plain = '{"model":"m","messages":[{"role":"user","content":"hi"}]}';

  const empty = await start(options({ cassetteOnly: true }));
  try {
    const miss = await post(empty.origin, "/v1/chat/completions", H(K_B), plain);
    assert.equal(miss.status, 409);
    assert.deepEqual(JSON.parse(miss.body), {
      error: "cassette_miss",
      key: "6d139f1403cd84518768857efed6c375c0e3fe1af3f250cd3a5c59ea87a0323c",
    });
    assert.equal(
      cassetteKey("openai_chat", encoder.encode(plain)),
      "6d139f1403cd84518768857efed6c375c0e3fe1af3f250cd3a5c59ea87a0323c",
    );
  } finally {
    await empty.close();
  }

  const withCassette = await start(
    options({
      cassette: CX,
      cassetteOnly: true,
      rules: [{ id: "r1", when: {}, reply: { text: "from-rule" } }],
      fallback: { text: "fb" },
    }),
  );
  try {
    const unkeyable = plain.replace(/\}$/, ',"x":1e999}');
    const miss = await post(withCassette.origin, "/v1/chat/completions", H(K_B), unkeyable);
    assert.equal(miss.status, 409);
    assert.deepEqual(JSON.parse(miss.body), { error: "cassette_miss", key: null });
  } finally {
    await withCassette.close();
  }

  const emptyCassette = await start(
    options({ cassette: { version: 1, entries: [] }, fallback: { text: "fb" } }),
  );
  try {
    const answer = await post(emptyCassette.origin, "/v1/chat/completions", H(K_B), plain);
    assert.equal(answer.status, 200);
    assert.equal(chatText(answer.body), "fb");
  } finally {
    await emptyCassette.close();
  }

  const neither = await start({ fallback: { text: "fb" } });
  try {
    const answer = await post(neither.origin, "/v1/chat/completions", H(K_B), plain);
    assert.equal(answer.status, 200);
    assert.equal(chatText(answer.body), "fb");
  } finally {
    await neither.close();
  }
});

test("C-9d505c1f F7 reset keeps the cassette and the start copies the caller's entries", async () => {
  const C2 = { version: 1 as const, entries: [...CX.entries] };
  const fake = await start(options({ cassette: C2 }));
  try {
    const first = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(first.status, 200);
    assert.deepEqual(anthropicDeltas(first.body), ["Hell", "o th", "ere!"]);

    fake.reset();
    const second = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(second.status, 200);
    assert.deepEqual(anthropicDeltas(second.body), ["Hell", "o th", "ere!"]);
    assert.equal(fake.calls().length, 1);
    assert.equal(must(fake.calls()[0]).seq, 1);

    C2.entries.length = 0;
    const third = await post(fake.origin, "/v1/messages", H(K_A), BODY_A);
    assert.equal(third.status, 200);
    assert.deepEqual(anthropicDeltas(third.body), ["Hell", "o th", "ere!"]);
  } finally {
    await fake.close();
  }
});

test("C-d99d1d57 F8 bad cassette options reject the start with the failing member", async () => {
  const entry = must(CX.entries[0]);
  const cases: ReadonlyArray<{ opts: FakeLlmOptions; member: string }> = [
    { opts: options({ cassette: { ...CX, version: 2 } }), member: "cassette" },
    { opts: options({ cassette: { version: 1, entries: "x" } }), member: "cassette" },
    {
      opts: options({ cassette: { version: 1, entries: [{ ...entry, key: "abc" }] } }),
      member: "cassette.entries[0]",
    },
    {
      opts: options({ cassette: { version: 1, entries: [{ ...entry, shape: "nope" }] } }),
      member: "cassette.entries[0]",
    },
    {
      opts: options({ cassette: { version: 1, entries: [{ ...entry, model: "" }] } }),
      member: "cassette.entries[0]",
    },
    {
      opts: options({
        cassette: { version: 1, entries: [{ ...entry, provenance: "made-up" }] },
      }),
      member: "cassette.entries[0]",
    },
    {
      opts: options({ cassette: { version: 1, entries: [entry, entry] } }),
      member: "cassette.entries[1]",
    },
    {
      opts: options({
        cassette: { version: 1, entries: [{ ...entry, reply: { text: "x", chunks: 0 } }] },
      }),
      member: "cassette.entries[0].reply",
    },
    { opts: options({ cassetteOnly: "yes" }), member: "cassetteOnly" },
  ];

  for (const item of cases) {
    const started = await attempt(() => startFakeLlm(item.opts));
    if (isThrown(started)) {
      assert.ok(started.thrown instanceof RangeError, `${item.member}: RangeError`);
      if (started.thrown instanceof Error) {
        assert.ok(
          started.thrown.message.includes(item.member),
          `${item.member}: message ${started.thrown.message}`,
        );
      }
      continue;
    }
    await started.close();
    assert.fail(`${item.member}: startFakeLlm accepted an invalid option`);
  }

  const accepted = await start(options({ cassette: { version: 1, entries: [] } }));
  await accepted.close();
});
