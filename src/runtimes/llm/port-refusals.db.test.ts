import assert from "node:assert/strict";
import { test } from "node:test";
import type { QueryResultRow } from "pg";

import { InterpreterError } from "../../interpreter/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import { createLlmPort } from "./port.ts";
import type { PortRig, PortRigOptions } from "../../../test/support/llm-port/rig.ts";
import { CALL, startPortRig } from "../../../test/support/llm-port/rig.ts";

assert.equal(typeof createLlmPort, "function");
assert.equal(typeof startPortRig, "function");

const REF_REQ = "7f6fe03e50c6d6987050ac1dbadabf5c53fd61963f07a939a4d566b9f11ad111";
const RUN_ID = "r_1";
const MARKER = "SECRET" + "-7f3a";

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  decision: string;
  reasons: string[];
  errors: string[];
  permit: Record<string, unknown> | null;
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the call resolved to a value");
  return value;
}

async function withRig<T>(opts: PortRigOptions, fn: (rig: PortRig) => Promise<T>): Promise<T> {
  const rig = await settle(() => startPortRig(opts));
  try {
    await settle(() => rig.runOf(RUN_ID));
    return await fn(rig);
  } finally {
    await rig.close();
  }
}

async function rejection(promise: Promise<unknown>): Promise<InterpreterError> {
  let caught: InterpreterError | undefined;
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof InterpreterError, "the call rejected with an InterpreterError");
    caught = error;
    return true;
  });
  assert.ok(caught !== undefined, "the call rejected");
  return caught;
}

async function decisionRows(rig: PortRig): Promise<DecisionRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, decision, reasons, errors, permit
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY decided_at, decision_id`,
      [rig.ctx.tenantId, RUN_ID],
    );
    return result.rows;
  });
}

async function countRows(rig: PortRig, table: "policy_decision" | "llm_call"): Promise<number> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query(
      `SELECT 1 FROM ursitoare.${table} WHERE tenant_id = $1 AND run_id = $2`,
      [rig.ctx.tenantId, RUN_ID],
    );
    return result.rowCount ?? 0;
  });
}

async function writesNothing(rig: PortRig): Promise<void> {
  assert.equal(await countRows(rig, "policy_decision"), 0, "no decision row was written");
  assert.equal(await countRows(rig, "llm_call"), 0, "no journal row was written");
  const payload = await settle(() => rig.deps.store.getPayload(rig.ctx, REF_REQ));
  assert.equal(payload, null, "no request payload was stored");
  assert.deepEqual(rig.fake.calls(), [], "the fake saw no call");
  assert.deepEqual(rig.events, [], "no event was recorded");
}

test("C-a57b6888 Unknown principals, missing pins and denials leave no journal row", async () => {
  assert.equal(typeof createLlmPort, "function");
  assert.equal(typeof startPortRig, "function");

  await withRig({ policies: [] }, async (rig) => {
    const error = await rejection(rig.port.call(CALL));
    assert.equal(error.code, "INTERPRETER_LLM_DENIED");
    assert.equal(error.message, "llm call is not permitted");
    assert.equal(error.node, "extract");
    const decisions = await decisionRows(rig);
    assert.equal(decisions.length, 1, "one deny decision row exists");
    const decision = decisions[0];
    assert.ok(decision !== undefined, "the deny row exists");
    assert.equal(decision.decision, "deny");
    assert.deepEqual(decision.reasons, []);
    assert.deepEqual(decision.errors, []);
    assert.equal(decision.permit, null);
    assert.deepEqual(error.details, { reason: "policy", decisionId: decision.decision_id });
    assert.equal(await countRows(rig, "llm_call"), 0, "no journal row was written");
    const payload = await settle(() => rig.deps.store.getPayload(rig.ctx, REF_REQ));
    assert.equal(payload, null, "no request payload was stored");
    assert.deepEqual(rig.fake.calls(), [], "the fake saw no call");
    assert.deepEqual(rig.events, ["check"], "only the policy was checked");
  });

  await withRig({ principals: async () => null }, async (rig) => {
    const error = await rejection(rig.port.call(CALL));
    assert.equal(error.code, "INTERPRETER_LLM_DENIED");
    assert.deepEqual(error.details, { reason: "principal_unknown" });
    await writesNothing(rig);
  });

  await withRig({}, async (rig) => {
    const error = await rejection(rig.port.call(rig.callOf({ pin: null })));
    assert.equal(error.code, "INTERPRETER_NO_LLM");
    assert.deepEqual(error.details, { reason: "pin_missing" });
    await writesNothing(rig);
  });

  await withRig(
    {
      principals: async () => {
        throw new Error("db down " + MARKER);
      },
    },
    async (rig) => {
      const error = await rejection(rig.port.call(CALL));
      assert.equal(error.code, "INTERPRETER_LLM_FAILED");
      assert.deepEqual(error.details, { reason: "principal_lookup" });
      assert.ok(!error.message.includes(MARKER), "the message holds no secret");
      assert.ok(!JSON.stringify(error.details).includes(MARKER), "the details hold no secret");
      await writesNothing(rig);
    },
  );
});
