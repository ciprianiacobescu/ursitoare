import assert from "node:assert/strict";
import { test } from "node:test";

import type { HookDef, JsonValue } from "../authoring/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createMemoryRunStore } from "../runs/index.ts";
import type { RunRecord, RunStore, StepRecord, TenantContext } from "../runs/index.ts";
import { executeRun, InterpreterError, memoryWorkflowOps, startRun } from "./index.ts";
import type {
  EffectGate,
  InterpreterDeps,
  LoadedVersion,
  MemoryWorkflowOps,
  ToolCall,
  ToolInvoker,
  ToolResult,
} from "./index.ts";
import type { CallAuthorization } from "./types.ts";
import { acmeCatalogue } from "../../test/support/invoke-runs/harness.ts";
import { INVOKE_RUN_HASH, invokeRunVersion } from "../../test/support/invoke-runs/index.ts";

const T: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const INPUT: JsonValue = { vendor_name: "Acme GmbH", amount: 12.5 };
const LOOKUP_OK = { vendor_id: "V-ACME", status: "active", payment_terms_days: 30 };
const PAID = { payment_id: "PAY-1", status: "created" };
const VERSION = invokeRunVersion("read-then-pay");

const PERMIT = {
  method: "POST",
  host: "tools.fake.test",
  path: "/blocks/erp.create_payment@1",
  bodyDigest: `sha256:${"b".repeat(64)}`,
  serviceId: "S_1",
  ttlSeconds: 60,
};

const GATE: EffectGate = {
  async before(call: ToolCall) {
    return { action: "invoke", idemKey: call.nodeId === "pay" ? "ik_pay_1" : null };
  },
  async after() {
    return;
  },
};

interface Script {
  invoke: (call: ToolCall) => ToolResult;
  authorize?: (call: ToolCall) => CallAuthorization;
}

interface FakeInvoker extends ToolInvoker {
  readonly authorized: string[];
  readonly invoked: string[];
}

function scriptedInvoker(script: Script): FakeInvoker {
  const authorized: string[] = [];
  const invoked: string[] = [];
  return {
    authorized,
    invoked,
    async authorize(call: ToolCall): Promise<CallAuthorization> {
      authorized.push(call.phase === undefined ? call.nodeId : `hook:${call.hookId ?? ""}`);
      if (script.authorize !== undefined) return script.authorize(call);
      return call.phase === undefined
        ? { decisionId: `dec_${call.nodeId}`, permit: PERMIT }
        : { decisionId: "dec_hook", permit: PERMIT };
    },
    async invoke(call: ToolCall): Promise<ToolResult> {
      invoked.push(call.phase === undefined ? call.nodeId : `hook:${call.hookId ?? ""}`);
      return script.invoke(call);
    },
  };
}

function depsFor(store: RunStore, invoker: ToolInvoker, version: LoadedVersion = VERSION): InterpreterDeps {
  return {
    store,
    durable: null,
    loadVersion: async (_ctx, flowId, hash) =>
      flowId === version.flowId && hash === version.hash ? version : null,
    catalogueFor: async () => acmeCatalogue(),
    invokerFor: async () => invoker,
    effects: GATE,
    clock: fixedClock("2026-11-02T10:00:00Z"),
    ids: sequentialIds(0),
  };
}

async function start(deps: InterpreterDeps, version: LoadedVersion = VERSION): Promise<void> {
  await startRun(deps, T, {
    flowId: version.flowId,
    hash: INVOKE_RUN_HASH,
    mode: "live",
    input: INPUT,
    mocks: null,
    principal: ALICE,
    actorChain: [ALICE.userId],
    runId: "r_1",
  });
}

async function rowsOf(store: RunStore): Promise<StepRecord[]> {
  const listed = await store.listSteps(T, "r_1", { limit: 100 });
  return listed.steps;
}

function failedRow(rows: readonly StepRecord[], nodeId: string): StepRecord {
  const row = rows.filter((entry) => entry.nodeId === nodeId).at(-1);
  assert.ok(row !== undefined, `no step row for ${nodeId}`);
  assert.equal(row.state, "failed", `the ${nodeId} row is not failed`);
  return row;
}

interface Scenario {
  readonly store: RunStore;
  readonly run: RunRecord;
  readonly rows: StepRecord[];
  readonly invoker: FakeInvoker;
}

async function runScenario(script: Script, version: LoadedVersion = VERSION): Promise<Scenario> {
  const invoker = scriptedInvoker(script);
  const store = createMemoryRunStore();
  const deps = depsFor(store, invoker, version);
  await start(deps, version);
  const run = await executeRun(memoryWorkflowOps("r_1"), deps, T, "r_1");
  return { store, run, rows: await rowsOf(store), invoker };
}

function outputFor(call: ToolCall): JsonValue {
  return call.nodeId === "pay" ? PAID : LOOKUP_OK;
}

test("C-197127ad an allowed effect call that fails keeps its decision id and error details", async () => {
  const failures: { label: string; details: Record<string, string> }[] = [
    { label: "an upstream 5xx", details: { stage: "upstream", status: "500" } },
    { label: "a not_json body", details: { stage: "response", reason: "not_json" } },
    { label: "a token failure", details: { stage: "token" } },
    { label: "a send failure", details: { stage: "send" } },
  ];
  for (const failure of failures) {
    const scenario = await runScenario({
      invoke(call) {
        if (call.nodeId === "pay" && call.phase === undefined) {
          throw new InterpreterError(
            "INTERPRETER_TOOL_FAILED",
            "node execution failed",
            "pay",
            failure.details,
          );
        }
        return { output: outputFor(call) };
      },
    });
    assert.equal(scenario.run.state, "failed", failure.label);
    const row = failedRow(scenario.rows, "pay");
    assert.equal(row.policyDecisionId, "dec_pay", failure.label);
    assert.deepEqual(row.error?.details, failure.details, failure.label);
    assert.equal(Object.hasOwn(row.error?.details ?? {}, "decisionId"), false, failure.label);
    assert.deepEqual(scenario.run.error?.details, failure.details, failure.label);
    assert.equal(
      Object.hasOwn(scenario.run.error?.details ?? {}, "decisionId"),
      false,
      failure.label,
    );
  }
});

test("C-197127ad an allowed read call that fails keeps its decision id", async () => {
  const failures: { label: string; details: Record<string, string> }[] = [
    { label: "a not_json body", details: { stage: "response", reason: "not_json" } },
    { label: "a token failure", details: { stage: "token" } },
  ];
  for (const failure of failures) {
    const scenario = await runScenario({
      invoke(call) {
        if (call.nodeId === "lookup") {
          throw new InterpreterError(
            "INTERPRETER_TOOL_FAILED",
            "node execution failed",
            "lookup",
            failure.details,
          );
        }
        return { output: outputFor(call) };
      },
    });
    assert.equal(scenario.run.state, "failed", failure.label);
    const row = failedRow(scenario.rows, "lookup");
    assert.equal(row.policyDecisionId, "dec_lookup", failure.label);
    assert.deepEqual(row.error?.details, failure.details, failure.label);
    assert.equal(Object.hasOwn(row.error?.details ?? {}, "decisionId"), false, failure.label);
  }
});

test("C-197127ad an output that fails the block schema keeps its decision id", async () => {
  const cases: { node: "lookup" | "pay"; output: JsonValue }[] = [
    { node: "lookup", output: { vendor_id: "V-ACME" } },
    { node: "pay", output: { payment_id: "PAY-1" } },
  ];
  for (const failure of cases) {
    const scenario = await runScenario({
      invoke(call) {
        if (call.nodeId === failure.node && call.phase === undefined) {
          return { output: failure.output };
        }
        return { output: outputFor(call) };
      },
    });
    assert.equal(scenario.run.state, "failed", failure.node);
    const row = failedRow(scenario.rows, failure.node);
    assert.equal(row.policyDecisionId, `dec_${failure.node}`, failure.node);
    assert.equal(row.error?.code, "INTERPRETER_OUTPUT_INVALID", failure.node);
    assert.equal(scenario.run.error?.code, "INTERPRETER_OUTPUT_INVALID", failure.node);
  }
});

interface RecordingOps extends MemoryWorkflowOps {
  readonly values: readonly JsonValue[];
}

function recordingOps(runId: string): RecordingOps {
  const base = memoryWorkflowOps(runId);
  const values: JsonValue[] = [];
  return {
    get workflowId(): string {
      return base.workflowId;
    },
    async runStep<V extends JsonValue>(name: string, fn: () => Promise<V>): Promise<V> {
      const value = await base.runStep(name, fn);
      values.push(structuredClone(value));
      return value;
    },
    async sleep(ms: number): Promise<void> {
      await base.sleep(ms);
    },
    get executed(): readonly string[] {
      return base.executed;
    },
    get slept(): readonly number[] {
      return base.slept;
    },
    get values(): readonly JsonValue[] {
      return values;
    },
  };
}

test("C-197127ad a replay of an allowed call that fails writes the same decision id", async () => {
  const failure = new InterpreterError("INTERPRETER_TOOL_FAILED", "node execution failed", "pay", {
    stage: "upstream",
    status: "500",
  });
  const script: Script = {
    invoke(call) {
      if (call.nodeId === "pay" && call.phase === undefined) throw failure;
      return { output: outputFor(call) };
    },
  };

  const firstInvoker = scriptedInvoker(script);
  const firstStore = createMemoryRunStore();
  const firstDeps = depsFor(firstStore, firstInvoker);
  await start(firstDeps);
  const recorded = recordingOps("r_1");
  await executeRun(recorded, firstDeps, T, "r_1");
  const firstRow = failedRow(await rowsOf(firstStore), "pay");
  assert.equal(firstRow.policyDecisionId, "dec_pay");

  const replayInvoker = scriptedInvoker(script);
  const replayStore = createMemoryRunStore();
  const replayDeps = depsFor(replayStore, replayInvoker);
  await start(replayDeps);
  const replayRun = await executeRun(
    memoryWorkflowOps("r_1", recorded.values.slice(0, 3)),
    replayDeps,
    T,
    "r_1",
  );
  assert.equal(replayRun.state, "failed");
  const replayRow = failedRow(await rowsOf(replayStore), "pay");
  assert.equal(replayRow.policyDecisionId, firstRow.policyDecisionId);
  assert.deepEqual(replayInvoker.authorized, ["pay"]);
});

const HOOK: HookDef = {
  id: "check",
  kind: "block",
  uses: "acme.lookup_vendor@1",
  with: { vendor_name: "Acme GmbH" },
};

function hookedVersion(): LoadedVersion {
  const base = invokeRunVersion("read-then-pay");
  const pay = base.flow.nodes["pay"];
  if (pay === undefined || pay.kind !== "block") {
    throw new Error("read-then-pay has no pay block");
  }
  return {
    ...base,
    flow: {
      ...base.flow,
      nodes: {
        ...base.flow.nodes,
        pay: { ...pay, pre: [HOOK] },
      },
    },
  };
}

test("C-197127ad a hook decision never becomes the failed row's id", async () => {
  const scenario = await runScenario(
    {
      invoke(call) {
        if (call.phase !== undefined) return { output: LOOKUP_OK };
        if (call.nodeId === "pay") {
          throw new InterpreterError("INTERPRETER_TOOL_FAILED", "node execution failed", "pay", {
            stage: "upstream",
            status: "500",
          });
        }
        return { output: LOOKUP_OK };
      },
    },
    hookedVersion(),
  );
  assert.equal(scenario.run.state, "failed");
  assert.ok(scenario.invoker.authorized.includes("hook:check"));
  assert.ok(scenario.invoker.authorized.includes("pay"));
  const row = failedRow(scenario.rows, "pay");
  assert.equal(row.policyDecisionId, "dec_pay");
  assert.notEqual(row.policyDecisionId, "dec_hook");
});
