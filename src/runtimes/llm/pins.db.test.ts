import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../../core/index.ts";
import {
  addModelAliasVersionTx,
  createConfirmationReader,
  createModelAliasTx,
  createProfileVersionTx,
  holdTx,
  moveModelAliasTx,
  moveProfileAliasTx,
  registerLlmProviderTx,
} from "../../llm/index.ts";
import type { LlmProviderInput, ModelAliasInput, Price } from "../../llm/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import type { TenantContext } from "../../tenancy/index.ts";
import { seedMockRunFlows } from "../../../test/support/mock-run-seed.ts";
import { withTestDatabase } from "../../../test/support/pg.ts";
import type { TestDatabase } from "../../../test/support/pg.ts";
import { seedTwoTenants } from "../../../test/support/tenants.ts";
import { createPinsFor } from "./pins.ts";

const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL = { kind: "user", id: "u_carol" } as const;
const PRICE: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };

const CLAUDE: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "eu",
};
const GPT: LlmProviderInput = {
  id: "gpt",
  kind: "openai_chat",
  origin: "https://api.openai.com",
  region: "us",
};
const V1: ModelAliasInput = {
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  price: PRICE,
};
const V2: ModelAliasInput = {
  providerId: "gpt",
  model: "gpt-mini",
  snapshot: "mini-2026-12-02",
  price: PRICE,
};

const REFS = [{ nodeId: "extract", field: "profile" as const, text: "default@production" }];

async function seed(db: TestDatabase, a: TenantContext): Promise<void> {
  await seedMockRunFlows(db, a, CLOCK);
  await withTenantTx(db.appPool, a, async (tx) => {
    await registerLlmProviderTx(tx, a, CLAUDE, CAROL, { clock: CLOCK });
    await registerLlmProviderTx(tx, a, GPT, CAROL, { clock: CLOCK });
    await createModelAliasTx(tx, a, "haiku-fast", V1, CAROL, { clock: CLOCK });
    await addModelAliasVersionTx(tx, a, "haiku-fast", V2, CAROL, { clock: CLOCK });
    await moveModelAliasTx(tx, a, "haiku-fast", 2, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, a, "default", { modelAlias: "haiku-fast" }, CAROL, {
      clock: CLOCK,
    });
    await moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, { clock: CLOCK });
    await holdTx(
      tx,
      a,
      {
        flowId: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        version: 1,
        diffHash: "adh1_" + "d".repeat(64),
        by: "u_carol",
      },
      { clock: CLOCK },
    );
  });
}

async function pinsOf(
  db: TestDatabase,
  a: TenantContext,
  flowId: string,
): Promise<Record<string, unknown>> {
  let answer: unknown;
  await assert.doesNotReject(async () => {
    const pinsFor = createPinsFor({
      pool: db.appPool,
      confirmations: createConfirmationReader(db.appPool),
    });
    answer = await pinsFor(a, flowId, REFS);
  });
  assert.ok(answer !== undefined, "pinsFor answered");
  return answer as Record<string, unknown>;
}

function pinOf(answer: Record<string, unknown>): Record<string, unknown> {
  const profiles = answer["profiles"] as Record<string, Record<string, unknown>>;
  assert.deepEqual(Object.keys(profiles), ["default@production"]);
  return profiles["default@production"] as Record<string, unknown>;
}

test("C-43b99045 a held flow keeps its version, another follows the head and an unknown profile names its node", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await seed(db, a);

    const k1 = await pinsOf(db, a, "rf-1-core");
    assert.equal(k1["v"], 1);
    assert.deepEqual(pinOf(k1), {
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
      price: PRICE,
      retireOn: null,
      params: {},
      schemaRetries: 2,
      onJournalMismatch: "fail",
    });
    assert.deepEqual(JSON.parse(JSON.stringify(k1)), k1);

    const k2 = await pinsOf(db, a, "pay-once");
    const p2 = pinOf(k2);
    assert.equal(p2["modelVersion"], 2);
    assert.equal(p2["providerId"], "gpt");
    assert.equal(p2["model"], "gpt-mini");
    assert.equal(p2["snapshot"], "mini-2026-12-02");
    assert.equal(p2["region"], "us");
    assert.deepEqual(JSON.parse(JSON.stringify(k2)), k2);

    const pinsFor = createPinsFor({
      pool: db.appPool,
      confirmations: createConfirmationReader(db.appPool),
    });
    await assert.rejects(
      async () =>
        pinsFor(a, "rf-1-core", [{ nodeId: "extract", field: "profile", text: "nope@production" }]),
      (error: unknown) => {
        const e = error as { code?: unknown; details?: unknown };
        assert.equal(e.code, "PROFILE_UNKNOWN");
        assert.deepEqual(e.details, { nodeId: "extract", ref: "nope@production" });
        return true;
      },
    );
  } finally {
    await db.close();
  }
});
