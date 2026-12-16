import assert from "node:assert/strict";
import { test } from "node:test";

import { emptyCatalogue } from "../../authoring/index.ts";
import type { Catalogue } from "../../authoring/index.ts";
import { fixedClock } from "../../core/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext } from "../../tenancy/index.ts";
import { payOnceCatalogue } from "../../../test/support/crash/pay-once.ts";
import { seedMockRunFlows } from "../../../test/support/mock-run-seed.ts";
import { withTestDatabase } from "../../../test/support/pg.ts";
import type { TestDatabase } from "../../../test/support/pg.ts";
import { seedTwoTenants } from "../../../test/support/tenants.ts";
import type { FlowActor, VersionState } from "./flows.ts";
import { validateVersion } from "./validate.ts";
import { getVersion } from "./versions.ts";
import { isValidationStale, validatorVersionOf } from "./validator-version.ts";

const NOW = "2026-11-02T10:00:00Z";

interface Outcome {
  state: string;
  validationOk: boolean | null;
  stamp: number | null;
}

async function run(
  db: TestDatabase,
  ctx: TenantContext,
  hash: string,
  catalogue: Catalogue,
): Promise<Outcome> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const detail = await getVersion(tx, ctx, "pay-once", hash);
    assert.ok(detail, "version exists");
    const actor: FlowActor = { kind: "user", userId: detail.author };
    const { version } = await validateVersion(
      tx,
      ctx,
      { flowId: "pay-once", hash, catalogue },
      actor,
      { clock: fixedClock(NOW) },
    );
    return {
      state: version.state,
      validationOk: version.validationOk,
      stamp: await validatorVersionOf(tx, ctx, "pay-once", hash),
    };
  });
}

async function force(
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

test("C-5d4bb443 T1 to T7 a passing validation stamps 4 and a failing one keeps the stamp", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const seed = await seedMockRunFlows(db, a, fixedClock(NOW));
    const v = seed.validated;
    await assert.doesNotReject(async () => {
      const read = (ctx: TenantContext, flow: string, hash: string) =>
        withTenantTx(db.appPool, ctx, (tx) => validatorVersionOf(tx, ctx, flow, hash));
      assert.equal(await read(a, "pay-once", seed.draft), null, "T1 the draft has no stamp");
      assert.equal(await read(a, "pay-once", v), 4, "T1 the seeded version holds 4");

      assert.deepEqual(await run(db, a, seed.draft, emptyCatalogue), {
        state: "draft",
        validationOk: false,
        stamp: null,
      });
      assert.deepEqual(await run(db, a, seed.draft, payOnceCatalogue()), {
        state: "validated",
        validationOk: true,
        stamp: 4,
      });

      await force(db, a, v, "validated", 1);
      assert.deepEqual(await run(db, a, v, emptyCatalogue), {
        state: "draft",
        validationOk: false,
        stamp: 1,
      });
      assert.deepEqual(await run(db, a, v, payOnceCatalogue()), {
        state: "validated",
        validationOk: true,
        stamp: 4,
      });

      await force(db, a, v, "reviewed", null);
      assert.deepEqual(await run(db, a, v, emptyCatalogue), {
        state: "reviewed",
        validationOk: false,
        stamp: null,
      });

      assert.equal(await read(a, "ghost", v), null);
      assert.equal(await read(a, "pay-once", "sha256:" + "0".repeat(64)), null);
      assert.equal(await read(b, "pay-once", v), null);
    });
  } finally {
    await db.close();
  }
});

test("C-565b53f2 the staleness table holds against 4", () => {
  const rows: Array<[VersionState, number | null, boolean]> = [
    ["draft", null, false],
    ["draft", 1, false],
    ["draft", 3, false],
    ["validated", null, true],
    ["validated", 1, true],
    ["validated", 3, true],
    ["validated", 4, false],
    ["tested", null, true],
    ["reviewed", 1, true],
    ["published", 4, false],
    ["deprecated", null, true],
  ];
  assert.doesNotThrow(() => {
    for (const [state, version, expected] of rows) {
      assert.equal(isValidationStale(state, version), expected, `${state} ${String(version)}`);
    }
  });
});
