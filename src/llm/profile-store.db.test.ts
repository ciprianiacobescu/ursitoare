import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmProviderTx } from "./providers.ts";
import type { LlmProviderInput } from "./providers.ts";
import { createModelAliasTx } from "./model-store.ts";
import type { ModelAliasInput } from "./model-store.ts";
import {
  createProfileVersionTx,
  getProfile,
  listProfiles,
  moveProfileAliasTx,
} from "./profile-store.ts";
import type { ProfileVersionInput } from "./profile-store.ts";
import type { Price } from "./price.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

interface ProfileEventRow {
  type: string;
  actor: unknown;
  target: unknown;
  payload: unknown;
}

type Outcome<T> = { ok: true; value: T } | { ok: false; error: unknown };

type Refusal = { name: unknown; code: unknown; details: unknown };

const CLOCK = fixedClock("2026-12-01T10:00:00Z");
const U0 = "2026-12-01T10:00:00.000000Z";

const CAROL: Actor = { kind: "user", id: "u_carol" };
const ALICE: Actor = { kind: "user", id: "u_alice" };

const P1: Price = { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" };

const IN1: ModelAliasInput = {
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  price: P1,
};

const CLAUDE: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "eu",
};

function bad(field: string): Record<string, string> {
  return { field, reason: "bad_value" };
}

async function settle<T>(promise: Promise<T>): Promise<Outcome<T>> {
  return promise.then(
    (value): Outcome<T> => ({ ok: true, value }),
    (error: unknown): Outcome<T> => ({ ok: false, error }),
  );
}

function expectValue<T>(outcome: Outcome<T>, label: string): T {
  if (!outcome.ok) {
    assert.fail(
      `${label}: ${outcome.error instanceof Error ? outcome.error.message : String(outcome.error)}`,
    );
  }
  return outcome.value;
}

async function readRefusal(run: () => Promise<unknown>): Promise<Refusal> {
  try {
    await run();
  } catch (error) {
    const e = error as { name?: unknown; code?: unknown; details?: unknown };
    return { name: e.name, code: e.code, details: e.details };
  }
  return { name: "no_error", code: "no_error", details: null };
}

async function registerProvider(
  db: TestDatabase,
  ctx: TenantContext,
  input: LlmProviderInput,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, (tx) =>
    registerLlmProviderTx(tx, ctx, input, CAROL, { clock: CLOCK }),
  );
}

function createAlias(db: TestDatabase, ctx: TenantContext): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    createModelAliasTx(tx, ctx, "haiku-fast", IN1, CAROL, { clock: CLOCK }),
  );
}

async function fixture(db: TestDatabase, ctx: TenantContext): Promise<void> {
  await registerProvider(db, ctx, CLAUDE);
  await createAlias(db, ctx);
}

function createVersion(
  db: TestDatabase,
  ctx: TenantContext,
  name: string,
  input: ProfileVersionInput,
  actor: Actor,
): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    createProfileVersionTx(tx, ctx, name, input, actor, { clock: CLOCK }),
  );
}

function moveAlias(
  db: TestDatabase,
  ctx: TenantContext,
  name: string,
  alias: string,
  version: number,
  actor: Actor,
): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    moveProfileAliasTx(tx, ctx, name, alias, version, actor, { clock: CLOCK }),
  );
}

function readProfile(db: TestDatabase, ctx: TenantContext, name: string): Promise<unknown> {
  return getProfile(db.appPool, ctx, name);
}

function readProfiles(db: TestDatabase, ctx: TenantContext): Promise<unknown> {
  return listProfiles(db.appPool, ctx);
}

async function profileEvents(db: TestDatabase, ctx: TenantContext): Promise<ProfileEventRow[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<ProfileEventRow>(
      `SELECT event_type AS type, actor, target, payload
         FROM ursitoare.audit_event
        WHERE event_type LIKE 'llm.profile%'
        ORDER BY seq`,
    );
    return rows;
  });
}

test("C-4b907d0f profile versions and aliases are written read and audited", async () => {
  assert.equal(typeof createProfileVersionTx, "function");
  assert.equal(typeof moveProfileAliasTx, "function");
  assert.equal(typeof getProfile, "function");
  assert.equal(typeof listProfiles, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await fixture(db, a);
    await fixture(db, b);

    // P1
    assert.deepEqual(
      expectValue(
        await settle(
          createVersion(
            db,
            a,
            "invoice-extract",
            {
              modelAlias: "haiku-fast",
              params: { temperature: 0.2, max_tokens: 512 },
              schemaRetries: 3,
              onJournalMismatch: "live",
              notes: "first",
            },
            CAROL,
          ),
        ),
        "P1 creates invoice-extract version 1",
      ),
      {
        version: 1,
        modelAlias: "haiku-fast",
        params: { temperature: 0.2, max_tokens: 512 },
        schemaRetries: 3,
        onJournalMismatch: "live",
        notes: "first",
        createdBy: "u_carol",
        createdAt: U0,
      },
    );

    // P2
    assert.deepEqual(
      expectValue(
        await settle(createVersion(db, a, "default", { modelAlias: "haiku-fast" }, CAROL)),
        "P2 creates default version 1 with defaults",
      ),
      {
        version: 1,
        modelAlias: "haiku-fast",
        params: {},
        schemaRetries: 2,
        onJournalMismatch: "fail",
        notes: null,
        createdBy: "u_carol",
        createdAt: U0,
      },
    );

    // P3
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "default", "production", 1, CAROL)),
        "P3 binds production for the first time",
      ),
      { name: "default", alias: "production", from: null, to: 1 },
    );
    const p3 = expectValue(
      await settle(readProfile(db, a, "default")),
      "P3 reads the first binding",
    ) as { aliases: readonly { alias: string; version: number }[] };
    assert.deepEqual(
      p3.aliases.map((alias) => [alias.alias, alias.version]),
      [["production", 1]],
      "P3 stores the alias row at once",
    );

    // P4
    const p4 = expectValue(
      await settle(
        createVersion(db, a, "default", { modelAlias: "haiku-fast", notes: "second" }, ALICE),
      ),
      "P4 creates default version 2",
    ) as { version: number };
    assert.equal(p4.version, 2);
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "default", "production", 2, ALICE)),
        "P4 moves production",
      ),
      { name: "default", alias: "production", from: 1, to: 2 },
    );
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "default", "candidate", 2, ALICE)),
        "P4 first binds candidate",
      ),
      { name: "default", alias: "candidate", from: null, to: 2 },
    );
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "default", "candidate", 2, CAROL)),
        "P4 moves candidate to its current version",
      ),
      { name: "default", alias: "candidate", from: 2, to: 2 },
    );

    // P5
    const expectedEvents: ProfileEventRow[] = [
      {
        type: "llm.profile_version_created",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "node_profile", id: "invoice-extract" },
        payload: { name: "invoice-extract", version: 1, modelAlias: "haiku-fast" },
      },
      {
        type: "llm.profile_version_created",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "node_profile", id: "default" },
        payload: { name: "default", version: 1, modelAlias: "haiku-fast" },
      },
      {
        type: "llm.profile_alias_moved",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "node_profile", id: "default" },
        payload: { name: "default", alias: "production", from: null, to: 1 },
      },
      {
        type: "llm.profile_version_created",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "node_profile", id: "default" },
        payload: { name: "default", version: 2, modelAlias: "haiku-fast" },
      },
      {
        type: "llm.profile_alias_moved",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "node_profile", id: "default" },
        payload: { name: "default", alias: "production", from: 1, to: 2 },
      },
      {
        type: "llm.profile_alias_moved",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "node_profile", id: "default" },
        payload: { name: "default", alias: "candidate", from: null, to: 2 },
      },
    ];
    assert.deepEqual(await profileEvents(db, a), expectedEvents);
    for (const event of await profileEvents(db, a)) {
      assert.equal(
        Object.hasOwn(event.payload as Record<string, unknown>, "params"),
        false,
        "P5 holds no params key",
      );
    }

    // P6
    const p6 = expectValue(
      await settle(readProfile(db, a, "default")),
      "P6 reads the default profile",
    ) as {
      versions: readonly { version: number; notes: string | null }[];
      aliases: readonly { alias: string; version: number; updatedBy: string }[];
    };
    assert.deepEqual(
      p6.versions.map((version) => [version.version, version.notes]),
      [
        [1, null],
        [2, "second"],
      ],
    );
    assert.deepEqual(
      p6.aliases.map((alias) => [alias.alias, alias.version, alias.updatedBy]),
      [
        ["candidate", 2, "u_alice"],
        ["production", 2, "u_alice"],
      ],
    );
    assert.deepEqual(
      (expectValue(await settle(readProfiles(db, a)), "P6 lists tenant A") as { name: string }[]).map(
        (profile) => profile.name,
      ),
      ["default", "invoice-extract"],
    );
    assert.deepEqual(expectValue(await settle(readProfiles(db, b)), "P6 lists tenant B"), []);
    assert.equal(
      expectValue(await settle(readProfile(db, b, "default")), "P6 reads another tenant"),
      null,
    );

    // P7
    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await moveProfileAliasTx(tx, a, "invoice-extract", "production", 1, CAROL, {
          clock: CLOCK,
        });
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    const p7 = expectValue(
      await settle(readProfile(db, a, "invoice-extract")),
      "P7 reads the rolled-back profile",
    ) as { aliases: readonly unknown[] };
    assert.equal(p7.aliases.length, 0, "P7 leaves no alias behind");
    assert.equal((await profileEvents(db, a)).length, 6, "P7 keeps exactly six events");
  } finally {
    await db.close();
  }
});

test("C-4b907d0f profile refusals carry their code and details and write nothing", async () => {
  assert.equal(typeof createProfileVersionTx, "function");
  assert.equal(typeof moveProfileAliasTx, "function");
  assert.equal(typeof listProfiles, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await fixture(db, a);
    await fixture(db, b);
    expectValue(
      await settle(createVersion(db, a, "default", { modelAlias: "haiku-fast" }, CAROL)),
      "the setup creates default version 1",
    );

    const rows: Array<[string, () => Promise<unknown>, string, Record<string, string>]> = [
      ["Q1 bad name", () => createVersion(db, a, "Bad", { modelAlias: "haiku-fast" }, CAROL), "PROFILE_INVALID", bad("name")],
      [
        "Q1 bad modelAlias",
        () => createVersion(db, a, "x1", { modelAlias: "Bad" }, CAROL),
        "PROFILE_INVALID",
        bad("modelAlias"),
      ],
      [
        "Q2 unknown model alias",
        () => createVersion(db, a, "x1", { modelAlias: "nope" }, CAROL),
        "MODEL_ALIAS_UNKNOWN",
        { modelAlias: "nope" },
      ],
      [
        "Q2 unknown model alias in B",
        () => createVersion(db, b, "x1", { modelAlias: "other" }, CAROL),
        "MODEL_ALIAS_UNKNOWN",
        { modelAlias: "other" },
      ],
      [
        "Q3 temperature out of range",
        () => createVersion(db, a, "x1", { modelAlias: "haiku-fast", params: { temperature: 3 } }, CAROL),
        "PROFILE_INVALID",
        bad("params"),
      ],
      [
        "Q3 unknown params key",
        () => createVersion(db, a, "x1", { modelAlias: "haiku-fast", params: { top_p: 1 } as never }, CAROL),
        "PROFILE_INVALID",
        bad("params"),
      ],
      [
        "Q3 schemaRetries out of range",
        () => createVersion(db, a, "x1", { modelAlias: "haiku-fast", schemaRetries: 6 }, CAROL),
        "PROFILE_INVALID",
        bad("schemaRetries"),
      ],
      [
        "Q3 bad onJournalMismatch",
        () =>
          createVersion(
            db,
            a,
            "x1",
            { modelAlias: "haiku-fast", onJournalMismatch: "maybe" as never },
            CAROL,
          ),
        "PROFILE_INVALID",
        bad("onJournalMismatch"),
      ],
      [
        "Q3 notes with NUL",
        () => createVersion(db, a, "x1", { modelAlias: "haiku-fast", notes: "a\u0000b" }, CAROL),
        "PROFILE_INVALID",
        bad("notes"),
      ],
      [
        "Q4 unknown version on move",
        () => moveAlias(db, a, "default", "production", 9, CAROL),
        "PROFILE_UNKNOWN",
        { ref: "default@production", reason: "version" },
      ],
      [
        "Q4 unknown profile on move",
        () => moveAlias(db, a, "nope", "production", 1, CAROL),
        "PROFILE_UNKNOWN",
        { ref: "nope@production", reason: "version" },
      ],
      [
        "Q4 bad alias on move",
        () => moveAlias(db, a, "default", "Prod", 1, CAROL),
        "PROFILE_INVALID",
        bad("alias"),
      ],
      [
        "Q4 bad version on move",
        () => moveAlias(db, a, "default", "production", 0, CAROL),
        "PROFILE_INVALID",
        bad("version"),
      ],
    ];

    for (const [label, run, code, details] of rows) {
      assert.deepEqual(await readRefusal(run), { name: "ProfileError", code, details }, label);
    }

    const profiles = expectValue(
      await settle(readProfiles(db, a)),
      "the refusals left the one profile",
    ) as {
      name: string;
      versions: readonly unknown[];
      aliases: readonly unknown[];
    }[];
    assert.equal(profiles.length, 1);
    assert.equal(profiles[0]?.name, "default");
    assert.equal(profiles[0]?.versions.length, 1, "the profile still holds one version");
    assert.equal(profiles[0]?.aliases.length, 0, "the profile holds no alias");
    assert.equal((await profileEvents(db, a)).length, 1, "the refusals write no event");
  } finally {
    await db.close();
  }
});

test("C-4b907d0f concurrent profile versions are numbered apart under the advisory lock", async () => {
  assert.equal(typeof createProfileVersionTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await fixture(db, a);
    expectValue(
      await settle(createVersion(db, a, "default", { modelAlias: "haiku-fast" }, CAROL)),
      "C2 setup creates default version 1",
    );

    const outcomes = await Promise.all([
      settle(createVersion(db, a, "default", { modelAlias: "haiku-fast", notes: "one" }, CAROL)),
      settle(createVersion(db, a, "default", { modelAlias: "haiku-fast", notes: "two" }, ALICE)),
    ]);
    const first = expectValue(outcomes[0], "C2 first concurrent create") as { version: number };
    const second = expectValue(outcomes[1], "C2 second concurrent create") as { version: number };
    assert.deepEqual([first.version, second.version].sort((left, right) => left - right), [2, 3]);
    assert.equal((await profileEvents(db, a)).length, 3, "the two versions add two events");
  } finally {
    await db.close();
  }
});
