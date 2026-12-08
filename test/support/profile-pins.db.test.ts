import assert from "node:assert/strict";
import { test } from "node:test";

import { toRunView } from "../../src/api/index.ts";
import { fixedClock } from "../../src/core/index.ts";
import { registerLlmProviderTx } from "../../src/llm/providers.ts";
import { createModelAliasTx } from "../../src/llm/model-store.ts";
import { createProfileVersionTx, moveProfileAliasTx } from "../../src/llm/profile-store.ts";
import { pinsFor } from "../../src/llm/profiles.ts";
import type { RunPins } from "../../src/llm/profiles.ts";
import { createMemoryRunStore, createRunStore } from "../../src/runs/index.ts";
import type { NewRun, PayloadValue, RunRecord } from "../../src/runs/store/types.ts";
import { withTenantTx } from "../../src/tenancy/index.ts";
import { withTestDatabase } from "./pg.ts";
import { seedTwoTenants } from "./tenants.ts";

const CLOCK = fixedClock("2026-12-01T10:00:00Z");
const AT = new Date("2026-12-01T09:00:00.000Z");
const CAROL = { kind: "user" as const, id: "u_carol" };

function newRun(runId: string, pins: PayloadValue): NewRun {
  return {
    runId,
    lineageId: runId,
    parentRunId: null,
    flowId: "rf-1-core",
    flowHash: `sha256:${"a".repeat(64)}`,
    ownerTeam: "finance",
    mode: "stub",
    trigger: "test",
    principal: { userId: "u_alice", kind: "human" },
    actorChain: ["u_alice"],
    input: { invoice: { id: "inv-1" } },
    mocks: null,
    pins,
  };
}

function pinsOf(record: RunRecord | null): unknown {
  assert.ok(record !== null, "a run record was returned");
  return (record as RunRecord & { pins?: unknown }).pins;
}

test("C-af5875a4 a pin made by pinsFor is stored with its run and an earlier run keeps its region", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await withTenantTx(db.appPool, a, async (tx) => {
      await registerLlmProviderTx(
        tx,
        a,
        { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "eu" },
        CAROL,
        { clock: CLOCK },
      );
      await createModelAliasTx(
        tx,
        a,
        "haiku-fast",
        {
          providerId: "claude",
          model: "claude-haiku",
          snapshot: "haiku-2026-12-01",
          price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
          retireOn: "2027-03-01",
        },
        CAROL,
        { clock: CLOCK },
      );
      await createProfileVersionTx(
        tx,
        a,
        "default",
        { modelAlias: "haiku-fast", params: { temperature: 0.5 } },
        CAROL,
        { clock: CLOCK },
      );
      await moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, { clock: CLOCK });
    });

    const refs = [{ nodeId: "classify", field: "profile" as const, text: "default@production" }];
    let first: RunPins | undefined;
    await assert.doesNotReject(async () => {
      first = await pinsFor({ pool: db.appPool }, a, "rf-1-core", refs);
    });
    const firstJson = JSON.parse(JSON.stringify(first)) as PayloadValue;
    assert.deepEqual(first, firstJson, "the answer equals its JSON round trip");
    assert.equal(first?.profiles["default@production"]?.region, "eu");

    const dbStore = createRunStore(db.appPool);
    const memory = createMemoryRunStore();
    await dbStore.createRun(a, newRun("r_1", firstJson), AT);
    await memory.createRun(a, newRun("r_1", firstJson), AT);
    assert.deepEqual(pinsOf(await dbStore.getRun(a, "r_1")), first, "the database store returns the pin");
    assert.deepEqual(pinsOf(await memory.getRun(a, "r_1")), first, "the memory store returns the pin");

    await withTenantTx(db.ownerPool, a, async (tx) => {
      await tx.query("UPDATE ursitoare.llm_provider SET region = 'us'");
    });

    let second: RunPins | undefined;
    await assert.doesNotReject(async () => {
      second = await pinsFor({ pool: db.appPool }, a, "rf-1-core", refs);
    });
    const pin = second?.profiles["default@production"];
    assert.equal(pin?.region, "us", "the second pin says us");
    assert.deepEqual(pin?.params, { temperature: 0.5 });
    assert.equal(pin?.retireOn, "2027-03-01");

    const stored = await dbStore.getRun(a, "r_1");
    const storedPins = pinsOf(stored) as RunPins;
    assert.equal(storedPins.profiles["default@production"]?.region, "eu", "the earlier run keeps eu");

    assert.ok(stored !== null);
    const view = toRunView(stored);
    assert.equal(Object.hasOwn(view, "pins"), false, "the view holds no pins member");
    assert.equal(JSON.stringify(view).includes("claude-haiku"), false, "the view holds no model name");
  } finally {
    await db.close();
  }
});
