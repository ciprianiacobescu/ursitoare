import assert from "node:assert/strict";
import { test } from "node:test";

import { withTestDatabase, type TestDatabase } from "../../../test/support/pg.ts";
import {
  seedTwoTenants,
  TENANT_A_ID,
  TENANT_B_ID,
} from "../../../test/support/tenants.ts";
import type { TenantContext } from "../../tenancy/index.ts";
import { createMemoryRunStore, createRunStore, payloadDigest } from "../index.ts";
import type { PayloadValue, RunStore } from "../index.ts";

const D_A = "015abd7f5cc57a2dd94b7590f04ad8084273905ee33ec5cebeae62276a97f862";
const D_AB = "4dad51ac41eb73862fce375fae85ba13711fd19f1b26d8e4b1f9fa405c3d5adf";
const A_VALUE: PayloadValue = { a: 1 };
const BA_VALUE: PayloadValue = { b: 1, a: 1 };
const AB_VALUE: PayloadValue = { a: 1, b: 1 };

interface WithPutPayload {
  putPayload(ctx: TenantContext, value: PayloadValue): Promise<string>;
}

async function putPayload(store: RunStore, ctx: TenantContext, value: PayloadValue): Promise<string> {
  return (store as RunStore & WithPutPayload).putPayload(ctx, value);
}

// A missing member throws a bare TypeError at red; the wrapper turns it into an assertion failure.
async function putOk(store: RunStore, ctx: TenantContext, value: PayloadValue): Promise<string> {
  let result: string | undefined;
  await assert.doesNotReject(async () => {
    result = await putPayload(store, ctx, value);
  });
  assert.ok(result !== undefined, "putPayload returned a digest");
  return result;
}

async function payloadCounts(db: TestDatabase): Promise<Map<string, number>> {
  const { rows } = await db.ownerPool.query<{ tenant_id: string; n: string }>(
    "SELECT tenant_id, COUNT(*)::text AS n FROM ursitoare.envelope_payload GROUP BY tenant_id ORDER BY tenant_id",
  );
  return new Map(rows.map((row) => [row.tenant_id, Number(row.n)]));
}

test("C-24627d9a One value gives one digest and one row, and the same digest in the memory store", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const database = createRunStore(db.appPool);
    const memory = createMemoryRunStore();

    assert.equal(await putOk(database, a, A_VALUE), D_A);
    assert.equal(await putOk(database, a, BA_VALUE), D_AB);
    assert.equal(await putOk(database, a, AB_VALUE), D_AB);
    assert.equal(await putOk(memory, a, A_VALUE), D_A);
    assert.equal(await putOk(memory, a, BA_VALUE), D_AB);
    assert.equal(await putOk(memory, a, AB_VALUE), D_AB);

    assert.equal(D_A, payloadDigest(A_VALUE));
    assert.equal(D_AB, payloadDigest(BA_VALUE));
    assert.equal(D_AB, payloadDigest(AB_VALUE));

    for (const store of [database, memory]) {
      const one = await store.getPayload(a, D_A);
      assert.ok(one !== null, "the single-key value is stored");
      assert.deepEqual(one.data, { a: 1 });
      const two = await store.getPayload(a, D_AB);
      assert.ok(two !== null, "the two-key value is stored");
      assert.deepEqual(two.data, { a: 1, b: 1 });
      assert.equal(await store.getPayload(b, D_A), null);
      assert.equal(await store.getPayload(b, D_AB), null);
    }

    const counts = await payloadCounts(db);
    assert.equal(counts.get(TENANT_A_ID) ?? 0, 2);
    assert.equal(counts.get(TENANT_B_ID) ?? 0, 0);
  } finally {
    await db.close();
  }
});

test("C-5cae2f54 An oversized or unstorable value is refused and stores nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const database = createRunStore(db.appPool);
    const memory = createMemoryRunStore();

    const valid = { s: "x".repeat(1_048_568) };
    const tooLarge = { s: "x".repeat(1_048_569) };
    const invalid: PayloadValue[] = [
      { a: undefined } as unknown as PayloadValue,
      { t: "a\u0000b" },
      { n: Number.NaN },
    ];

    assert.equal(await putOk(database, a, valid), payloadDigest(valid));
    assert.equal(await putOk(memory, a, valid), payloadDigest(valid));

    for (const store of [database, memory]) {
      await assert.rejects(() => putPayload(store, a, tooLarge), { code: "RUN_DATA_TOO_LARGE" });
      for (const value of invalid) {
        await assert.rejects(() => putPayload(store, a, value), { code: "RUN_DATA_INVALID" });
      }
    }

    assert.equal(await database.getPayload(a, payloadDigest(tooLarge)), null);
    assert.equal(await memory.getPayload(a, payloadDigest(tooLarge)), null);

    const counts = await payloadCounts(db);
    assert.equal(counts.get(TENANT_A_ID) ?? 0, 1);
    assert.equal(counts.get(TENANT_B_ID) ?? 0, 0);
  } finally {
    await db.close();
  }
});
