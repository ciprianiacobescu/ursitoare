import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlm, FakeLlmOptions } from "./index.ts";
import { startFakeLlm } from "./index.ts";

const K_R: http.OutgoingHttpHeaders = { authorization: "Bearer k-r-73a1" };

const RQ_R =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":true}';
const RQ_R0 =
  '{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":false}';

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

interface Usage {
  input: number;
  output: number;
}

const DELTAS = ["hell", "o wo", "rld"] as const;

function outputText(text: string): Record<string, unknown> {
  return { type: "output_text", text, annotations: [], logprobs: [] };
}

function completedItem(text: string): Record<string, unknown> {
  return {
    type: "message",
    id: "msg_fake_1",
    status: "completed",
    role: "assistant",
    content: [outputText(text)],
  };
}

function inProgressResponse(): Record<string, unknown> {
  return {
    id: "resp_fake_1",
    object: "response",
    created_at: 1700000000,
    status: "in_progress",
    model: "gpt-r",
    output: [],
    usage: null,
  };
}

function buffered(
  text: string,
  usage: Usage,
  terminal: "completed" | "incomplete",
  stop: string,
): Record<string, unknown> {
  return {
    id: "resp_fake_1",
    object: "response",
    created_at: 1700000000,
    status: terminal,
    model: "gpt-r",
    output: [completedItem(text)],
    usage: {
      input_tokens: usage.input,
      output_tokens: usage.output,
      total_tokens: usage.input + usage.output,
    },
    ...(terminal === "incomplete" ? { incomplete_details: { reason: stop } } : {}),
  };
}

function responsesStream(
  deltas: readonly string[],
  text: string,
  usage: Usage,
  terminal: "completed" | "incomplete",
  stop: string,
): SseEvent[] {
  const events: SseEvent[] = [
    {
      event: "response.created",
      data: {
        type: "response.created",
        sequence_number: 1,
        response: inProgressResponse(),
      },
    },
    {
      event: "response.in_progress",
      data: {
        type: "response.in_progress",
        sequence_number: 2,
        response: inProgressResponse(),
      },
    },
    {
      event: "response.output_item.added",
      data: {
        type: "response.output_item.added",
        sequence_number: 3,
        output_index: 0,
        item: {
          type: "message",
          id: "msg_fake_1",
          status: "in_progress",
          role: "assistant",
          content: [],
        },
      },
    },
    {
      event: "response.content_part.added",
      data: {
        type: "response.content_part.added",
        sequence_number: 4,
        item_id: "msg_fake_1",
        output_index: 0,
        content_index: 0,
        part: { type: "output_text", text: "", annotations: [] },
      },
    },
  ];

  deltas.forEach((delta, index) => {
    events.push({
      event: "response.output_text.delta",
      data: {
        type: "response.output_text.delta",
        sequence_number: 5 + index,
        item_id: "msg_fake_1",
        output_index: 0,
        content_index: 0,
        delta,
        logprobs: [],
      },
    });
  });

  events.push(
    {
      event: "response.output_text.done",
      data: {
        type: "response.output_text.done",
        sequence_number: 5 + deltas.length,
        item_id: "msg_fake_1",
        output_index: 0,
        content_index: 0,
        text,
        logprobs: [],
      },
    },
    {
      event: "response.content_part.done",
      data: {
        type: "response.content_part.done",
        sequence_number: 6 + deltas.length,
        item_id: "msg_fake_1",
        output_index: 0,
        content_index: 0,
        part: { type: "output_text", text, annotations: [] },
      },
    },
    {
      event: "response.output_item.done",
      data: {
        type: "response.output_item.done",
        sequence_number: 7 + deltas.length,
        output_index: 0,
        item: completedItem(text),
      },
    },
    {
      event:
        terminal === "completed" ? "response.completed" : "response.incomplete",
      data: {
        type:
          terminal === "completed" ? "response.completed" : "response.incomplete",
        sequence_number: 8 + deltas.length,
        response: buffered(text, usage, terminal, stop),
      },
    },
  );

  return events;
}

test("C-e811f759 R1 buffered Responses answer is one response", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R0);
    assert.equal(reply.status, 200, "R1 status");
    assert.match(String(reply.headers["content-type"]), /application\/json/, "R1 content type");
    assert.deepEqual(
      JSON.parse(reply.body),
      {
        id: "resp_fake_1",
        object: "response",
        created_at: 1700000000,
        status: "completed",
        model: "gpt-r",
        output: [
          {
            type: "message",
            id: "msg_fake_1",
            status: "completed",
            role: "assistant",
            content: [
              {
                type: "output_text",
                text: "hello world",
                annotations: [],
                logprobs: [],
              },
            ],
          },
        ],
        usage: { input_tokens: 11, output_tokens: 2, total_tokens: 13 },
      },
      "R1 body",
    );
  } finally {
    await fake.close();
  }
});

test("C-e811f759 R2 streaming Responses answer is eleven events", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hello world", usage: { input: 11, output: 2 } },
  });
  try {
    const reply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R);
    assert.equal(reply.status, 200, "R2 status");
    assert.match(
      String(reply.headers["content-type"]),
      /text\/event-stream/,
      "R2 content type",
    );

    const events = parseSse(reply.body);
    const expected = responsesStream(
      DELTAS,
      "hello world",
      { input: 11, output: 2 },
      "completed",
      "completed",
    );
    assert.equal(events.length, 11, "R2 event count");
    assert.deepEqual(
      events.map((event) => event.event),
      expected.map((event) => event.event),
      "R2 event names",
    );
    assert.deepEqual(
      events.map((event) => event.data),
      expected.map((event) => event.data),
      "R2 event data",
    );
    assert.deepEqual(
      events.map((event) =>
        typeof event.data === "object" && event.data !== null
          ? (event.data as { sequence_number?: unknown }).sequence_number
          : undefined,
      ),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      "R2 sequence numbers",
    );
  } finally {
    await fake.close();
  }
});

test("C-e811f759 R3 Responses stops as incomplete when stop is length", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "t", stop: "length" } });
  try {
    const streamed = await post(fake.origin, "/v1/responses", H(K_R), RQ_R);
    assert.equal(streamed.status, 200, "R3 stream status");
    assert.match(
      String(streamed.headers["content-type"]),
      /text\/event-stream/,
      "R3 stream content type",
    );
    const events = parseSse(streamed.body);
    const expected = responsesStream(
      ["t"],
      "t",
      { input: 2, output: 1 },
      "incomplete",
      "length",
    );
    assert.equal(events.length, 9, "R3 event count");
    assert.deepEqual(
      events.map((event) => event.event),
      expected.map((event) => event.event),
      "R3 event names",
    );
    assert.deepEqual(
      events.map((event) => event.data),
      expected.map((event) => event.data),
      "R3 event data",
    );
    const terminal = events[events.length - 1];
    assert.equal(terminal?.event, "response.incomplete", "R3 terminal event");
    const terminalData = terminal?.data as
      | { response?: { status?: unknown; incomplete_details?: unknown; usage?: unknown } }
      | undefined;
    assert.equal(terminalData?.response?.status, "incomplete", "R3 terminal status");
    assert.deepEqual(
      terminalData?.response?.incomplete_details,
      { reason: "length" },
      "R3 terminal incomplete reason",
    );
    assert.deepEqual(
      terminalData?.response?.usage,
      { input_tokens: 2, output_tokens: 1, total_tokens: 3 },
      "R3 terminal usage",
    );

    const bufferedReply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R0);
    assert.equal(bufferedReply.status, 200, "R3 buffered status");
    assert.match(
      String(bufferedReply.headers["content-type"]),
      /application\/json/,
      "R3 buffered content type",
    );
    const body = JSON.parse(bufferedReply.body) as {
      status: string;
      incomplete_details: unknown;
    };
    assert.equal(body.status, "incomplete", "R3 buffered status body");
    assert.deepEqual(
      body.incomplete_details,
      { reason: "length" },
      "R3 buffered incomplete reason",
    );
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S6 Responses default usage is input 2 and output 3", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({ fallback: { text: "hello world" } });
  try {
    const reply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R0);
    assert.equal(reply.status, 200, "S6 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      output: { content: { text: string }[] }[];
      usage: { input_tokens: number; output_tokens: number; total_tokens: number };
    };
    assert.equal(body.model, "gpt-r", "S6 model defaults to the request model");
    assert.equal(
      body.output[0]?.content[0]?.text,
      "hello world",
      "S6 output text",
    );
    assert.deepEqual(
      body.usage,
      { input_tokens: 2, output_tokens: 3, total_tokens: 5 },
      "S6 default usage",
    );
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S7 Responses explicit usage and model snap-2", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await start({
    fallback: { text: "hi", usage: { input: 5, output: 1 }, model: "snap-2" },
  });
  try {
    const reply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R0);
    assert.equal(reply.status, 200, "S7 status");
    const body = JSON.parse(reply.body) as {
      model: string;
      output: { content: { text: string }[] }[];
      usage: { input_tokens: number; output_tokens: number; total_tokens: number };
    };
    assert.equal(body.model, "snap-2", "S7 reported model");
    assert.equal(body.output[0]?.content[0]?.text, "hi", "S7 output text");
    assert.deepEqual(
      body.usage,
      { input_tokens: 5, output_tokens: 1, total_tokens: 6 },
      "S7 explicit usage",
    );
  } finally {
    await fake.close();
  }
});

test("C-14b12c08 S8 Responses status defaults and follows stop", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const cases: readonly (readonly [string | undefined, string, string | null])[] = [
    [undefined, "completed", null],
    ["max_tokens", "incomplete", "max_tokens"],
  ];
  for (const [stop, expectedStatus, expectedReason] of cases) {
    const fake = await start({
      fallback: stop === undefined ? { text: "t" } : { text: "t", stop },
    });
    try {
      const reply = await post(fake.origin, "/v1/responses", H(K_R), RQ_R0);
      assert.equal(reply.status, 200, "S8 status");
      const body = JSON.parse(reply.body) as {
        status: string;
        incomplete_details?: { reason: string };
      };
      assert.equal(body.status, expectedStatus, `S8 status ${String(stop)}`);
      if (expectedReason === null) {
        assert.equal(
          body.incomplete_details,
          undefined,
          `S8 no incomplete_details ${String(stop)}`,
        );
      } else {
        assert.deepEqual(
          body.incomplete_details,
          { reason: expectedReason },
          `S8 incomplete reason ${String(stop)}`,
        );
      }
    } finally {
      await fake.close();
    }
  }
});
