import assert from "node:assert/strict";
import { test } from "node:test";

import type { Clock } from "../core/index.ts";
import { fixedClock } from "../core/index.ts";
import { upsertUserFromClaims } from "../identity/index.ts";
import {
  createConfirmationReader,
  createModelAliasTx,
  createProfileVersionTx,
  holdTx,
  moveModelAliasTx,
  moveProfileAliasTx,
} from "../llm/index.ts";
import type { ConfirmationReader, Price } from "../llm/index.ts";
import { createFlow, saveFlowVersion, validateVersion } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { editingCatalogue, seedEditingWorld } from "../../test/support/profile-editing-seed.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { behaviourDigest, diffForFlow, factResolvers, usedBy } from "./profile-diff.ts";
import type { DiffChange, DiffDeps, PinView } from "./profile-diff.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL_ACTOR = (id: string) => ({ kind: "user", id }) as const;

const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";
const D14 = "adh1_80c2e328249e0130f94a9661d3cd4c7df659744ef02d32923bff4501b7a4d8b4";
const D15 = "adh1_38db0865dbe3c32ecd79818f29f22af5cdac6dd739f5fd4cd18da0d40c2e4b1b";
const D23 = "adh1_b5a81dc82131f08a86eb2f5f181ae1f97319c8f29620827369cfa90d6ee7348d";
const DP = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";
const DR = "adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db";
const B1 = "b19b6e81b994249dc51e1a61e7c69a6ab9adcf252ab84ad6de70760d85589150";
const B2 = "7d51cc1b253f472c218662acd20a0f309ad313ea843a67ee67b71b0622531912";
const B3 = "758b3b6d823201959f35a07fe5854d535cca342d5ca811860e5c54adfdb0134f";

const P1: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };

const V1: PinView = {
  modelAlias: "haiku-fast",
  model: "fake-haiku",
  providerId: "fake_llm",
  region: "eu",
  params: {},
  schemaRetries: 2,
  onJournalMismatch: "fail",
};

const MOVE_1_2: DiffChange = { kind: "alias_move", alias: "haiku-fast", fromVersion: 1, toVersion: 2 };
const MOVE_1_4: DiffChange = { kind: "alias_move", alias: "haiku-fast", fromVersion: 1, toVersion: 4 };
const MOVE_1_5: DiffChange = { kind: "alias_move", alias: "haiku-fast", fromVersion: 1, toVersion: 5 };
const MOVE_2_3: DiffChange = { kind: "alias_move", alias: "haiku-fast", fromVersion: 2, toVersion: 3 };
const PROFILE_DEFAULT: DiffChange = {
  kind: "profile_version",
  name: "default",
  alias: "production",
  fromVersion: 1,
  toVersion: 2,
};
const REGION_FAKE: DiffChange = { kind: "provider_region", providerId: "fake_llm", from: "eu", to: "us" };

type Diffs = Awaited<ReturnType<typeof usedBy>>;
type Diff = Diffs[number]["diff"];

async function resolved<T>(label: string, run: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await run();
  }, label);
  assert.ok(value !== undefined, `${label}: no value`);
  return value as T;
}

function trueFlags(diff: Diff): string[] {
  return Object.entries(diff.flags)
    .filter(([, on]) => on)
    .map(([flag]) => flag);
}

function depsOf(db: TestDatabase): DiffDeps {
  return {
    pool: db.appPool,
    confirmations: createConfirmationReader(db.appPool),
    catalogueFor: async () => editingCatalogue(),
  };
}

async function withWorld(
  run: (db: TestDatabase, a: TenantContext, ids: Record<string, string>) => Promise<void>,
): Promise<void> {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const ids = await resolved("seeds the editing world", () => seedEditingWorld(db, a, CLOCK));
    await run(db, a, ids);
  } finally {
    await db.close();
  }
}

async function used(db: TestDatabase, a: TenantContext, change: DiffChange): Promise<Diffs> {
  return resolved("usedBy", () => usedBy(depsOf(db), a, change));
}

function byFlow(diffs: Diffs, flowId: string): Diff {
  const found = diffs.find((entry) => entry.flowId === flowId);
  assert.ok(found, `${flowId} is listed`);
  return found.diff;
}

async function writtenRows(db: TestDatabase, a: TenantContext): Promise<number> {
  return withTenantTx(db.appPool, a, async (tx) => {
    const rows = await tx.query<{ n: string }>(
      `SELECT (SELECT count(*) FROM ursitoare.llm_flow_confirmation)
            + (SELECT count(*) FROM ursitoare.audit_event WHERE event_type LIKE 'llm.confirm%') AS n`,
    );
    return Number(rows.rows[0]?.n);
  });
}

test("C-c78ba587 D1 the resolvers answer hosts, credentials, residency and behaviour digests", async () => {
  const resolvers = await resolved("factResolvers", async () =>
    factResolvers({
      pins: new Map<string, PinView | null>([
        ["default@production", V1],
        ["careful@production", null],
      ]),
      servers: [
        {
          id: "erp",
          origin: "https://erp.fake.test:8443",
          tools: [{ ref: "erp.lookup_vendor@1" }, { ref: null }],
        },
        { id: "docs", origin: "https://docs.fake.test", tools: [{ ref: "docs.fetch@1" }] },
      ],
      credentials: [
        { id: "cred_1", toolServerId: "erp" },
        { id: "cred_2", toolServerId: null },
      ],
    }),
  );
  assert.deepEqual(resolvers.egressHostsOf("erp.lookup_vendor@1"), ["erp.fake.test:8443"]);
  assert.deepEqual(resolvers.egressHostsOf("docs.fetch@1"), ["docs.fake.test"]);
  assert.deepEqual(resolvers.egressHostsOf("nope@1"), []);
  assert.equal(resolvers.credentialOf("erp.lookup_vendor@1"), "cred_1");
  assert.equal(resolvers.credentialOf("docs.fetch@1"), null);
  assert.equal(resolvers.credentialOf("nope@1"), null);
  const view = { nodeId: "n", kind: "llm.extract", profile: null, modelProfile: null } as const;
  assert.deepEqual(resolvers.residencyOf(view), { provider: "fake_llm", region: "eu" });
  assert.equal(resolvers.residencyOf({ ...view, profile: "careful@production" }), null);
  assert.deepEqual(resolvers.residencyOf({ ...view, modelProfile: "default" }), {
    provider: "fake_llm",
    region: "eu",
  });
  assert.equal(resolvers.residencyOf({ ...view, profile: "x@y" }), null);
  assert.equal(resolvers.behaviourOf(view), B1);
});

test("C-c78ba587 D1 the behaviour digest covers the model and the params only", async () => {
  const digest = async (pin: PinView): Promise<string> =>
    resolved("behaviourDigest", async () => behaviourDigest(pin));
  assert.equal(await digest(V1), B1);
  assert.equal(await digest({ ...V1, params: { temperature: 0.2 } }), B2);
  assert.equal(await digest({ ...V1, model: "fake-haiku-big" }), B3);
  const extra = { ...V1, snapshot: "s", price: { ...P1, inputMicrosPerMtok: 1500000 } } as PinView;
  assert.equal(await digest(extra), B1);
});

test("C-c78ba587 D2 usedBy lists the flows whose non-draft versions use the change", async () => {
  await withWorld(async (db, a) => {
    const ids = async (change: DiffChange): Promise<string[]> =>
      (await used(db, a, change)).map((entry) => entry.flowId);
    assert.deepEqual(await ids(MOVE_1_2), ["rf-1-core", "triage-reads"]);
    assert.deepEqual(await ids(PROFILE_DEFAULT), ["rf-1-core", "triage-reads"]);
    assert.deepEqual(
      await ids({ kind: "profile_version", name: "careful", alias: "production", fromVersion: 1, toVersion: 2 }),
      [],
    );
    assert.deepEqual(await ids(REGION_FAKE), ["rf-1-core", "triage-reads"]);
    assert.deepEqual(
      await ids({ kind: "provider_region", providerId: "us_llm", from: "us", to: "ca" }),
      [],
    );
    assert.deepEqual(
      await ids({ kind: "alias_move", alias: "nope", fromVersion: 1, toVersion: 2 }),
      [],
    );
  });
});

test("C-c78ba587 D3 an alias move to another region widens residency for both flows", async () => {
  await withWorld(async (db, a) => {
    const diffs = await used(db, a, MOVE_1_2);
    assert.equal(diffs.length, 2);
    for (const entry of diffs) {
      const diff = entry.diff;
      assert.deepEqual(trueFlags(diff), ["widens_residency"], entry.flowId);
      assert.deepEqual(diff.details, [{ flag: "widens_residency", items: ["us_llm/us"] }]);
      assert.equal(diff.needsOwnerConfirmation, true);
      assert.equal(diff.widens, true);
      assert.equal(diff.diffHash, D12);
      assert.deepEqual(diff.reconfirmations, []);
    }
  });
});

test("C-c78ba587 D4 a snapshot and a price change nothing and a model change guards the classifier", async () => {
  await withWorld(async (db, a) => {
    const benign = await used(db, a, MOVE_1_4);
    assert.equal(benign.length, 2);
    for (const entry of benign) {
      assert.deepEqual(trueFlags(entry.diff), [], entry.flowId);
      assert.deepEqual(entry.diff.details, []);
      assert.equal(entry.diff.needsOwnerConfirmation, false);
      assert.equal(entry.diff.widens, false);
      assert.equal(entry.diff.diffHash, D14);
    }
    const model = await used(db, a, MOVE_1_5);
    const core = byFlow(model, "rf-1-core");
    assert.deepEqual(trueFlags(core), ["guards_consequential"]);
    assert.deepEqual(core.details, [{ flag: "guards_consequential", items: ["classify"] }]);
    assert.equal(core.needsOwnerConfirmation, true);
    assert.equal(core.widens, false);
    assert.equal(core.diffHash, D15);
    const triage = byFlow(model, "triage-reads");
    assert.deepEqual(trueFlags(triage), []);
    assert.equal(triage.needsOwnerConfirmation, false);
    assert.equal(triage.diffHash, D15);
  });
});

test("C-c78ba587 D5 a profile version with new params guards only the flow whose decide guards a consequence", async () => {
  await withWorld(async (db, a) => {
    const diffs = await used(db, a, PROFILE_DEFAULT);
    const core = byFlow(diffs, "rf-1-core");
    assert.deepEqual(trueFlags(core), ["guards_consequential"]);
    assert.deepEqual(core.details, [{ flag: "guards_consequential", items: ["classify"] }]);
    assert.equal(core.needsOwnerConfirmation, true);
    assert.equal(core.diffHash, DP);
    const triage = byFlow(diffs, "triage-reads");
    assert.deepEqual(trueFlags(triage), []);
    assert.equal(triage.needsOwnerConfirmation, false);
  });
});

test("C-c78ba587 D6 a provider region change widens residency for both flows", async () => {
  await withWorld(async (db, a) => {
    const diffs = await used(db, a, REGION_FAKE);
    assert.equal(diffs.length, 2);
    for (const entry of diffs) {
      assert.deepEqual(trueFlags(entry.diff), ["widens_residency"], entry.flowId);
      assert.deepEqual(entry.diff.details, [{ flag: "widens_residency", items: ["fake_llm/us"] }]);
      assert.equal(entry.diff.diffHash, DR);
    }
  });
});

test("C-c78ba587 D7 a held flow is judged from its held version", async () => {
  await withWorld(async (db, a, ids) => {
    const carol = ids["carol"] ?? "";
    await withTenantTx(db.appPool, a, async (tx) => {
      await holdTx(
        tx,
        a,
        { flowId: "rf-1-core", kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12, by: carol },
        { clock: CLOCK },
      );
      await moveModelAliasTx(tx, a, "haiku-fast", 2, CAROL_ACTOR(carol), { clock: CLOCK });
    });
    const diffs = await used(db, a, MOVE_2_3);
    const core = byFlow(diffs, "rf-1-core");
    assert.deepEqual(trueFlags(core), ["widens_residency"]);
    assert.deepEqual(core.details, [{ flag: "widens_residency", items: ["us_llm/us"] }]);
    assert.deepEqual(trueFlags(byFlow(diffs, "triage-reads")), []);
    const unused = await resolved("diffForFlow", () => diffForFlow(depsOf(db), a, "pay-once", MOVE_2_3));
    assert.deepEqual(trueFlags(unused), []);
    assert.deepEqual(unused.details, []);
    assert.equal(unused.needsOwnerConfirmation, false);
    assert.equal(unused.diffHash, D23);
  });
});

test("C-c78ba587 D8 a failing catalogue or reader rejects with its own error and writes nothing", async () => {
  await withWorld(async (db, a) => {
    const down = new Error("catalogue down");
    await assert.rejects(
      usedBy({ ...depsOf(db), catalogueFor: () => Promise.reject(down) }, a, MOVE_1_2),
      (error: unknown) => error === down,
    );
    const readerDown = new Error("reader down");
    const failing: ConfirmationReader = {
      modelVersion: () => Promise.reject(readerDown),
      profileVersion: () => Promise.reject(readerDown),
    };
    await assert.rejects(
      usedBy({ ...depsOf(db), confirmations: failing }, a, MOVE_1_2),
      (error: unknown) => error === readerDown,
    );
    assert.equal(await writtenRows(db, a), 0);
    // the same call with working dependencies answers, so the rejections above are not a stub's
    assert.equal((await used(db, a, MOVE_1_2)).length, 2);
  });
});

test("C-c78ba587 D9 each version is diffed on its own so an older one cannot hide a widening", async () => {
  await withWorld(async (db, a, ids) => {
    const carol = CAROL_ACTOR(ids["carol"] ?? "");
    const inputs = {
      type: "object",
      properties: { invoice_id: { type: "string" } },
      required: ["invoice_id"],
    };
    const schema = {
      type: "object",
      properties: { vendor_name: { type: "string" } },
      required: ["vendor_name"],
    };
    const read = (profile: Record<string, string>): Record<string, unknown> => ({
      kind: "llm.extract",
      ...profile,
      input: { text: "${{ inputs.invoice_id }}" },
      instructions: "Extract the vendor name.",
      output_schema: schema,
      next: "done",
    });
    const document = (version: string, profile: Record<string, string>): string =>
      JSON.stringify({
        ursitoare: "0.1",
        flow: "split-residency",
        version,
        inputs,
        start: "read",
        nodes: { read: read(profile), done: { kind: "end", status: "completed" } },
      });
    await withTenantTx(db.appPool, a, async (tx) => {
      await createModelAliasTx(
        tx,
        a,
        "west-model",
        { providerId: "us_llm", model: "fake-west", snapshot: "us-west-2026-12-01", price: P1 },
        carol,
        { clock: CLOCK },
      );
      await createProfileVersionTx(tx, a, "careful", { modelAlias: "west-model" }, carol, { clock: CLOCK });
      await moveProfileAliasTx(tx, a, "careful", "production", 3, carol, { clock: CLOCK });
      const user = await upsertUserFromClaims(
        tx,
        a,
        { issuer: "https://seed.test", subject: "split-seed", name: "split-seed" },
        { clock: CLOCK },
      );
      const actor = { kind: "user", userId: user.userId } as const;
      await createFlow(tx, a, { name: "split-residency", ownerTeam: "finance" }, actor, { clock: CLOCK });
      for (const text of [
        document("1.0.0", { profile: "careful@production" }),
        document("2.0.0", {}),
      ]) {
        const saved = await saveFlowVersion(
          tx,
          a,
          { flowId: "split-residency", format: "json", text },
          actor,
          { clock: CLOCK },
        );
        await validateVersion(
          tx,
          a,
          { flowId: "split-residency", hash: saved.version.hash, catalogue: editingCatalogue() },
          actor,
          { clock: CLOCK },
        );
      }
    });
    const diffs = await used(db, a, MOVE_1_2);
    const split = byFlow(diffs, "split-residency");
    assert.deepEqual(trueFlags(split), ["widens_residency"]);
    assert.deepEqual(split.details, [{ flag: "widens_residency", items: ["us_llm/us"] }]);
    assert.equal(split.needsOwnerConfirmation, true);
    assert.equal(split.diffHash, D12);
    for (const flowId of ["rf-1-core", "triage-reads"]) {
      assert.deepEqual(trueFlags(byFlow(diffs, flowId)), ["widens_residency"], flowId);
    }
  });
});
