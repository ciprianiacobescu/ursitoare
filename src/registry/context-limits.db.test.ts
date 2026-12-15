import assert from "node:assert/strict";
import { test } from "node:test";

import { listAuditEvents } from "../audit/index.ts";
import type { AuditEventFilter, AuditEventRecord } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  CONTEXT_LIMITS,
  ContextSourceError,
  addContextVersionTx,
  registerContextSourceTx,
  retireContextSourceTx,
} from "./context-store.ts";
import type { ContextActor, ContextSourceDetail } from "./context-store.ts";

const CLOCK: Clock = fixedClock("2026-12-10T09:00:00Z");
const CAROL: ContextActor = { kind: "user", id: "u_carol" };
const DIGEST = `sha256:${"a".repeat(64)}`;
const DIGEST_B = `sha256:${"b".repeat(64)}`;

function id(n: number): string {
  return `ctx_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

type RegisterInput = Parameters<typeof registerContextSourceTx>[2];

type Outcome<T> =
  | { ok: true; value: T }
  | {
      ok: false;
      threw: string;
      message: string;
      details: Readonly<Record<string, string | number>>;
      code: string | undefined;
    };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { ok: true, value: await call() };
  } catch (error) {
    if (error instanceof ContextSourceError) {
      const details = error.details ?? {};
      return {
        ok: false,
        threw: `${error.code} ${JSON.stringify(details)}`,
        message: error.message,
        details,
        code: error.code,
      };
    }
    const name = error instanceof Error ? error.name : typeof error;
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, threw: `${name}: ${message}`, message, details: {}, code: undefined };
  }
}

async function settle<T>(call: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await call();
  });
  assert.notEqual(value, undefined, "the call returned a value");
  return value as T;
}

function reg(
  db: TestDatabase,
  ctx: TenantContext,
  input: RegisterInput,
  ids: IdSource = sequentialIds(0),
): Promise<ContextSourceDetail> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    registerContextSourceTx(tx, ctx, input, CAROL, { clock: CLOCK, ids }),
  );
}

function add(
  db: TestDatabase,
  ctx: TenantContext,
  sourceId: string,
  text: string,
): Promise<ContextSourceDetail> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    addContextVersionTx(tx, ctx, { sourceId, text }, CAROL, { clock: CLOCK }),
  );
}

function retire(
  db: TestDatabase,
  ctx: TenantContext,
  sourceId: string,
): Promise<{ detail: ContextSourceDetail; changed: boolean }> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    retireContextSourceTx(tx, ctx, { sourceId }, CAROL, { clock: CLOCK }),
  );
}

async function counts(
  db: TestDatabase,
  ctx: TenantContext,
): Promise<{ s: number; v: number }> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const result = await tx.query<{ s: number; v: number }>(
      `SELECT (SELECT count(*) FROM ursitoare.context_source)::int AS s,
              (SELECT count(*) FROM ursitoare.context_source_version)::int AS v`,
    );
    const row = result.rows[0];
    assert.ok(row !== undefined, "the count query returned a row");
    return row;
  });
}

async function events(
  db: TestDatabase,
  ctx: TenantContext,
  filter?: AuditEventFilter,
): Promise<AuditEventRecord[]> {
  return listAuditEvents(db.appPool, ctx, { filter: filter ?? {}, order: "asc", limit: 50 });
}

async function seedSources(
  db: TestDatabase,
  ctx: TenantContext,
  path: string,
  first: number,
  last: number,
): Promise<void> {
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare.context_source
         (tenant_id, source_id, uri, title, owner_team, data_class, tier, created_by, created_at)
       SELECT $1,
              'ctx_00000000-0000-7000-8000-' || lpad(to_hex(n), 12, '0'),
              'resource://' || $2 || '/' || n::text,
              'bulk ' || n::text,
              'finance', 'private', 'approved', 'u_seed', $4::timestamptz
         FROM generate_series($3::int, $5::int) AS n`,
      [ctx.tenantId, path, first, CLOCK.now(), last],
    );
    await tx.query(
      `INSERT INTO ursitoare.context_source_version
         (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
       SELECT $1,
              'ctx_00000000-0000-7000-8000-' || lpad(to_hex(n), 12, '0'),
              1, 't', $2, 1, false, 'u_seed', $4::timestamptz
         FROM generate_series($3::int, $5::int) AS n`,
      [ctx.tenantId, DIGEST, first, CLOCK.now(), last],
    );
  });
}

function failingTx(tx: TenantTx): TenantTx {
  const query = tx.query.bind(tx) as (...args: unknown[]) => Promise<unknown>;
  return {
    async query(...args: unknown[]): Promise<unknown> {
      const sql = typeof args[0] === "string" ? args[0] : "";
      if (/INSERT\s+INTO\s+ursitoare\.audit_event/i.test(sql)) {
        throw new Error("audit append refused");
      }
      return query(...args);
    },
  } as unknown as TenantTx;
}

function meetingTx(tx: TenantTx): TenantTx {
  let arrived = 0;
  let release: (() => void) | undefined;
  const met = new Promise<void>((resolve) => {
    release = resolve;
  });
  const query = tx.query.bind(tx) as (...args: unknown[]) => Promise<unknown>;
  return {
    async query(...args: unknown[]): Promise<unknown> {
      const sql = typeof args[0] === "string" ? args[0] : "";
      if (/count\(\*\)/i.test(sql)) {
        arrived += 1;
        if (arrived >= 2) release?.();
        await Promise.race([met, new Promise((resolve) => setTimeout(resolve, 300))]);
      }
      return query(...args);
    },
  } as unknown as TenantTx;
}

test("C-aceafb3c the source cap counts active sources and retirement frees a slot", async () => {
  assert.equal(typeof registerContextSourceTx, "function");
  assert.equal(typeof retireContextSourceTx, "function");
  const db = await withTestDatabase();
  try {
    const { b } = await seedTwoTenants(db);
    await seedSources(db, b, "bulk", 1, 500);

    // T11a
    const refused = await attempt(() =>
      reg(
        db,
        b,
        {
          uri: "resource://bulk/501",
          title: "bulk 501",
          ownerTeam: "finance",
          text: "new",
        },
        sequentialIds(900),
      ),
    );
    if (refused.ok) assert.fail("the 501st active source is refused");
    assert.equal(refused.code, "CONTEXT_LIMIT");
    assert.deepEqual(refused.details, { reason: "limit" });
    assert.deepEqual(await counts(db, b), { s: 500, v: 500 });
    assert.deepEqual(await events(db, b), []);

    // T11b
    const retired = await settle(() => retire(db, b, id(1)));
    assert.equal(retired.changed, true);
    assert.equal(retired.detail.state, "retired");
    const created = await settle(() =>
      reg(
        db,
        b,
        {
          uri: "resource://bulk/501",
          title: "bulk 501",
          ownerTeam: "finance",
          text: "new",
        },
        sequentialIds(900),
      ),
    );
    assert.equal(created.currentVersion, 1);
    assert.equal(created.state, "active");
    assert.equal(created.uri, "resource://bulk/501");

    const repeated = await attempt(() =>
      reg(
        db,
        b,
        {
          uri: "resource://bulk/1",
          title: "bulk 1 again",
          ownerTeam: "finance",
          text: "again",
        },
        sequentialIds(901),
      ),
    );
    if (repeated.ok) assert.fail("the retired uri stays reserved");
    assert.equal(repeated.code, "CONTEXT_EXISTS");
    assert.deepEqual(repeated.details, { uri: "resource://bulk/1" });
    assert.deepEqual(await counts(db, b), { s: 501, v: 502 });
  } finally {
    await db.close();
  }
});

test("C-aceafb3c the version cap refuses a new text and allows retirement at 101", async () => {
  assert.equal(typeof registerContextSourceTx, "function");
  assert.equal(typeof addContextVersionTx, "function");
  assert.equal(typeof retireContextSourceTx, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await settle(() =>
      reg(
        db,
        a,
        {
          uri: "resource://policies/versions",
          title: "versioned",
          ownerTeam: "finance",
          text: "first",
        },
        sequentialIds(0),
      ),
    );
    await withTenantTx(db.appPool, a, (tx) =>
      tx.query(
        `INSERT INTO ursitoare.context_source_version
           (tenant_id, source_id, version, text, digest, tokens, retired, created_by, created_at)
         SELECT $1, $2, gs, 't', $3, 1, false, 'u_seed', $4::timestamptz
           FROM generate_series(2, 100) AS gs`,
        [a.tenantId, id(0), DIGEST_B, CLOCK.now()],
      ),
    );

    // T11c
    const limited = await attempt(() => add(db, a, id(0), "next"));
    if (limited.ok) assert.fail("a 101st version text is refused");
    assert.equal(limited.code, "CONTEXT_LIMIT");
    assert.deepEqual(limited.details, { reason: "versions" });
    assert.deepEqual(await counts(db, a), { s: 1, v: 100 });
    assert.equal((await events(db, a)).length, 1);

    const retired = await settle(() => retire(db, a, id(0)));
    assert.equal(retired.changed, true);
    assert.equal(retired.detail.currentVersion, 101);
    assert.equal(retired.detail.state, "retired");
    assert.equal(retired.detail.versions.length, 101);
    const head = retired.detail.versions[100];
    if (head === undefined) assert.fail("the retired source has version 101");
    assert.equal(head.version, 101);
    assert.equal(head.retired, true);
    assert.deepEqual(await counts(db, a), { s: 1, v: 101 });

    assert.deepEqual(CONTEXT_LIMITS, { maxSources: 500, maxVersions: 100, maxTextBytes: 32768 });
    assert.equal(Object.isFrozen(CONTEXT_LIMITS), true);
  } finally {
    await db.close();
  }
});

test("C-d855fdde a failed audit append rolls back and concurrent registrations serialise", async () => {
  assert.equal(typeof registerContextSourceTx, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);

    // T12a
    await settle(() =>
      reg(
        db,
        a,
        {
          uri: "resource://policies/first",
          title: "first",
          ownerTeam: "finance",
          text: "x",
        },
        sequentialIds(0),
      ),
    );
    const beforeCounts = await counts(db, a);
    const beforeEvents = await events(db, a);
    assert.deepEqual(beforeCounts, { s: 1, v: 1 });
    assert.equal(beforeEvents.length, 1);

    const rejected = withTenantTx(db.appPool, a, (tx) =>
      registerContextSourceTx(
        failingTx(tx),
        a,
        {
          uri: "resource://policies/second",
          title: "second",
          ownerTeam: "finance",
          text: "y",
        },
        CAROL,
        { clock: CLOCK, ids: sequentialIds(1) },
      ),
    );
    await assert.rejects(rejected, (error: unknown) => {
      assert.ok(error instanceof Error, "the audit append error escapes");
      assert.equal(error.message, "audit append refused");
      return true;
    });
    assert.deepEqual(await counts(db, a), beforeCounts);
    assert.deepEqual(await events(db, a), beforeEvents);

    // T12b
    await seedSources(db, b, "meet", 1, 499);
    const run = (uri: string, seed: number): Promise<ContextSourceDetail> =>
      withTenantTx(db.appPool, b, (tx) =>
        registerContextSourceTx(
          meetingTx(tx),
          b,
          {
            uri,
            title: "meet",
            ownerTeam: "finance",
            text: "z",
          },
          CAROL,
          { clock: CLOCK, ids: sequentialIds(seed) },
        ),
      );
    const results = await Promise.allSettled([
      run("resource://meet/a", 1000),
      run("resource://meet/b", 1001),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejectedResults = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    assert.equal(fulfilled.length, 1, "one registration resolves");
    assert.equal(rejectedResults.length, 1, "one registration is refused");
    const reason = rejectedResults[0]?.reason as
      | { code?: unknown; details?: unknown }
      | undefined;
    assert.ok(reason instanceof ContextSourceError, "the refusal is a context source error");
    assert.equal(reason.code, "CONTEXT_LIMIT");
    assert.deepEqual(reason.details, { reason: "limit" });
    assert.deepEqual(await counts(db, b), { s: 500, v: 500 });
  } finally {
    await db.close();
  }
});
