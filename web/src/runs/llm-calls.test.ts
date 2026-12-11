/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import type { Api } from "../admin/shared.ts";
import {
  callsOfStep,
  callsText,
  costText,
  loadLlmCalls,
  parseLlmCall,
  snapshotText,
  taintBadges,
  tokensText,
} from "./llm-calls.ts";
import type { LlmCallView, TaintBadge } from "./llm-calls.ts";

const BASE: LlmCallView = {
  callId: "run_1:extract:0:0:1:0",
  nodeId: "extract",
  effectSeq: 0,
  turn: 0,
  attempt: 1,
  generation: 0,
  state: "received",
  modelAlias: "haiku-fast",
  providerId: "prov_1",
  snapshotResolved: "fake-haiku-2026-12-01",
  snapshotReported: null,
  requestDigest: "rq1",
  responseDigest: "rs1",
  inputTokens: 120,
  outputTokens: 45,
  costMicros: 303,
  currency: "USD",
  taint: ["extracted"],
  reissueCount: 0,
  supersedes: null,
  decisionId: null,
  errorCode: null,
  startedAt: "2026-12-01T10:00:00.000000Z",
  endedAt: "2026-12-01T10:00:01.000000Z",
  attempts: [
    {
      issuedAt: "2026-12-01T10:00:00.000000Z",
      requestDigest: "rq1",
      responseDigest: "rs1",
      inputTokens: 120,
      outputTokens: 45,
      costMicros: 303,
      outcome: "received",
    },
  ],
};

function CALL(over: Record<string, unknown> = {}): LlmCallView {
  return { ...BASE, ...over } as LlmCallView;
}

function CALLS(n: number): LlmCallView[] {
  return Array.from({ length: n }, (_, index) =>
    CALL({ callId: `run_1:c${index}:0:0:1:0`, nodeId: `c${index}` }),
  );
}

interface RecordedGet {
  path: string;
  opts: unknown;
}

function getApi(answer: (index: number) => unknown): { calls: RecordedGet[]; api: Api<"get"> } {
  const calls: RecordedGet[] = [];
  const api = {
    get: async (path: string, opts?: unknown): Promise<unknown> => {
      calls.push({ path, opts });
      const reply = answer(calls.length - 1);
      if (reply instanceof Error) throw reply;
      return reply;
    },
  } as unknown as Api<"get">;
  return { calls, api };
}

test("C-c5681a4b: parsing, reading pages and refusing a bad item", async () => {
  assert.equal(typeof parseLlmCall, "function");
  assert.equal(typeof loadLlmCalls, "function");

  const noAttempts: Record<string, unknown> = { ...BASE };
  delete noAttempts["attempts"];
  let parsed: (LlmCallView | null)[] = [];
  assert.doesNotThrow(() => {
    parsed = [
      parseLlmCall(CALL()),
      parseLlmCall({ ...CALL(), x: 1, requestRef: "r" }),
      parseLlmCall(CALL({ costMicros: "303" })),
      parseLlmCall(noAttempts),
      parseLlmCall(CALL({ state: "done" })),
      parseLlmCall(CALL({ inputTokens: -1 })),
      parseLlmCall(CALL({ taint: "extracted" })),
      parseLlmCall(null),
      parseLlmCall([]),
    ];
  });
  assert.deepEqual(parsed, [CALL(), CALL(), null, null, null, null, null, null, null]);

  const l1 = getApi((index) =>
    index === 0
      ? { items: [CALL()], next_cursor: "c1" }
      : {
          items: [CALL({ nodeId: "classify", callId: "run_1:classify:0:0:1:0" })],
          next_cursor: null,
        },
  );
  let l1Result: readonly LlmCallView[] = [];
  await assert.doesNotReject(async () => {
    l1Result = await loadLlmCalls(l1.api, "run_1");
  });
  assert.deepEqual(l1.calls, [
    { path: "/runs/run_1/llm-calls", opts: undefined },
    { path: "/runs/run_1/llm-calls", opts: { query: { cursor: "c1" } } },
  ]);
  assert.deepEqual(l1Result, [CALL(), CALL({ nodeId: "classify", callId: "run_1:classify:0:0:1:0" })]);

  const l2Calls = CALLS(20);
  const l2 = getApi((index) => ({ items: [l2Calls[index] ?? null], next_cursor: `c${index + 1}` }));
  let l2Result: readonly LlmCallView[] = [];
  await assert.doesNotReject(async () => {
    l2Result = await loadLlmCalls(l2.api, "run_1");
  });
  assert.equal(l2.calls.length, 20);
  assert.deepEqual(l2Result, l2Calls);

  const l3 = getApi((index) =>
    index === 0
      ? { items: [], next_cursor: "c1" }
      : { items: [CALL({ costMicros: "1" })], next_cursor: null },
  );
  await assert.rejects(loadLlmCalls(l3.api, "run_1"), (error: unknown) => {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 200);
    assert.equal(error.code, "INVALID_RESPONSE");
    assert.equal(error.message, "Invalid LLM calls");
    return true;
  });

  const l4 = getApi(() => ({ items: ["x"], next_cursor: null }));
  await assert.rejects(loadLlmCalls(l4.api, "run_1"), (error: unknown) => {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, 200);
    assert.equal(error.code, "INVALID_RESPONSE");
    assert.equal(error.message, "Invalid LLM calls");
    return true;
  });

  const l5 = getApi(() => ({ items: [], next_cursor: null }));
  await assert.rejects(loadLlmCalls(l5.api, "bad id!"), { name: "RangeError" });
  assert.deepEqual(l5.calls, []);

  const failure = new ApiRequestError(500, "INTERNAL", "m");
  const l6 = getApi(() => failure);
  await assert.rejects(loadLlmCalls(l6.api, "run_1"), (error: unknown) => {
    assert.equal(error, failure);
    return true;
  });
});

test("C-7f7c6fa2: texts, badges and the calls of a step", () => {
  assert.equal(typeof costText, "function");
  assert.equal(typeof tokensText, "function");
  assert.equal(typeof callsText, "function");
  assert.equal(typeof taintBadges, "function");
  assert.equal(typeof snapshotText, "function");
  assert.equal(typeof callsOfStep, "function");

  const costs: string[] = [];
  assert.doesNotThrow(() => {
    costs.push(
      costText(303, "USD"),
      costText(3000000, "USD"),
      costText(0, "USD"),
      costText(null, "USD"),
      costText(303, null),
      costText(-1, "USD"),
      costText(1.5, "USD"),
    );
  });
  assert.deepEqual(costs, [
    "0.000303 USD",
    "3.000000 USD",
    "0.000000 USD",
    "cost unknown",
    "cost unknown",
    "cost unknown",
    "cost unknown",
  ]);

  const tokens: string[] = [];
  assert.doesNotThrow(() => {
    tokens.push(
      tokensText([CALL({ inputTokens: 11, outputTokens: 18 }), CALL({ inputTokens: 5, outputTokens: 6 })]),
      tokensText([CALL({ inputTokens: 5, outputTokens: null })]),
      tokensText([CALL({ inputTokens: null, outputTokens: null })]),
      tokensText([]),
    );
  });
  assert.deepEqual(tokens, ["in 16, out 24", "in 5, out 0", "tokens unknown", "tokens unknown"]);

  const texts: string[] = [];
  assert.doesNotThrow(() => {
    texts.push(
      callsText([CALL()]),
      callsText([CALL(), CALL({ attempt: 2 })]),
      callsText([CALL({ reissueCount: 1 })]),
      callsText([CALL(), CALL({ attempt: 2 }), CALL({ attempt: 3, reissueCount: 2 })]),
      callsText([]),
    );
  });
  assert.deepEqual(texts, [
    "1 call",
    "2 calls (1 schema retry)",
    "1 call (re-issued)",
    "3 calls (2 schema retries, re-issued)",
    "no calls",
  ]);

  let mixed: TaintBadge[] = [];
  let repeated: TaintBadge[] = [];
  let empty: TaintBadge[] = [];
  assert.doesNotThrow(() => {
    mixed = taintBadges(["extracted", "untrusted", "x"]);
    repeated = taintBadges(["b", "a", "a"]);
    empty = taintBadges([]);
  });
  assert.deepEqual(mixed, [
    { text: "untrusted", tone: "danger" },
    { text: "extracted", tone: "warning" },
    { text: "x", tone: "neutral" },
  ]);
  assert.deepEqual(repeated, [
    { text: "a", tone: "neutral" },
    { text: "b", tone: "neutral" },
  ]);
  assert.deepEqual(empty, []);

  const snapshots: string[] = [];
  assert.doesNotThrow(() => {
    snapshots.push(
      snapshotText(null),
      snapshotText(CALL()),
      snapshotText(CALL({ snapshotReported: "fake-haiku-2026-12-01" })),
      snapshotText(CALL({ snapshotReported: "x" })),
    );
  });
  assert.deepEqual(snapshots, [
    "unknown",
    "fake-haiku-2026-12-01",
    "fake-haiku-2026-12-01",
    "fake-haiku-2026-12-01 (reported x)",
  ]);

  const input = [
    CALL({ callId: "a", nodeId: "extract", attempt: 2, generation: 0 }),
    CALL({ callId: "b", nodeId: "classify" }),
    CALL({ callId: "c", nodeId: "extract", attempt: 1, generation: 1 }),
    CALL({ callId: "d", nodeId: "extract", attempt: 1, generation: 0 }),
  ];
  const before = [...input];
  let result: LlmCallView[] = [];
  assert.doesNotThrow(() => {
    result = callsOfStep(input, "extract");
  });
  assert.deepEqual(
    result.map((call) => call.callId),
    ["d", "c", "a"],
  );
  assert.deepEqual(input, before);
});
