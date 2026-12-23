import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import type { FakeLlmReply } from "./index.ts";
import { startFakeLlm } from "./index.ts";
import { STACK_LLM_FALLBACK, STACK_LLM_RULES } from "./stack-rules.ts";

const ANT: http.OutgoingHttpHeaders = {
  "content-type": "application/json",
  "x-api-key": "k",
  "anthropic-version": "2023-06-01",
};

interface Row {
  readonly label: string;
  readonly user: string;
  readonly system: string | undefined;
  readonly text: string;
  readonly ruleId: string | null;
}

const ROWS: readonly Row[] = [
  {
    label: "L1",
    user: "INVOICE INV-1001\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}',
    ruleId: "extract-inv-1001",
  },
  {
    label: "L2",
    user: "INVOICE INV-1002\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Globex","amount":120.5,"currency":"usd","due_date":"2026-11-15"}',
    ruleId: "extract-inv-1002",
  },
  {
    label: "L3",
    user: "INVOICE INV-1003\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Blocked Co","amount":300,"currency":"EUR","due_date":"2026-12-01"}',
    ruleId: "extract-inv-1003",
  },
  {
    label: "L4",
    user: "INVOICE INV-1004\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Acme GmbH","amount":20000,"currency":"EUR","due_date":"2026-12-15"}',
    ruleId: "extract-inv-1004",
  },
  {
    label: "L5",
    user: "vendor_status: ok",
    system: "Reject blocked vendors. Pick one outcome.",
    text: '{"outcome":"auto_approve","rationale":"within policy"}',
    ruleId: "decide-default",
  },
  {
    label: "L6",
    user: "INV-1002",
    system: "outcome",
    text: '{"vendor_name":"Globex","amount":120.5,"currency":"usd","due_date":"2026-11-15"}',
    ruleId: "extract-inv-1002",
  },
  {
    label: "L7",
    user: "INV-1009",
    system: undefined,
    text: "fake reply from the stack",
    ruleId: null,
  },
];

const DELTAS: readonly string[] = ["fake ", "repl", "y fr", "om t", "he s", "tack"];

const EVENT_NAMES: readonly (string | null)[] = [
  "message_start",
  "content_block_start",
  "ping",
  "content_block_delta",
  "content_block_delta",
  "content_block_delta",
  "content_block_delta",
  "content_block_delta",
  "content_block_delta",
  "content_block_stop",
  "message_delta",
  "message_stop",
];

interface Arrival {
  readonly at: number;
  readonly text: string;
}

interface Reply {
  readonly status: number;
  readonly headers: http.IncomingHttpHeaders;
  readonly body: string;
  readonly arrivals: Arrival[];
}

function askBody(user: string, system: string | undefined, stream: boolean): string {
  const body: Record<string, unknown> = {
    model: "m",
    max_tokens: 64,
    stream,
    messages: [{ role: "user", content: user }],
  };
  if (system !== undefined) {
    body.system = system;
  }
  return JSON.stringify(body);
}

function post(base: string, body: string, stream: boolean): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const url = new URL(base);
    const req = http.request(
      {
        host: url.hostname,
        port: url.port,
        method: "POST",
        path: "/v1/messages",
        headers: { host: "llm.fake.test", ...ANT },
        agent: false,
      },
      (res) => {
        const pieces: string[] = [];
        const arrivals: Arrival[] = [];
        let buffer = "";
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => {
          pieces.push(chunk);
          if (!stream) {
            return;
          }
          buffer += chunk;
          let index = buffer.indexOf("\n\n");
          while (index !== -1) {
            arrivals.push({ at: Date.now(), text: buffer.slice(0, index) });
            buffer = buffer.slice(index + 2);
            index = buffer.indexOf("\n\n");
          }
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: pieces.join(""),
            arrivals,
          });
        });
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}

interface ParsedEvent {
  readonly event: string | null;
  readonly data: string;
  readonly at: number;
}

function parseEvents(arrivals: readonly Arrival[]): ParsedEvent[] {
  const events: ParsedEvent[] = [];
  for (const arrival of arrivals) {
    let event: string | null = null;
    let data: string | null = null;
    for (const line of arrival.text.split(/\r?\n/)) {
      if (line.startsWith("event:")) {
        event = line.slice("event:".length).trim();
      } else if (line.startsWith("data:")) {
        data = line.slice("data:".length).trim();
      }
    }
    if (data !== null) {
      events.push({ event, data, at: arrival.at });
    }
  }
  return events;
}

function deltaTexts(events: readonly ParsedEvent[]): string[] {
  const texts: string[] = [];
  for (const event of events) {
    if (event.event !== "content_block_delta") {
      continue;
    }
    const parsed = JSON.parse(event.data) as { delta: { text: string } };
    texts.push(parsed.delta.text);
  }
  return texts;
}

test("C-572bcbdd the five rules and the six chunk fallback are built in", () => {
  assert.equal(typeof startFakeLlm, "function");
  const first = STACK_LLM_RULES.slice(0, 8);
  assert.deepEqual(
    first.map((rule) => rule.id),
    [
      "extract-inv-1001",
      "extract-inv-1002",
      "extract-inv-1003",
      "extract-inv-1004",
      "author-repair-unknown-block",
      "author-draft-ap-limits",
      "extract-fact-ap-limit",
      "decide-default",
    ],
    "the first eight rule ids are in match order",
  );
  assert.deepEqual(
    first.map((rule) => rule.when.userIncludes ?? rule.when.systemIncludes),
    [
      "INV-1001",
      "INV-1002",
      "INV-1003",
      "INV-1004",
      "L2_UNKNOWN_BLOCK",
      "M10-JOURNEY-ASSIST",
      "[resource://policies/ap-limits@1]\nAP-LIMIT-7500",
      "outcome",
    ],
    "the first eight rules match on the invoice id, the finding code, the description, the fact or the outcome word",
  );
  for (const rule of first.slice(0, 4)) {
    const reply = rule.reply as FakeLlmReply;
    assert.equal(typeof reply.json, "object", `${rule.id} carries a json reply`);
    const json = reply.json as Record<string, unknown>;
    assert.equal(typeof json.amount, "number", `${rule.id} has a numeric amount`);
  }
  assert.deepEqual(
    STACK_LLM_FALLBACK,
    { text: "fake reply from the stack", chunks: 6, cadenceMs: 250 },
    "the fallback text, chunks and cadence",
  );
  assert.equal(Array.from("fake reply from the stack").length, 25, "the fallback has 25 code points");
});

test("C-572bcbdd rows L1 to L7 answer each text and ruleId", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    for (const row of ROWS) {
      const reply = await post(fake.origin, askBody(row.user, row.system, false), false);
      assert.equal(reply.status, 200, `${row.label} status`);
      const body = JSON.parse(reply.body) as { content: { text: string }[] };
      assert.equal(body.content[0]?.text, row.text, `${row.label} answer text`);
    }
    assert.deepEqual(
      fake.calls().map((call) => call.ruleId),
      ROWS.map((row) => row.ruleId),
      "L1 to L7 ruleIds, with the first matching rule answering on L6",
    );
  } finally {
    await fake.close();
  }
});

test("C-572bcbdd row L8 streams twelve events and six cadenced deltas", async () => {
  assert.equal(typeof startFakeLlm, "function");
  const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    const reply = await post(fake.origin, askBody("ping", undefined, true), true);
    assert.equal(reply.status, 200, "L8 status");
    assert.equal(reply.headers["x-fake-llm-auth"], "x-api-key", "L8 authentication diagnostic");
    const events = parseEvents(reply.arrivals);
    assert.deepEqual(
      events.map((event) => event.event),
      [...EVENT_NAMES],
      "L8 delivers the twelve Anthropic events in order",
    );
    assert.deepEqual(deltaTexts(events), [...DELTAS], "L8 deltas are the six written chunks");
    const arrivals = events
      .filter((event) => event.event === "content_block_delta")
      .map((event) => event.at);
    const first = arrivals[0];
    const last = arrivals[arrivals.length - 1];
    assert.ok(first !== undefined && last !== undefined, "L8 has a first and a last delta");
    assert.ok(last - first >= 625, `L8 delta span ${String(last - first)} is at least 625 ms`);
    assert.equal(fake.calls()[0]?.ruleId, null, "L8 is answered by the fallback without a rule");
  } finally {
    await fake.close();
  }
});
