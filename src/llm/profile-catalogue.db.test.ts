import assert from "node:assert/strict";
import { test } from "node:test";

import type { ModelProfileDef } from "../authoring/index.ts";
import { fixedClock } from "../core/index.ts";
import { loadRegistryCatalogue } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmProviderTx } from "./providers.ts";
import type { LlmProviderInput } from "./providers.ts";
import { createModelAliasTx } from "./model-store.ts";
import type { ModelAliasInput } from "./model-store.ts";
import { createProfileVersionTx, moveProfileAliasTx } from "./profile-store.ts";
import type { Price } from "./price.ts";
import { profileCatalogueExtension } from "./profile-catalogue.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL: Actor = { kind: "user", id: "u_carol" };

const P1: Price = {
  inputMicrosPerMtok: 1000000,
  outputMicrosPerMtok: 5000000,
  currency: "USD",
};

const CLAUDE: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "eu",
};

const HAIKU: ModelAliasInput = {
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  price: P1,
};

const REFS: readonly string[] = [
  "default@production",
  "default",
  "default@candidate",
  "other@production",
];

const UNDEFINED_FOUR: readonly (ModelProfileDef | undefined)[] = [
  undefined,
  undefined,
  undefined,
  undefined,
];

async function seedProfile(db: TestDatabase, ctx: TenantContext): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await registerLlmProviderTx(tx, ctx, CLAUDE, CAROL, { clock: CLOCK });
    await createModelAliasTx(tx, ctx, "haiku-fast", HAIKU, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, ctx, "default", { modelAlias: "haiku-fast" }, CAROL, {
      clock: CLOCK,
    });
  });
}

async function ask(
  db: TestDatabase,
  ctx: TenantContext,
): Promise<(ModelProfileDef | undefined)[]> {
  const answers: (ModelProfileDef | undefined)[] = [];
  await assert.doesNotReject(async () => {
    const catalogue = await loadRegistryCatalogue(db.appPool, ctx, profileCatalogueExtension);
    for (const ref of REFS) {
      answers.push(catalogue.modelProfile(ref));
    }
  });
  assert.equal(answers.length, REFS.length, "the catalogue answered every ref");
  return answers;
}

test("C-71475604 X1 a profile with a version and no alias is unknown to the catalogue", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await seedProfile(db, a);

    assert.deepEqual(await ask(db, a), UNDEFINED_FOUR);
  } finally {
    await db.close();
  }
});

test("C-71475604 X2 a committed profile alias reaches the catalogue at once", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await seedProfile(db, a);

    await withTenantTx(db.appPool, a, (tx) =>
      moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, { clock: CLOCK }),
    );

    assert.deepEqual(await ask(db, a), [
      { ref: "default@production" },
      { ref: "default" },
      undefined,
      undefined,
    ]);
  } finally {
    await db.close();
  }
});

test("C-71475604 X3 another tenant and a rolled back binding stay unknown", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await seedProfile(db, a);
    await seedProfile(db, b);

    assert.deepEqual(await ask(db, b), UNDEFINED_FOUR);

    await assert.rejects(
      withTenantTx(db.appPool, b, async (tx) => {
        await moveProfileAliasTx(tx, b, "default", "candidate", 1, CAROL, { clock: CLOCK });
        throw new Error("abort");
      }),
      /abort/,
    );

    assert.deepEqual(await ask(db, b), UNDEFINED_FOUR);
  } finally {
    await db.close();
  }
});
