import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmProviderTx } from "./providers.ts";
import type { LlmProviderInput } from "./providers.ts";
import { addModelAliasVersionTx, createModelAliasTx, moveModelAliasTx } from "./model-store.ts";
import type { ModelAliasInput } from "./model-store.ts";
import { createProfileVersionTx, moveProfileAliasTx } from "./profile-store.ts";
import type { ProfileVersionInput } from "./profile-store.ts";
import { pinsFor, resolveProfile } from "./profiles.ts";
import type { ConfirmationReader, PinDeps, PinnedProfile, RunPins } from "./profiles.ts";
import type { ProfileRefCopy } from "./profile-ref.ts";
import type { Price } from "./price.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

type Refusal = { name: unknown; code: unknown; details: unknown };

type Ref = { nodeId: string; field: "profile" | "model_profile"; text: string };

const CLOCK = fixedClock("2026-12-01T10:00:00Z");

const CAROL: Actor = { kind: "user", id: "u_carol" };
const ALICE: Actor = { kind: "user", id: "u_alice" };

const P1: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };
const P2: Price = { inputMicrosPerMtok: 2000000, outputMicrosPerMtok: 6000000, currency: "EUR" };

const IN1: ModelAliasInput = {
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  price: P1,
};

const IN2: ModelAliasInput = {
  providerId: "gpt",
  model: "gpt-mini",
  snapshot: "mini-2026-12-02",
  price: P2,
  retireOn: "2020-01-01",
};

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

const EXTRACT_VERSION: ProfileVersionInput = {
  modelAlias: "haiku-fast",
  params: { temperature: 0.2, max_tokens: 512 },
  schemaRetries: 3,
  onJournalMismatch: "live",
};

const EXTRACT: ProfileRefCopy = { kind: "profile_alias", name: "invoice-extract", alias: "production" };

const PIN1: PinnedProfile = {
  ref: "invoice-extract@production",
  profileName: "invoice-extract",
  profileAlias: "production",
  profileVersion: 1,
  modelAlias: "haiku-fast",
  modelVersion: 1,
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  region: "eu",
  price: P1,
  retireOn: null,
  params: { temperature: 0.2, max_tokens: 512 },
  schemaRetries: 3,
  onJournalMismatch: "live",
};

const FLOW = "rf-1-core";

async function readRefusal(run: () => Promise<unknown>): Promise<Refusal> {
  try {
    await run();
  } catch (error) {
    const e = error as { name?: unknown; code?: unknown; details?: unknown };
    return { name: e.name, code: e.code, details: e.details };
  }
  return { name: "no_error", code: "no_error", details: null };
}

async function resolved(promise: Promise<PinnedProfile>): Promise<PinnedProfile | undefined> {
  let value: PinnedProfile | undefined;
  await assert.doesNotReject(async () => {
    value = await promise;
  });
  return value;
}

async function pinned(promise: Promise<RunPins>): Promise<RunPins | undefined> {
  let value: RunPins | undefined;
  await assert.doesNotReject(async () => {
    value = await promise;
  });
  return value;
}

function refusal(code: string, details: Record<string, string>): Refusal {
  return { name: "ProfileError", code, details };
}

async function inTx<T>(
  db: TestDatabase,
  ctx: TenantContext,
  run: (tx: TenantTx) => Promise<T>,
): Promise<T> {
  return withTenantTx(db.appPool, ctx, run);
}

async function seedAlias(db: TestDatabase, a: TenantContext): Promise<void> {
  await inTx(db, a, async (tx) => {
    await registerLlmProviderTx(tx, a, CLAUDE, CAROL, { clock: CLOCK });
    await registerLlmProviderTx(tx, a, GPT, CAROL, { clock: CLOCK });
    await createModelAliasTx(tx, a, "haiku-fast", IN1, CAROL, { clock: CLOCK });
    await addModelAliasVersionTx(tx, a, "haiku-fast", IN2, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, a, "invoice-extract", EXTRACT_VERSION, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, a, "default", { modelAlias: "haiku-fast" }, CAROL, {
      clock: CLOCK,
    });
    await moveProfileAliasTx(tx, a, "invoice-extract", "production", 1, CAROL, { clock: CLOCK });
    await moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, { clock: CLOCK });
  });
}

async function moveModelHead(db: TestDatabase, a: TenantContext, version: number): Promise<void> {
  await inTx(db, a, (tx) => moveModelAliasTx(tx, a, "haiku-fast", version, CAROL, { clock: CLOCK }));
}

async function moveExtractHead(db: TestDatabase, a: TenantContext, version: number): Promise<void> {
  await inTx(db, a, (tx) =>
    moveProfileAliasTx(tx, a, "invoice-extract", "production", version, CAROL, { clock: CLOCK }),
  );
}

async function ownerSql(db: TestDatabase, ctx: TenantContext, sql: string): Promise<void> {
  await withTenantTx(db.ownerPool, ctx, async (tx) => {
    await tx.query(sql);
  });
}

interface Recorder {
  calls: unknown[][];
  reader: ConfirmationReader;
}

function rec(opts: {
  profile?: number | null;
  model?: number | null;
  beforeModel?: () => Promise<void>;
  beforeProfile?: () => Promise<void>;
}): Recorder {
  const calls: unknown[][] = [];
  const reader: ConfirmationReader = {
    async modelVersion(ctx, flowId, aliasName) {
      await opts.beforeModel?.();
      calls.push(["modelVersion", ctx.tenantId, flowId, aliasName]);
      return opts.model ?? null;
    },
    async profileVersion(ctx, flowId, profileRef) {
      await opts.beforeProfile?.();
      calls.push(["profileVersion", ctx.tenantId, flowId, profileRef]);
      return opts.profile ?? null;
    },
  };
  return { calls, reader };
}

async function withDb(
  run: (db: TestDatabase, a: TenantContext, b: TenantContext) => Promise<void>,
): Promise<void> {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await run(db, a, b);
  } finally {
    await db.close();
  }
}

test("C-dc6af786 resolveProfile pins the heads with the provider region of the moment", async () => {
  await withDb(async (db, a) => {
    await seedAlias(db, a);
    const deps: PinDeps = { pool: db.appPool };

    assert.deepEqual(await resolved(resolveProfile(deps, a, EXTRACT, null)), PIN1, "E1");
    assert.deepEqual(
      await resolved(resolveProfile(deps, a, { kind: "model_profile", name: "invoice-extract" }, null)),
      PIN1,
      "E2",
    );

    await ownerSql(db, a, "UPDATE ursitoare.llm_provider SET region = 'us' WHERE llm_provider_id = 'claude'");
    assert.deepEqual(
      await resolved(resolveProfile(deps, a, EXTRACT, null)),
      { ...PIN1, region: "us" },
      "E3 the region is the provider's at that moment",
    );

    await moveModelHead(db, a, 2);
    assert.deepEqual(
      await resolved(resolveProfile(deps, a, EXTRACT, null)),
      {
        ...PIN1,
        modelVersion: 2,
        providerId: "gpt",
        model: "gpt-mini",
        snapshot: "mini-2026-12-02",
        region: "us",
        price: P2,
        retireOn: "2020-01-01",
      },
      "E4 a past retireOn does not refuse",
    );

    const dflt = await resolved(
      resolveProfile(deps, a, { kind: "profile_alias", name: "default", alias: "production" }, null),
    );
    assert.deepEqual(dflt?.params, {}, "E5 params hold only keys that are set");
    assert.equal(dflt?.ref, "default@production");

    const none = rec({});
    const e6 = await resolved(resolveProfile({ pool: db.appPool, confirmations: none.reader }, a, EXTRACT, null));
    assert.equal(e6?.modelVersion, 2, "E6");
    assert.deepEqual(none.calls, [], "E6 never calls the reader without a flow");
  });
});

test("C-dc6af786 resolveProfile refuses what cannot resolve with its ref", async () => {
  await withDb(async (db, a, b) => {
    await seedAlias(db, a);
    await withTenantTx(db.ownerPool, a, async (tx) => {
      await tx.query(
        "INSERT INTO ursitoare.node_profile_version (tenant_id, profile_name, version, model_alias, created_by, created_at) VALUES ('tenant_a', 'ghost-profile', 1, 'ghost', 'u_carol', now())",
      );
      await tx.query(
        "INSERT INTO ursitoare.node_profile_alias (tenant_id, profile_name, alias_name, version, updated_by, updated_at) VALUES ('tenant_a', 'ghost-profile', 'production', 1, 'u_carol', now())",
      );
    });
    const deps: PinDeps = { pool: db.appPool };

    assert.deepEqual(
      await readRefusal(() =>
        resolveProfile(deps, a, { kind: "profile_alias", name: "nope", alias: "production" }, null),
      ),
      refusal("PROFILE_UNKNOWN", { ref: "nope@production" }),
      "Z1",
    );
    assert.deepEqual(
      await readRefusal(() =>
        resolveProfile(deps, a, { kind: "profile_alias", name: "default", alias: "candidate" }, null),
      ),
      refusal("PROFILE_UNKNOWN", { ref: "default@candidate" }),
      "Z2",
    );
    assert.deepEqual(
      await readRefusal(() => resolveProfile(deps, a, { kind: "model_profile", name: "nope" }, null)),
      refusal("PROFILE_UNKNOWN", { ref: "nope@production" }),
      "Z3",
    );
    assert.deepEqual(
      await readRefusal(() =>
        resolveProfile(deps, a, { kind: "profile_alias", name: "ghost-profile", alias: "production" }, null),
      ),
      refusal("MODEL_ALIAS_UNKNOWN", { ref: "ghost-profile@production", modelAlias: "ghost" }),
      "Z4",
    );
    assert.deepEqual(
      await readRefusal(() => resolveProfile(deps, b, EXTRACT, null)),
      refusal("PROFILE_UNKNOWN", { ref: "invoice-extract@production" }),
      "Z5",
    );

    await ownerSql(db, a, "UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'claude'");
    assert.deepEqual(
      await readRefusal(() => resolveProfile(deps, a, EXTRACT, null)),
      refusal("PROVIDER_UNAVAILABLE", {
        ref: "invoice-extract@production",
        providerId: "claude",
        reason: "disabled",
      }),
      "Z6",
    );
  });
});

test("C-dc6af786 a flow's held versions are pinned and a head is read before its answer", async () => {
  await withDb(async (db, a) => {
    await seedAlias(db, a);
    await inTx(db, a, async (tx) => {
      await createProfileVersionTx(
        tx,
        a,
        "invoice-extract",
        { ...EXTRACT_VERSION, notes: "second" },
        ALICE,
        { clock: CLOCK },
      );
    });
    await moveExtractHead(db, a, 2);
    await moveModelHead(db, a, 2);

    const k1 = rec({ profile: 1, model: 1 });
    const p1 = await resolved(resolveProfile({ pool: db.appPool, confirmations: k1.reader }, a, EXTRACT, FLOW));
    assert.equal(p1?.profileVersion, 1, "K1 profile");
    assert.equal(p1?.modelVersion, 1, "K1 model");
    assert.equal(p1?.providerId, "claude", "K1 provider");
    assert.deepEqual(
      k1.calls,
      [
        ["profileVersion", "tenant_a", FLOW, "invoice-extract@production"],
        ["modelVersion", "tenant_a", FLOW, "haiku-fast"],
      ],
      "K1 calls",
    );

    const k2 = rec({});
    const p2 = await resolved(resolveProfile({ pool: db.appPool, confirmations: k2.reader }, a, EXTRACT, FLOW));
    assert.deepEqual([p2?.profileVersion, p2?.modelVersion, p2?.providerId], [2, 2, "gpt"], "K2");

    const k3 = rec({ profile: 1, model: 1 });
    const p3 = await resolved(resolveProfile({ pool: db.appPool, confirmations: k3.reader }, a, EXTRACT, null));
    assert.deepEqual([p3?.profileVersion, p3?.modelVersion], [2, 2], "K3");
    assert.deepEqual(k3.calls, [], "K3 no call without a flow");

    await moveModelHead(db, a, 1);
    const k4 = rec({ beforeModel: () => moveModelHead(db, a, 2) });
    const p4 = await resolved(resolveProfile({ pool: db.appPool, confirmations: k4.reader }, a, EXTRACT, FLOW));
    assert.equal(p4?.modelVersion, 1, "K4 the model head is read before its answer");

    await moveModelHead(db, a, 1);
    const k5 = rec({ beforeProfile: () => moveExtractHead(db, a, 1) });
    const p5 = await resolved(resolveProfile({ pool: db.appPool, confirmations: k5.reader }, a, EXTRACT, FLOW));
    assert.equal(p5?.profileVersion, 2, "K5 the profile head is read before its answer");

    const k6 = rec({ model: 9 });
    assert.deepEqual(
      await readRefusal(() =>
        resolveProfile({ pool: db.appPool, confirmations: k6.reader }, a, EXTRACT, FLOW),
      ),
      refusal("MODEL_ALIAS_UNKNOWN", { ref: "invoice-extract@production", modelAlias: "haiku-fast" }),
      "K6",
    );
  });
});

test("C-ed5eacc4 pinsFor resolves each distinct key once in order", async () => {
  await withDb(async (db, a) => {
    await seedAlias(db, a);
    const r = rec({});
    const deps: PinDeps = { pool: db.appPool, confirmations: r.reader };
    const refs: Ref[] = [
      { nodeId: "extract", field: "profile", text: "invoice-extract@production" },
      { nodeId: "classify", field: "profile", text: "default@production" },
      { nodeId: "gen", field: "model_profile", text: "invoice-extract" },
    ];

    const pins = await pinned(pinsFor(deps, a, FLOW, refs));
    assert.equal(pins?.v, 1);
    assert.deepEqual(Object.keys(pins?.profiles ?? {}), [
      "invoice-extract@production",
      "default@production",
    ]);
    assert.deepEqual(pins?.profiles["invoice-extract@production"], PIN1);
    assert.deepEqual(pins, JSON.parse(JSON.stringify(pins)), "a JSON round trip equals the answer");
    assert.deepEqual(
      r.calls,
      [
        ["profileVersion", "tenant_a", FLOW, "invoice-extract@production"],
        ["modelVersion", "tenant_a", FLOW, "haiku-fast"],
        ["profileVersion", "tenant_a", FLOW, "default@production"],
        ["modelVersion", "tenant_a", FLOW, "haiku-fast"],
      ],
      "N1 four reader calls",
    );

    const empty = await pinned(pinsFor(deps, a, FLOW, []));
    assert.deepEqual(empty, { v: 1, profiles: {} }, "N6");
    assert.equal(r.calls.length, 4, "N6 makes no call");
  });
});

test("C-ed5eacc4 pinsFor names the failing node and refuses bad texts", async () => {
  await withDb(async (db, a, b) => {
    await seedAlias(db, a);
    const deps: PinDeps = { pool: db.appPool, confirmations: rec({}).reader };
    const extract: Ref = { nodeId: "extract", field: "profile", text: "invoice-extract@production" };

    assert.deepEqual(
      await readRefusal(() =>
        pinsFor(deps, a, FLOW, [extract, { nodeId: "classify", field: "profile", text: "nope@production" }]),
      ),
      refusal("PROFILE_UNKNOWN", { nodeId: "classify", ref: "nope@production" }),
      "N2",
    );
    assert.deepEqual(
      await readRefusal(() =>
        pinsFor(deps, a, FLOW, [{ nodeId: "gen", field: "profile", text: "fast" }]),
      ),
      refusal("PROFILE_UNKNOWN", { nodeId: "gen", ref: "unparsable" }),
      "N3",
    );
    assert.deepEqual(
      await readRefusal(() =>
        pinsFor(deps, a, FLOW, [{ nodeId: "gen", field: "profile", text: "a\u0000b@c" }]),
      ),
      refusal("PROFILE_UNKNOWN", { nodeId: "gen", ref: "unparsable" }),
      "N4",
    );
    assert.deepEqual(
      await readRefusal(() =>
        pinsFor(deps, a, FLOW, [{ nodeId: "A b", field: "profile", text: "default@production" }]),
      ),
      refusal("PROFILE_INVALID", { field: "nodeId", reason: "bad_value" }),
      "N5",
    );
    assert.deepEqual(
      await readRefusal(() => pinsFor({ pool: db.appPool }, b, FLOW, [extract])),
      refusal("PROFILE_UNKNOWN", { nodeId: "extract", ref: "invoice-extract@production" }),
      "N7",
    );
  });
});
