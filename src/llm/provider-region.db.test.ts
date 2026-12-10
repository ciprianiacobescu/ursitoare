import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { changeProviderRegionTx } from "./provider-region.ts";
import { registerLlmProvider } from "./providers.ts";

const CAROL = { kind: "user", id: "u_carol" } as const;
const CLOCK = fixedClock("2026-12-01T10:00:00Z");
const DR = "adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db";

type Affected = { flowId: string; flags: readonly string[]; diffHash: string };

const F1: readonly Affected[] = [
  { flowId: "rf-1-core", flags: ["widens_residency"], diffHash: DR },
];

const F60: readonly Affected[] = Array.from({ length: 60 }, (_, i) => ({
  flowId: `f-${String(i + 1).padStart(2, "0")}`,
  flags: ["widens_residency"],
  diffHash: DR,
}));

async function change(
  pool: TenantPool,
  ctx: TenantContext,
  providerId: string,
  region: string,
  affected: readonly Affected[],
): Promise<{ from: string; to: string } | null> {
  let answer: { from: string; to: string } | null | undefined;
  await assert.doesNotReject(async () => {
    answer = await withTenantTx(pool, ctx, (tx) =>
      changeProviderRegionTx(tx, ctx, providerId, region, CAROL, { clock: CLOCK, affected }),
    );
  });
  assert.notEqual(answer, undefined, "changeProviderRegionTx answered");
  return answer as { from: string; to: string } | null;
}

async function regionOf(pool: TenantPool, ctx: TenantContext): Promise<string | undefined> {
  return withTenantTx(pool, ctx, async (tx) => {
    const rows = await tx.query<{ region: string }>(
      "SELECT region FROM ursitoare.llm_provider WHERE llm_provider_id = 'fake_llm'",
    );
    return rows.rows[0]?.region;
  });
}

async function events(
  pool: TenantPool,
  ctx: TenantContext,
): Promise<{ type: string; actor: unknown; target: unknown; payload: unknown }[]> {
  return withTenantTx(pool, ctx, async (tx) => {
    const rows = await tx.query<{
      type: string;
      actor: unknown;
      target: unknown;
      payload: unknown;
    }>(
      "SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type = 'llm_provider.region_changed' ORDER BY seq",
    );
    return rows.rows;
  });
}

test("C-f0f9c9fd G1 to G5 a provider's region changes once, with its event, and an unknown provider changes nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await registerLlmProvider(
      db.appPool,
      a,
      { id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", region: "eu" },
      CAROL,
      { clock: CLOCK },
    );

    // G1
    assert.deepEqual(await change(db.appPool, a, "fake_llm", "us", F1), {
      from: "eu",
      to: "us",
    });
    assert.equal(await regionOf(db.appPool, a), "us");
    const g1 = {
      type: "llm_provider.region_changed",
      actor: CAROL,
      target: { kind: "llm_provider", id: "fake_llm" },
      payload: { from: "eu", to: "us", flows: F1, count: 1 },
    };
    assert.deepEqual(await events(db.appPool, a), [g1]);

    // G2
    assert.deepEqual(await change(db.appPool, a, "fake_llm", "us", F1), {
      from: "us",
      to: "us",
    });
    assert.deepEqual(await events(db.appPool, a), [g1]);

    // G3
    assert.equal(await change(db.appPool, a, "nope", "us", F1), null);
    assert.equal(await change(db.appPool, b, "fake_llm", "us", F1), null);
    assert.deepEqual(await events(db.appPool, a), [g1]);
    assert.deepEqual(await events(db.appPool, b), []);

    // G4
    for (const bad of ["US", "a_b", ""]) {
      await assert.rejects(
        withTenantTx(db.appPool, a, (tx) =>
          changeProviderRegionTx(tx, a, "fake_llm", bad, CAROL, { clock: CLOCK, affected: F1 }),
        ),
        { name: "LlmError", code: "LLM_REQUEST_INVALID", details: { field: "region", reason: "bad_value" } },
      );
    }
    assert.equal(await regionOf(db.appPool, a), "us");

    // G5
    assert.deepEqual(await change(db.appPool, a, "fake_llm", "ap", F60), {
      from: "us",
      to: "ap",
    });
    const afterFirst = await events(db.appPool, a);
    assert.equal(afterFirst.length, 2);
    assert.deepEqual(afterFirst[1]?.payload, {
      from: "us",
      to: "ap",
      flows: F60.slice(0, 50),
      count: 60,
    });
    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await changeProviderRegionTx(tx, a, "fake_llm", "ca", CAROL, {
          clock: CLOCK,
          affected: F1,
        });
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.equal(await regionOf(db.appPool, a), "ap");
    assert.deepEqual(await events(db.appPool, a), afterFirst);
  } finally {
    await db.close();
  }
});
