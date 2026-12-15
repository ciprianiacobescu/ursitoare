import assert from "node:assert/strict";
import { test } from "node:test";

import type { GrantRecord } from "../../grants/index.ts";
import type { Approval, StepContext, ToolCall } from "../../interpreter/index.ts";
import { entityRef } from "../../pdp/index.ts";
import type { PolicyDecisionRecord, PrincipalEntity } from "../../pdp/index.ts";
import type { RunRecord } from "../../runs/index.ts";
import { invokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import type { HarnessWrap, InvokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import { pdpApprovals } from "./request.ts";

const TENANT = "tenant_a";
const ROLELESS: Approval = { nodeId: "a1", decision: "approved", approver: "nora" };
const APPROVER: Approval = { nodeId: "a2", decision: "approved", approver: "bob" };

const T0 = "2026-11-06T10:00:00.000Z";
const INPUT = { vendor_name: "Acme GmbH", amount: 12.5 };
const ALL_TOOLS = [
  "acme.lookup_vendor@1",
  "acme.create_payment@1",
  "acme.get@1",
  "acme.flag_vendor@1",
  "acme.post_message@1",
];
const NORA = "nora";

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

const ROLELESS_PRINCIPAL: HarnessWrap = {
  principals: (real) => (ctx, userId) =>
    userId === NORA
      ? Promise.resolve<PrincipalEntity>({
          tenantId: ctx.tenantId,
          userId,
          kind: "human",
          roles: [],
          teams: [],
        })
      : real(ctx, userId),
};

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
  return settled("invokeHarness resolves", () => invokeHarness(ROLELESS_PRINCIPAL));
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

test("an extracted pay ignores an approval by a known tenant user who holds no role", async () => {
  const h = await openHarness();
  try {
    const payGrant = await allGrants(h);

    const lifted = await authorizeFor(h, "r_roleless_control", ["extracted"], [approved("bob")]);
    assert.equal(lifted.allowed, true, "the approver with a role lifts the forbid");
    assert.deepEqual(firstRow(await h.decisions("r_roleless_control")).reasons, [payGrant.id]);

    const denied = await authorizeFor(h, "r_roleless", ["extracted"], [approved(NORA)]);
    assert.equal(denied.allowed, false, "the roleless approver lifts the forbid");
    const rows = await h.decisions("r_roleless");
    assert.equal(rows.length, 1, "the deny writes exactly one decision row");
    const row = firstRow(rows);
    assert.equal(row.decision, "deny");
    assert.deepEqual(row.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(row.errors, []);
    assert.equal(row.permit, null);
    assert.deepEqual(denied.details, { reason: "policy", decisionId: row.decisionId });
    assert.equal(denied.decisionId, row.decisionId);
  } finally {
    await h.close();
  }
});

test("pdpApprovals drops an approved approval by a user who holds no role", () => {
  assert.deepEqual(pdpApprovals([ROLELESS], new Map<string, readonly string[]>([["nora", []]]), TENANT), {
    approvals: [],
    approvers_by_role: {},
  });
});

test("pdpApprovals keeps an approver beside a roleless approval in the same list", () => {
  const bob = entityRef("User", `${TENANT}/bob`);
  assert.deepEqual(
    pdpApprovals(
      [ROLELESS, APPROVER],
      new Map<string, readonly string[]>([
        ["nora", []],
        ["bob", ["approver"]],
      ]),
      TENANT,
    ),
    {
      approvals: [{ approver: bob, role: entityRef("Role", "approver") }],
      approvers_by_role: { approver: [bob] },
    },
  );
});
