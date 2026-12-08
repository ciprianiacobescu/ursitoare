import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createPolicyRuntime } from "../grants/policy-runtime.ts";
import type { PolicyRuntime } from "../grants/policy-runtime.ts";
import { deployPolicySet } from "../grants/policy-sets.ts";
import { createLogger } from "../observability/index.ts";
import { defaultSrcDir } from "../pdp/index.ts";
import type { PrincipalEntity } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { aliasGrantSources, createAliasGrantTx, revokeAliasGrantTx } from "./alias-grants.ts";
import type { AliasGrantRecord } from "./alias-grants.ts";
import { createModelAliasTx } from "./model-store.ts";
import { registerLlmProviderTx } from "./providers.ts";
import { invokeLlmRequest } from "./request.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };
type Verdict = [string, readonly string[], readonly string[]];

const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const LATER = fixedClock("2026-12-01T11:00:00.000Z");
const CAROL: Actor = { kind: "user", id: "u_carol" };
const DENY: Verdict = ["deny", [], []];

function g(n: number): string {
  return `alias_grant_${String(n).padStart(12, "0")}`;
}

function who(tenantId: string, userId: string, roles: string[]): PrincipalEntity {
  return { tenantId, userId, kind: "human", roles, teams: [] };
}

const BOB = who("tenant_a", "u_bob", ["author"]);
const ZOE = who("tenant_a", "u_zoe", ["approver"]);
const NOBODY = who("tenant_a", "u_x", []);
const B_BOB = who("tenant_b", "u_bob", ["author"]);

async function setup(db: TestDatabase, ctx: TenantContext, region: string): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await registerLlmProviderTx(
      tx,
      ctx,
      { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region },
      CAROL,
      { clock: CLOCK },
    );
    for (const alias of ["haiku-fast", "opus-big"]) {
      await createModelAliasTx(
        tx,
        ctx,
        alias,
        {
          providerId: "claude",
          model: `m-${alias}`,
          snapshot: `${alias}-2026-12-01`,
          price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
        },
        CAROL,
        { clock: CLOCK },
      );
    }
  });
}

function grant(
  db: TestDatabase,
  ctx: TenantContext,
  subject: AliasGrantRecord["subject"],
  ids: ReturnType<typeof sequentialIds>,
): Promise<AliasGrantRecord> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    createAliasGrantTx(tx, ctx, { subject, modelAlias: "haiku-fast" }, CAROL, { clock: CLOCK, ids }),
  );
}

async function verdict(
  rt: PolicyRuntime,
  ctx: TenantContext,
  principal: PrincipalEntity,
  alias: string,
): Promise<Verdict> {
  const decision = await rt.engine.check(
    invokeLlmRequest({
      ctx,
      principal,
      flow: { id: "rf-1-core", ownerTeam: "finance" },
      nodeId: "extract",
      nodeKind: "llm.extract",
      providerId: "claude",
      region: ctx.tenantId === "tenant_a" ? "eu" : "us",
      modelAlias: alias,
      modelProfile: null,
      taint: ["untrusted"],
      egress: null,
    }),
  );
  return [decision.decision, decision.reasons, decision.errors];
}

async function sourceIds(db: TestDatabase, ctx: TenantContext): Promise<string[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<{ tenant_sources: { id: string }[] }>(
      "SELECT tenant_sources FROM ursitoare.policy_set WHERE tenant_id = $1 AND current",
      [ctx.tenantId],
    );
    return (rows[0]?.tenant_sources ?? []).map((s) => s.id);
  });
}

test("C-79332429 P1 to P5 a grant permits invoke_llm after a deploy and a revocation after the next", async () => {
  assert.equal(typeof aliasGrantSources, "function");
  assert.equal(typeof createAliasGrantTx, "function");
  assert.equal(typeof revokeAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await setup(db, a, "eu");
    await setup(db, b, "us");

    let extraSources: ReturnType<typeof aliasGrantSources> | undefined;
    assert.doesNotThrow(() => {
      extraSources = aliasGrantSources();
    }, "aliasGrantSources");
    assert.equal(typeof extraSources, "function");
    const rt = await createPolicyRuntime({
      pool: db.appPool,
      srcDir: defaultSrcDir(),
      clock: CLOCK,
      ids: sequentialIds(1000),
      logger: createLogger({ level: "silent", destination: { write(_line: string): void {} } }),
      ...(extraSources === undefined ? {} : { extraSources }),
    });

    const ids = sequentialIds(1);
    let made: AliasGrantRecord | undefined;
    await assert.doesNotReject(async () => {
      made = await grant(db, a, { kind: "role", role: "author" }, ids);
      await grant(db, a, { kind: "user", userId: "u_zoe" }, ids);
    }, "the grants are created");
    assert.equal(made?.id, g(1));

    // P1
    assert.deepEqual(await verdict(rt, a, BOB, "haiku-fast"), DENY, "P1 bob");
    assert.deepEqual(await verdict(rt, a, ZOE, "haiku-fast"), DENY, "P1 zoe");

    // P2
    const deployed = await deployPolicySet(rt, db.appPool, a, "", CAROL);
    assert.deepEqual(deployed.grantIds, []);
    assert.deepEqual(await sourceIds(db, a), [`extra/${g(1)}`, `extra/${g(2)}`], "P2 ids");
    assert.deepEqual(await verdict(rt, a, BOB, "haiku-fast"), ["allow", [g(1)], []], "P2 bob");
    assert.deepEqual(await verdict(rt, a, ZOE, "haiku-fast"), ["allow", [g(2)], []], "P2 zoe");

    // P3
    assert.deepEqual(await verdict(rt, a, BOB, "opus-big"), DENY, "P3 bob other alias");
    assert.deepEqual(await verdict(rt, a, ZOE, "opus-big"), DENY, "P3 zoe other alias");
    assert.deepEqual(await verdict(rt, a, NOBODY, "haiku-fast"), DENY, "P3 nobody");
    assert.deepEqual(await verdict(rt, b, B_BOB, "haiku-fast"), DENY, "P3 tenant B");

    // P4
    await withTenantTx(db.appPool, a, (tx) =>
      revokeAliasGrantTx(tx, a, g(1), CAROL, { clock: LATER }),
    );
    assert.deepEqual(await verdict(rt, a, BOB, "haiku-fast"), ["allow", [g(1)], []], "P4 before");
    await deployPolicySet(rt, db.appPool, a, "", CAROL);
    assert.deepEqual(await sourceIds(db, a), [`extra/${g(2)}`], "P4 ids");
    assert.deepEqual(await verdict(rt, a, BOB, "haiku-fast"), DENY, "P4 bob after");
    assert.deepEqual(await verdict(rt, a, ZOE, "haiku-fast"), ["allow", [g(2)], []], "P4 zoe");

    // P5
    await withTenantTx(db.appPool, b, (tx) =>
      createAliasGrantTx(tx, b, { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" }, CAROL, {
        clock: CLOCK,
        ids: sequentialIds(3),
      }),
    );
    await deployPolicySet(rt, db.appPool, b, "", CAROL);
    assert.deepEqual(await verdict(rt, b, B_BOB, "haiku-fast"), ["allow", [g(3)], []], "P5 B");
    assert.deepEqual(await verdict(rt, a, BOB, "haiku-fast"), DENY, "P5 A");
    assert.deepEqual(await sourceIds(db, b), [`extra/${g(3)}`], "P5 ids");
  } finally {
    await db.close();
  }
});
