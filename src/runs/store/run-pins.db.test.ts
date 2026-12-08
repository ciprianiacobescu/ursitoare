import assert from "node:assert/strict";
import { test } from "node:test";

import { withTestDatabase } from "../../../test/support/pg.ts";
import { seedTwoTenants } from "../../../test/support/tenants.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../../tenancy/index.ts";

import { createMemoryRunStore } from "./memory-store.ts";
import { runRepository } from "./run-repository.ts";
import { createRunStore } from "./run-store.ts";
import type { NewRun, PayloadValue, RunRecord } from "./types.ts";

const FLOW_HASH = `sha256:${"a".repeat(64)}`;
const AT = new Date("2026-10-25T08:00:00.000Z");
const T1 = new Date("2026-10-25T09:00:01.000Z");

const PINS: PayloadValue = {
  v: 1,
  profiles: {
    "default@production": {
      ref: "default@production",
      profileName: "default",
      profileAlias: "production",
      profileVersion: 1,
      modelAlias: "haiku-fast",
      modelVersion: 1,
      providerId: "claude",
      model: "claude-haiku",
      snapshot: "haiku-2026-12-01",
      region: "eu",
      price: {
        inputMicrosPerMtok: 1000000,
        outputMicrosPerMtok: 5000000,
        currency: "USD",
      },
      retireOn: null,
      params: {},
      schemaRetries: 2,
      onJournalMismatch: "fail",
    },
  },
};

type RunWithPins = NewRun & { pins?: PayloadValue };

type RecordWithPins = RunRecord & { pins?: PayloadValue };

function newRun(runId: string, pins?: PayloadValue): RunWithPins {
  const run: RunWithPins = {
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
  if (pins !== undefined) {
    run.pins = pins;
  }
  return run;
}

function pinned(record: RunRecord | null): RecordWithPins {
  assert.ok(record !== null, "a run record was returned");
  return record as RecordWithPins;
}

async function createDb(
  pool: TenantPool,
  ctx: TenantContext,
  run: RunWithPins,
): Promise<RecordWithPins> {
  const record = await withTenantTx(pool, ctx, (tx) => runRepository.create(tx, ctx, run, AT));
  return pinned(record);
}

test("C-3cdc4dd7 create keeps pins and the column defaults to an empty object", async () => {
  assert.equal(typeof runRepository.create, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);

    const r1 = await createDb(db.appPool, a, newRun("r_1", PINS));
    const r2 = await createDb(db.appPool, a, newRun("r_2"));
    const r3 = await createDb(db.appPool, a, newRun("r_3", {}));

    assert.deepEqual(r1.pins, PINS, "r_1 carries the pins it was created with");
    assert.equal(Object.hasOwn(r2, "pins"), false, "r_2 carries no pins member");
    assert.equal(Object.hasOwn(r3, "pins"), false, "r_3 carries no pins member for an empty object");

    const { rows } = await withTenantTx(db.appPool, a, (tx) =>
      tx.query<{ run_id: string; pins: PayloadValue }>(
        "SELECT run_id, pins FROM ursitoare.run ORDER BY run_id",
      ),
    );
    assert.deepEqual(
      rows.map((row) => [row.run_id, row.pins]),
      [
        ["r_1", PINS],
        ["r_2", {}],
        ["r_3", {}],
      ],
      "the column holds the pins or the empty default",
    );

    await assert.rejects(
      withTenantTx(db.appPool, a, (tx) => tx.query("UPDATE ursitoare.run SET pins = '{}'")),
      { code: "42501" },
      "the app role cannot update run pins",
    );
  } finally {
    await db.close();
  }
});

test("C-3cdc4dd7 get, list and another tenant read pins", async () => {
  assert.equal(typeof runRepository.get, "function");
  assert.equal(typeof runRepository.list, "function");
  assert.equal(typeof createRunStore, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);

    await createDb(db.appPool, a, newRun("r_1", PINS));
    await createDb(db.appPool, a, newRun("r_2"));
    await createDb(db.appPool, a, newRun("r_3", {}));

    const got = await withTenantTx(db.appPool, a, (tx) => runRepository.get(tx, a, "r_1"));
    assert.deepEqual(pinned(got).pins, PINS, "get returns the stored pins");

    const listed = await withTenantTx(db.appPool, a, (tx) =>
      runRepository.list(tx, a, { limit: 10, filter: { sql: "true", values: [] } }),
    );
    const byId = new Map(listed.runs.map((run) => [run.runId, run]));
    assert.deepEqual(pinned(byId.get("r_1") ?? null).pins, PINS, "list returns the pins for r_1");
    assert.equal(
      Object.hasOwn(pinned(byId.get("r_2") ?? null), "pins"),
      false,
      "list omits pins for r_2",
    );
    assert.equal(
      Object.hasOwn(pinned(byId.get("r_3") ?? null), "pins"),
      false,
      "list omits pins for r_3",
    );

    const store = createRunStore(db.appPool);
    const created = await store.createRun(a, newRun("r_4", PINS), AT);
    assert.deepEqual(pinned(created).pins, PINS, "createRun stores the pins");
    const readBack = await store.getRun(a, "r_4");
    assert.deepEqual(pinned(readBack).pins, PINS, "getRun returns the stored pins");

    assert.equal(await store.getRun(b, "r_1"), null, "another tenant has no record");
  } finally {
    await db.close();
  }
});

test("C-3cdc4dd7 a transition and a repeated create keep the pins", async () => {
  assert.equal(typeof runRepository.create, "function");
  assert.equal(typeof runRepository.transition, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);

    await createDb(db.appPool, a, newRun("r_1", PINS));

    const running = await withTenantTx(db.appPool, a, (tx) =>
      runRepository.transition(tx, a, "r_1", { state: "running", from: ["queued"], at: T1 }),
    );
    assert.deepEqual(pinned(running).pins, PINS, "a transition keeps the pins");

    const again = await createDb(db.appPool, a, newRun("r_1", { v: 1, profiles: {} }));
    assert.deepEqual(again.pins, PINS, "a repeated create returns the first record with its pins");
  } finally {
    await db.close();
  }
});

test("C-3cdc4dd7 both stores refuse a pins that is not a plain object", async () => {
  assert.equal(typeof runRepository.create, "function");
  assert.equal(typeof createMemoryRunStore, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const memory = createMemoryRunStore();

    const badPins: PayloadValue[] = [5, "x", [1], null];
    for (const pins of badPins) {
      await assert.rejects(
        withTenantTx(db.appPool, a, (tx) =>
          runRepository.create(tx, a, newRun("r_bad", pins), AT),
        ),
        { code: "RUN_DATA_INVALID" },
        `the database store refuses pins ${JSON.stringify(pins)}`,
      );
      await assert.rejects(
        memory.createRun(a, newRun("r_bad", pins), AT),
        { code: "RUN_DATA_INVALID" },
        `the memory store refuses pins ${JSON.stringify(pins)}`,
      );
    }
  } finally {
    await db.close();
  }
});

test("C-3cdc4dd7 the memory store keeps pins and returns a copy", async () => {
  assert.equal(typeof createMemoryRunStore, "function");
  const memory = createMemoryRunStore();
  const a: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };

  const r1 = pinned(await memory.createRun(a, newRun("r_1", PINS), AT));
  const r2 = pinned(await memory.createRun(a, newRun("r_2"), AT));
  const r3 = pinned(await memory.createRun(a, newRun("r_3", {}), AT));

  assert.deepEqual(r1.pins, PINS, "r_1 carries its pins");
  assert.equal(Object.hasOwn(r2, "pins"), false, "r_2 carries no pins member");
  assert.equal(Object.hasOwn(r3, "pins"), false, "r_3 carries no pins member for an empty object");

  const running = pinned(
    await memory.transition(a, "r_1", { state: "running", from: ["queued"], at: T1 }),
  );
  assert.deepEqual(running.pins, PINS, "a transition keeps the pins");

  const again = pinned(await memory.createRun(a, newRun("r_1", { v: 1, profiles: {} }), AT));
  assert.deepEqual(again.pins, PINS, "a repeated create returns the first record with its pins");

  const returned = pinned(await memory.getRun(a, "r_1"));
  const returnedPins = returned.pins;
  assert.ok(
    typeof returnedPins === "object" && returnedPins !== null && !Array.isArray(returnedPins),
    "the returned pins are a plain object",
  );
  (returnedPins as { v?: PayloadValue }).v = 99;

  const stored = pinned(await memory.getRun(a, "r_1"));
  assert.deepEqual(stored.pins, PINS, "mutating the returned pins does not change the stored pins");
});
