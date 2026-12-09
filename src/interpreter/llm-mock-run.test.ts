import assert from "node:assert/strict";
import { test } from "node:test";

import type { Flow, JsonValue } from "../authoring/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createMemoryRunStore } from "../runs/index.ts";
import type { RunStore, StepRecord, TenantContext } from "../runs/index.ts";
import { createWorkerSandbox } from "../sandbox/index.ts";
import { executeRun, memoryWorkflowOps, NO_EFFECT_GATE, startRun } from "./index.ts";
import type { InterpreterDeps, LoadedVersion, StartRunRequest } from "./types.ts";
import { testRunInvokers, testRunLlm } from "./mocks.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { LLM_MOCKS } from "../../test/support/llm-runtime/mock-fixtures.ts";

const T_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const HASH = `sha256:${"a".repeat(64)}`;
const INPUT: JsonValue = { invoice_id: "inv-1" };
const RF1: Flow = loadTestFlow("rf-1-core");
const CATALOGUE = loadTestCatalogue();

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value;
}

async function inputOf(store: RunStore, row: StepRecord): Promise<unknown> {
  const ref = row.inputRef;
  assert.ok(ref !== null, `${row.nodeId} has an input payload`);
  const payload = await store.getPayload(T_A, ref);
  assert.ok(payload !== null, `${row.nodeId} input payload exists`);
  return payload.data;
}

test("C-67c24867 rf-1-core completes in mock mode on the memory store", async () => {
  assert.equal(typeof testRunLlm, "function");
  assert.equal(typeof testRunInvokers, "function");

  const pool = createWorkerSandbox({ size: 1 });
  try {
    const store = createMemoryRunStore();
    const version: LoadedVersion = {
      flowId: "rf-1-core",
      hash: HASH,
      state: "validated",
      ownerTeam: "finance",
      flow: structuredClone(RF1),
    };
    const llmFor = attempt(() => testRunLlm(store));
    const deps: InterpreterDeps = {
      store,
      durable: null,
      loadVersion: async (_ctx, flowId, hash) =>
        flowId === version.flowId && hash === version.hash ? version : null,
      catalogueFor: async () => CATALOGUE,
      invokerFor: testRunInvokers(store),
      llmFor,
      effects: NO_EFFECT_GATE,
      clock: fixedClock("2026-11-02T10:00:00Z"),
      ids: sequentialIds(0),
      sandbox: pool,
    };
    const request: StartRunRequest = {
      flowId: "rf-1-core",
      hash: HASH,
      mode: "mock",
      input: INPUT,
      mocks: LLM_MOCKS,
      principal: ALICE,
      actorChain: [ALICE.userId],
      runId: "r_1",
    };
    const started = await startRun(deps, T_A, request);
    assert.equal(started.state, "queued");
    assert.equal(started.mode, "mock");

    const run = await executeRun(memoryWorkflowOps("r_1"), deps, T_A, "r_1");
    assert.equal(run.state, "completed");
    assert.equal(run.terminalNode, "done");

    const listed = await store.listSteps(T_A, "r_1", { limit: 50 });
    const rows = listed.steps;
    assert.deepEqual(
      rows.map((row) => row.nodeId),
      ["fetch_invoice", "extract", "lookup_vendor", "normalize", "classify", "pay", "done"],
    );
    assert.deepEqual(
      rows.map((row) => row.seq),
      [0, 1, 2, 3, 4, 5, 6],
    );
    assert.equal(
      rows.every((row) => !Object.hasOwn(row, "llm")),
      true,
    );
    assert.equal(
      rows.every((row) => row.policyDecisionId === null),
      true,
    );
    assert.deepEqual(
      rows.map((row) => row.taint),
      [[], ["untrusted"], ["extracted"], ["extracted"], ["extracted"], ["extracted"], ["extracted"]],
    );

    const extract = rows[1];
    const classify = rows[4];
    assert.ok(extract !== undefined && classify !== undefined, "the LLM rows were recorded");
    assert.deepEqual(await inputOf(store, extract), {
      text: "Invoice inv-1 from Acme: total 120.50 USD, due 2026-12-31",
    });
    assert.equal(classify.outcome, "auto_approve");
    assert.deepEqual(await inputOf(store, classify), {
      amount: 120.5,
      is_large: false,
      vendor_status: "active",
    });
  } finally {
    await pool.close();
  }
});
