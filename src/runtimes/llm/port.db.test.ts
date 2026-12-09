import assert from "node:assert/strict";
import type { QueryResultRow } from "pg";
import { test } from "node:test";

import type { CallAttempt } from "../../llm/index.ts";
import { payloadDigest } from "../../runs/index.ts";
import type { PayloadValue } from "../../runs/index.ts";
import { withTenantTx } from "../../tenancy/index.ts";
import { createLlmPort } from "./port.ts";
import type { PortRig } from "../../../test/support/llm-port/rig.ts";
import { CALL, D_REQ, REQUEST, startPortRig } from "../../../test/support/llm-port/rig.ts";

assert.equal(typeof createLlmPort, "function");
assert.equal(typeof startPortRig, "function");

const REF_REQ = "7f6fe03e50c6d6987050ac1dbadabf5c53fd61963f07a939a4d566b9f11ad111";
const REF_RESP = "31491e5f1a38842474465a460504070aa5ea5db6ba664836ae6f8d748555f510";
const TEXT_DIGEST = "44015a8644fb73fa0d8ce246071c386cd447089667fa20ff5dd038d4d7529307";
const SERVICE_ID = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const RESPONSE_PAYLOAD = {
  text: '{"vendor":"Acme"}',
  usage: { inputTokens: 11, outputTokens: 18 },
  snapshotReported: "haiku-2026-12-01-b",
};

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  action: string;
  principal: string;
  resource: string;
  run_id: string | null;
  node_id: string | null;
  decision: string;
  reasons: string[];
  errors: string[];
  permit: Record<string, unknown> | null;
}

interface CallRow extends QueryResultRow {
  call_id: string;
  state: string;
  request_digest: string;
  request_ref: string | null;
  response_ref: string | null;
  response_digest: string | null;
  model_alias: string;
  provider_id: string;
  snapshot_resolved: string;
  snapshot_reported: string | null;
  input_tokens: string;
  output_tokens: string;
  cost_micros: string;
  currency: string | null;
  taint: string[];
  attempts: CallAttempt[];
  reissue_count: number;
  supersedes: string | null;
  decision_id: string | null;
  error_code: string | null;
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the call resolved to a value");
  return value;
}

async function decisionRows(rig: PortRig): Promise<DecisionRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, action, principal, resource, run_id, node_id, decision,
              reasons, errors, permit
         FROM ursitoare.policy_decision
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY decided_at, decision_id`,
      [rig.ctx.tenantId, CALL.runId],
    );
    return result.rows;
  });
}

async function callRows(rig: PortRig): Promise<CallRow[]> {
  return withTenantTx(rig.db.ownerPool, rig.ctx, async (tx) => {
    const result = await tx.query<CallRow>(
      `SELECT call_id, state, request_digest, request_ref, response_ref, response_digest,
              model_alias, provider_id, snapshot_resolved, snapshot_reported,
              input_tokens::text AS input_tokens, output_tokens::text AS output_tokens,
              cost_micros::text AS cost_micros, currency, taint, attempts, reissue_count,
              supersedes, decision_id, error_code
         FROM ursitoare.llm_call
        WHERE tenant_id = $1 AND run_id = $2
        ORDER BY call_id`,
      [rig.ctx.tenantId, CALL.runId],
    );
    return result.rows;
  });
}

test("C-baa07558 A permitted call is decided, journaled before it is sent and answered by reference", async () => {
  assert.equal(typeof createLlmPort, "function");
  assert.equal(typeof startPortRig, "function");

  const rig = await settle(() => startPortRig());
  try {
    await settle(() => rig.runOf(CALL.runId));
    assert.equal(payloadDigest(REQUEST as unknown as PayloadValue), REF_REQ);
    assert.equal(payloadDigest(RESPONSE_PAYLOAD), REF_RESP);

    const outcome = await settle(() => rig.port.call(CALL));

    const decisions = await decisionRows(rig);
    assert.equal(decisions.length, 1, "one allow decision row exists");
    const decision = decisions[0];
    assert.ok(decision !== undefined, "the decision row exists");
    assert.deepEqual(outcome, {
      responseRef: REF_RESP,
      usage: { inputTokens: 11, outputTokens: 18 },
      snapshotReported: "haiku-2026-12-01-b",
      costMicros: 101,
      currency: "USD",
      callId: "r_1:extract:0:0:1:0",
      decisionId: decision.decision_id,
      reused: false,
    });
    assert.ok(!JSON.stringify(outcome).includes("Acme"), "the outcome holds no text");
    assert.deepEqual(rig.events, ["check", "begin", "sendStream", "complete"]);

    assert.equal(decision.decision_id, outcome.decisionId);
    assert.equal(decision.action, "invoke_llm");
    assert.equal(decision.principal, 'User::"tenant_a/u_carol"');
    assert.equal(decision.resource, 'Block::"tenant_a/rf-1-core/extract"');
    assert.equal(decision.run_id, "r_1");
    assert.equal(decision.node_id, "extract");
    assert.equal(decision.decision, "allow");
    assert.deepEqual(decision.reasons, ["t-allow-llm"]);
    assert.deepEqual(decision.errors, []);
    assert.deepEqual(decision.permit, {
      method: "POST",
      host: "llm.fake.test",
      path: "/v1/messages",
      bodyDigest: D_REQ,
      serviceId: SERVICE_ID,
      ttlSeconds: 60,
    });

    const rows = await callRows(rig);
    assert.equal(rows.length, 1, "one journal row exists");
    const row = rows[0];
    assert.ok(row !== undefined, "the journal row exists");
    assert.equal(row.call_id, "r_1:extract:0:0:1:0");
    assert.equal(row.state, "received");
    assert.equal(row.request_digest, D_REQ);
    assert.equal(row.request_ref, REF_REQ);
    assert.equal(row.response_ref, REF_RESP);
    assert.equal(row.response_digest, TEXT_DIGEST);
    assert.equal(row.model_alias, "haiku-fast");
    assert.equal(row.provider_id, "claude");
    assert.equal(row.snapshot_resolved, "haiku-2026-12-01");
    assert.equal(row.snapshot_reported, "haiku-2026-12-01-b");
    assert.equal(row.input_tokens, "11");
    assert.equal(row.output_tokens, "18");
    assert.equal(row.cost_micros, "101");
    assert.equal(row.currency, "USD");
    assert.deepEqual(row.taint, ["extracted"]);
    assert.equal(row.attempts.length, 1);
    const attempt = row.attempts[0];
    assert.ok(attempt !== undefined, "the received attempt exists");
    assert.equal(attempt.outcome, "received");
    assert.equal(attempt.requestDigest, D_REQ);
    assert.equal(row.reissue_count, 0);
    assert.equal(row.supersedes, null);
    assert.equal(row.decision_id, decision.decision_id);
    assert.equal(row.error_code, null);

    const fakeCalls = rig.fake.calls();
    assert.equal(fakeCalls.length, 1, "the fake saw one call");
    const fakeCall = fakeCalls[0];
    assert.ok(fakeCall !== undefined, "the fake call exists");
    assert.equal(fakeCall.callHeader, "r_1:extract:0:0:1:0");
    assert.equal(fakeCall.bodySha256, D_REQ);

    const requestPayload = await rig.deps.store.getPayload(rig.ctx, REF_REQ);
    assert.ok(requestPayload !== null, "the request payload is stored");
    assert.deepEqual(requestPayload.data, REQUEST);
    const responsePayload = await rig.deps.store.getPayload(rig.ctx, REF_RESP);
    assert.ok(responsePayload !== null, "the answer payload is stored");
    assert.deepEqual(responsePayload.data, RESPONSE_PAYLOAD);

    const text = await settle(() => rig.port.text(rig.ctx, outcome));
    assert.equal(text, '{"vendor":"Acme"}');
  } finally {
    await rig.close();
  }
});
