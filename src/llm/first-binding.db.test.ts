import assert from "node:assert/strict";
import { test } from "node:test";

import type { Clock } from "../core/index.ts";
import { fixedClock } from "../core/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { recordFirstBindingTx } from "./confirm.ts";

const CLOCK: Clock = fixedClock("2026-12-01T10:00:00.000Z");

const ALICE = { kind: "user", id: "u_alice" } as const;

interface EventRow {
  type: string;
  actor: unknown;
  target: unknown;
  payload: unknown;
}

async function recorded(label: string, run: () => Promise<void>): Promise<void> {
  await assert.doesNotReject(run, label);
}

async function firstBindingEvents(db: TestDatabase, ctx: TenantContext): Promise<EventRow[]> {
  return withTenantTx(db.appPool, ctx, async (tx) => {
    const { rows } = await tx.query<EventRow>(
      `SELECT event_type AS type, actor, target, payload
         FROM ursitoare.audit_event
        WHERE event_type = 'llm.first_binding'
        ORDER BY seq`,
    );
    return rows;
  });
}

test("C-d101d3c5 B1 records one event with two flows in order and count two", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const flows = [
      { flowId: "triage-named", flags: ["widens_residency"] },
      { flowId: "rf-1-core", flags: [] },
    ];
    await recorded("B1 the call completes", () =>
      withTenantTx(db.appPool, a, (tx) =>
        recordFirstBindingTx(
          tx,
          a,
          { name: "fast", alias: "production", version: 1, flows },
          ALICE,
          { clock: CLOCK },
        ),
      ),
    );
    assert.deepEqual(await firstBindingEvents(db, a), [
      {
        type: "llm.first_binding",
        actor: ALICE,
        target: { kind: "node_profile", id: "fast" },
        payload: {
          name: "fast",
          alias: "production",
          version: 1,
          flows,
          count: 2,
        },
      },
    ]);
  } finally {
    await db.close();
  }
});

test("C-d101d3c5 B2 caps the audited flows at fifty and counts all fifty-one", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const flows = Array.from({ length: 51 }, (_, index) => ({
      flowId: `f-${String(index + 1).padStart(2, "0")}`,
      flags: ["widens_residency"],
    }));
    await recorded("B2 the call completes", () =>
      withTenantTx(db.appPool, a, (tx) =>
        recordFirstBindingTx(
          tx,
          a,
          { name: "fast", alias: "production", version: 1, flows },
          ALICE,
          { clock: CLOCK },
        ),
      ),
    );
    const events = await firstBindingEvents(db, a);
    assert.equal(events.length, 1, "B2 one event");
    assert.deepEqual(events[0], {
      type: "llm.first_binding",
      actor: ALICE,
      target: { kind: "node_profile", id: "fast" },
      payload: {
        name: "fast",
        alias: "production",
        version: 1,
        flows: flows.slice(0, 50),
        count: 51,
      },
    });
  } finally {
    await db.close();
  }
});

test("C-d101d3c5 B3 appends nothing for an empty list and nothing after a rollback", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    await recorded("B3 the empty call completes", () =>
      withTenantTx(db.appPool, a, (tx) =>
        recordFirstBindingTx(
          tx,
          a,
          { name: "fast", alias: "production", version: 1, flows: [] },
          ALICE,
          { clock: CLOCK },
        ),
      ),
    );
    assert.deepEqual(await firstBindingEvents(db, a), [], "B3 an empty list appends no event");

    await assert.rejects(
      withTenantTx(db.appPool, a, async (tx) => {
        await recordFirstBindingTx(
          tx,
          a,
          {
            name: "fast",
            alias: "production",
            version: 1,
            flows: [{ flowId: "triage-named", flags: ["widens_residency"] }],
          },
          ALICE,
          { clock: CLOCK },
        );
        throw new Error("abort");
      }),
      { message: "abort" },
    );
    assert.deepEqual(await firstBindingEvents(db, a), [], "B3 the rollback leaves no event");
  } finally {
    await db.close();
  }
});
