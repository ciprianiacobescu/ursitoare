import assert from "node:assert/strict";
import { test } from "node:test";

import type { JsonValue } from "../authoring/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createMemoryRunStore, payloadDigest } from "../runs/index.ts";
import type { RunRecord, RunStore, StepRecord, TenantContext } from "../runs/index.ts";
import {
  executeRun,
  InterpreterError,
  memoryWorkflowOps,
  NO_EFFECT_GATE,
  startRun,
} from "./index.ts";
import type {
  EffectMode,
  InterpreterDeps,
  LlmPort,
  LoadedVersion,
  StartRunRequest,
} from "./index.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import {
  ONE_LLM,
  PIN,
  PINS,
  scriptedPort,
} from "../../test/support/llm-runtime/fixtures.ts";

const T_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const HASH = `sha256:${"a".repeat(64)}`;
const INPUT: JsonValue = { text: "Acme invoice" };
const OK = { text: '{"vendor":"Acme"}' } as const;
const CATALOGUE = loadTestCatalogue();

type PinRefs = Parameters<NonNullable<InterpreterDeps["pinsFor"]>>[2];

interface PinCall {
  ctx: TenantContext;
  flowId: string;
  refs: PinRefs;
}

interface LlmForCall {
  mode: EffectMode;
  run: RunRecord;
}

interface Scene {
  store: RunStore;
  deps: InterpreterDeps;
  pinCalls: PinCall[];
  llmForCalls: LlmForCall[];
  readonly invokerCalls: number;
}

function loadedOne(): LoadedVersion {
  return {
    flowId: "one-llm",
    hash: HASH,
    state: "validated",
    ownerTeam: "finance",
    flow: structuredClone(ONE_LLM),
  };
}

function makeScene(opts: { port?: LlmPort; pins?: boolean; llmFor?: boolean }): Scene {
  const store = createMemoryRunStore();
  const pinCalls: PinCall[] = [];
  const llmForCalls: LlmForCall[] = [];
  let invokerCalls = 0;
  const pinsFor =
    opts.pins === true
      ? async (ctx: TenantContext, flowId: string, refs: PinRefs): Promise<JsonValue> => {
          pinCalls.push({ ctx, flowId, refs });
          return structuredClone(PINS) as unknown as JsonValue;
        }
      : undefined;
  const llmFor =
    opts.llmFor === true
      ? async (mode: EffectMode, run: RunRecord): Promise<LlmPort> => {
          llmForCalls.push({ mode, run });
          if (opts.port === undefined) throw new Error("the scene has no LLM port");
          return opts.port;
        }
      : undefined;
  const deps: InterpreterDeps = {
    store,
    durable: null,
    loadVersion: async (_ctx, flowId) => (flowId === "one-llm" ? loadedOne() : null),
    catalogueFor: async () => CATALOGUE,
    invokerFor: async () => {
      invokerCalls += 1;
      throw new Error("one-llm has no block node");
    },
    effects: NO_EFFECT_GATE,
    clock: fixedClock("2026-11-02T10:00:00Z"),
    ids: sequentialIds(0),
    ...(pinsFor === undefined ? {} : { pinsFor }),
    ...(llmFor === undefined ? {} : { llmFor }),
  };
  return {
    store,
    deps,
    pinCalls,
    llmForCalls,
    get invokerCalls(): number {
      return invokerCalls;
    },
  };
}

function startRequest(mode: EffectMode, mocks: JsonValue | null): StartRunRequest {
  return {
    flowId: "one-llm",
    hash: HASH,
    mode,
    input: INPUT,
    mocks,
    principal: ALICE,
    actorChain: [ALICE.userId],
    runId: "r_1",
  };
}

async function start(scene: Scene, mode: EffectMode, mocks: JsonValue | null): Promise<RunRecord> {
  let started: RunRecord | undefined;
  await assert.doesNotReject(async () => {
    started = await startRun(scene.deps, T_A, startRequest(mode, mocks));
  });
  assert.ok(started !== undefined, "startRun returned a run");
  return started;
}

async function execute(scene: Scene): Promise<RunRecord> {
  return executeRun(memoryWorkflowOps("r_1"), scene.deps, T_A, "r_1");
}

async function rows(scene: Scene): Promise<StepRecord[]> {
  const listed = await scene.store.listSteps(T_A, "r_1", { limit: 50 });
  return listed.steps;
}

function rowAt(steps: readonly StepRecord[], nodeId: string): StepRecord {
  const row = steps.find((entry) => entry.nodeId === nodeId);
  assert.ok(row !== undefined, `the ${nodeId} step was recorded`);
  return row;
}

test("C-956c80f0 a stub run keeps its pin writes its cost and records the decision", async () => {
  const port = scriptedPort([{ ...OK, costMicros: 303, decisionId: "pd_7" }]);
  const scene = makeScene({ port, pins: true, llmFor: true });
  const started = await start(scene, "stub", null);
  assert.equal(started.state, "queued");
  assert.equal(started.ownerTeam, "finance");
  assert.deepEqual(started.pins, PINS);

  const run = await execute(scene);
  assert.equal(run.state, "completed");
  assert.equal(run.terminalNode, "done");

  assert.deepEqual(scene.pinCalls, [
    {
      ctx: T_A,
      flowId: "one-llm",
      refs: [{ nodeId: "ex", field: "profile", text: "default@production" }],
    },
  ]);
  assert.equal(scene.llmForCalls.length, 1);
  assert.equal(scene.llmForCalls[0]?.mode, "stub");
  assert.equal(scene.llmForCalls[0]?.run.runId, "r_1");
  assert.equal(scene.invokerCalls, 0);

  assert.equal(port.calls.length, 1);
  const call = port.calls[0];
  assert.ok(call !== undefined, "the port recorded one call");
  assert.equal(call.runId, "r_1");
  assert.equal(call.lineageId, "r_1");
  assert.equal(call.flowId, "one-llm");
  assert.equal(call.nodeId, "ex");
  assert.equal(call.kind, "llm.extract");
  assert.equal(call.mode, "stub");
  assert.equal(call.ownerTeam, "finance");
  assert.deepEqual(call.pin, PIN);
  assert.deepEqual(call.taint, []);
  assert.deepEqual(call.principal, { userId: "u_alice", kind: "human" });
  assert.equal(call.stepAttempt, 1);
  assert.equal(call.schemaAttempt, 1);
  assert.deepEqual(call.messages, [{ role: "user", content: '{"text":"Acme invoice"}' }]);

  const steps = await rows(scene);
  assert.deepEqual(steps.map((step) => step.nodeId), ["ex", "done"]);
  const ex = rowAt(steps, "ex");
  assert.equal(ex.kind, "llm.extract");
  assert.equal(ex.state, "completed");
  assert.equal(ex.inputRef, payloadDigest({ text: "Acme invoice" }));
  assert.equal(ex.policyDecisionId, "pd_7");
  assert.deepEqual(ex.llm, {
    modelAlias: "haiku-fast",
    snapshotResolved: "haiku-2026-12-01",
    snapshotReported: null,
    costMicros: 303,
    currency: "USD",
  });
  assert.equal(Object.hasOwn(rowAt(steps, "done"), "llm"), false);
});

test("C-956c80f0 a denied LLM call fails the run with a failed row and no cost", async () => {
  const denied = new InterpreterError("INTERPRETER_LLM_DENIED", "denied", null, {
    reason: "policy",
    decisionId: "pd_9",
  });
  const port: LlmPort = {
    async call(): Promise<never> {
      throw denied;
    },
    async text(): Promise<never> {
      throw denied;
    },
  };
  const scene = makeScene({ port, pins: true, llmFor: true });
  await start(scene, "stub", null);

  const run = await execute(scene);
  assert.equal(run.state, "failed");
  assert.equal(run.error?.code, "INTERPRETER_LLM_DENIED");
  assert.equal(run.error?.node, "ex");
  assert.equal(run.error?.message, "denied");
  assert.deepEqual(run.error?.details, { reason: "policy", decisionId: "pd_9" });
  assert.equal(scene.llmForCalls.length, 1);

  const steps = await rows(scene);
  assert.equal(steps.length, 1);
  const ex = rowAt(steps, "ex");
  assert.equal(ex.state, "failed");
  assert.equal(ex.policyDecisionId, "pd_9");
  assert.equal(Object.hasOwn(ex, "llm"), false);
});

test("C-956c80f0 a run without an LLM port fails before any step is recorded", async () => {
  const scene = makeScene({ pins: true, llmFor: false });
  await start(scene, "stub", null);

  const run = await execute(scene);
  assert.equal(run.state, "failed");
  assert.equal(run.error?.code, "INTERPRETER_NO_LLM");
  assert.equal(run.error?.node, null);
  assert.equal(run.error?.details, undefined);
  assert.deepEqual(await rows(scene), []);
});

test("C-956c80f0 a mock LLM run completes without asking for an invoker", async () => {
  const port = scriptedPort([OK]);
  const scene = makeScene({ port, pins: false, llmFor: true });
  await start(scene, "mock", {});

  const run = await execute(scene);
  assert.equal(run.state, "completed");
  assert.equal(run.terminalNode, "done");
  assert.equal(scene.llmForCalls.length, 1);
  assert.equal(scene.llmForCalls[0]?.mode, "mock");
  assert.equal(scene.invokerCalls, 0);
  assert.equal(port.calls.length, 1);
});
