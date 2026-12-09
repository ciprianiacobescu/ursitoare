import assert from "node:assert/strict";
import type { QueryResultRow } from "pg";
import { test } from "node:test";

import type { JsonValue } from "../../authoring/index.ts";
import { fixedClock, sequentialIds } from "../../core/index.ts";
import {
  executeRun,
  memoryWorkflowOps,
  NO_EFFECT_GATE,
  startRun,
} from "../../interpreter/index.ts";
import type { InterpreterDeps } from "../../interpreter/index.ts";
import { createLlmJournal } from "../../llm/index.ts";
import { createRunStore } from "../../runs/index.ts";
import type { StepRecord } from "../../runs/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import { loadTestCatalogue } from "../../../test/support/catalogue/loader.ts";
import type { PortRig } from "../../../test/support/llm-port/rig.ts";
import { startPortRig } from "../../../test/support/llm-port/rig.ts";
import { ONE_LLM, PINS } from "../../../test/support/llm-runtime/fixtures.ts";

assert.equal(typeof startPortRig, "function");
assert.equal(typeof startRun, "function");
assert.equal(typeof executeRun, "function");

const T0 = "2026-12-01T10:00:00.000Z";
const HASH = `sha256:${"a".repeat(64)}`;

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  decision: string;
  run_id: string | null;
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the call resolved to a value");
  return value;
}

async function decisionRows(rig: PortRig): Promise<DecisionRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, decision, run_id
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY decided_at, decision_id`,
      [rig.ctx.tenantId, "r_1"],
    );
    return result.rows;
  });
}

function rowAt(steps: readonly StepRecord[], nodeId: string): StepRecord {
  const row = steps.find((step) => step.nodeId === nodeId);
  assert.ok(row !== undefined, `the ${nodeId} step was recorded`);
  return row;
}

test("C-39ce983b A stub run of a one-node extract flow completes with one journal row and equal step columns", async () => {
  assert.equal(typeof startPortRig, "function");
  assert.equal(typeof startRun, "function");
  assert.equal(typeof executeRun, "function");

  const rig = await settle(() => startPortRig());
  try {
    const store = createRunStore(rig.db.appPool);
    const deps: InterpreterDeps = {
      store,
      durable: null,
      loadVersion: async () => ({
        flowId: "one-llm",
        hash: HASH,
        state: "validated",
        ownerTeam: "finance",
        flow: ONE_LLM,
      }),
      catalogueFor: async () => loadTestCatalogue(),
      invokerFor: async () => {
        throw new Error("no invoker");
      },
      effects: NO_EFFECT_GATE,
      clock: fixedClock(T0),
      ids: sequentialIds(500),
      pinsFor: async () => PINS as unknown as JsonValue,
      llmFor: async () => rig.port,
    };

    await settle(() =>
      startRun(deps, rig.ctx, {
        flowId: "one-llm",
        hash: HASH,
        mode: "stub",
        input: { text: "Acme invoice" },
        mocks: null,
        principal: { userId: "u_carol", kind: "human" },
        actorChain: ["u_carol"],
        runId: "r_1",
      }),
    );
    const run = await settle(() => executeRun(memoryWorkflowOps("r_1"), deps, rig.ctx, "r_1"));

    assert.equal(run.state, "completed");
    assert.ok(run.outputRef !== null, "the completed run has an output payload");
    const output = await store.getPayload(rig.ctx, run.outputRef);
    assert.ok(output !== null, "the output payload is stored");
    assert.deepEqual(output.data, { vendor: "Acme" });

    const decisions = await decisionRows(rig);
    assert.equal(decisions.length, 1, "one allow decision row exists");
    const decision = decisions[0];
    assert.ok(decision !== undefined, "the decision row exists");
    assert.equal(decision.decision, "allow");

    const listed = await store.listSteps(rig.ctx, "r_1", { limit: 50 });
    const steps = listed.steps;
    assert.deepEqual(
      steps.map((step) => step.nodeId),
      ["ex", "done"],
    );
    const ex = rowAt(steps, "ex");
    assert.deepEqual(ex.llm, {
      modelAlias: "haiku-fast",
      snapshotResolved: "haiku-2026-12-01",
      snapshotReported: "haiku-2026-12-01-b",
      costMicros: 101,
      currency: "USD",
    });
    assert.equal(ex.policyDecisionId, decision.decision_id);
    const done = rowAt(steps, "done");
    assert.equal(Object.hasOwn(done, "llm"), false);

    const journal = createLlmJournal(rig.db.appPool);
    const records = await journal.listForRun(rig.ctx, "r_1", { limit: 50 });
    assert.equal(records.length, 1, "one journal record exists");
    const record = records[0];
    assert.ok(record !== undefined, "the journal record exists");
    assert.equal(record.costMicros, 101);
    assert.equal(record.snapshotReported, "haiku-2026-12-01-b");
    assert.equal(record.snapshotResolved, "haiku-2026-12-01");
    assert.equal(record.modelAlias, "haiku-fast");
  } finally {
    await rig.close();
  }
});
