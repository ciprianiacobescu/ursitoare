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
import {
  addModelAliasVersionTx,
  createModelAliasTx,
  getModelAlias,
  listModelAliases,
  moveModelAliasTx,
} from "./model-store.ts";
import type { ModelAliasInput } from "./model-store.ts";
import type { Price } from "./price.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };

interface ModelEventRow {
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
  retireOn: "2027-03-01",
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

function createAlias(
  db: TestDatabase,
  ctx: TenantContext,
  alias: string,
  input: ModelAliasInput,
  actor: Actor,
): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    createModelAliasTx(tx, ctx, alias, input, actor, { clock: CLOCK }),
  );
}

function addAliasVersion(
  db: TestDatabase,
  ctx: TenantContext,
  alias: string,
  input: ModelAliasInput,
  actor: Actor,
): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    addModelAliasVersionTx(tx, ctx, alias, input, actor, { clock: CLOCK }),
  );
}

function moveAlias(
  db: TestDatabase,
  ctx: TenantContext,
  alias: string,
  version: number,
  actor: Actor,
): Promise<unknown> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    moveModelAliasTx(tx, ctx, alias, version, actor, { clock: CLOCK }),
  );
}

function readAlias(db: TestDatabase, ctx: TenantContext, alias: string): Promise<unknown> {
  return getModelAlias(db.appPool, ctx, alias);
}

function readAliases(db: TestDatabase, ctx: TenantContext): Promise<unknown> {
  return listModelAliases(db.appPool, ctx);
}

async function modelEvents(db: TestDatabase, ctx: TenantContext): Promise<ModelEventRow[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<ModelEventRow>(
      `SELECT event_type AS type, actor, target, payload
         FROM ursitoare.audit_event
        WHERE event_type LIKE 'llm.model_alias%'
        ORDER BY seq`,
    );
    return rows;
  });
}

test("C-3a10a509 a model alias is created versioned moved read and audited", async () => {
  assert.equal(typeof createModelAliasTx, "function");
  assert.equal(typeof addModelAliasVersionTx, "function");
  assert.equal(typeof moveModelAliasTx, "function");
  assert.equal(typeof getModelAlias, "function");
  assert.equal(typeof listModelAliases, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await registerProvider(db, a, CLAUDE);
    await registerProvider(db, a, GPT);
    await registerProvider(db, b, CLAUDE);

    // S1
    const s1 = expectValue(
      await settle(createAlias(db, a, "haiku-fast", IN1, CAROL)),
      "S1 creates version 1",
    );
    assert.deepEqual(s1, {
      alias: "haiku-fast",
      currentVersion: 1,
      updatedBy: "u_carol",
      updatedAt: U0,
      versions: [
        {
          version: 1,
          providerId: "claude",
          region: "eu",
          model: "claude-haiku",
          snapshot: "haiku-2026-12-01",
          price: P1,
          retireOn: null,
          createdBy: "u_carol",
          createdAt: U0,
        },
      ],
    });

    // S2
    const s2 = expectValue(
      await settle(addAliasVersion(db, a, "haiku-fast", IN2, ALICE)),
      "S2 adds version 2",
    );
    assert.deepEqual(s2, {
      version: 2,
      providerId: "gpt",
      region: "us",
      model: "gpt-mini",
      snapshot: "mini-2026-12-02",
      price: P2,
      retireOn: "2027-03-01",
      createdBy: "u_alice",
      createdAt: U0,
    });
    const afterS2 = expectValue(
      await settle(readAlias(db, a, "haiku-fast")),
      "S2 reads the head",
    ) as { currentVersion: number };
    assert.equal(afterS2.currentVersion, 1, "S2 leaves the head at version 1");

    // S3
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "haiku-fast", 2, ALICE)),
        "S3 moves to 2",
      ),
      { alias: "haiku-fast", from: 1, to: 2 },
    );
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "haiku-fast", 2, CAROL)),
        "S3 moves to the current version",
      ),
      { alias: "haiku-fast", from: 2, to: 2 },
    );
    assert.deepEqual(
      expectValue(
        await settle(moveAlias(db, a, "haiku-fast", 1, CAROL)),
        "S3 moves back to 1",
      ),
      { alias: "haiku-fast", from: 2, to: 1 },
    );

    // S4
    const record = expectValue(
      await settle(readAlias(db, a, "haiku-fast")),
      "S4 gets the alias",
    ) as {
      currentVersion: number;
      updatedBy: string;
      versions: readonly { version: number; providerId: string; region: string }[];
    };
    assert.equal(record.currentVersion, 1);
    assert.equal(record.updatedBy, "u_carol");
    assert.deepEqual(
      record.versions.map((version) => [version.version, version.providerId, version.region]),
      [
        [1, "claude", "eu"],
        [2, "gpt", "us"],
      ],
    );
    assert.deepEqual(
      (expectValue(await settle(readAliases(db, a)), "S4 lists tenant A") as { alias: string }[]).map(
        (listed) => listed.alias,
      ),
      ["haiku-fast"],
    );
    assert.deepEqual(expectValue(await settle(readAliases(db, b)), "S4 lists tenant B"), []);
    assert.equal(
      expectValue(await settle(readAlias(db, b, "haiku-fast")), "S4 reads another tenant"),
      null,
    );
    assert.equal(
      expectValue(await settle(readAlias(db, a, "nope")), "S4 reads an unknown alias"),
      null,
    );

    // S5
    const expectedEvents: ModelEventRow[] = [
      {
        type: "llm.model_alias_created",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "model_alias", id: "haiku-fast" },
        payload: { alias: "haiku-fast", version: 1, providerId: "claude" },
      },
      {
        type: "llm.model_alias_version_added",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "model_alias", id: "haiku-fast" },
        payload: { alias: "haiku-fast", version: 2, providerId: "gpt" },
      },
      {
        type: "llm.model_alias_moved",
        actor: { kind: "user", id: "u_alice" },
        target: { kind: "model_alias", id: "haiku-fast" },
        payload: { alias: "haiku-fast", from: 1, to: 2 },
      },
      {
        type: "llm.model_alias_moved",
        actor: { kind: "user", id: "u_carol" },
        target: { kind: "model_alias", id: "haiku-fast" },
        payload: { alias: "haiku-fast", from: 2, to: 1 },
      },
    ];
    assert.deepEqual(await modelEvents(db, a), expectedEvents);
    assert.deepEqual(await modelEvents(db, b), [], "tenant B holds no event");

    // S6
    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await createModelAliasTx(tx, a, "gone", IN1, CAROL, { clock: CLOCK });
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.equal(
      expectValue(await settle(readAlias(db, a, "gone")), "S6 reads no rolled-back alias"),
      null,
    );
    assert.equal((await modelEvents(db, a)).length, 4, "S6 keeps exactly four events");
  } finally {
    await db.close();
  }
});

test("C-3a10a509 model alias refusals carry their code and details and write nothing", async () => {
  assert.equal(typeof createModelAliasTx, "function");
  assert.equal(typeof addModelAliasVersionTx, "function");
  assert.equal(typeof moveModelAliasTx, "function");
  assert.equal(typeof listModelAliases, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await registerProvider(db, a, CLAUDE);
    await registerProvider(db, a, GPT);
    await registerProvider(db, b, CLAUDE);
    expectValue(
      await settle(createAlias(db, a, "haiku-fast", IN1, CAROL)),
      "the setup creates haiku-fast",
    );
    await withTenantTx(db.appPool, a, (tx) =>
      tx.query(
        "UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'gpt'",
      ),
    );

    const rows: Array<[string, () => Promise<unknown>, string, Record<string, string>]> = [
      ["R1 bad alias", () => createAlias(db, a, "Bad", IN1, CAROL), "PROFILE_INVALID", bad("alias")],
      [
        "R1 bad providerId",
        () => createAlias(db, a, "x1", { ...IN1, providerId: "Bad" }, CAROL),
        "PROFILE_INVALID",
        bad("providerId"),
      ],
      [
        "R1 long snapshot",
        () => createAlias(db, a, "x1", { ...IN1, snapshot: "s".repeat(129) }, CAROL),
        "PROFILE_INVALID",
        bad("snapshot"),
      ],
      [
        "R1 negative input price",
        () =>
          createAlias(
            db,
            a,
            "x1",
            { ...IN1, price: { ...P1, inputMicrosPerMtok: -1 } },
            CAROL,
          ),
        "PROFILE_INVALID",
        bad("price"),
      ],
      [
        "R1 lowercase currency",
        () => createAlias(db, a, "x1", { ...IN1, price: { ...P1, currency: "usd" } }, CAROL),
        "PROFILE_INVALID",
        bad("price"),
      ],
      [
        "R1 impossible retireOn",
        () => createAlias(db, a, "x1", { ...IN1, retireOn: "2026-02-30" }, CAROL),
        "PROFILE_INVALID",
        bad("retireOn"),
      ],
      [
        "R2 existing alias",
        () => createAlias(db, a, "haiku-fast", IN1, CAROL),
        "PROFILE_EXISTS",
        { kind: "model_alias", name: "haiku-fast" },
      ],
      [
        "R3 missing provider",
        () => createAlias(db, a, "x1", { ...IN1, providerId: "nope" }, CAROL),
        "PROVIDER_UNAVAILABLE",
        { providerId: "nope", reason: "missing" },
      ],
      [
        "R3 provider missing in B",
        () => createAlias(db, b, "x1", IN2, CAROL),
        "PROVIDER_UNAVAILABLE",
        { providerId: "gpt", reason: "missing" },
      ],
      [
        "R3 disabled provider",
        () => createAlias(db, a, "x1", IN2, CAROL),
        "PROVIDER_UNAVAILABLE",
        { providerId: "gpt", reason: "disabled" },
      ],
      [
        "R4 unknown alias on add",
        () => addAliasVersion(db, a, "nope", IN1, CAROL),
        "MODEL_ALIAS_UNKNOWN",
        { modelAlias: "nope" },
      ],
      [
        "R4 disabled provider on add",
        () => addAliasVersion(db, a, "haiku-fast", IN2, ALICE),
        "PROVIDER_UNAVAILABLE",
        { providerId: "gpt", reason: "disabled" },
      ],
      [
        "R5 unknown version on move",
        () => moveAlias(db, a, "haiku-fast", 9, CAROL),
        "MODEL_ALIAS_UNKNOWN",
        { modelAlias: "haiku-fast", reason: "version" },
      ],
      [
        "R5 bad version on move",
        () => moveAlias(db, a, "haiku-fast", 0, CAROL),
        "PROFILE_INVALID",
        bad("version"),
      ],
      [
        "R5 unknown alias on move",
        () => moveAlias(db, a, "nope", 1, CAROL),
        "MODEL_ALIAS_UNKNOWN",
        { modelAlias: "nope" },
      ],
    ];

    for (const [label, run, code, details] of rows) {
      assert.deepEqual(await readRefusal(run), { name: "ProfileError", code, details }, label);
    }

    const aliases = expectValue(
      await settle(readAliases(db, a)),
      "the refusals left the one alias",
    ) as { alias: string; versions: readonly unknown[] }[];
    assert.equal(aliases.length, 1);
    assert.equal(aliases[0]?.alias, "haiku-fast");
    assert.equal(aliases[0]?.versions.length, 1, "the alias still holds one version");
    assert.equal((await modelEvents(db, a)).length, 1, "the refusals write no event");
  } finally {
    await db.close();
  }
});

test("C-3a10a509 concurrent versions are numbered apart under the advisory lock", async () => {
  assert.equal(typeof createModelAliasTx, "function");
  assert.equal(typeof addModelAliasVersionTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await registerProvider(db, a, CLAUDE);
    await registerProvider(db, a, GPT);
    expectValue(
      await settle(createAlias(db, a, "haiku-fast", IN1, CAROL)),
      "C1 setup creates haiku-fast",
    );

    const outcomes = await Promise.all([
      settle(addAliasVersion(db, a, "haiku-fast", { ...IN1, snapshot: "s-1" }, CAROL)),
      settle(addAliasVersion(db, a, "haiku-fast", { ...IN1, snapshot: "s-2" }, ALICE)),
    ]);
    const first = expectValue(outcomes[0], "C1 first concurrent add") as { version: number };
    const second = expectValue(outcomes[1], "C1 second concurrent add") as { version: number };
    assert.deepEqual([first.version, second.version].sort((left, right) => left - right), [2, 3]);
    assert.equal((await modelEvents(db, a)).length, 3, "the two versions add two events");
  } finally {
    await db.close();
  }
});
