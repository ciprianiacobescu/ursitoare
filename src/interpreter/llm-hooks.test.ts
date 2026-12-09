import assert from "node:assert/strict";
import { test } from "node:test";

import type { Flow, HookDef, HookRule, JsonValue } from "../authoring/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createMemoryRunStore } from "../runs/index.ts";
import type { RunRecord, RunStore, StepRecord, TenantContext } from "../runs/index.ts";
import { createWorkerSandbox } from "../sandbox/index.ts";
import { executeRun, memoryWorkflowOps, NO_EFFECT_GATE, startRun } from "./index.ts";
import type { InterpreterDeps, LoadedVersion, ToolCall, ToolInvoker } from "./index.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { ONE_LLM, scriptedPort } from "../../test/support/llm-runtime/fixtures.ts";
import type { ScriptedPort } from "../../test/support/llm-runtime/fixtures.ts";

const T_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const HASH = `sha256:${"a".repeat(64)}`;
const INPUT: JsonValue = { text: "Acme invoice" };
const OK = { text: '{"vendor":"Acme"}' } as const;
const AUDIT: HookDef = {
  id: "audit",
  kind: "block",
  uses: "invoices.get@1",
  with: { invoice_id: "i1" },
};
const TAG: HookDef = { id: "tag", kind: "code", source: "return;" };

interface Scene {
  result: RunRecord;
  steps: StepRecord[];
  port: ScriptedPort;
  invocations: ToolCall[];
}

function flowWith(change: (flow: Flow) => void): Flow {
  const flow = structuredClone(ONE_LLM);
  change(flow);
  return flow;
}

function ownPre(hook: HookDef): Flow {
  return flowWith((flow) => {
    const ex = flow.nodes["ex"];
    assert.ok(ex !== undefined, "ex is in the flow");
    ex.pre = [hook];
  });
}

function ownPost(hook: HookDef): Flow {
  return flowWith((flow) => {
    const ex = flow.nodes["ex"];
    assert.ok(ex !== undefined, "ex is in the flow");
    ex.post = [hook];
  });
}

function rulePre(rule: HookRule): Flow {
  return flowWith((flow) => {
    flow.hooks = [rule];
  });
}

async function runFlow(flow: Flow): Promise<Scene> {
  const store: RunStore = createMemoryRunStore();
  const pool = createWorkerSandbox({ size: 1 });
  const invocations: ToolCall[] = [];
  const port = scriptedPort([OK]);
  const invoker: ToolInvoker = {
    async invoke(call) {
      invocations.push(call);
      if (call.tool === "invoices.get@1") return { output: { invoice_id: "i1", raw_text: "t" } };
      throw new Error(`unexpected tool ${call.tool}`);
    },
  };
  const version: LoadedVersion = {
    flowId: "one-llm",
    hash: HASH,
    state: "validated",
    ownerTeam: "finance",
    flow,
  };
  const deps: InterpreterDeps = {
    store,
    durable: null,
    loadVersion: async () => version,
    catalogueFor: async () => loadTestCatalogue(),
    invokerFor: async () => invoker,
    llmFor: async () => port,
    effects: NO_EFFECT_GATE,
    clock: fixedClock("2026-11-02T10:00:00Z"),
    ids: sequentialIds(0),
    sandbox: pool,
  };
  try {
    await startRun(deps, T_A, {
      flowId: "one-llm",
      hash: HASH,
      mode: "mock",
      input: INPUT,
      mocks: {},
      principal: ALICE,
      actorChain: [ALICE.userId],
      runId: "r_1",
    });
    const result = await executeRun(memoryWorkflowOps("r_1"), deps, T_A, "r_1");
    const listed = await store.listSteps(T_A, "r_1", { limit: 50 });
    return { result, steps: listed.steps, port, invocations };
  } finally {
    await pool.close();
  }
}

function refused(scene: Scene): void {
  assert.equal(scene.result.state, "failed");
  assert.deepEqual(scene.result.error, {
    code: "INTERPRETER_LLM_FAILED",
    message: "llm call failed",
    node: "ex",
    details: { reason: "hooks_unsupported" },
  });
  assert.deepEqual(scene.invocations, [], "no tool was invoked");
  assert.equal(scene.port.calls.length, 0, "the port was not called");
  assert.deepEqual(scene.steps, [], "no step row was written");
}

test("C-d09d39e4 a hook on an LLM node fails it closed before anything runs", async () => {
  const plain = await runFlow(structuredClone(ONE_LLM));
  assert.equal(plain.result.state, "completed");
  assert.equal(plain.port.calls.length, 1);

  refused(await runFlow(ownPre(AUDIT)));
  refused(await runFlow(rulePre({ id: "audit", match: { nodes: ["ex"] }, pre: AUDIT })));
  refused(await runFlow(ownPre(TAG)));
  refused(await runFlow(ownPost(TAG)));
  refused(await runFlow(ownPost(AUDIT)));
});
