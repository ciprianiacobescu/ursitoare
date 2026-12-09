import assert from "node:assert/strict";
import { test } from "node:test";

import { withTestDatabase } from "../../../test/support/pg.ts";
import { seedTwoTenants } from "../../../test/support/tenants.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext } from "../../tenancy/index.ts";

import { createMemoryRunStore, createRunStore } from "../index.ts";
import type { NewRun, RunStore, StepLlm, StepRecord, StepWrite } from "../index.ts";

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const CREATED_AT = new Date("2026-10-25T23:59:59.500Z");
const AT = new Date("2026-10-25T23:59:59.600Z");
const ENDED_AT = new Date("2026-10-26T00:00:00.000Z");

const LLM_OK: StepLlm = {
  modelAlias: "haiku-fast",
  snapshotResolved: "haiku-2026-12-01",
  snapshotReported: "haiku-2026-12-01-b",
  costMicros: 3000000005,
  currency: "USD",
};

type StepWriteWithLlm = StepWrite & { llm?: StepLlm };
type StepRecordWithLlm = StepRecord & { llm?: StepLlm };

function NEW_RUN(runId: string): NewRun {
  return {
    runId,
    lineageId: runId,
    parentRunId: null,
    flowId: "rf-1-core",
    flowHash: FLOW_HASH,
    ownerTeam: "finance",
    mode: "stub",
    trigger: "test",
    principal: { userId: "u_alice", kind: "human" },
    actorChain: ["u_alice"],
    input: { invoice: { id: "inv-1" } },
    mocks: null,
  };
}

function STEP(
  runId: string,
  nodeId: string,
  seq: number,
  overrides: Partial<StepWriteWithLlm> = {},
): StepWriteWithLlm {
  return {
    runId,
    nodeId,
    effectSeq: 0,
    turn: 0,
    attempt: 1,
    generation: 0,
    seq,
    kind: "block",
    state: "started",
    input: null,
    output: null,
    outcome: null,
    error: null,
    taint: [],
    policyDecisionId: null,
    idemKey: null,
    startedAt: AT,
    endedAt: null,
    ...overrides,
  };
}

async function recordStepOk(
  store: RunStore,
  ctx: TenantContext,
  step: StepWriteWithLlm,
): Promise<StepRecordWithLlm> {
  let result: StepRecord | undefined;
  await assert.doesNotReject(async () => {
    result = await store.recordStep(ctx, step);
  });
  assert.ok(result !== undefined, "recordStep returned a record");
  return result as StepRecordWithLlm;
}

async function listStep(
  store: RunStore,
  ctx: TenantContext,
  runId: string,
  nodeId: string,
): Promise<StepRecordWithLlm> {
  const page = await store.listSteps(ctx, runId, { limit: 10 });
  const found = page.steps.find((step) => step.nodeId === nodeId);
  assert.ok(found !== undefined, `the step ${nodeId} is listed`);
  return found as StepRecordWithLlm;
}

test("C-357a81a8 a step keeps its alias snapshots and cost on both stores", async () => {
  assert.equal(typeof createRunStore, "function");
  assert.equal(typeof createMemoryRunStore, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const stores: ReadonlyArray<{ name: string; store: RunStore }> = [
      { name: "database", store: createRunStore(db.appPool) },
      { name: "memory", store: createMemoryRunStore() },
    ];
    const completed: StepRecordWithLlm[] = [];

    for (const { name, store } of stores) {
      await store.createRun(a, NEW_RUN("r_1"), CREATED_AT);

      const started = await recordStepOk(
        store,
        a,
        STEP("r_1", "extract", 0, { kind: "llm.extract" }),
      );
      assert.equal(Object.hasOwn(started, "llm"), false, `${name}: the started row has no llm`);

      const finished = await recordStepOk(
        store,
        a,
        STEP("r_1", "extract", 0, {
          kind: "llm.extract",
          state: "completed",
          llm: LLM_OK,
          endedAt: ENDED_AT,
        }),
      );
      assert.deepEqual(finished.llm, LLM_OK, `${name}: the completed row keeps LLM_OK`);
      assert.equal(finished.llm?.costMicros, 3000000005, `${name}: the cost is 3000000005`);
      assert.equal(typeof finished.llm?.costMicros, "number", `${name}: the cost is a number`);

      const fromList = await listStep(store, a, "r_1", "extract");
      assert.deepEqual(fromList.llm, LLM_OK, `${name}: list returns LLM_OK`);

      const plain = await recordStepOk(
        store,
        a,
        STEP("r_1", "plain", 1, { state: "completed" }),
      );
      assert.equal(Object.hasOwn(plain, "llm"), false, `${name}: plain has no llm key`);

      completed.push(finished);
    }

    const [database, memory] = completed;
    assert.ok(database !== undefined && memory !== undefined, "both stores answered");
    assert.deepEqual(memory.llm, database.llm, "the two stores answer the same llm");

    const { rows } = await withTenantTx(db.appPool, a, (tx) =>
      tx.query<{ cost_micros: string; currency: string }>(
        `SELECT cost_micros, currency
           FROM ursitoare.step_execution
          WHERE run_id = $1 AND node_id = $2`,
        ["r_1", "extract"],
      ),
    );
    assert.equal(rows.length, 1, "the database holds one extract row");
    assert.equal(Number(rows[0]?.cost_micros), 3000000005, "the database holds the cost");
    assert.equal(rows[0]?.currency, "USD", "the database holds the currency");
  } finally {
    await db.close();
  }
});

test("C-357a81a8 a bad llm on a step is refused on both stores", async () => {
  assert.equal(typeof createRunStore, "function");
  assert.equal(typeof createMemoryRunStore, "function");
  const llmBad: StepLlm[] = [
    { ...LLM_OK, currency: "usd" },
    { ...LLM_OK, modelAlias: "" },
    { ...LLM_OK, modelAlias: "a".repeat(65) },
    { ...LLM_OK, snapshotResolved: "s".repeat(129) },
    { ...LLM_OK, costMicros: -1 },
    { ...LLM_OK, costMicros: 1.5 },
    { ...LLM_OK, costMicros: 9007199254740992 },
    { ...LLM_OK, costMicros: null },
    { ...LLM_OK, snapshotReported: "a\u0000b" },
  ];

  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const stores: ReadonlyArray<{ name: string; store: RunStore }> = [
      { name: "database", store: createRunStore(db.appPool) },
      { name: "memory", store: createMemoryRunStore() },
    ];

    for (const { name, store } of stores) {
      await store.createRun(a, NEW_RUN("r_2"), CREATED_AT);
      await recordStepOk(
        store,
        a,
        STEP("r_2", "extract", 0, {
          kind: "llm.extract",
          state: "completed",
          llm: LLM_OK,
          endedAt: ENDED_AT,
        }),
      );

      for (const llm of llmBad) {
        await assert.rejects(
          store.recordStep(
            a,
            STEP("r_2", "extract", 0, {
              kind: "llm.extract",
              state: "completed",
              llm,
              endedAt: ENDED_AT,
            }),
          ),
          { code: "RUN_DATA_INVALID" },
          `${name}: the llm ${JSON.stringify(llm)} is refused`,
        );
        const after = await listStep(store, a, "r_2", "extract");
        assert.deepEqual(after.llm, LLM_OK, `${name}: the stored row is unchanged`);
      }
    }
  } finally {
    await db.close();
  }
});
