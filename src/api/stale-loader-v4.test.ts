import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { getVersion } from "../registry/flows/versions.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import { seedMockRunFlows } from "../../test/support/mock-run-seed.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registryVersionLoader } from "./test-run-routes.ts";

const NOW = "2026-11-02T10:00:00Z";
const UNKNOWN_HASH = "sha256:" + "0".repeat(64);

async function set(
  db: TestDatabase,
  ctx: TenantContext,
  hash: string,
  state: string,
  stamp: number | null,
): Promise<void> {
  await withTenantTx(db.ownerPool, ctx, async (tx) => {
    await tx.query(
      "UPDATE ursitoare.flow_version SET state = $2, validator_version = $3 WHERE content_hash = $1",
      [hash, state, stamp],
    );
  });
}

test("C-2ebc322b L1 to L9 the loader marks NULL and older stamps against 4", async () => {
  await assert.doesNotReject(async () => {
    const db = await withTestDatabase();
    try {
      const { a, b } = await seedTwoTenants(db);
      const seed = await seedMockRunFlows(db, a, fixedClock(NOW));
      const loader = registryVersionLoader(db.appPool);
      const validated = await withTenantTx(db.appPool, a, (tx) =>
        getVersion(tx, a, "pay-once", seed.validated),
      );
      assert.ok(validated !== null);
      const base = {
        flowId: "pay-once",
        hash: seed.validated,
        state: "validated",
        ownerTeam: "finance",
        flow: validated.canonical,
      };
      const h = seed.validated;

      const l1 = await loader(a, "pay-once", h);
      assert.deepEqual(l1, base, "L1 the seeded stamp 4 is current");
      assert.equal(Object.hasOwn(l1 ?? {}, "stale"), false);

      await set(db, a, h, "validated", null);
      assert.deepEqual(await loader(a, "pay-once", h), { ...base, stale: true }, "L2");
      for (const stamp of [1, 3]) {
        await set(db, a, h, "validated", stamp);
        assert.deepEqual(await loader(a, "pay-once", h), { ...base, stale: true }, `L3 ${stamp}`);
      }
      for (const stamp of [4, 5]) {
        await set(db, a, h, "validated", stamp);
        const l = await loader(a, "pay-once", h);
        assert.deepEqual(l, base, `L4 L5 ${stamp}`);
        assert.equal(Object.hasOwn(l ?? {}, "stale"), false);
      }

      await set(db, a, h, "reviewed", null);
      assert.deepEqual(
        await loader(a, "pay-once", h),
        { ...base, state: "reviewed", stale: true },
        "L6",
      );

      const draft = await withTenantTx(db.appPool, a, (tx) =>
        getVersion(tx, a, "pay-once", seed.draft),
      );
      assert.ok(draft !== null);
      const l7 = await loader(a, "pay-once", seed.draft);
      assert.deepEqual(l7, {
        flowId: "pay-once",
        hash: seed.draft,
        state: "draft",
        ownerTeam: "finance",
        flow: draft.canonical,
      });
      assert.equal(Object.hasOwn(l7 ?? {}, "stale"), false);

      assert.equal(await loader(a, "pay-once", UNKNOWN_HASH), null);
      assert.equal(await loader(a, "ghost", h), null);
      assert.equal(await loader(b, "pay-once", h), null);

      await withTenantTx(db.ownerPool, a, async (tx) => {
        await tx.query(
          "ALTER TABLE ursitoare.flow_version RENAME COLUMN validator_version TO validator_version_gone",
        );
      });
      await assert.rejects(loader(a, "pay-once", h), { code: "42703" });
    } finally {
      await db.close();
    }
  });
});
