import assert from "node:assert/strict";
import type { QueryResultRow } from "pg";
import { test } from "node:test";

import { InterpreterError } from "../../interpreter/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import { createLlmPort } from "./port.ts";
import type { PortRig } from "../../../test/support/llm-port/rig.ts";
import { CALL, D_REQ, startPortRig } from "../../../test/support/llm-port/rig.ts";

assert.equal(typeof createLlmPort, "function");
assert.equal(typeof startPortRig, "function");

const REF_REQ2 = "c15a8858f40871a037f764dad0af526b0c467b5b0d46bf54834a84b5bc34d1c1";
const REF_RESP = "31491e5f1a38842474465a460504070aa5ea5db6ba664836ae6f8d748555f510";
const D_REQ2 = "6c53d7eb00e488e4ec2336add6c8b298e33219ccd648b388500c6b7d731d99fc";

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  decision: string;
  run_id: string | null;
  node_id: string | null;
}

interface AttemptRow {
  outcome: string;
  requestDigest: string;
}

interface CallRow extends QueryResultRow {
  call_id: string;
  state: string;
  request_digest: string;
  request_ref: string | null;
  response_ref: string | null;
  taint: string[];
  attempts: AttemptRow[];
  reissue_count: number;
  supersedes: string | null;
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the call resolved to a value");
  return value;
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

async function decisionRows(rig: PortRig, runId: string): Promise<DecisionRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, decision, run_id, node_id
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY decided_at, decision_id`,
      [rig.ctx.tenantId, runId],
    );
    return result.rows;
  });
}

async function callRows(rig: PortRig, runId: string): Promise<CallRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<CallRow>(
      `SELECT call_id, state, request_digest, request_ref, response_ref, taint,
              attempts, reissue_count, supersedes
         FROM ursitoare.llm_call
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY call_id`,
      [rig.ctx.tenantId, runId],
    );
    return result.rows;
  });
}

test("C-63860f56 A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts", async () => {
  assert.equal(typeof createLlmPort, "function");
  assert.equal(typeof startPortRig, "function");

  const rig = await settle(() => startPortRig());
  try {
    await settle(() => rig.runOf("r_1"));

    const first = await settle(() => rig.port.call(CALL));
    assert.equal(first.reused, false, "the first call is not a reuse");
    assert.equal(first.callId, "r_1:extract:0:0:1:0");

    const repeat = await settle(() => rig.port.call(CALL));
    const decisions = await decisionRows(rig, "r_1");
    assert.equal(decisions.length, 2, "two allow decision rows exist");
    assert.ok(decisions.every((row) => row.decision === "allow"), "both decisions allow the call");
    const firstDecision = decisions.find((row) => row.decision_id === first.decisionId);
    assert.ok(firstDecision !== undefined, "the first decision is recorded");
    assert.equal(firstDecision.decision, "allow");
    assert.equal(firstDecision.run_id, "r_1");
    assert.equal(firstDecision.node_id, "extract");
    const newId = decisions.find((row) => row.decision_id !== first.decisionId)?.decision_id;
    assert.ok(newId !== undefined, "the repeat re-checks policy with a new decision");
    assert.deepEqual(repeat, {
      responseRef: REF_RESP,
      usage: { inputTokens: 11, outputTokens: 18 },
      snapshotReported: "haiku-2026-12-01-b",
      costMicros: 101,
      currency: "USD",
      callId: "r_1:extract:0:0:1:0",
      decisionId: newId,
      reused: true,
    });
    assert.ok(!JSON.stringify(repeat).includes("Acme"), "the outcome holds no text");
    assert.deepEqual(rig.events, ["check", "begin", "sendStream", "complete", "check", "begin"]);

    const rows = await callRows(rig, "r_1");
    assert.equal(rows.length, 1, "one journal row exists");
    const row = rows[0];
    assert.ok(row !== undefined, "the journal row exists");
    assert.equal(row.call_id, "r_1:extract:0:0:1:0");
    assert.equal(row.state, "received");
    assert.equal(row.request_digest, D_REQ);
    assert.equal(row.response_ref, REF_RESP);
    assert.deepEqual(row.taint, ["extracted"]);
    assert.equal(row.attempts.length, 1);
    assert.equal(row.reissue_count, 0);
    assert.equal(row.supersedes, null);
    const fakeCalls = rig.fake.calls();
    assert.equal(fakeCalls.length, 1, "the fake saw one call");
    const fakeCall = fakeCalls[0];
    assert.ok(fakeCall !== undefined, "the fake call exists");
    assert.equal(fakeCall.callHeader, "r_1:extract:0:0:1:0");
    assert.equal(fakeCall.bodySha256, D_REQ);

    const error = await rejection(
      rig.port.call(rig.callOf({ messages: [{ role: "user", content: "U-B" }] })),
    );
    assert.equal(error.code, "INTERPRETER_LLM_FAILED");
    assert.equal(error.message, "llm call failed");
    assert.equal(error.node, "extract");
    assert.equal(error.details.reason, "journal_mismatch");
    const afterDecisions = await decisionRows(rig, "r_1");
    assert.equal(afterDecisions.length, 3, "three allow decision rows exist");
    assert.ok(
      afterDecisions.every((row) => row.decision === "allow"),
      "all three decisions allow the call",
    );
    const afterMismatch = await callRows(rig, "r_1");
    assert.equal(afterMismatch.length, 1, "the mismatch wrote no journal row");
    const still = afterMismatch[0];
    assert.ok(still !== undefined, "the original row exists");
    assert.equal(still.state, "received");
    assert.equal(still.request_digest, D_REQ);
    assert.equal(rig.fake.calls().length, 1, "the mismatch sent nothing to the provider");
  } finally {
    await rig.close();
  }

  const liveRig = await settle(() => startPortRig());
  try {
    await settle(() => liveRig.runOf("r_3"));
    const pin = CALL.pin;
    assert.ok(pin !== null, "the call has a pin");
    const livePin = { ...pin, onJournalMismatch: "live" as const };
    const first = await settle(() =>
      liveRig.port.call(liveRig.callOf({ runId: "r_3", lineageId: "r_3", pin: livePin })),
    );
    assert.equal(first.reused, false);
    assert.equal(first.callId, "r_3:extract:0:0:1:0");

    const second = await settle(() =>
      liveRig.port.call(
        liveRig.callOf({
          runId: "r_3",
          lineageId: "r_3",
          pin: livePin,
          messages: [{ role: "user", content: "U-B" }],
        }),
      ),
    );
    assert.equal(second.reused, false, "a changed request is sent again under live");
    assert.equal(second.callId, "r_3:extract:0:0:1:1");

    const rows = await callRows(liveRig, "r_3");
    assert.equal(rows.length, 2, "two generations exist");
    const old = rows[0];
    const next = rows[1];
    assert.ok(old !== undefined && next !== undefined, "both generation rows exist");
    assert.equal(old.call_id, "r_3:extract:0:0:1:0");
    assert.equal(old.state, "superseded");
    assert.equal(old.request_digest, D_REQ);
    assert.equal(next.call_id, "r_3:extract:0:0:1:1");
    assert.equal(next.state, "received");
    assert.equal(next.request_digest, D_REQ2);
    assert.equal(next.request_ref, REF_REQ2);
    assert.equal(next.supersedes, old.call_id);
    const fakeCalls = liveRig.fake.calls();
    assert.equal(fakeCalls.length, 2, "the fake saw two calls");
    const secondCall = fakeCalls[1];
    assert.ok(secondCall !== undefined, "the second fake call exists");
    assert.equal(secondCall.callHeader, "r_3:extract:0:0:1:1");
    assert.equal(secondCall.bodySha256, D_REQ2);
  } finally {
    await liveRig.close();
  }

  const keyRig = await settle(() => startPortRig());
  try {
    await settle(() => keyRig.runOf("r_4"));
    await settle(() => keyRig.runOf("r_5"));
    await settle(() => keyRig.runOf("r_6"));

    const fourth = await settle(() =>
      keyRig.port.call(
        keyRig.callOf({ runId: "r_4", lineageId: "r_4", stepAttempt: 2, schemaAttempt: 2 }),
      ),
    );
    assert.equal(fourth.callId, "r_4:extract:0:0:2:1", "the key follows both attempts");
    const fourthCall = keyRig.fake.calls().find((call) => call.callHeader === "r_4:extract:0:0:2:1");
    assert.ok(fourthCall !== undefined, "the fake saw the r_4 call");
    assert.equal(fourthCall.callHeader, "r_4:extract:0:0:2:1");

    await settle(() =>
      keyRig.port.call(keyRig.callOf({ runId: "r_5", lineageId: "r_5", kind: "llm.generate" })),
    );
    await settle(() =>
      keyRig.port.call(
        keyRig.callOf({ runId: "r_6", lineageId: "r_6", kind: "llm.decide", taint: [] }),
      ),
    );

    const rows5 = await callRows(keyRig, "r_5");
    assert.equal(rows5.length, 1, "the generate call has one journal row");
    const row5 = rows5[0];
    assert.ok(row5 !== undefined, "the generate row exists");
    assert.deepEqual(row5.taint, ["extracted", "untrusted"]);
    const rows6 = await callRows(keyRig, "r_6");
    assert.equal(rows6.length, 1, "the decide call has one journal row");
    const row6 = rows6[0];
    assert.ok(row6 !== undefined, "the decide row exists");
    assert.deepEqual(row6.taint, ["extracted"]);
  } finally {
    await keyRig.close();
  }
});
