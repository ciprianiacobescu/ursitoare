import assert from "node:assert/strict";
import { test } from "node:test";

import { AuditError, listAuditEvents } from "../audit/index.ts";
import type { AuditEventFilter, AuditEventRecord } from "../audit/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import {
  addContextVersionTx,
  headsOfContextSources,
  readContextFacts,
  readContextVersions,
  recordContextAssembly,
  registerContextSourceTx,
  retireContextSourceTx,
} from "./context-store.ts";
import type {
  ContextActor,
  ContextAssemblyEntry,
  ContextHead,
  ContextSourceDetail,
} from "./context-store.ts";

const CLOCK: Clock = fixedClock("2026-12-10T09:00:00Z");
const AT = "2026-12-10T09:00:00.000000Z";
const CAROL: ContextActor = { kind: "user", id: "u_carol" };
const ALICE: ContextActor = { kind: "user", id: "u_alice" };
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

const E1: ContextAssemblyEntry = {
  uri: URI,
  version: 2,
  digest: D2,
  estimate: 15,
  status: "included",
};
const E2: ContextAssemblyEntry = {
  uri: "resource://policies/other",
  version: 1,
  digest: `sha256:${"b".repeat(64)}`,
  estimate: 4,
  status: "absent",
};

type RegisterInput = Parameters<typeof registerContextSourceTx>[2];

function id(n: number): string {
  return `ctx_00000000-0000-7000-8000-${n.toString(16).padStart(12, "0")}`;
}

async function settle<T>(call: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await call();
  });
  assert.notEqual(value, undefined, "the call returned a value");
  return value as T;
}

async function completes(call: () => Promise<unknown>): Promise<void> {
  await assert.doesNotReject(async () => {
    await call();
  });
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

function heads(db: TestDatabase, ctx: TenantContext): Promise<ContextHead[]> {
  return withTenantTx(db.appPool, ctx, (tx) => headsOfContextSources(tx, ctx));
}

async function events(
  db: TestDatabase,
  ctx: TenantContext,
  filter?: AuditEventFilter,
): Promise<AuditEventRecord[]> {
  return listAuditEvents(db.appPool, ctx, { filter: filter ?? {}, order: "asc", limit: 50 });
}

test("C-eab487a3 facts and versions are read as stored after add and retire", async () => {
  assert.equal(typeof registerContextSourceTx, "function");
  assert.equal(typeof addContextVersionTx, "function");
  assert.equal(typeof retireContextSourceTx, "function");
  assert.equal(typeof readContextFacts, "function");
  assert.equal(typeof readContextVersions, "function");
  assert.equal(typeof headsOfContextSources, "function");
  const db = await withTestDatabase();
  try {
    const { a, b } = await seedTwoTenants(db);
    await settle(() => reg(db, a, REG0, sequentialIds(0)));
    await settle(() => add(db, a, id(0), TEXT_9000));

    // T15a
    const facts = await settle(() => readContextFacts(db.appPool, a, [URI, "resource://none"]));
    assert.equal(facts.size, 1, "only the registered uri has a fact");
    assert.equal(facts.has("resource://none"), false, "an unknown uri has no entry");
    assert.deepEqual(facts.get(URI), {
      sourceId: id(0),
      uri: URI,
      version: 2,
      text: TEXT_9000,
      digest: D2,
      tokens: 15,
      dataClass: "private",
      retired: false,
      versionCreatedAt: AT,
    });

    const versions = await settle(() =>
      readContextVersions(db.appPool, a, [
        { uri: URI, version: 1 },
        { uri: URI, version: 9 },
      ]),
    );
    assert.equal(versions.size, 1, "only the stored version has an entry");
    assert.equal(versions.has(`${URI}@9`), false, "a missing version has no entry");
    assert.deepEqual(versions.get(`${URI}@1`), {
      uri: URI,
      version: 1,
      text: TEXT_7500,
      digest: D1,
      tokens: 15,
    });

    const headsBefore = await settle(() => heads(db, a));
    assert.deepEqual(headsBefore, [{ uri: URI, dataClass: "private", retired: false }]);

    // T15b
    await settle(() => retire(db, a, id(0)));

    const factsAfter = await settle(() =>
      readContextFacts(db.appPool, a, [URI, "resource://none"]),
    );
    assert.equal(factsAfter.size, 1, "only the registered uri has a fact");
    assert.equal(factsAfter.has("resource://none"), false, "an unknown uri has no entry");
    assert.deepEqual(factsAfter.get(URI), {
      sourceId: id(0),
      uri: URI,
      version: 3,
      text: TEXT_9000,
      digest: D2,
      tokens: 15,
      dataClass: "private",
      retired: true,
      versionCreatedAt: AT,
    });

    const versionsAfter = await settle(() =>
      readContextVersions(db.appPool, a, [
        { uri: URI, version: 1 },
        { uri: URI, version: 9 },
      ]),
    );
    assert.equal(versionsAfter.size, 1, "only the stored version has an entry");
    assert.equal(versionsAfter.has(`${URI}@9`), false, "a missing version has no entry");
    assert.deepEqual(versionsAfter.get(`${URI}@1`), {
      uri: URI,
      version: 1,
      text: TEXT_7500,
      digest: D1,
      tokens: 15,
    });

    const headsAfter = await settle(() => heads(db, a));
    assert.deepEqual(headsAfter, [{ uri: URI, dataClass: "private", retired: true }]);

    const factsB = await settle(() => readContextFacts(db.appPool, b, [URI, "resource://none"]));
    assert.equal(factsB.size, 0, "tenant B reads no facts");
    const versionsB = await settle(() =>
      readContextVersions(db.appPool, b, [
        { uri: URI, version: 1 },
        { uri: URI, version: 9 },
      ]),
    );
    assert.equal(versionsB.size, 0, "tenant B reads no versions");
    const headsB = await settle(() => heads(db, b));
    assert.deepEqual(headsB, [], "tenant B reads no heads");
  } finally {
    await db.close();
  }
});

test("C-a495869a an assembly event lists entries in order without text", async () => {
  assert.equal(typeof recordContextAssembly, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await completes(() =>
      recordContextAssembly(db.appPool, a, {
        runId: "r_1",
        nodeId: "ex",
        actor: ALICE,
        entries: [E1, E2],
      }),
    );

    const assembled = await events(db, a, { eventType: "context.assembled" });
    assert.equal(assembled.length, 1, "one assembly event exists");
    const event = assembled[0];
    if (event === undefined) assert.fail("the assembly event exists");
    assert.deepEqual(
      {
        eventType: event.eventType,
        actor: event.actor,
        target: event.target,
        payload: event.payload,
      },
      {
        eventType: "context.assembled",
        actor: ALICE,
        target: { kind: "run", id: "r_1" },
        payload: { nodeId: "ex", entries: [E1, E2] },
      },
    );
    const payloadText = JSON.stringify(event.payload);
    assert.ok(!payloadText.includes(TEXT_7500), "the payload holds no source text");
    assert.ok(!payloadText.includes(TEXT_9000), "the payload holds no source text");
  } finally {
    await db.close();
  }
});

test("C-a495869a an empty assembly writes nothing and an oversized one is refused", async () => {
  assert.equal(typeof recordContextAssembly, "function");
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);

    // T18b
    await completes(() =>
      recordContextAssembly(db.appPool, a, {
        runId: "r_2",
        nodeId: "ex",
        actor: ALICE,
        entries: [],
      }),
    );
    assert.deepEqual(await events(db, a), [], "the empty entry list writes no event");

    const big: ContextAssemblyEntry[] = Array.from({ length: 120 }, (_, index) => ({
      uri: `resource://p/${"a".repeat(150)}${index}`,
      version: 1,
      digest: `sha256:${"c".repeat(64)}`,
      estimate: 1,
      status: "included",
    }));
    await assert.rejects(
      async () => {
        await recordContextAssembly(db.appPool, a, {
          runId: "r_3",
          nodeId: "ex",
          actor: ALICE,
          entries: big,
        });
      },
      (error: unknown) => {
        assert.ok(error instanceof AuditError, "the audit error escapes");
        assert.equal(error.code, "AUDIT_EVENT_INVALID");
        assert.deepEqual(error.details, { reason: "payload_too_large" });
        return true;
      },
    );
    assert.deepEqual(await events(db, a), [], "the oversized entry list writes no event");
  } finally {
    await db.close();
  }
});
