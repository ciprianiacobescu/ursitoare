import assert from "node:assert/strict";
import { test } from "node:test";

import type { GrantRecord } from "../../grants/index.ts";
import type { Approval, StepContext, ToolCall } from "../../interpreter/index.ts";
import type { PolicyDecisionRecord } from "../../pdp/index.ts";
import type { RunRecord } from "../../runs/index.ts";
import { invokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import type { InvokeHarness } from "../../../test/support/invoke-runs/harness.ts";

const T0 = "2026-11-06T10:00:00.000Z";
const INPUT = { vendor_name: "Acme GmbH", amount: 12.5 };
const ALL_TOOLS = [
  "acme.lookup_vendor@1",
  "acme.create_payment@1",
  "acme.get@1",
  "acme.flag_vendor@1",
  "acme.post_message@1",
];

const PAY: ToolCall = {
  tool: "acme.create_payment@1",
  args: { vendor_id: "V-ACME", amount: 2450, currency: "EUR", reference: "inv-1" },
  nodeId: "pay",
  effectSeq: 0,
};

interface AuthResult {
  allowed: boolean;
  details: Record<string, string> | null;
  decisionId: string | null;
}

async function settled<T>(what: string, fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  let done = false;
  await assert.doesNotReject(async () => {
    value = await fn();
    done = true;
  }, what);
  assert.ok(done, `${what} resolved`);
  return value as T;
}

function openHarness(): Promise<InvokeHarness> {
  return settled("invokeHarness resolves", () => invokeHarness());
}

function firstRow(rows: readonly PolicyDecisionRecord[]): PolicyDecisionRecord {
  const row = rows[0];
  assert.ok(row !== undefined, "no decision row");
  return row;
}

function ctxOf(runId: string, taint: readonly string[] | undefined, approvals: readonly Approval[] | undefined): StepContext {
  const base = {
    tenant: { tenantId: "tenant_a", reviewProfile: "solo" },
    runId,
    lineageId: runId,
    flowId: "read-then-pay",
    flowHash: "sha256:" + "e".repeat(64),
    nodeId: "pay",
    kind: "block",
    mode: "live",
    attempt: 1,
    effect: "pay",
    unsafeToRetry: false,
    idemKey: null,
    principal: { userId: "alice", kind: "human" },
    now: new Date(T0),
  };
  return {
    ...base,
    ...(taint === undefined ? {} : { taint }),
    ...(approvals === undefined ? {} : { approvals }),
  } as unknown as StepContext;
}

async function allGrants(h: InvokeHarness): Promise<GrantRecord> {
  let payGrant: GrantRecord | undefined;
  for (const tool of ALL_TOOLS) {
    const grant = await settled(`grant ${tool}`, () =>
      h.grant({ subject: { kind: "role", role: "author" }, tool, scope: { kind: "any_step" }, args: [] }),
    );
    if (tool === "acme.create_payment@1") payGrant = grant;
  }
  assert.ok(payGrant !== undefined, "no pay grant");
  await settled("deploy", () => h.deploy(""));
  return payGrant;
}

async function authorizeFor(
  h: InvokeHarness,
  runId: string,
  taint: readonly string[] | undefined,
  approvals: readonly Approval[] | undefined,
  amount: number = 2450,
): Promise<AuthResult> {
  const run: RunRecord = await settled("h.start resolves", () =>
    h.start("H1", { ...INPUT, amount }, runId),
  );
  const inv = await settled("liveInvoker resolves", () => h.path.liveInvoker(run));
  assert.ok(inv.authorize !== undefined, "the live invoker has authorize");
  const call: ToolCall = {
    ...PAY,
    args: { vendor_id: "V-ACME", amount, currency: "EUR", reference: "inv-1" },
  };
  try {
    const granted = await inv.authorize(call, ctxOf(runId, taint, approvals));
    return { allowed: true, details: null, decisionId: granted.decisionId };
  } catch (e) {
    const err = e as { code?: unknown; details?: Record<string, string> };
    assert.equal(err.code, "INTERPRETER_TOOL_DENIED");
    const details = err.details ?? null;
    return { allowed: false, details, decisionId: details?.["decisionId"] ?? null };
  }
}

function approved(approver: string): Approval {
  return { nodeId: "approval", decision: "approved", approver };
}

test("C-19e30267 an extracted pay needs an approval on the path", async () => {
  const h = await openHarness();
  try {
    const payGrant = await allGrants(h);

    const t1 = await authorizeFor(h, "r_t1", ["extracted"], []);
    assert.equal(t1.allowed, false, "T1 is allowed");
    const row1 = firstRow(await h.decisions("r_t1"));
    assert.equal(row1.decision, "deny");
    assert.deepEqual(row1.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(row1.errors, []);
    assert.equal(row1.permit, null);
    assert.deepEqual(t1.details, { reason: "policy", decisionId: row1.decisionId });
    assert.equal(t1.decisionId, row1.decisionId);

    const t2 = await authorizeFor(h, "r_t2", ["extracted"], undefined);
    assert.equal(t2.allowed, false, "T2 is allowed");
    const row2 = firstRow(await h.decisions("r_t2"));
    assert.equal(row2.decision, "deny");
    assert.deepEqual(row2.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(t2.details, { reason: "policy", decisionId: row2.decisionId });

    const t3 = await authorizeFor(h, "r_t3", ["extracted"], [approved("bob")]);
    assert.equal(t3.allowed, true, "T3 is denied");
    const row3 = firstRow(await h.decisions("r_t3"));
    assert.equal(row3.decision, "allow");
    assert.deepEqual(row3.reasons, [payGrant.id]);
    assert.equal(t3.decisionId, row3.decisionId);

    const t4 = await authorizeFor(h, "r_t4", ["extracted"], [
      { nodeId: "approval", decision: "rejected", approver: "bob" },
    ]);
    assert.equal(t4.allowed, false, "T4 is allowed");
    const row4 = firstRow(await h.decisions("r_t4"));
    assert.deepEqual(row4.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(t4.details, { reason: "policy", decisionId: row4.decisionId });

    const t5 = await authorizeFor(h, "r_t5", ["extracted"], [approved("alice")]);
    assert.equal(t5.allowed, true, "T5 is denied");
    assert.deepEqual(firstRow(await h.decisions("r_t5")).reasons, [payGrant.id]);

    const t6 = await authorizeFor(h, "r_t6", [], []);
    assert.equal(t6.allowed, true, "T6 is denied");
    assert.deepEqual(firstRow(await h.decisions("r_t6")).reasons, [payGrant.id]);

    const t7 = await authorizeFor(h, "r_t7", ["extracted", "untrusted"], [approved("bob")]);
    assert.equal(t7.allowed, false, "T7 is allowed");
    const row7 = firstRow(await h.decisions("r_t7"));
    assert.equal(row7.decision, "deny");
    assert.deepEqual(row7.reasons, ["platform-forbid-untrusted-egress"]);

    const t8 = await authorizeFor(h, "r_t8", ["extracted"], [approved("mallory")]);
    assert.equal(t8.allowed, false, "T8 is allowed");
    assert.deepEqual(t8.details, { reason: "principal_unknown" });
    assert.equal(t8.decisionId, null);
    assert.deepEqual(await h.decisions("r_t8"), []);
  } finally {
    await h.close();
  }
});

test("C-068f45cf the third authorization of a missing taint, an untrusted read and a rewriting pre-hook denies", async () => {
  const h = await openHarness();
  try {
    const payGrant = await allGrants(h);

    const m1 = await authorizeFor(h, "r_m1", undefined, undefined, 12.5);
    const m2 = await authorizeFor(h, "r_m2", [], undefined, 12.5);
    const m3 = await authorizeFor(h, "r_m3", ["extracted"], undefined, 12.5);
    assert.deepEqual(
      [m1.allowed, m2.allowed, m3.allowed],
      [false, true, false],
      "the extracted authorization is not denied",
    );
    assert.deepEqual(firstRow(await h.decisions("r_m1")).reasons, ["platform-forbid-untrusted-egress"]);
    assert.deepEqual(firstRow(await h.decisions("r_m2")).reasons, [payGrant.id]);
    assert.deepEqual(firstRow(await h.decisions("r_m3")).reasons, ["platform-forbid-extracted-pay"]);
  } finally {
    await h.close();
  }
});
