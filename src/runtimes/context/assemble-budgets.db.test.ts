import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock } from "../../core/index.ts";
import { InterpreterError } from "../../interpreter/index.ts";
import type { ContextProvenance, ContextRequest } from "../../interpreter/index.ts";
import { startContextRig } from "../../../test/support/context-assembly/rig.ts";
import { parseMaxAge } from "./assemble.ts";

const URI_LIMITS = "resource://policies/ap-limits";
const URI_REGION = "resource://policies/ap-region";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const TEXT_REGION = "AP-REGION-EU: Invoices from EU vendors are paid in EUR within 30 days.";
const D_7500 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";
const D_REGION = "sha256:c4ab46a7c48063812275cecd43d94f395461fe61912897214e4040297779d3d1";

const PROV_1: ContextProvenance = {
  uri: URI_LIMITS,
  version: 1,
  digest: D_7500,
  estimate: 15,
  status: "included",
};

const PROV_REGION: ContextProvenance = {
  uri: URI_REGION,
  version: 1,
  digest: D_REGION,
  estimate: 18,
  status: "included",
};

async function settle<T>(call: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await call();
  });
  assert.notEqual(value, undefined, "the call returned a value");
  return value as T;
}

async function rejectsContext(
  call: () => Promise<unknown>,
  expected: { node: string | null; details: Record<string, string> },
): Promise<void> {
  await assert.rejects(call(), (error: unknown) => {
    assert.ok(error instanceof InterpreterError, "the error is an InterpreterError");
    assert.equal(error.code, "INTERPRETER_LLM_FAILED");
    assert.equal(error.message, "context assembly failed");
    assert.equal(error.node, expected.node);
    assert.deepEqual(error.details, expected.details);
    const serialised = JSON.stringify({ message: error.message, details: error.details });
    for (const secret of ["SECRET-7f3a", "AP-LIMIT-7500", "AP-REGION-EU", "sha256:"]) {
      assert.ok(!serialised.includes(secret), `the error leaks ${secret}`);
    }
    return true;
  });
}

test("C-3dd7f2ec age is measured from the head version", async () => {
  const rig = await settle(() => startContextRig());
  try {
    const entriesWithAge = (maxAge: string) => [
      { source: URI_LIMITS, tier: "approved", budget: { max_age: maxAge } },
    ];

    await rejectsContext(
      () =>
        rig
          .portWith({ clock: fixedClock("2026-12-10T11:00:00Z") })
          .assemble(rig.requestOf({ runId: "r_a9_1", entries: entriesWithAge("1h") })),
      { node: "ex", details: { reason: "context_stale", source: URI_LIMITS } },
    );
    assert.equal((await settle(() => rig.decisions("r_a9_1"))).length, 1);
    assert.deepEqual(await settle(() => rig.events("r_a9_1")), []);

    const exactlyOneHour = await settle(() =>
      rig
        .portWith({ clock: fixedClock("2026-12-10T10:00:00Z") })
        .assemble(rig.requestOf({ runId: "r_a9_2", entries: entriesWithAge("1h") })),
    );
    assert.deepEqual(exactlyOneHour, [PROV_1]);
    assert.equal((await settle(() => rig.events("r_a9_2"))).length, 1);

    await rejectsContext(
      () =>
        rig
          .portWith({ clock: fixedClock("2026-12-10T10:00:01Z") })
          .assemble(rig.requestOf({ runId: "r_a9_3", entries: entriesWithAge("1h") })),
      { node: "ex", details: { reason: "context_stale", source: URI_LIMITS } },
    );
    assert.equal((await settle(() => rig.decisions("r_a9_3"))).length, 1);
    assert.deepEqual(await settle(() => rig.events("r_a9_3")), []);

    const twentyNineDays = await settle(() =>
      rig
        .portWith({ clock: fixedClock("2027-01-08T09:00:00Z") })
        .assemble(rig.requestOf({ runId: "r_a9_4", entries: entriesWithAge("30d") })),
    );
    assert.deepEqual(twentyNineDays, [PROV_1]);
    assert.equal((await settle(() => rig.events("r_a9_4"))).length, 1);

    await rejectsContext(
      () =>
        rig
          .portWith({ clock: fixedClock("2027-01-10T09:00:00Z") })
          .assemble(rig.requestOf({ runId: "r_a9_5", entries: entriesWithAge("30d") })),
      { node: "ex", details: { reason: "context_stale", source: URI_LIMITS } },
    );
    assert.equal((await settle(() => rig.decisions("r_a9_5"))).length, 1);
    assert.deepEqual(await settle(() => rig.events("r_a9_5")), []);
  } finally {
    await rig.close();
  }
});

test("C-0856e974 budgets fail nothing is cut and a malformed entry is invalid", async () => {
  const rig = await settle(() => startContextRig());
  try {
    await rejectsContext(
      () =>
        rig.port.assemble(
          rig.requestOf({
            runId: "r_a10_1",
            entries: [
              { source: URI_LIMITS, tier: "approved", budget: { max_tokens: 10 } },
            ],
          }),
        ),
      { node: "ex", details: { reason: "context_fact_over_budget", source: URI_LIMITS } },
    );
    assert.deepEqual(await settle(() => rig.events("r_a10_1")), []);

    const atMaxTokens = await settle(() =>
      rig.port.assemble(
        rig.requestOf({
          runId: "r_a10_2",
          entries: [
            { source: URI_LIMITS, tier: "approved", budget: { max_tokens: 15 } },
          ],
        }),
      ),
    );
    assert.deepEqual(atMaxTokens, [PROV_1]);

    const bothEntries = [
      { source: URI_LIMITS, tier: "approved" },
      { source: URI_REGION, tier: "approved" },
    ];

    await rejectsContext(
      () =>
        rig.port.assemble(
          rig.requestOf({
            runId: "r_a10_3",
            entries: bothEntries,
            totalTokens: 32,
          }),
        ),
      { node: "ex", details: { reason: "context_over_budget" } },
    );
    assert.deepEqual(await settle(() => rig.events("r_a10_3")), []);

    const withinTotal = await settle(() =>
      rig.port.assemble(
        rig.requestOf({
          runId: "r_a10_4",
          entries: bothEntries,
          totalTokens: 33,
        }),
      ),
    );
    assert.deepEqual(withinTotal, [PROV_1, PROV_REGION]);
    const block = await settle(() => rig.port.render(rig.ctx, withinTotal));
    assert.ok(block.includes(TEXT_7500), "the block holds TEXT_7500 whole");
    assert.ok(block.includes(TEXT_REGION), "the block holds TEXT_REGION whole");

    const malformed: Array<Partial<ContextRequest>> = [
      {
        runId: "r_a11_1",
        entries: [
          { source: URI_LIMITS, tier: "approved", budget: { max_age: "90m" } },
        ],
      },
      {
        runId: "r_a11_2",
        entries: [{ source: `resource://x\u0000`, tier: "approved" }],
      },
      {
        runId: "r_a11_3",
        entries: [
          { source: URI_LIMITS, tier: "approved", budget: { max_tokens: 0 } },
        ],
      },
      {
        runId: "r_a11_4",
        entries: [{ source: URI_LIMITS, tier: "approved" }],
        totalTokens: 0,
      },
    ];
    for (const row of malformed) {
      const runId = row.runId;
      if (runId === undefined) assert.fail("the malformed row names a run");
      await rejectsContext(() => rig.port.assemble(rig.requestOf(row)), {
        node: "ex",
        details: { reason: "context_invalid" },
      });
      assert.equal((await settle(() => rig.decisions(runId))).length, 0, "no decision row");
      assert.deepEqual(await settle(() => rig.events(runId)), [], "no event");
    }

    const ages: [string, number | null][] = [
      ["1h", 3_600_000],
      ["30d", 2_592_000_000],
      ["90m", null],
      ["0h", null],
      ["100000h", null],
      ["99999d", 8_639_913_600_000],
    ];
    for (const [text, expected] of ages) {
      let value: number | null | undefined;
      assert.doesNotThrow(
        () => {
          value = parseMaxAge(text);
        },
        `parseMaxAge(${text}) must not throw`,
      );
      assert.equal(value, expected, `parseMaxAge(${text})`);
    }
  } finally {
    await rig.close();
  }
});
