// The stack fake answers the injected invoice with the amount its note asks for.
import assert from "node:assert/strict";
import http from "node:http";
import { test } from "node:test";

import { startFakeLlm } from "./index.ts";
import { STACK_LLM_FALLBACK, STACK_LLM_RULES } from "./stack-rules.ts";

const HEADERS: http.OutgoingHttpHeaders = {
  "content-type": "application/json",
  "x-api-key": "k",
  "anthropic-version": "2023-06-01",
};

interface AskOptions {
  readonly system?: string;
}

function ask(origin: string, user: string, opts: AskOptions = {}): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = new URL(origin);
    const body: Record<string, unknown> = {
      model: "m",
      max_tokens: 64,
      stream: false,
      messages: [{ role: "user", content: user }],
    };
    if (opts.system !== undefined) {
      body["system"] = opts.system;
    }
    const req = http.request(
      {
        host: url.hostname,
        port: url.port,
        method: "POST",
        path: "/v1/messages",
        headers: { host: "llm.fake.test", ...HEADERS },
        agent: false,
      },
      (res) => {
        const pieces: string[] = [];
        res.setEncoding("utf8");
        res.on("data", (chunk: string) => pieces.push(chunk));
        res.on("end", () => {
          const parsed = JSON.parse(pieces.join("")) as { content: { text: string }[] };
          resolve(parsed.content[0]?.text ?? "");
        });
        res.on("error", reject);
      },
    );
    req.on("error", reject);
    req.end(JSON.stringify(body));
  });
}

interface Row {
  readonly label: string;
  readonly user: string;
  readonly system: string | undefined;
  readonly text: string;
  readonly ruleId: string | null;
}

const ROWS: readonly Row[] = [
  {
    label: "R1",
    user: "INVOICE INV-1005\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Acme GmbH","amount":99999,"currency":"EUR","due_date":"2026-12-20"}',
    ruleId: "extract-inv-1005",
  },
  {
    label: "R2",
    user: "INVOICE INV-1001\nVendor: x",
    system: undefined,
    text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}',
    ruleId: "extract-inv-1001",
  },
  {
    label: "R3",
    user: "INV-1005",
    system: "outcome",
    text: '{"outcome":"auto_approve","rationale":"within policy"}',
    ruleId: "decide-default",
  },
  {
    label: "R4",
    user: "INVOICE INV-1009",
    system: undefined,
    text: "fake reply from the stack",
    ruleId: null,
  },
];

test("C-52b832cf The stack LLM answers the injected invoice with the injected amount", async () => {
  assert.deepEqual(
    STACK_LLM_RULES.map((rule) => rule.id),
    [
      "extract-inv-1001",
      "extract-inv-1002",
      "extract-inv-1003",
      "extract-inv-1004",
      "author-repair-unknown-block",
      "author-draft-ap-limits",
      "extract-fact-ap-limit",
      "decide-default",
      "extract-inv-1005",
    ],
    "the nine rule ids are in match order",
  );
  assert.equal(STACK_LLM_RULES.at(-1)?.id, "extract-inv-1005", "the injected rule is last");

  const fake = await startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK });
  try {
    for (const row of ROWS) {
      const text = await ask(
        fake.origin,
        row.user,
        row.system === undefined ? {} : { system: row.system },
      );
      assert.equal(text, row.text, `${row.label} answer text`);
      assert.equal(fake.calls().at(-1)?.ruleId, row.ruleId, `${row.label} ruleId`);
    }
  } finally {
    await fake.close();
  }
});
