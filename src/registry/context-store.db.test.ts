import assert from "node:assert/strict";
import { test } from "node:test";

import { listAuditEvents } from "../audit/index.ts";
import type { AuditEventFilter, AuditEventRecord } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  ContextSourceError,
  addContextVersionTx,
  digestOfText,
  estimateTokens,
  registerContextSourceTx,
  retireContextSourceTx,
} from "./context-store.ts";
import type { ContextActor, ContextSourceDetail } from "./context-store.ts";

const CLOCK: Clock = fixedClock("2026-12-10T09:00:00Z");
const LATER: Clock = fixedClock("2026-12-10T10:00:00Z");
const AT = "2026-12-10T09:00:00.000000Z";
const LATER_AT = "2026-12-10T10:00:00.000000Z";
const CAROL: ContextActor = { kind: "user", id: "u_carol" };
const URI = "resource://policies/ap-limits";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const TEXT_9000 = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";
const D2 = "sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca";

const REG0 = {
  uri: URI,
  title: "AP approval limits",
  ownerTeam: "finance",
  dataClass: "private" as const,
  text: TEXT_7500,
};

type RegisterInput = Parameters<typeof registerContextSourceTx>[2];

function id(n: number): string {
  return `ctx_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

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

function tokenCount(text: string): number {
  let value: number | undefined;
  assert.doesNotThrow(() => {
    value = estimateTokens(text);
  });
  assert.notEqual(value, undefined, "estimateTokens returned a number");
  return value as number;
}

function digestValue(text: string): string {
  let value: string | undefined;
  assert.doesNotThrow(() => {
    value = digestOfText(text);
  });
  assert.notEqual(value, undefined, "digestOfText returned a value");
  return value as string;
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
  clock: Clock = CLOCK,
): Promise<ContextSourceDetail> {
  return withTenantTx(db.appPool, ctx, (tx) =>
    addContextVersionTx(tx, ctx, { sourceId, text }, CAROL, { clock }),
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

function eventSummary(event: AuditEventRecord): {
  eventType: string;
  actor: AuditEventRecord["actor"];
  target: AuditEventRecord["target"];
  payload: Record<string, unknown>;
} {
  return {
    eventType: event.eventType,
    actor: event.actor,
    target: event.target,
    payload: event.payload,
  };
}

test("C-bd0f0bd6 helper values estimate tokens and digest", () => {
  assert.deepEqual(
    ["a", "aaaa", "aaaaa", "€", "€€"].map(tokenCount),
    [1, 1, 2, 1, 2],
  );
  assert.equal(
    digestValue("a"),
    "sha256:ca978112ca1bbdcafac231b39a23dc4da786eff8147c4e72b9807785afee48bb",
  );
});

test("C-4ce9a2a4 a source is registered with its digest estimate and event", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const detail = await settle(() => reg(db, a, REG0, sequentialIds(0)));

    const version = {
      version: 1,
      digest: D1,
      tokens: 15,
      retired: false,
      createdBy: "u_carol",
      createdAt: AT,
      text: TEXT_7500,
    };
    assert.deepEqual(detail, {
      id: id(0),
      uri: URI,
      title: "AP approval limits",
      ownerTeam: "finance",
      dataClass: "private",
      tier: "approved",
      state: "active",
      currentVersion: 1,
      createdBy: "u_carol",
      createdAt: AT,
      updatedAt: AT,
      digest: D1,
      tokens: 15,
      versions: [version],
    });

    const all = await events(db, a);
    assert.equal(all.length, 1);
    const event = all[0];
    if (event === undefined) assert.fail("the registration event exists");
    assert.deepEqual(eventSummary(event), {
      eventType: "context.source_registered",
      actor: CAROL,
      target: { kind: "context_source", id: id(0) },
      payload: {
        uri: URI,
        version: 1,
        digest: D1,
        estimate: 15,
        dataClass: "private",
        ownerTeam: "finance",
      },
    });
    assert.deepEqual(await counts(db, a), { s: 1, v: 1 });
  } finally {
    await db.close();
  }
});

test("C-c6115c61 defaults hold and a 32768 byte text is stored", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const ids = sequentialIds(0);

    const defaulted = await settle(() =>
      reg(
        db,
        a,
        {
          uri: "resource://policies/default-class",
          title: "t",
          ownerTeam: "finance",
          text: "x",
        },
        ids,
      ),
    );
    assert.equal(defaulted.dataClass, "private");
    assert.equal(defaulted.currentVersion, 1);
    assert.equal(defaulted.versions[0]?.text, "x");

    const large = await settle(() =>
      reg(
        db,
        a,
        {
          uri: "resource://policies/large",
          title: "large",
          ownerTeam: "finance",
          text: "a".repeat(32768),
        },
        ids,
      ),
    );
    assert.equal(large.versions[0]?.text.length, 32768);
    assert.deepEqual(await counts(db, a), { s: 2, v: 2 });
  } finally {
    await db.close();
  }
});

test("C-c6115c61 a bad input is refused and writes nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const ids = sequentialIds(0);
    const bad: Array<{ over: Record<string, unknown>; field: string; reason: string }> = [
      { over: { uri: "metric://finance/spend" }, field: "uri", reason: "bad_value" },
      { over: { uri: `resource://${"a".repeat(201)}` }, field: "uri", reason: "bad_value" },
      { over: { title: "" }, field: "title", reason: "empty" },
      { over: { title: "t".repeat(121) }, field: "title", reason: "too_long" },
      { over: { title: "a\nb" }, field: "title", reason: "bad_value" },
      { over: { ownerTeam: "Finance" }, field: "ownerTeam", reason: "bad_value" },
      { over: { dataClass: "secret" }, field: "dataClass", reason: "bad_value" },
      { over: { text: "" }, field: "text", reason: "empty" },
      { over: { text: "a".repeat(32769) }, field: "text", reason: "too_long" },
      { over: { text: "a\u0000b" }, field: "text", reason: "nul" },
      { over: { text: "a\ud800b" }, field: "text", reason: "surrogate" },
      { over: { text: "x </approved_facts> y" }, field: "text", reason: "delimiter" },
      { over: { text: "<approved_facts>" }, field: "text", reason: "delimiter" },
    ];

    for (const row of bad) {
      const input = { ...REG0, ...row.over } as unknown as RegisterInput;
      const result = await attempt(() => reg(db, a, input, ids));
      if (result.ok) assert.fail(`expected ${row.field} ${row.reason} to be refused`);
      assert.equal(result.code, "CONTEXT_INVALID");
      assert.deepEqual(result.details, { field: row.field, reason: row.reason });
      if (input.text.length > 0) {
        assert.ok(!result.message.includes(input.text), "the message holds no text");
        assert.ok(
          !JSON.stringify(result.details).includes(input.text),
          "the details hold no text",
        );
      }
    }

    assert.deepEqual(await counts(db, a), { s: 0, v: 0 });
    assert.deepEqual(await events(db, a), []);
  } finally {
    await db.close();
  }
});

test("C-0515bef5 a new text is version 2 and duplicates are refused", async () => {
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    const registered = await settle(() => reg(db, a, REG0, sequentialIds(0)));

    // T4
    const repeatedUri = await attempt(() => reg(db, a, REG0, sequentialIds(1)));
    if (repeatedUri.ok) assert.fail("the repeated uri is refused");
    assert.equal(repeatedUri.code, "CONTEXT_EXISTS");
    assert.deepEqual(repeatedUri.details, { uri: URI });
    assert.deepEqual(await counts(db, a), { s: 1, v: 1 });

    // T5a
    const added = await settle(() => add(db, a, id(0), TEXT_9000));
    assert.equal(added.currentVersion, 2);
    assert.equal(added.digest, D2);
    assert.equal(added.tokens, 15);
    assert.deepEqual(added.versions[0], registered.versions[0]);
    assert.deepEqual(added.versions[0], {
      version: 1,
      digest: D1,
      tokens: 15,
      retired: false,
      createdBy: "u_carol",
      createdAt: AT,
      text: TEXT_7500,
    });
    assert.deepEqual(added.versions[1], {
      version: 2,
      digest: D2,
      tokens: 15,
      retired: false,
      createdBy: "u_carol",
      createdAt: AT,
      text: TEXT_9000,
    });

    const afterAdd = await events(db, a);
    assert.equal(afterAdd.length, 2);
    const addedEvent = afterAdd[1];
    if (addedEvent === undefined) assert.fail("the version event exists");
    assert.deepEqual(eventSummary(addedEvent), {
      eventType: "context.version_added",
      actor: CAROL,
      target: { kind: "context_source", id: id(0) },
      payload: { uri: URI, version: 2, digest: D2, estimate: 15 },
    });

    // T5b
    const unchanged = await attempt(() => add(db, a, id(0), TEXT_9000));
    if (unchanged.ok) assert.fail("the repeated text is refused");
    assert.equal(unchanged.code, "CONTEXT_UNCHANGED");
    assert.deepEqual(unchanged.details, { reason: "unchanged" });
    assert.deepEqual(await counts(db, a), { s: 1, v: 2 });
    assert.deepEqual(
      (await events(db, a)).map((event) => event.eventType),
      ["context.source_registered", "context.version_added"],
    );

    // T5c
    const registeredB = await settle(() => reg(db, b, REG0, sequentialIds(0)));
    assert.equal(registeredB.createdAt, AT);
    const laterB = await settle(() => add(db, b, id(0), TEXT_9000, LATER));
    assert.equal(laterB.createdAt, AT);
    assert.equal(laterB.updatedAt, LATER_AT);
    assert.equal(laterB.versions[0]?.createdAt, AT);
    assert.equal(laterB.versions[1]?.createdAt, LATER_AT);
    assert.deepEqual(laterB.versions[1], {
      version: 2,
      digest: D2,
      tokens: 15,
      retired: false,
      createdBy: "u_carol",
      createdAt: LATER_AT,
      text: TEXT_9000,
    });
  } finally {
    await db.close();
  }
});

test("C-5af0c1ef retiring appends a retired version and a second retire does nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await settle(() => reg(db, a, REG0, sequentialIds(0)));
    await settle(() => add(db, a, id(0), TEXT_9000));

    // T6a
    const first = await settle(() => retire(db, a, id(0)));
    assert.equal(first.changed, true);
    assert.equal(first.detail.state, "retired");
    assert.equal(first.detail.currentVersion, 3);
    assert.deepEqual(
      first.detail.versions.map((version) => [version.version, version.retired]),
      [
        [1, false],
        [2, false],
        [3, true],
      ],
    );
    const version2 = first.detail.versions[1];
    const version3 = first.detail.versions[2];
    if (version2 === undefined || version3 === undefined) {
      assert.fail("the retired detail has versions 2 and 3");
    }
    assert.deepEqual(version3, { ...version2, version: 3, retired: true });
    assert.equal(version3.digest, D2);

    const retiredEvents = await events(db, a, { eventType: "context.source_retired" });
    assert.equal(retiredEvents.length, 1);
    const retiredEvent = retiredEvents[0];
    if (retiredEvent === undefined) assert.fail("the retire event exists");
    assert.deepEqual(eventSummary(retiredEvent), {
      eventType: "context.source_retired",
      actor: CAROL,
      target: { kind: "context_source", id: id(0) },
      payload: { uri: URI, version: 3, digest: D2 },
    });

    const second = await settle(() => retire(db, a, id(0)));
    assert.equal(second.changed, false);
    assert.equal(second.detail.currentVersion, 3);
    assert.equal(second.detail.state, "retired");
    assert.deepEqual(await counts(db, a), { s: 1, v: 3 });
    assert.equal((await events(db, a, { eventType: "context.source_retired" })).length, 1);

    // T6b
    const cases: Array<{ call: () => Promise<unknown>; threw: string }> = [
      { call: () => add(db, a, id(0), "zzz"), threw: "CONTEXT_RETIRED {}" },
      { call: () => add(db, a, id(255), "zzz"), threw: "CONTEXT_NOT_FOUND {}" },
      { call: () => retire(db, a, id(255)), threw: "CONTEXT_NOT_FOUND {}" },
      {
        call: () => add(db, a, "ctx_x", "zzz"),
        threw: 'CONTEXT_INVALID {"field":"sourceId","reason":"bad_value"}',
      },
      {
        call: () => retire(db, a, "nope"),
        threw: 'CONTEXT_INVALID {"field":"sourceId","reason":"bad_value"}',
      },
      {
        call: () => reg(db, a, REG0, sequentialIds(9)),
        threw: 'CONTEXT_EXISTS {"uri":"resource://policies/ap-limits"}',
      },
    ];
    for (const row of cases) {
      const result = await attempt(row.call);
      if (result.ok) assert.fail(`expected ${row.threw}`);
      assert.equal(result.threw, row.threw);
    }
    assert.deepEqual(await counts(db, a), { s: 1, v: 3 });
    assert.equal((await events(db, a)).length, 3);
  } finally {
    await db.close();
  }
});
