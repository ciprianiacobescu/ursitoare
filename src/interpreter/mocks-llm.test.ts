import assert from "node:assert/strict";
import { test } from "node:test";

import type { Catalogue, Flow } from "../authoring/index.ts";
import { createMemoryRunStore } from "../runs/index.ts";
import type { NewRun, TenantContext } from "../runs/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { LLM_MOCKS, PORT_MOCKS } from "../../test/support/llm-runtime/mock-fixtures.ts";
import { InterpreterError } from "./errors.ts";
import { checkMocks, createMockLlmPort, testRunLlm } from "./mocks.ts";
import type { MockProblem, TestMocks } from "./mocks.ts";
import type { LlmCall } from "./types.ts";

const RF1: Flow = loadTestFlow("rf-1-core");
const CATALOGUE: Catalogue = loadTestCatalogue();

interface CheckResult {
  mocks: TestMocks | null;
  problems: MockProblem[];
}

function check(mocks: unknown): CheckResult {
  let value: CheckResult | undefined;
  assert.doesNotThrow(() => {
    value = checkMocks(RF1, CATALOGUE, mocks);
  });
  assert.ok(value !== undefined, "checkMocks answered");
  return value;
}

function rows(problems: readonly MockProblem[]): string[] {
  return problems.map(
    (problem) =>
      `${problem.nodeId} ${problem.index === null ? "null" : String(problem.index)} ${problem.reason}`,
  );
}

test("C-e9735a31: LLM nodes need mocks that fit their output schema", () => {
  const full = check(LLM_MOCKS);
  assert.deepEqual(full.problems, []);
  assert.deepEqual(full.mocks, LLM_MOCKS);
  assert.notEqual(full.mocks, LLM_MOCKS);
  assert.ok(full.mocks !== null);
  assert.notEqual(full.mocks["extract"], LLM_MOCKS["extract"]);

  const withoutLlm = Object.fromEntries(
    Object.entries(LLM_MOCKS).filter(([key]) => key !== "extract" && key !== "classify"),
  );
  const missing = check(withoutLlm);
  assert.equal(missing.mocks, null);
  assert.deepEqual(rows(missing.problems), ["classify null missing", "extract null missing"]);
  assert.ok(missing.problems.every((problem) => problem.detail === "no mock entry"));

  const badExtract = check({ ...LLM_MOCKS, extract: [{ output: { vendor_name: 5 } }] });
  assert.equal(badExtract.mocks, null);
  assert.deepEqual(rows(badExtract.problems), ["extract 0 schema"]);
  assert.equal(badExtract.problems[0]?.detail, "/ required");

  const badClassify = check({
    ...LLM_MOCKS,
    classify: [{ output: { outcome: "maybe", rationale: "r" } }],
  });
  assert.equal(badClassify.mocks, null);
  assert.deepEqual(rows(badClassify.problems), ["classify 0 schema"]);
  assert.equal(badClassify.problems[0]?.detail, "/outcome enum");

  const errorClassify = { ...LLM_MOCKS, classify: [{ error: { code: "E_LLM", message: "down" } }] };
  const errorResult = check(errorClassify);
  assert.deepEqual(errorResult.problems, []);
  assert.deepEqual(errorResult.mocks, errorClassify);
  assert.notEqual(errorResult.mocks, errorClassify);

  const emptyExtract = check({ ...LLM_MOCKS, extract: [] });
  assert.equal(emptyExtract.mocks, null);
  assert.deepEqual(rows(emptyExtract.problems), ["extract null missing"]);
});

const T_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const HASH = `sha256:${"a".repeat(64)}`;
const AT = new Date("2026-11-02T10:00:00Z");

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value;
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the call resolved");
  return value;
}

function llmCall(nodeId: string, stepAttempt: number): LlmCall {
  return { nodeId, stepAttempt } as LlmCall;
}

async function llmFailure(promise: Promise<unknown>): Promise<InterpreterError> {
  let caught: InterpreterError | undefined;
  await assert.rejects(promise, (thrown: unknown) => {
    assert.ok(thrown instanceof InterpreterError, `expected InterpreterError, got ${String(thrown)}`);
    caught = thrown;
    return true;
  });
  assert.ok(caught !== undefined, "the failure carried an InterpreterError");
  return caught;
}

function newRun(runId: string, overrides: Partial<NewRun> = {}): NewRun {
  return {
    runId,
    lineageId: runId,
    parentRunId: null,
    flowId: "rf-1-core",
    flowHash: HASH,
    ownerTeam: "finance",
    mode: "mock",
    trigger: "test",
    principal: { userId: ALICE.userId, kind: "human" },
    actorChain: [ALICE.userId],
    input: { invoice_id: "inv-1" },
    mocks: PORT_MOCKS,
    ...overrides,
  };
}

test("C-5951fd35: The mock LLM port answers from the mocks and nothing else", async () => {
  assert.equal(typeof createMockLlmPort, "function");
  assert.equal(typeof testRunLlm, "function");

  const originalFetch = globalThis.fetch;
  const fetches: unknown[][] = [];
  globalThis.fetch = (async (...args: unknown[]) => {
    fetches.push(args);
    throw new Error("unexpected fetch");
  }) as unknown as typeof fetch;
  try {
    const store = createMemoryRunStore();
    const r1 = await store.createRun(T_A, newRun("r_1"), AT);
    const r2 = await store.createRun(T_A, newRun("r_2", { mocks: null }), AT);

    const port = attempt(() => createMockLlmPort(PORT_MOCKS));
    const first = await settle(() => port.call(llmCall("extract", 1)));
    const expected = {
      responseRef: "mock:extract:1",
      usage: null,
      snapshotReported: null,
      costMicros: null,
      currency: null,
      callId: "mock:extract:1",
      decisionId: null,
      reused: false,
    };
    assert.deepEqual(first, expected);
    assert.equal(await settle(() => port.text(T_A, first)), '{"vendor":"Acme"}');
    assert.equal(await settle(() => port.text(T_A, first)), '{"vendor":"Acme"}');

    const errored = await llmFailure(port.call(llmCall("extract", 2)));
    assert.equal(errored.code, "INTERPRETER_LLM_FAILED");
    assert.deepEqual(errored.details, { reason: "mock_error", mockCode: "E_DOWN" });
    assert.equal(errored.message, "mock mock_error");
    assert.equal(errored.message.includes("secret-text"), false);

    const exhausted = await llmFailure(port.call(llmCall("extract", 3)));
    assert.equal(exhausted.code, "INTERPRETER_LLM_FAILED");
    assert.deepEqual(exhausted.details, { reason: "mock_exhausted" });
    assert.equal(exhausted.message, "mock mock_exhausted");

    const missing = await llmFailure(port.call(llmCall("ghost", 1)));
    assert.equal(missing.code, "INTERPRETER_LLM_FAILED");
    assert.deepEqual(missing.details, { reason: "mock_missing" });

    const f = attempt(() => testRunLlm(store));
    for (const mode of ["stub", "live"] as const) {
      const refused = await llmFailure(f(mode, r1));
      assert.equal(refused.code, "INTERPRETER_NO_LLM");
      assert.deepEqual(refused.details, { mode });
    }

    const stored = await settle(() => f("mock", r1));
    const answered = await settle(() => stored.call(llmCall("extract", 1)));
    assert.deepEqual(answered, expected);
    assert.equal(await settle(() => stored.text(T_A, answered)), '{"vendor":"Acme"}');

    const noMocks = await settle(() => f("mock", r2));
    const unavailable = await llmFailure(noMocks.call(llmCall("extract", 1)));
    assert.equal(unavailable.code, "INTERPRETER_LLM_FAILED");
    assert.deepEqual(unavailable.details, { reason: "mocks_unavailable" });

    assert.deepEqual(fetches, []);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
