import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { registerLlmProviderTx } from "./providers.ts";
import { createModelAliasTx } from "./model-store.ts";
import {
  aliasGrantSources,
  createAliasGrantTx,
  listAliasGrants,
  revokeAliasGrantTx,
} from "./alias-grants.ts";
import type { AliasGrantRecord } from "./alias-grants.ts";

type Actor = { kind: "user" | "service" | "system"; id: string };
type Input = { subject: AliasGrantRecord["subject"]; modelAlias: string };
type Attempt<T> = T | { threw: string };

const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const LATER = fixedClock("2026-12-01T11:00:00.000Z");
const LATEST = fixedClock("2026-12-01T12:00:00.000Z");
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T11:00:00.000000Z";
const CAROL: Actor = { kind: "user", id: "u_carol" };
const ALICE: Actor = { kind: "user", id: "u_alice" };

function g(n: number): string {
  return `alias_grant_${String(n).padStart(12, "0")}`;
}

const TEXT_ROLE = [
  '@id("alias_grant_000000000001")',
  'permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)',
  'when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };',
].join("\n");

const TEXT_USER = [
  '@id("alias_grant_000000000002")',
  'permit (principal == User::"tenant_a/u_alice", action == Action::"invoke_llm", resource is Block)',
  'when { context.args has "model_alias" && context.args["model_alias"] == "opus-big" };',
].join("\n");

async function attempt<T>(f: () => Promise<T>): Promise<Attempt<T>> {
  try {
    return await f();
  } catch (error) {
    return { threw: error instanceof Error ? error.message : String(error) };
  }
}

function bad(field: string, reason: string): Record<string, string> {
  return { field, reason };
}

async function readRefusal(run: () => Promise<unknown>): Promise<{ code: unknown; details: unknown }> {
  try {
    await run();
  } catch (error) {
    const e = error as { code?: unknown; details?: unknown; message?: unknown };
    return { code: e.code ?? `threw: ${String(e.message)}`, details: e.details };
  }
  return { code: "no_error", details: null };
}

async function setup(db: TestDatabase, ctx: TenantContext, region: string, aliases: string[]): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await registerLlmProviderTx(
      tx,
      ctx,
      { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region },
      CAROL,
      { clock: CLOCK },
    );
    for (const alias of aliases) {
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

async function fixture(db: TestDatabase): Promise<{ a: TenantContext; b: TenantContext }> {
  const { a, b } = await seedTwoTenants(db);
  await setup(db, a, "eu", ["haiku-fast", "opus-big"]);
  await setup(db, b, "us", ["b-only"]);
  return { a, b };
}

function create(
  db: TestDatabase,
  ctx: TenantContext,
  input: Input,
  actor: Actor,
  ids = sequentialIds(1),
): Promise<AliasGrantRecord> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    createAliasGrantTx(tx, ctx, input, actor, { clock: CLOCK, ids }),
  );
}

function role(name: string, modelAlias: string): Input {
  return { subject: { kind: "role", role: name }, modelAlias };
}

async function rows<T extends QueryResultRow>(
  db: TestDatabase,
  ctx: TenantContext,
  sql: string,
  values: unknown[] = [],
): Promise<T[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => (await tx.query<T>(sql, values)).rows);
}

async function events(db: TestDatabase, ctx: TenantContext): Promise<QueryResultRow[]> {
  return rows(
    db,
    ctx,
    `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event
      WHERE event_type LIKE 'llm.alias_grant%' ORDER BY seq`,
  );
}

async function list(db: TestDatabase, ctx: TenantContext): Promise<AliasGrantRecord[]> {
  const result = await attempt(() => listAliasGrants(db.appPool, ctx));
  assert.ok(Array.isArray(result), `listAliasGrants: ${JSON.stringify(result)}`);
  return result;
}

async function sources(db: TestDatabase, ctx: TenantContext): Promise<unknown> {
  let provider: unknown;
  assert.doesNotThrow(() => {
    provider = aliasGrantSources();
  }, "aliasGrantSources");
  assert.equal(typeof provider, "function");
  return attempt(() => (provider as ReturnType<typeof aliasGrantSources>)(db.appPool, ctx));
}

async function seedActive(db: TestDatabase, ctx: TenantContext, count: number): Promise<void> {
  await withTenantTx(db.appPool, ctx, (tx) =>
    tx.query(
      `INSERT INTO ursitoare.llm_alias_grant
         (tenant_id, grant_id, subject_kind, subject_ref, alias_name, state, created_by, created_at)
       SELECT $1, 'alias_grant_s' || lpad(n::text, 4, '0'), 'role', 'author', 'haiku-fast', 'active',
              'u_seed', '2026-12-01T10:00:00Z'
         FROM generate_series(1, $2::int) AS n`,
      [ctx.tenantId, count],
    ),
  );
}

function meetingPool(inner: TenantPool): TenantPool {
  let arrived = 0;
  let meet: () => void = () => {};
  const met = new Promise<void>((resolve) => {
    meet = resolve;
  });
  return {
    async connect() {
      const client = await inner.connect();
      return new Proxy(client, {
        get(target, prop) {
          if (prop === "query") {
            return async (...args: unknown[]) => {
              const sql = typeof args[0] === "string" ? args[0] : "";
              if (/count\(\*\)/i.test(sql)) {
                arrived += 1;
                if (arrived >= 2) meet();
                await Promise.race([met, new Promise((resolve) => setTimeout(resolve, 300))]);
              }
              return (target.query as (...a: unknown[]) => unknown)(...args);
            };
          }
          const value = (target as unknown as Record<string | symbol, unknown>)[prop];
          return typeof value === "function" ? value.bind(target) : value;
        },
      });
    },
  } as TenantPool;
}

test("C-106acf09 G1 to G9 a grant is created, revoked and read per tenant with its events", async () => {
  assert.equal(typeof createAliasGrantTx, "function");
  assert.equal(typeof revokeAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await fixture(db);
    const ids = sequentialIds(1);

    assert.deepEqual(await attempt(() => create(db, a, role("author", "haiku-fast"), CAROL, ids)), {
      id: g(1),
      subject: { kind: "role", role: "author" },
      modelAlias: "haiku-fast",
      state: "active",
      createdBy: "u_carol",
      createdAt: U0,
      revokedAt: null,
    });
    assert.deepEqual(
      await attempt(() =>
        create(db, a, { subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" }, ALICE, ids),
      ),
      {
        id: g(2),
        subject: { kind: "user", userId: "u_alice" },
        modelAlias: "opus-big",
        state: "active",
        createdBy: "u_alice",
        createdAt: U0,
        revokedAt: null,
      },
    );
    const third = await attempt(() => create(db, a, role("approver", "haiku-fast"), CAROL, ids));
    assert.equal((third as AliasGrantRecord).id, g(3));

    const revoke = (id: string, ctx: TenantContext, actor: Actor, clock: typeof LATER) =>
      attempt(() => withTenantTx(db.appPool, ctx, (tx) => revokeAliasGrantTx(tx, ctx, id, actor, { clock })));
    const revoked = {
      id: g(3),
      subject: { kind: "role", role: "approver" },
      modelAlias: "haiku-fast",
      state: "revoked",
      createdBy: "u_carol",
      createdAt: U0,
      revokedAt: U1,
    };
    assert.deepEqual(await revoke(g(3), a, CAROL, LATER), revoked, "G4");
    assert.deepEqual(await revoke(g(3), a, ALICE, LATEST), revoked, "G5");
    assert.equal(await revoke(g(99), a, CAROL, LATER), null, "G6 absent");
    assert.equal(await revoke("Bad", a, CAROL, LATER), null, "G6 malformed");
    assert.equal(await revoke(g(1), b, CAROL, LATER), null, "G6 foreign");

    assert.deepEqual(
      (await list(db, a)).map((x) => [x.id, x.state]),
      [[g(1), "active"], [g(2), "active"], [g(3), "revoked"]],
      "G7 A",
    );
    assert.deepEqual(await list(db, b), [], "G7 B");

    assert.deepEqual(
      await sources(db, a),
      [{ id: g(1), text: TEXT_ROLE }, { id: g(2), text: TEXT_USER }],
      "G8 A",
    );
    assert.deepEqual(await sources(db, b), [], "G8 B");

    const target = (id: string) => ({ kind: "alias_grant", id });
    const created = (id: string, alias: string, kind: string, actor: Actor) => ({
      type: "llm.alias_grant_created",
      actor,
      target: target(id),
      payload: { modelAlias: alias, subjectKind: kind },
    });
    assert.deepEqual(await events(db, a), [
      created(g(1), "haiku-fast", "role", CAROL),
      created(g(2), "opus-big", "user", ALICE),
      created(g(3), "haiku-fast", "role", CAROL),
      {
        type: "llm.alias_grant_revoked",
        actor: CAROL,
        target: target(g(3)),
        payload: { modelAlias: "haiku-fast", subjectKind: "role" },
      },
    ]);
    assert.deepEqual(await events(db, b), []);
  } finally {
    await db.close();
  }
});

test("C-a62cfd2e R1 to R7 a refused creation leaves no grant and no event", async () => {
  assert.equal(typeof createAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await fixture(db);
    const cases: Array<[string, unknown, Record<string, string>]> = [
      ["R1", role("author", "nope"), bad("modelAlias", "not_found")],
      ["R2", role("author", "b-only"), bad("modelAlias", "not_found")],
      ["R3", role("author", "Haiku"), bad("modelAlias", "bad_value")],
      ["R4", role("Bad", "haiku-fast"), bad("role", "bad_value")],
      ["R5", { subject: { kind: "user", userId: "a/b" }, modelAlias: "haiku-fast" }, bad("userId", "bad_value")],
      ["R6", { subject: { kind: "group" }, modelAlias: "haiku-fast" }, bad("subject", "bad_value")],
      ["R7", { subject: null, modelAlias: "haiku-fast" }, bad("subject", "bad_value")],
    ];
    for (const [row, input, details] of cases) {
      assert.deepEqual(
        await readRefusal(() => create(db, a, input as Input, CAROL)),
        { code: "LLM_REQUEST_INVALID", details },
        row,
      );
    }
    assert.deepEqual(await list(db, a), []);
    assert.deepEqual(await events(db, a), []);
  } finally {
    await db.close();
  }
});

test("C-a62cfd2e R8 R9 the 257th active grant is refused and a revocation frees a place", async () => {
  assert.equal(typeof createAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await fixture(db);
    await seedActive(db, a, 256);

    assert.deepEqual(
      await readRefusal(() => create(db, a, role("author", "haiku-fast"), CAROL)),
      { code: "LLM_REQUEST_INVALID", details: bad("limit", "too_many") },
      "R8",
    );
    assert.equal((await list(db, a)).length, 256);
    assert.deepEqual(await events(db, a), []);

    const revoked = await attempt(() =>
      withTenantTx(db.appPool, a, (tx) =>
        revokeAliasGrantTx(tx, a, "alias_grant_s0001", CAROL, { clock: LATER }),
      ),
    );
    assert.equal((revoked as AliasGrantRecord).state, "revoked", "R9 revoke");
    const made = await attempt(() => create(db, a, role("author", "haiku-fast"), CAROL));
    assert.equal((made as AliasGrantRecord).id, g(1), "R9 create");

    const all = await list(db, a);
    assert.equal(all.length, 257);
    assert.equal(all.filter((x) => x.state === "active").length, 256);
    assert.equal((await events(db, a)).length, 2);
    const srcA = await sources(db, a);
    assert.ok(Array.isArray(srcA) && srcA.length === 256, "256 sources in A");
    assert.deepEqual(await sources(db, b), []);
  } finally {
    await db.close();
  }
});

test("C-a62cfd2e R10 two creations at the cap are serialised", async () => {
  assert.equal(typeof createAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await fixture(db);
    await seedActive(db, a, 255);
    const pool = meetingPool(db.appPool);
    const ids = sequentialIds(1);
    const run = (actor: Actor) =>
      withTenantTx(pool, a, (tx) =>
        createAliasGrantTx(tx, a, role("author", "opus-big"), actor, { clock: CLOCK, ids }),
      );
    const results = await Promise.allSettled([run(CAROL), run(ALICE)]);
    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r): r is PromiseRejectedResult => r.status === "rejected");
    assert.equal(fulfilled.length, 1, "one creation resolves");
    assert.equal(rejected.length, 1, "one creation rejects");
    const reason = rejected[0]?.reason as { code?: unknown; details?: unknown } | undefined;
    assert.equal(reason?.code, "LLM_REQUEST_INVALID");
    assert.deepEqual(reason?.details, bad("limit", "too_many"));

    const all = await list(db, a);
    assert.equal(all.length, 256);
    assert.ok(all.every((x) => x.state === "active"));
    assert.equal((await events(db, a)).length, 1);
  } finally {
    await db.close();
  }
});

test("C-a62cfd2e X1 a rolled-back transaction leaves no grant and no event", async () => {
  assert.equal(typeof createAliasGrantTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await fixture(db);
    const ids = sequentialIds(1);
    let first: unknown;
    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        first = await createAliasGrantTx(tx, a, role("author", "haiku-fast"), CAROL, { clock: CLOCK, ids });
        await createAliasGrantTx(tx, a, role("author", "opus-big"), CAROL, { clock: CLOCK, ids });
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.equal((first as AliasGrantRecord | undefined)?.id, g(1), "the first creation ran");
    assert.deepEqual(await list(db, a), []);
    assert.deepEqual(await events(db, a), []);
  } finally {
    await db.close();
  }
});
