import assert from "node:assert/strict";
import { test } from "node:test";

import type { Clock } from "../core/index.ts";
import { fixedClock } from "../core/index.ts";
import { upsertUserFromClaims } from "../identity/index.ts";
import { createFlow } from "../registry/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { seedMockRunFlows } from "../../test/support/mock-run-seed.ts";
import {
  confirmTx,
  createConfirmationReader,
  headVersionTx,
  heldRowsTx,
  holdTx,
  listHeld,
  releaseTx,
} from "./confirm.ts";
import type { ConfirmKind } from "./confirm.ts";
import {
  addModelAliasVersionTx,
  createModelAliasTx,
  moveModelAliasTx,
} from "./model-store.ts";
import type { ModelAliasInput } from "./model-store.ts";
import type { Price } from "./price.ts";
import { createProfileVersionTx, moveProfileAliasTx } from "./profile-store.ts";
import { ProfileError } from "./profiles.ts";
import { registerLlmProviderTx } from "./providers.ts";
import type { LlmProviderInput } from "./providers.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const D12 = "adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997";
const DP = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";

const CAROL = { kind: "user", id: "u_carol" } as const;
const ALICE = { kind: "user", id: "u_alice" } as const;

const P1: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };

const FAKE_LLM: LlmProviderInput = {
  id: "fake_llm",
  kind: "anthropic",
  origin: "https://llm.fake.test",
  region: "eu",
};

const US_LLM: LlmProviderInput = {
  id: "us_llm",
  kind: "openai_chat",
  origin: "https://us-llm.fake.test",
  region: "us",
};

const V1: ModelAliasInput = {
  providerId: "fake_llm",
  model: "fake-haiku",
  snapshot: "fake-haiku-2026-12-01",
  price: P1,
};

const V2: ModelAliasInput = {
  providerId: "us_llm",
  model: "fake-haiku",
  snapshot: "us-haiku-2026-12-02",
  price: P1,
};

interface EventRow {
  type: string;
  actor: unknown;
  target: unknown;
  payload: unknown;
}

async function resolved<T>(label: string, run: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await run();
  }, label);
  assert.ok(value !== undefined, `${label}: no value`);
  return value as T;
}

function created<T>(label: string, run: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = run();
  }, label);
  assert.ok(value !== undefined, `${label}: no value`);
  return value as T;
}

async function seedWorld(db: TestDatabase, ctx: TenantContext): Promise<void> {
  await seedMockRunFlows(db, ctx, CLOCK);
  await withTenantTx(db.appPool, ctx, async (tx) => {
    const user = await upsertUserFromClaims(
      tx,
      ctx,
      { issuer: "https://seed.test", subject: "triage-seed", name: "triage-seed" },
      { clock: CLOCK },
    );
    await createFlow(
      tx,
      ctx,
      { name: "triage-reads", ownerTeam: "finance" },
      { kind: "user", userId: user.userId },
      { clock: CLOCK },
    );
    await registerLlmProviderTx(tx, ctx, FAKE_LLM, CAROL, { clock: CLOCK });
    await registerLlmProviderTx(tx, ctx, US_LLM, CAROL, { clock: CLOCK });
    await createModelAliasTx(tx, ctx, "haiku-fast", V1, CAROL, { clock: CLOCK });
    await addModelAliasVersionTx(tx, ctx, "haiku-fast", V2, CAROL, { clock: CLOCK });
    await moveModelAliasTx(tx, ctx, "haiku-fast", 2, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, ctx, "default", { modelAlias: "haiku-fast" }, CAROL, {
      clock: CLOCK,
    });
    await moveProfileAliasTx(tx, ctx, "default", "production", 1, CAROL, { clock: CLOCK });
  });
}

function hold(
  db: TestDatabase,
  ctx: TenantContext,
  row: {
    flowId: string;
    kind: ConfirmKind;
    ref: string;
    version: number;
    diffHash: string;
    by: string;
  },
): Promise<boolean> {
  return withTenantTx(db.appPool, ctx, (tx) => holdTx(tx, ctx, row, { clock: CLOCK }));
}

function confirm(
  db: TestDatabase,
  ctx: TenantContext,
  row: { flowId: string; kind: ConfirmKind; ref: string; diffHash: string; by: typeof ALICE },
): Promise<{ from: number; to: number } | null> {
  return withTenantTx(db.appPool, ctx, (tx) => confirmTx(tx, ctx, row, { clock: CLOCK }));
}

function release(
  db: TestDatabase,
  ctx: TenantContext,
  flowId: string,
  kind: ConfirmKind,
  ref: string,
  version: number,
): Promise<boolean> {
  return withTenantTx(db.appPool, ctx, (tx) => releaseTx(tx, ctx, flowId, kind, ref, version));
}

function head(
  db: TestDatabase,
  ctx: TenantContext,
  kind: ConfirmKind,
  ref: string,
): Promise<number | null> {
  return withTenantTx(db.appPool, ctx, (tx) => headVersionTx(tx, ctx, kind, ref));
}

function heldVersions(
  db: TestDatabase,
  ctx: TenantContext,
  kind: ConfirmKind,
  ref: string,
): Promise<ReadonlyMap<string, number>> {
  return withTenantTx(db.appPool, ctx, (tx) => heldRowsTx(tx, ctx, kind, ref));
}

async function confirmationEvents(db: TestDatabase, ctx: TenantContext): Promise<EventRow[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<EventRow>(
      `SELECT event_type AS type, actor, target, payload
         FROM ursitoare.audit_event
        WHERE event_type IN ('llm.confirmation_held', 'llm.confirmed', 'llm.confirmation_released')
        ORDER BY seq`,
    );
    return rows;
  });
}

function isInvalid(field: string): (error: unknown) => boolean {
  return (error: unknown): boolean =>
    error instanceof ProfileError &&
    error.code === "PROFILE_INVALID" &&
    error.details.field === field &&
    error.details.reason === "bad_value";
}

test("C-1a4b16ac A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await seedWorld(db, a);

    // C1
    assert.equal(
      await resolved("C1 first hold", () =>
        hold(db, a, {
          flowId: "rf-1-core",
          kind: "model_alias",
          ref: "haiku-fast",
          version: 1,
          diffHash: D12,
          by: "u_carol",
        }),
      ),
      true,
      "C1 the first hold inserts a row",
    );
    assert.equal(
      await resolved("C1 second hold", () =>
        hold(db, a, {
          flowId: "rf-1-core",
          kind: "model_alias",
          ref: "haiku-fast",
          version: 2,
          diffHash: D12,
          by: "u_carol",
        }),
      ),
      false,
      "C1 the second hold keeps the first row",
    );
    assert.deepEqual(await listHeldRows(db, a), [
      {
        flow_id: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        held_version: 1,
        diff_hash: D12,
        held_by: "u_carol",
        held_at: U0,
      },
    ]);
    assert.deepEqual(await confirmationEvents(db, a), [
      {
        type: "llm.confirmation_held",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "flow", id: "rf-1-core" },
        payload: { kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12 },
      },
    ]);

    // C2
    const reader = created("C2 creates the reader", () => createConfirmationReader(db.appPool));
    assert.equal(
      await resolved("C2 held model version", () =>
        reader.modelVersion(a, "rf-1-core", "haiku-fast"),
      ),
      1,
    );
    assert.equal(
      await resolved("C2 head model version", () =>
        reader.modelVersion(a, "triage-reads", "haiku-fast"),
      ),
      2,
    );
    assert.equal(
      await resolved("C2 profile ref without an alias", () =>
        reader.profileVersion(a, "rf-1-core", "haiku-fast"),
      ),
      null,
    );
    assert.equal(
      await resolved("C2 model version in another tenant", () =>
        reader.modelVersion(b, "rf-1-core", "haiku-fast"),
      ),
      null,
    );

    // C3
    assert.equal(
      await resolved("C3 holds triage-reads", () =>
        hold(db, a, {
          flowId: "triage-reads",
          kind: "model_alias",
          ref: "haiku-fast",
          version: 1,
          diffHash: D12,
          by: "u_carol",
        }),
      ),
      true,
    );
    assert.equal(
      await resolved("C3 holds the profile", () =>
        hold(db, a, {
          flowId: "rf-1-core",
          kind: "profile",
          ref: "default@production",
          version: 1,
          diffHash: DP,
          by: "u_carol",
        }),
      ),
      true,
    );
    assert.equal(
      await resolved("C3 reads the held profile version", () =>
        reader.profileVersion(a, "rf-1-core", "default@production"),
      ),
      1,
    );
    assert.deepEqual(
      [...(await resolved("C3 lists the held model rows", () =>
        heldVersions(db, a, "model_alias", "haiku-fast"),
      ))].sort(),
      [
        ["rf-1-core", 1],
        ["triage-reads", 1],
      ],
    );

    // C4
    assert.deepEqual(
      await resolved("C4 confirms the held move", () =>
        confirm(db, a, {
          flowId: "rf-1-core",
          kind: "model_alias",
          ref: "haiku-fast",
          diffHash: D12,
          by: ALICE,
        }),
      ),
      { from: 1, to: 2 },
    );
    assert.equal(
      await resolved("C4 confirms twice", () =>
        confirm(db, a, {
          flowId: "rf-1-core",
          kind: "model_alias",
          ref: "haiku-fast",
          diffHash: D12,
          by: ALICE,
        }),
      ),
      null,
      "C4 a second confirmation has no row",
    );

    // C5
    assert.equal(
      await resolved("C5 releases a different version", () =>
        release(db, a, "triage-reads", "model_alias", "haiku-fast", 2),
      ),
      false,
      "C5 a release of another version changes nothing",
    );
    assert.equal(
      await resolved("C5 releases the held version", () =>
        release(db, a, "triage-reads", "model_alias", "haiku-fast", 1),
      ),
      true,
    );
    assert.deepEqual(
      (await listHeldRows(db, a)).map((row) => [row.flow_id, row.kind, row.ref]),
      [["rf-1-core", "profile", "default@production"]],
      "C5 removes the released row and leaves the profile row",
    );

    // C6
    assert.equal(
      await resolved("C6 model alias head", () => head(db, a, "model_alias", "haiku-fast")),
      2,
    );
    assert.equal(
      await resolved("C6 profile alias head", () =>
        head(db, a, "profile", "default@production"),
      ),
      1,
    );
    assert.equal(
      await resolved("C6 profile without an alias", () => head(db, a, "profile", "default")),
      null,
    );
    assert.equal(
      await resolved("C6 unknown profile alias", () =>
        head(db, a, "profile", "nope@production"),
      ),
      null,
    );
    assert.equal(
      await resolved("C6 unknown model alias", () => head(db, a, "model_alias", "nope")),
      null,
    );

    // C7
    assert.deepEqual(
      await resolved("C7 lists the held rows of the flow", () => listHeld(db.appPool, a, "rf-1-core")),
      [
        {
          flowId: "rf-1-core",
          kind: "profile",
          ref: "default@production",
          heldVersion: 1,
          diffHash: DP,
          heldBy: "u_carol",
          heldAt: U0,
        },
      ],
    );
    assert.deepEqual(
      await resolved("C7 lists another tenant", () => listHeld(db.appPool, b, "rf-1-core")),
      [],
    );

    // C8
    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await holdTx(
          tx,
          a,
          {
            flowId: "triage-reads",
            kind: "profile",
            ref: "x@y",
            version: 1,
            diffHash: DP,
            by: "u_carol",
          },
          { clock: CLOCK },
        );
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.equal(
      (await listHeldRows(db, a)).some((row) => row.ref === "x@y"),
      false,
      "C8 the rolled-back hold leaves no row",
    );
    assert.equal(
      (await confirmationEvents(db, a)).length,
      5,
      "C8 the rolled-back hold leaves no event",
    );

    // C9
    await assert.rejects(
      hold(db, a, {
        flowId: "rf-1-core",
        kind: "alias" as ConfirmKind,
        ref: "haiku-fast",
        version: 1,
        diffHash: D12,
        by: "u_carol",
      }),
      isInvalid("kind"),
    );
    await assert.rejects(
      hold(db, a, {
        flowId: "rf-1-core",
        kind: "model_alias",
        ref: "",
        version: 1,
        diffHash: D12,
        by: "u_carol",
      }),
      isInvalid("ref"),
    );
    await assert.rejects(
      hold(db, a, {
        flowId: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        version: 0,
        diffHash: D12,
        by: "u_carol",
      }),
      isInvalid("version"),
    );
    await assert.rejects(
      hold(db, a, {
        flowId: "rf-1-core",
        kind: "model_alias",
        ref: "haiku-fast",
        version: 1.5,
        diffHash: D12,
        by: "u_carol",
      }),
      isInvalid("version"),
    );
    await assert.rejects(
      hold(db, a, {
        flowId: "nope",
        kind: "model_alias",
        ref: "haiku-fast",
        version: 1,
        diffHash: D12,
        by: "u_carol",
      }),
      { code: "23503" },
    );
    assert.equal(
      (await confirmationEvents(db, a)).length,
      5,
      "C9 the refused holds append no event",
    );

    // C10
    assert.equal(
      await resolved("C10 holds the old head", () =>
        hold(db, a, {
          flowId: "rf-1-core",
          kind: "model_alias",
          ref: "haiku-fast",
          version: 1,
          diffHash: D12,
          by: "u_carol",
        }),
      ),
      true,
    );
    assert.equal(
      await resolved("C10 reads the held version", () =>
        reader.modelVersion(a, "rf-1-core", "haiku-fast"),
      ),
      1,
    );
    let released = false;
    await assert.doesNotReject(async () => {
      await withTenantTx(db.appPool, a, async (tx) => {
        await moveModelAliasTx(tx, a, "haiku-fast", 1, CAROL, { clock: CLOCK });
        released = await releaseTx(tx, a, "rf-1-core", "model_alias", "haiku-fast", 1);
      });
    }, "C10 moves to the held version and releases it");
    assert.equal(released, true, "C10 the release removes the row");
    assert.equal(
      (await listHeldRows(db, a)).some(
        (row) => row.flow_id === "rf-1-core" && row.kind === "model_alias",
      ),
      false,
      "C10 the release leaves no model alias row",
    );
    assert.equal(
      await resolved("C10 reads the head after the release", () =>
        reader.modelVersion(a, "rf-1-core", "haiku-fast"),
      ),
      1,
      "C10 the reader answers the head after the release",
    );

    const heldByCarol = {
      type: "llm.confirmation_held",
      actor: { kind: "user", id: "u_carol" },
      target: { kind: "flow", id: "rf-1-core" },
      payload: { kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12 },
    } as const;
    assert.deepEqual(await confirmationEvents(db, a), [
      heldByCarol,
      {
        type: "llm.confirmation_held",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "flow", id: "triage-reads" },
        payload: { kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12 },
      },
      {
        type: "llm.confirmation_held",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "flow", id: "rf-1-core" },
        payload: { kind: "profile", ref: "default@production", version: 1, diffHash: DP },
      },
      {
        type: "llm.confirmed",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "flow", id: "rf-1-core" },
        payload: { kind: "model_alias", ref: "haiku-fast", from: 1, to: 2, diffHash: D12 },
      },
      {
        type: "llm.confirmation_released",
        actor: { kind: "system", id: "profile-editing" },
        target: { kind: "flow", id: "triage-reads" },
        payload: { kind: "model_alias", ref: "haiku-fast", version: 1 },
      },
      heldByCarol,
      {
        type: "llm.confirmation_released",
        actor: { kind: "system", id: "profile-editing" },
        target: { kind: "flow", id: "rf-1-core" },
        payload: { kind: "model_alias", ref: "haiku-fast", version: 1 },
      },
    ]);
  } finally {
    await db.close();
  }
});

async function listHeldRows(
  db: TestDatabase,
  ctx: TenantContext,
): Promise<
  {
    flow_id: string;
    kind: string;
    ref: string;
    held_version: number;
    diff_hash: string | null;
    held_by: string;
    held_at: string;
  }[]
> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<{
      flow_id: string;
      kind: string;
      ref: string;
      held_version: number;
      diff_hash: string | null;
      held_by: string;
      held_at: string;
    }>(
      `SELECT flow_id, kind, ref, held_version, diff_hash, held_by,
              to_char(held_at, 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS held_at
         FROM ursitoare.llm_flow_confirmation
        ORDER BY flow_id, kind, ref`,
    );
    return rows;
  });
}
