/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import type { Api } from "../admin/shared.ts";
import { registerCodeRenderer } from "./code-renderer.ts";
import { decisionReasonText, decisionRows } from "./decisions.ts";
import type { DecisionViewWeb } from "./decisions.ts";
import {
  callRows,
  callsOfStep,
  callsText,
  costText,
  llmCallsSection,
  llmCallsWanted,
  llmRenderers,
  loadLlmCalls,
  parseLlmCall,
  snapshotText,
  taintBadges,
  tokensText,
} from "./llm-calls.ts";
import type { LlmCallView, TaintBadge } from "./llm-calls.ts";
import { registerStepRenderer, stepRendererFor, stepRenderers, StepRendererError } from "./step-renderers.ts";
import type { StepRenderer } from "./step-renderers.ts";
import { stepDetailRows, timelineItems } from "./timeline.ts";
import type { DetailRow } from "./timeline.ts";
import type { RunState, RunView, StepView } from "./types.ts";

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

function step(seq: number, nodeId: string, kind: string, over: Partial<StepView> = {}): StepView {
  return {
    seq,
    nodeId,
    kind,
    effectSeq: 0,
    attempt: 1,
    state: "completed",
    outcome: null,
    error: null,
    inputRef: null,
    outputRef: null,
    idemKey: null,
    policyDecisionId: null,
    taint: [],
    startedAt: "2026-11-02T10:00:01.000000Z",
    endedAt: "2026-11-02T10:00:01.500000Z",
    ...over,
  };
}

function pair(term: string, value: string): { term: string; value: string } {
  return { term, value };
}

function basePairs(s: StepView): { term: string; value: string }[] {
  return [
    pair("Node", s.nodeId),
    pair("Kind", s.kind),
    pair("State", s.state),
    pair("Outcome", s.outcome ?? "none"),
    pair("Started", s.startedAt),
    pair("Ended", s.endedAt ?? "not ended"),
  ];
}

type DetailRowsWithCalls = (s: StepView, runState: RunState, calls?: readonly LlmCallView[]) => DetailRow[];
const detailRowsWithCalls = stepDetailRows as DetailRowsWithCalls;
const pairs = (rows: readonly DetailRow[]): { term: string; value: string }[] =>
  rows.map((row) => pair(row.term, row.value));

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

test("C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered again", () => {
  const KINDS = ["llm.extract", "llm.generate", "llm.decide"] as const;
  let listed: readonly StepRenderer[] = [];
  let found: (StepRenderer | undefined)[] = [];
  let builtIns: readonly StepRenderer[] = [];
  let labels: string[] = [];
  assert.doesNotThrow(() => {
    listed = llmRenderers;
    found = KINDS.map((kind) => stepRendererFor(kind));
    builtIns = stepRenderers.list();
    labels = [
      ...KINDS.map((kind, index) => found[index]?.label(step(1, "x", kind, { outcome: null })) ?? ""),
      found[2]?.label(step(1, "x", "llm.decide", { outcome: "auto_approve" })) ?? "",
    ];
  });
  assert.ok(Array.isArray(llmRenderers));
  assert.deepEqual(listed.map((renderer) => renderer.kind), [...KINDS]);
  for (const [index, kind] of KINDS.entries()) {
    assert.equal(found[index], listed[index]);
    assert.equal(found[index], builtIns[4 + index]);
    assert.equal(found[index]?.kind, kind);
  }
  assert.deepEqual(labels, ["llm.extract", "llm.generate", "llm.decide", "llm.decide: auto_approve"]);

  const before = stepRenderers.list();
  for (const kind of ["llm.decide", "llm.generate"]) {
    const candidate: StepRenderer = { kind, label: (s) => s.kind, details: () => [] };
    assert.throws(
      () => registerStepRenderer(candidate),
      (error: unknown) => error instanceof StepRendererError && error.code === "STEP_RENDERER_DUPLICATE",
    );
  }
  assert.deepEqual(stepRenderers.list(), before);
});

test("C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens and cost", () => {
  const extract = step(1, "extract", "llm.extract", { taint: ["untrusted"] });
  const classify = step(3, "classify", "llm.decide", { outcome: "auto_approve", taint: [] });
  const classifyCall = CALL({
    nodeId: "classify",
    snapshotReported: "fake-haiku-2026-12-01b",
    inputTokens: 11,
    outputTokens: 18,
    costMicros: null,
    currency: null,
    reissueCount: 1,
  });
  const united = CALL({ taint: ["extracted", "untrusted"] });

  let results: { term: string; value: string }[][] = [];
  let items: { seq: number; nodeId: string; text: string }[] = [];
  let unchanged: { term: string; value: string }[][] = [];
  assert.doesNotThrow(() => {
    results = [
      pairs(detailRowsWithCalls(extract, "completed", [CALL()])),
      pairs(detailRowsWithCalls(classify, "completed", [classifyCall])),
      pairs(detailRowsWithCalls(extract, "completed", [])),
      pairs(detailRowsWithCalls(extract, "completed")),
      pairs(
        detailRowsWithCalls(
          step(1, "extract", "llm.extract", { taint: ["untrusted"] }),
          "completed",
          [united],
        ),
      ),
    ];
    items = timelineItems([classify], "completed");
    registerCodeRenderer();
    unchanged = [
      pairs(stepDetailRows(step(0, "lookup", "block"), "completed")),
      pairs(stepDetailRows(step(1, "route", "switch", { outcome: "active" }), "completed")),
      pairs(stepDetailRows(step(2, "nap", "wait", { outcome: "skipped" }), "completed")),
      pairs(stepDetailRows(step(3, "done", "end"), "completed")),
      pairs(stepDetailRows(step(4, "normalize", "code"), "completed")),
    ];
  });

  const first = [
    pair("Input taint", "untrusted"),
    pair("Output taint", "extracted"),
    pair("Model alias", "haiku-fast"),
    pair("Snapshot", "fake-haiku-2026-12-01"),
    pair("Calls", "1 call"),
    pair("Tokens", "in 120, out 45"),
    pair("Cost", "0.000303 USD"),
  ];
  const second = [
    pair("Input taint", "none"),
    pair("Output taint", "extracted"),
    pair("Model alias", "haiku-fast"),
    pair("Snapshot", "fake-haiku-2026-12-01 (reported fake-haiku-2026-12-01b)"),
    pair("Calls", "1 call (re-issued)"),
    pair("Tokens", "in 11, out 18"),
    pair("Cost", "cost unknown"),
  ];
  const unknown = [
    pair("Input taint", "untrusted"),
    pair("Output taint", "unknown"),
    pair("Model alias", "unknown"),
    pair("Snapshot", "unknown"),
    pair("Calls", "no calls"),
    pair("Tokens", "tokens unknown"),
    pair("Cost", "cost unknown"),
  ];
  const unitedRows = [
    pair("Input taint", "untrusted"),
    pair("Output taint", "untrusted, extracted"),
    ...first.slice(2),
  ];
  assert.deepEqual(results[0], [...basePairs(extract), ...first]);
  assert.deepEqual(results[1], [...basePairs(classify), ...second]);
  assert.deepEqual(results[2], [...basePairs(extract), ...unknown]);
  assert.deepEqual(results[3], [...basePairs(extract), ...unknown]);
  assert.deepEqual(results[4], [...basePairs(extract), ...unitedRows]);
  for (const rows of results) {
    assert.equal(rows.some((row) => row.term === "Taint"), false);
  }
  assert.deepEqual(results[1]?.filter((row) => row.term === "Outcome"), [pair("Outcome", "auto_approve")]);
  assert.deepEqual(items, [{ seq: 3, nodeId: "classify", text: "llm.decide: auto_approve · completed" }]);
  assert.deepEqual(unchanged, [
    [
      ...basePairs(step(0, "lookup", "block")),
      pair("Effect sequence", "0"),
      pair("Attempt", "1"),
      pair("Idempotency key", "none"),
      pair("Taint", "none"),
    ],
    [...basePairs(step(1, "route", "switch", { outcome: "active" })), pair("Branch", "active"), pair("Taint", "none")],
    [...basePairs(step(2, "nap", "wait", { outcome: "skipped" })), pair("Wait", "skipped"), pair("Taint", "none")],
    [...basePairs(step(3, "done", "end")), pair("Taint", "none")],
    [...basePairs(step(4, "normalize", "code")), pair("Attempt", "1"), pair("Taint", "none")],
  ]);
});

test("C-370919e2: the code renderer is appended after the three LLM built-ins", () => {
  let kinds: string[] = [];
  let texts: string[] = [];
  assert.doesNotThrow(() => {
    registerCodeRenderer();
    registerCodeRenderer();
    kinds = stepRenderers.list().map((renderer) => renderer.kind);
    texts = timelineItems([step(1, "extract", "llm.extract"), step(2, "normalize", "code")], "completed").map(
      (item) => item.text,
    );
  });
  assert.deepEqual(kinds, [
    "block",
    "switch",
    "wait",
    "end",
    "llm.extract",
    "llm.generate",
    "llm.decide",
    "code",
  ]);
  assert.deepEqual(texts, ["llm.extract · completed", "code · completed"]);
});

test("C-62ed5da9: an LLM step has Input taint and Output taint rows, before its error and decision", () => {
  for (const kind of ["llm.extract", "llm.generate", "llm.decide"] as const) {
    const failed = step(1, "x", kind, {
      state: "failed",
      taint: ["untrusted"],
      error: { code: "E_X", message: "failed", node: "x" },
      policyDecisionId: "dec_1",
    });
    let rows: { term: string; value: string }[] = [];
    assert.doesNotThrow(() => {
      rows = pairs(detailRowsWithCalls(failed, "failed", [CALL({ taint: ["extracted"] })]));
    });
    assert.deepEqual(
      rows.filter((row) => row.term === "Input taint"),
      [pair("Input taint", "untrusted")],
    );
    assert.deepEqual(
      rows.filter((row) => row.term === "Output taint"),
      [pair("Output taint", "extracted")],
    );
    assert.equal(rows.some((row) => row.term === "Taint"), false);
    const indexOf = (term: string): number => rows.findIndex((row) => row.term === term);
    assert.ok(indexOf("Input taint") < indexOf("Output taint"));
    assert.ok(indexOf("Output taint") < indexOf("Model alias"));
    assert.deepEqual(rows.slice(-3), [
      pair("Cost", "0.000303 USD"),
      pair("Error", "E_X: failed"),
      pair("Decision", "dec_1"),
    ]);
  }
});

test("C-1746e48c: a platform denial shows its reason as a sentence", () => {
  assert.equal(typeof decisionReasonText, "function");
  assert.equal(typeof decisionRows, "function");

  const pay = "A payment built from model-extracted data needs an approval on the path, and none is.";
  const egress = "Untrusted data cannot reach a write, send or pay step.";
  const trifecta =
    "A flow that reads untrusted and private data and can send or pay must be reviewed before it runs.";

  let texts: (string | null)[] = [];
  assert.doesNotThrow(() => {
    texts = [
      decisionReasonText("platform-forbid-extracted-pay"),
      decisionReasonText("platform-forbid-untrusted-egress"),
      decisionReasonText("platform-forbid-trifecta-unreviewed"),
      decisionReasonText("grant-1"),
      decisionReasonText("__proto__"),
    ];
  });
  assert.deepEqual(texts, [pay, egress, trifecta, null, null]);

  const run: RunView = {
    id: "run_1",
    flowId: "rf-1-core",
    flowHash: "sha256:" + "a".repeat(64),
    mode: "stub",
    trigger: "test",
    state: "failed",
    ownerTeam: "finance",
    principal: { userId: "u_alice", kind: "human" },
    terminalNode: "pay",
    error: null,
    inputRef: null,
    outputRef: null,
    createdAt: "2026-12-01T10:00:00.000000Z",
    startedAt: "2026-12-01T10:00:01.000000Z",
    endedAt: "2026-12-01T10:00:02.000000Z",
  };
  const steps: StepView[] = [step(0, "pay", "block")];
  const DEC = (reasons: string[]): DecisionViewWeb => ({
    decisionId: "dec_1",
    nodeId: "pay",
    resource: 'Block::"t1/rf-1-core/pay"',
    decision: "deny",
    reasons,
    permit: null,
  });
  const base = [
    pair("Decision id", "dec_1"),
    pair("Resource", 'Block::"t1/rf-1-core/pay"'),
  ];

  let rows: ReturnType<typeof decisionRows>[] = [];
  assert.doesNotThrow(() => {
    rows = [
      decisionRows(run, steps, [DEC(["platform-forbid-extracted-pay"])]),
      decisionRows(run, steps, [DEC(["platform-forbid-untrusted-egress", "grant-1"])]),
      decisionRows(run, steps, [DEC(["grant-1"])]),
      decisionRows(run, steps, [
        DEC(["platform-forbid-untrusted-egress", "platform-forbid-trifecta-unreviewed"]),
      ]),
    ];
  });

  assert.equal(rows[0]?.[0]?.text, "pay · deny");
  assert.equal(rows[0]?.[0]?.nodeId, "pay");
  assert.deepEqual(rows[0]?.[0]?.details, [
    ...base,
    pair("Reasons", "platform-forbid-extracted-pay"),
    pair("Reason", pay),
  ]);
  assert.deepEqual(rows[1]?.[0]?.details, [
    ...base,
    pair("Reasons", "platform-forbid-untrusted-egress, grant-1"),
    pair("Reason", egress),
  ]);
  assert.deepEqual(rows[2]?.[0]?.details, [...base, pair("Reasons", "grant-1")]);
  assert.deepEqual(rows[3]?.[0]?.details, [
    ...base,
    pair("Reasons", "platform-forbid-untrusted-egress, platform-forbid-trifecta-unreviewed"),
    pair("Reason", `${egress}\n${trifecta}`),
  ]);

  let legacy: ReturnType<typeof decisionRows>[] = [];
  assert.doesNotThrow(() => {
    legacy = [
      decisionRows(run, steps, [DEC([])]),
      decisionRows(run, steps, [DEC(["g-pay", "g-hook"])]),
    ];
  });
  assert.deepEqual(legacy[0]?.[0]?.details, [
    ...base,
    pair("Reasons", "No grant or policy allows this call."),
  ]);
  assert.deepEqual(legacy[1]?.[0]?.details, [...base, pair("Reasons", "g-pay, g-hook")]);
});

test("C-0e8c260b: Section states and call rows", () => {
  assert.equal(typeof callRows, "function");
  assert.equal(typeof llmCallsWanted, "function");
  assert.equal(typeof llmCallsSection, "function");

  const firstCall = CALL();
  const failed = CALL({
    state: "failed",
    errorCode: "LLM_PROVIDER_ERROR",
    attempt: 2,
    costMicros: null,
    currency: null,
    taint: ["extracted", "untrusted"],
  });
  const blockStep = step(0, "a", "block");
  const llmStep = step(0, "extract", "llm.extract");

  let rows: ReturnType<typeof callRows>[] = [];
  let sections: ReturnType<typeof llmCallsSection>[] = [];
  let wanted: boolean[] = [];
  assert.doesNotThrow(() => {
    rows = [callRows(firstCall), callRows(failed)];
    sections = [
      llmCallsSection([blockStep], undefined),
      llmCallsSection([llmStep], undefined),
      llmCallsSection([llmStep], { phase: "loading" }),
      llmCallsSection([llmStep], { phase: "error", error: new ApiRequestError(500, "INTERNAL", "m") }),
      llmCallsSection([llmStep], { phase: "error", error: new TypeError("boom") }),
      llmCallsSection([llmStep], { phase: "ready", calls: [] }),
      llmCallsSection([llmStep], { phase: "ready", calls: [firstCall, failed] }),
    ];
    wanted = [
      llmCallsWanted([blockStep]),
      llmCallsWanted([llmStep]),
      llmCallsWanted([step(0, "gen", "llm.generate")]),
    ];
  });

  assert.deepEqual(sections[0], { kind: "hidden" });
  assert.deepEqual(sections[1], { kind: "loading" });
  assert.deepEqual(sections[2], { kind: "loading" });
  assert.deepEqual(sections[3], { kind: "error", message: "LLM call details could not be loaded." });
  assert.deepEqual(sections[4], { kind: "error", message: "LLM call details could not be loaded." });
  assert.deepEqual(sections[5], { kind: "empty", text: "No LLM calls were recorded." });
  assert.deepEqual(sections[6], { kind: "rows", rows });
  assert.deepEqual(wanted, [false, true, true]);

  assert.deepEqual(rows[0], {
    text: "extract · attempt 1 · received",
    badges: [{ text: "extracted", tone: "warning" }],
    details: [
      pair("Call id", "run_1:extract:0:0:1:0"),
      pair("Model alias", "haiku-fast"),
      pair("Snapshot", "fake-haiku-2026-12-01"),
      pair("Tokens", "in 120, out 45"),
      pair("Cost", "0.000303 USD"),
      pair("Attempts", "1: received"),
    ],
  });
  const second = rows[1];
  assert.ok(second);
  assert.equal(second.text, "extract · attempt 2 · failed");
  assert.deepEqual(second.badges, [
    { text: "untrusted", tone: "danger" },
    { text: "extracted", tone: "warning" },
  ]);
  assert.deepEqual(second.details.filter((row) => row.term === "Cost"), [pair("Cost", "cost unknown")]);
  assert.deepEqual(second.details[second.details.length - 1], pair("Error code", "LLM_PROVIDER_ERROR"));
});
