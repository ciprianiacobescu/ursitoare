import assert from "node:assert/strict";
import { test } from "node:test";

import { listAuditEvents } from "../audit/index.ts";
import type { Clock } from "../core/index.ts";
import { checkTenancyCatalog, withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantTx } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  closeStaleRoundTx,
  createAuthorRequestTx,
  finishRoundTx,
  getAuthorRequest,
  getAuthorRound,
  startRoundTx,
  AuthorStoreError,
} from "./author-store.ts";
import type { AuthorRoundResult, AuthorStoreErrorCode } from "./author-store.ts";

const T0 = "2026-12-04T10:00:00.000Z";
const LEASE_MS = 180000;
const FLOW = "ap-limit-check";
const ALICE = "alice";
const DIGEST = "sha256:" + "a".repeat(64);

function rid(n: number): string {
  return `author_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

function mutableClock(startIso: string): { clock: Clock; advance(ms: number): void } {
  let ms = Date.parse(startIso);
  return {
    clock: {
      now(): Date {
        return new Date(ms);
      },
    },
    advance(by: number): void {
      ms += by;
    },
  };
}

function result(requestId: string, roundNo: number): AuthorRoundResult {
  return {
    requestId,
    roundNo,
    outcome: "clean",
    findings: { errors: [], warnings: [], lint: [], capabilities: null, truncated: false, created: false },
    providerId: "provider-1",
    snapshotResolved: "snapshot-1",
    callId: "call-1",
    requestDigest: "b".repeat(64),
    inputTokens: 10,
    outputTokens: 20,
    costMicros: 5,
    currency: "EUR",
    decisionId: "dec-1",
    errorCode: null,
  };
}

async function seedTenant(db: TestDatabase, ctx: TenantContext, withFlow: boolean): Promise<void> {
  await withTenantTx(db.ownerPool, ctx, async (tx) => {
    await tx.query(
      `INSERT INTO ursitoare."user" (tenant_id, user_id, kind, display_name)
       VALUES ($1, $2, 'human', $2) ON CONFLICT DO NOTHING`,
      [ctx.tenantId, ALICE],
    );
    await tx.query(
      "INSERT INTO ursitoare.team (tenant_id, team_id) VALUES ($1, 'finance') ON CONFLICT DO NOTHING",
      [ctx.tenantId],
    );
    if (withFlow) {
      await tx.query(
        `INSERT INTO ursitoare.flow (tenant_id, flow_id, owner_team, created_by, created_at, last_no)
         VALUES ($1, $2, 'finance', $3, $4, 0)`,
        [ctx.tenantId, FLOW, ALICE, T0],
      );
    }
  });
}

interface RequestRow {
  id?: string;
  flow?: string;
  chain?: string[];
  description?: string;
  state?: string;
  endReason?: string | null;
  roundCount?: number;
}

function insertRequest(db: TestDatabase, ctx: TenantContext, row: RequestRow, owner = false): Promise<unknown> {
  const pool = owner ? db.ownerPool : db.appPool;
  return withTenantTx(pool, ctx, (tx) =>
    tx.query(
      `INSERT INTO ursitoare.author_request
         (tenant_id, request_id, flow_id, requested_by, actor_chain, description, description_digest,
          model_alias, state, end_reason, round_count, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'author', $8, $9, $10, $11, $11)`,
      [
        ctx.tenantId,
        row.id ?? rid(1),
        row.flow ?? FLOW,
        ALICE,
        row.chain ?? [ALICE, "llm-author"],
        row.description ?? "check the limit",
        DIGEST,
        row.state ?? "open",
        row.endReason ?? null,
        row.roundCount ?? 1,
        T0,
      ],
    ),
  );
}

interface RoundRow {
  id?: string;
  no?: number;
  state?: string;
  outcome?: string | null;
  endedAt?: string | null;
}

function insertRound(db: TestDatabase, ctx: TenantContext, row: RoundRow, owner = false): Promise<unknown> {
  const pool = owner ? db.ownerPool : db.appPool;
  return withTenantTx(pool, ctx, (tx) =>
    tx.query(
      `INSERT INTO ursitoare.author_round
         (tenant_id, request_id, round_no, state, outcome, model_alias, started_at, ended_at)
       VALUES ($1, $2, $3, $4, $5, 'author', $6, $7)`,
      [ctx.tenantId, row.id ?? rid(1), row.no ?? 1, row.state ?? "running", row.outcome ?? null, T0, row.endedAt ?? null],
    ),
  );
}

async function sqlCode(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (error) {
    return typeof error === "object" && error !== null && "code" in error
      ? String((error as { code: unknown }).code)
      : "no-code";
  }
}

test("C-2981a520 the migration constrains both tables", async () => {
  const db = await withTestDatabase();
  try {
    const ledger = await db.ownerPool.query<{ name: string }>(
      "SELECT name FROM ursitoare.schema_migration WHERE version = 720",
    );
    assert.ok(ledger.rows[0] !== undefined, "the ledger holds version 720");
    const found = await db.ownerPool.query<{ a: string | null; b: string | null }>(
      "SELECT to_regclass('ursitoare.author_request')::text AS a, to_regclass('ursitoare.author_round')::text AS b",
    );
    assert.equal(found.rows[0]?.a, "ursitoare.author_request");
    assert.equal(found.rows[0]?.b, "ursitoare.author_round");
    assert.deepEqual(await checkTenancyCatalog(db.ownerPool), []);

    const { a, b } = await seedTwoTenants(db);
    await seedTenant(db, a, true);
    await seedTenant(db, b, false);

    await insertRequest(db, a, {});
    await insertRound(db, a, {});

    const checks: (() => Promise<unknown>)[] = [
      () => insertRequest(db, a, { id: rid(2), chain: ["bob", "llm-author"] }),
      () => insertRequest(db, a, { id: rid(3), state: "open", endReason: "clean" }),
      () => insertRequest(db, a, { id: rid(4), state: "ended", endReason: "clean" }),
      () => insertRequest(db, a, { id: rid(5), roundCount: 6 }),
      () => insertRequest(db, a, { id: rid(6), description: "" }),
      () => insertRound(db, a, { no: 2, state: "done", outcome: null, endedAt: T0 }),
      () => insertRound(db, a, { no: 3, state: "running", outcome: "clean" }),
      () => insertRound(db, a, { no: 6 }),
    ];
    for (const check of checks) {
      assert.equal(await sqlCode(check()), "23514");
    }

    const denied: [string, string][] = [
      ["UPDATE ursitoare.author_request SET model_alias = 'other' WHERE tenant_id = $1", "42501"],
      ["UPDATE ursitoare.author_request SET description = 'x' WHERE tenant_id = $1", "42501"],
      ["DELETE FROM ursitoare.author_request WHERE tenant_id = $1", "42501"],
      ["DELETE FROM ursitoare.author_round WHERE tenant_id = $1", "42501"],
    ];
    for (const [sql, code] of denied) {
      assert.equal(await sqlCode(withTenantTx(db.appPool, a, (tx) => tx.query(sql, [a.tenantId]))), code);
    }

    const seenByB = await withTenantTx(db.appPool, b, (tx) =>
      tx.query("SELECT 1 FROM ursitoare.author_request"),
    );
    assert.equal(seenByB.rowCount, 0);
    assert.equal(await sqlCode(insertRequest(db, b, { id: rid(7) })), "23503");
  } finally {
    await db.close();
  }
});

async function refused(
  call: () => Promise<unknown>,
  code: AuthorStoreErrorCode,
  details?: Record<string, string | number>,
): Promise<void> {
  await assert.rejects(call(), (error: unknown) => {
    assert.ok(error instanceof AuthorStoreError, "the error is an AuthorStoreError");
    assert.equal(error.code, code);
    if (details !== undefined) {
      assert.deepEqual(error.details, details);
    }
    return true;
  });
}

async function counts(db: TestDatabase, ctx: TenantContext): Promise<string> {
  const rows = await withTenantTx(db.ownerPool, ctx, async (tx) => {
    const r = await tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ursitoare.author_request");
    const o = await tx.query<{ n: string }>("SELECT count(*)::text AS n FROM ursitoare.author_round");
    return `${r.rows[0]?.n}/${o.rows[0]?.n}`;
  });
  const created = await listAuditEvents(db.appPool, ctx, {
    filter: { eventType: "author.request_created" },
    order: "asc",
    limit: 50,
  });
  const completed = await listAuditEvents(db.appPool, ctx, {
    filter: { eventType: "author.round_completed" },
    order: "asc",
    limit: 50,
  });
  return `${rows}/${created.length}/${completed.length}`;
}

test("C-49bc1e64 the store refuses what it must and writes nothing", async () => {
  const db = await withTestDatabase();
  try {
    const found = await db.ownerPool.query<{ a: string | null }>(
      "SELECT to_regclass('ursitoare.author_request')::text AS a",
    );
    assert.equal(found.rows[0]?.a, "ursitoare.author_request");

    const { a } = await seedTwoTenants(db);
    await seedTenant(db, a, true);
    const { clock } = mutableClock(T0);
    const deps = { clock, leaseMs: LEASE_MS };
    const create = (tx: TenantTx, n: number, description = "check the limit") =>
      createAuthorRequestTx(
        tx,
        a,
        { requestId: rid(n), flowId: FLOW, requestedBy: ALICE, description, modelAlias: "author", baseHash: null },
        { clock },
      );
    const start = (n: number) => () =>
      withTenantTx(db.appPool, a, (tx) => startRoundTx(tx, a, { requestId: rid(n), requestedBy: ALICE }, deps));

    // request 2 converged, 3 exhausted after round 5, 4 open with round 5 running, 5 round 1 running
    await withTenantTx(db.appPool, a, async (tx) => {
      await create(tx, 2);
      await finishRoundTx(tx, a, result(rid(2), 1), { kind: "user", id: ALICE }, { clock }, null);
      await create(tx, 5);
    });
    await insertRequest(db, a, { id: rid(3), state: "exhausted", endReason: "cap", roundCount: 5 }, true);
    await insertRequest(db, a, { id: rid(4), roundCount: 5 }, true);
    await insertRound(db, a, { id: rid(4), no: 5 }, true);

    const before = await counts(db, a);

    await refused(start(99), "AUTHOR_NOT_FOUND");
    await refused(start(2), "AUTHOR_ENDED");
    await refused(start(3), "AUTHOR_EXHAUSTED");
    await refused(start(4), "AUTHOR_EXHAUSTED");
    await refused(start(5), "AUTHOR_RUNNING");
    await refused(
      () => withTenantTx(db.appPool, a, (tx) => create(tx, 6, "")),
      "AUTHOR_INVALID",
      { field: "description", reason: "empty" },
    );
    const abandoned = { ...result(rid(5), 1), outcome: "abandoned" } as unknown as AuthorRoundResult;
    await refused(
      () =>
        withTenantTx(db.appPool, a, (tx) =>
          finishRoundTx(tx, a, abandoned, { kind: "user", id: ALICE }, { clock }, null),
        ),
      "AUTHOR_INVALID",
      { field: "outcome", reason: "bad_value" },
    );
    await refused(
      () =>
        withTenantTx(db.appPool, a, (tx) =>
          finishRoundTx(tx, a, result(rid(2), 1), { kind: "user", id: ALICE }, { clock }, null),
        ),
      "AUTHOR_NOT_RUNNING",
    );
    const boom = new Error("save failed");
    await assert.rejects(
      withTenantTx(db.appPool, a, (tx) =>
        finishRoundTx(tx, a, result(rid(5), 1), { kind: "user", id: ALICE }, { clock }, () =>
          Promise.reject(boom),
        ),
      ),
      (error: unknown) => error === boom,
    );

    assert.equal(await counts(db, a), before, "no refused call wrote a row or an event");
    const round = await withTenantTx(db.appPool, a, (tx) => getAuthorRound(tx, a, rid(5), 1));
    assert.equal(round?.state, "running");
    assert.equal(round?.outcome, null);
  } finally {
    await db.close();
  }
});

test("C-49bc1e64 the store finishes clean with two events and closes stale rounds", async () => {
  const db = await withTestDatabase();
  try {
    const found = await db.ownerPool.query<{ a: string | null }>(
      "SELECT to_regclass('ursitoare.author_round')::text AS a",
    );
    assert.equal(found.rows[0]?.a, "ursitoare.author_round");

    const { a } = await seedTwoTenants(db);
    await seedTenant(db, a, true);
    const { clock, advance } = mutableClock(T0);
    const deps = { clock, leaseMs: LEASE_MS };
    const actor = { kind: "user", id: ALICE } as const;

    const first = await withTenantTx(db.appPool, a, (tx) =>
      createAuthorRequestTx(
        tx,
        a,
        { requestId: rid(2), flowId: FLOW, requestedBy: ALICE, description: "check", modelAlias: "author", baseHash: null },
        { clock },
      ),
    );
    assert.equal(first.roundNo, 1);
    assert.equal(first.state, "running");
    const finished = await withTenantTx(db.appPool, a, (tx) =>
      finishRoundTx(tx, a, result(rid(2), 1), actor, { clock }, () => Promise.resolve(null)),
    );
    assert.equal(finished.request.state, "converged");
    assert.equal(finished.request.endReason, "clean");
    assert.equal(finished.request.roundCount, 1);
    assert.equal(finished.round.state, "done");
    assert.equal(finished.round.outcome, "clean");

    const created = await listAuditEvents(db.appPool, a, {
      filter: { eventType: "author.request_created" },
      order: "asc",
      limit: 50,
    });
    const completed = await listAuditEvents(db.appPool, a, {
      filter: { eventType: "author.round_completed" },
      order: "asc",
      limit: 50,
    });
    assert.equal(created.length, 1);
    assert.equal(completed.length, 1);
    assert.deepEqual(created[0]?.target, { kind: "author_request", id: rid(2) });
    assert.deepEqual(completed[0]?.actor, { kind: "user", id: ALICE });
    const keys = Object.keys(completed[0]?.payload ?? {});
    assert.ok(keys.includes("usageIn") && keys.includes("usageOut"));
    assert.equal(completed[0]?.payload["usageIn"], 10);
    assert.equal(completed[0]?.payload["usageOut"], 20);
    for (const event of [...created, ...completed]) {
      assert.ok(!Object.keys(event.payload).some((key) => key.includes("token")));
    }

    // request 3: round 1 running; request 4: open, round 5 running
    await withTenantTx(db.appPool, a, (tx) =>
      createAuthorRequestTx(
        tx,
        a,
        { requestId: rid(3), flowId: FLOW, requestedBy: ALICE, description: "again", modelAlias: "author", baseHash: null },
        { clock },
      ),
    );
    await insertRequest(db, a, { id: rid(4), roundCount: 5 }, true);
    await insertRound(db, a, { id: rid(4), no: 5 }, true);

    advance(180001);
    const stale1 = await withTenantTx(db.appPool, a, (tx) =>
      closeStaleRoundTx(tx, a, { requestId: rid(3), roundNo: 1 }, deps),
    );
    assert.equal(stale1.outcome, "abandoned");
    const request3 = await withTenantTx(db.appPool, a, (tx) => getAuthorRequest(tx, a, rid(3)));
    assert.equal(request3?.state, "open");
    assert.equal(request3?.endReason, null);

    const stale5 = await withTenantTx(db.appPool, a, (tx) =>
      closeStaleRoundTx(tx, a, { requestId: rid(4), roundNo: 5 }, deps),
    );
    assert.equal(stale5.outcome, "abandoned");
    const request4 = await withTenantTx(db.appPool, a, (tx) => getAuthorRequest(tx, a, rid(4)));
    assert.equal(request4?.state, "exhausted");
    assert.equal(request4?.endReason, "cap");

    const second = await withTenantTx(db.appPool, a, (tx) =>
      startRoundTx(tx, a, { requestId: rid(3), requestedBy: ALICE }, deps),
    );
    assert.equal(second.roundNo, 2);
    assert.equal(second.state, "running");
  } finally {
    await db.close();
  }
});
