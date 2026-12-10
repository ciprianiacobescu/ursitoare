import assert from "node:assert/strict";
import { test } from "node:test";

import type { StepContext, ToolCall } from "../../interpreter/index.ts";
import type { PolicyRuntime } from "../../grants/index.ts";
import type { PolicyDecisionRecord, PolicyRequest } from "../../pdp/index.ts";
import { createRunStore } from "../../runs/index.ts";
import type { RunRecord, StepRecord } from "../../runs/index.ts";
import { invokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import type { HarnessWrap, InvokeHarness } from "../../../test/support/invoke-runs/harness.ts";

const T0 = "2026-11-06T10:00:00.000Z";
const INPUT = { vendor_name: "Acme GmbH", amount: 12.5 };
const PAY_IDEM_KEY_HOOK = "ik1_b67e1caff43c8cbc2b72758a1870219a8375cace7325d2fd5ae425acb8701828";

const G_LOOKUP = {
  subject: { kind: "role", role: "author" },
  tool: "acme.lookup_vendor@1",
  scope: { kind: "any_step" },
  args: [],
};

const G_PAY = {
  subject: { kind: "role", role: "author" },
  tool: "acme.create_payment@1",
  scope: { kind: "node", flowId: "read-then-pay", nodeId: "pay" },
  args: [],
};

const G_PAYH = {
  ...G_PAY,
  scope: { kind: "node", flowId: "hooked-pay", nodeId: "pay" },
};

const ALL_TOOLS = [
  "acme.lookup_vendor@1",
  "acme.create_payment@1",
  "acme.get@1",
  "acme.flag_vendor@1",
  "acme.post_message@1",
];

const FORBID =
  '@id("t-pay-needs-approval") forbid (principal, action == Action::"invoke_tool", resource is Block) when { context.tool == Tool::"tenant_a/acme.create_payment@1" && context.args has "amount" && context.args["amount"].greaterThan(decimal("1000.0000")) } unless { context.approvers_by_role has "approver" && !context.approvers_by_role["approver"].isEmpty() };';

const HOOK_OK =
  '@id("t-hook-send-ok") permit (principal in Role::"author", action == Action::"invoke_tool", resource is Block) when { resource.kind == "hook" && context.tool == Tool::"tenant_a/acme.post_message@1" };';

const PAY: ToolCall = {
  tool: "acme.create_payment@1",
  args: { vendor_id: "V-ACME", amount: 2450, currency: "EUR", reference: "inv-1" },
  nodeId: "pay",
  effectSeq: 0,
};

// A stub's "not implemented" error must surface as an assertion failure, not a bare error.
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

function openHarness(wrap?: HarnessWrap): Promise<InvokeHarness> {
  return settled("invokeHarness resolves", () => invokeHarness(wrap));
}

function finalRowOf(steps: readonly StepRecord[], nodeId: string): StepRecord | undefined {
  let found: StepRecord | undefined;
  for (const step of steps) {
    if (step.nodeId === nodeId) {
      found = step;
    }
  }
  return found;
}

async function stepsOf(h: InvokeHarness, runId: string): Promise<readonly StepRecord[]> {
  const store = createRunStore(h.pool);
  const listed = await settled("the run steps are listed", () =>
    store.listSteps(h.ctx, runId, { limit: 50 }),
  );
  return listed.steps;
}

function decisionIds(rows: readonly PolicyDecisionRecord[]): string[] {
  return rows.map((r) => r.decisionId);
}

function ctxOf(runId: string, taint: readonly string[] | undefined, approvals: unknown): StepContext {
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

async function authorizeFor(
  h: InvokeHarness,
  runId: string,
  taint: readonly string[] | undefined,
  approvals: unknown,
  amount: number = 12.5,
): Promise<{ allowed: boolean; decisionId: string }> {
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
    return { allowed: true, decisionId: granted.decisionId };
  } catch (e) {
    const err = e as { code?: unknown; details?: { decisionId?: unknown } };
    assert.equal(err.code, "INTERPRETER_TOOL_DENIED");
    return { allowed: false, decisionId: String(err.details?.decisionId) };
  }
}

test("C-9baab7e2 an ungranted pay is denied in a run with nothing sent", async () => {
  const h = await openHarness();
  try {
    await settled("grant", () => h.grant(G_LOOKUP));
    await settled("deploy", () => h.deploy(""));
    const run = await settled("h.run resolves", () => h.run("H1", INPUT, "r_2"));
    assert.equal(run.state, "failed");

    const rows = await h.decisions("r_2");
    assert.deepEqual(
      rows.map((r) => [r.nodeId, r.decision]),
      [
        ["lookup", "allow"],
        ["pay", "deny"],
      ],
    );
    const deny = rows[1];
    assert.ok(deny !== undefined);
    assert.deepEqual(deny.reasons, []);
    assert.deepEqual(deny.errors, []);
    assert.equal(deny.permit, null);
    assert.deepEqual(run.error, {
      code: "INTERPRETER_TOOL_DENIED",
      message: 'tool call of "pay" is not permitted (policy)',
      node: "pay",
      details: { reason: "policy", decisionId: deny.decisionId },
    });

    const payRow = finalRowOf(await stepsOf(h, "r_2"), "pay");
    assert.ok(payRow !== undefined);
    assert.equal(payRow.state, "failed");
    assert.equal(payRow.policyDecisionId, deny.decisionId);
    assert.equal(await h.intents("r_2"), 0);
    assert.equal(h.tools.calls().length, 1);
    assert.deepEqual(
      h.gateway.calls.map((c) => (c as { op: string }).op),
      ["requestToken", "send"],
    );
  } finally {
    await h.close();
  }
});

test("C-9b030af8 a policy error at pay fails the run", async () => {
  const policy: NonNullable<HarnessWrap["policy"]> = (real) =>
    ({
      engine: Object.assign(Object.create(real.engine) as object, {
        check: async (req: PolicyRequest) => {
          if (!JSON.stringify(req.resource).includes("/pay")) {
            return real.engine.check(req);
          }
          return {
            decision: "deny",
            decisionId: "dec_e6",
            decidedAt: T0,
            reasons: [],
            errors: ["POLICY_SET_UNAVAILABLE"],
            policySetVersion: real.engine.policySetVersion,
          };
        },
      }),
      toolArgs: (tenantId: string) => real.toolArgs(tenantId),
      reload: (tenantId: string) => real.reload(tenantId),
    }) as unknown as PolicyRuntime;
  const h = await openHarness({ policy });
  try {
    await settled("grant", () => h.grant(G_LOOKUP));
    await settled("deploy", () => h.deploy(""));
    const run = await settled("h.run resolves", () => h.run("H1", INPUT, "r_8"));
    assert.equal(run.state, "failed");
    assert.deepEqual(run.error, {
      code: "INTERPRETER_TOOL_DENIED",
      message: 'tool call of "pay" is not permitted (policy_error)',
      node: "pay",
      details: { reason: "policy_error", decisionId: "dec_e6", errorCount: "1" },
    });
    assert.ok(!JSON.stringify(run.error).includes("POLICY_SET_UNAVAILABLE"));

    const rows = await h.decisions("r_8");
    assert.deepEqual(
      rows.map((r) => [r.nodeId, r.decision]),
      [
        ["lookup", "allow"],
        ["pay", "deny"],
      ],
    );
    assert.equal(rows[1]?.decisionId, "dec_e6");
    const payRow = finalRowOf(await stepsOf(h, "r_8"), "pay");
    assert.ok(payRow !== undefined);
    assert.equal(payRow.state, "failed");
    assert.equal(payRow.policyDecisionId, "dec_e6");
    assert.equal(await h.intents("r_8"), 0);
    assert.equal(h.tools.calls().length, 1);
    assert.deepEqual(
      h.gateway.calls.map((c) => (c as { op: string }).op),
      ["requestToken", "send"],
    );
  } finally {
    await h.close();
  }
});

test("C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook", async () => {
  const h = await openHarness();
  try {
    for (const tool of ALL_TOOLS) {
      await settled(`grant ${tool}`, () =>
        h.grant({ subject: { kind: "role", role: "author" }, tool, scope: { kind: "any_step" }, args: [] }),
      );
    }
    await settled("deploy", () => h.deploy(""));

    const absent = await authorizeFor(h, "r_a", undefined, undefined, 12.5);
    const empty = await authorizeFor(h, "r_b", [], undefined, 12.5);
    const extracted = await authorizeFor(h, "r_c", ["extracted"], undefined, 12.5);
    assert.deepEqual([absent.allowed, empty.allowed, extracted.allowed], [false, true, false]);
    const absentRows = await h.decisions("r_a");
    assert.deepEqual(decisionIds(absentRows), [absent.decisionId]);
    assert.deepEqual(absentRows[0]?.reasons, ["platform-forbid-untrusted-egress"]);
    const extractedRows = await h.decisions("r_c");
    assert.deepEqual(extractedRows[0]?.reasons, ["platform-forbid-extracted-pay"]);

    const r1 = await settled("untrusted-into-write runs", () =>
      h.run("HU", { invoice_id: "INV-1001" }, "r_1"),
    );
    assert.equal(r1.state, "failed");
    const err1 = r1.error as { code?: string; node?: string; details?: Record<string, string> } | null;
    assert.equal(err1?.code, "INTERPRETER_TOOL_DENIED");
    assert.equal(err1?.node, "flag");
    assert.equal(err1?.details?.["reason"], "policy");
    const rows1 = await h.decisions("r_1");
    const deny1 = rows1[rows1.length - 1];
    assert.ok(deny1 !== undefined);
    assert.equal(deny1.decision, "deny");
    assert.equal(deny1.decisionId, err1?.details?.["decisionId"]);
    assert.deepEqual(deny1.reasons, ["platform-forbid-untrusted-egress"]);
    assert.equal(await h.intents("r_1"), 0);
    assert.deepEqual(
      h.tools.calls().filter((c) => c.callHeader?.startsWith("r_1:")).map((c) => c.ref),
      ["invoices.get@1"],
    );

    const r2 = await settled("pre-taint-pay runs", () => h.run("HV", INPUT, "r_2"));
    assert.equal(r2.state, "failed");
    const err2 = r2.error as { code?: string; node?: string; details?: Record<string, string> } | null;
    assert.equal(err2?.code, "INTERPRETER_TOOL_DENIED");
    assert.equal(err2?.node, "pay");
    assert.equal(err2?.details?.["reason"], "policy");
    const rows2 = await h.decisions("r_2");
    const deny2 = rows2[rows2.length - 1];
    assert.ok(deny2 !== undefined);
    assert.equal(deny2.decision, "deny");
    assert.deepEqual(deny2.reasons, ["platform-forbid-untrusted-egress"]);
    const payRow = finalRowOf(await stepsOf(h, "r_2"), "pay");
    assert.ok(payRow !== undefined);
    assert.deepEqual(payRow.taint, ["untrusted"]);
    assert.deepEqual(
      h.tools.calls().filter((c) => c.callHeader?.startsWith("r_2:")).map((c) => c.ref),
      ["invoices.get@1", "erp.lookup_vendor@1"],
    );
  } finally {
    await h.close();
  }
});

test("C-6f15197c exit 16 and 21, old fingerprint and payment above 1000", async () => {
  const first = await openHarness();
  try {
    await settled("grant lookup", () => first.grant(G_LOOKUP));
    await settled("grant pay", () => first.grant({ ...G_PAY, versionHash: first.hashes.H1 }));
    await settled("deploy", () => first.deploy(""));
    const r1 = await settled("H2 runs", () => first.run("H2", INPUT, "r_1"));
    assert.equal(r1.state, "failed");
    const err = r1.error as { code?: string; node?: string; details?: Record<string, string> } | null;
    assert.equal(err?.code, "INTERPRETER_TOOL_DENIED");
    assert.equal(err?.node, "pay");
    assert.equal(err?.details?.["reason"], "policy");
    const rows = await first.decisions("r_1");
    const deny = rows[rows.length - 1];
    assert.ok(deny !== undefined);
    assert.equal(deny.decision, "deny");
    assert.deepEqual(deny.reasons, []);
  } finally {
    await first.close();
  }

  const h = await openHarness();
  try {
    await settled("grant lookup", () => h.grant(G_LOOKUP));
    const gPay = await settled("grant pay", () =>
      h.grant({ ...G_PAY, versionHash: h.hashes.H1, confirm: h.hashes.H2 }),
    );
    await settled("deploy", () => h.deploy(""));
    const r2 = await settled("H2 runs", () => h.run("H2", INPUT, "r_2"));
    assert.equal(r2.state, "completed");

    await settled("deploy FORBID", () => h.deploy(FORBID));
    const r3 = await settled("H1 runs at 2450", () => h.run("H1", { ...INPUT, amount: 2450 }, "r_3"));
    assert.equal(r3.state, "failed");
    const err3 = r3.error as { node?: string; details?: Record<string, string> } | null;
    assert.equal(err3?.node, "pay");
    const rows3 = await h.decisions("r_3");
    const deny3 = rows3[rows3.length - 1];
    assert.ok(deny3 !== undefined);
    assert.equal(deny3.decision, "deny");
    assert.deepEqual(deny3.reasons, ["t-pay-needs-approval"]);
    const headers = h.tools.calls().map((c) => c.callHeader);
    assert.ok(headers.includes("r_3:lookup:1"));
    assert.ok(!headers.includes("r_3:pay:1"));

    const r4 = await settled("H1 runs at 12.5", () => h.run("H1", INPUT, "r_4"));
    assert.equal(r4.state, "completed");

    const none = await authorizeFor(h, "r_5", [], [], 2450);
    const bob = await authorizeFor(
      h,
      "r_6",
      [],
      [{ nodeId: "approval", decision: "approved", approver: "bob" }],
      2450,
    );
    const rejected = await authorizeFor(
      h,
      "r_7",
      [],
      [{ nodeId: "approval", decision: "rejected", approver: "bob" }],
      2450,
    );
    const alice = await authorizeFor(
      h,
      "r_9",
      [],
      [{ nodeId: "approval", decision: "approved", approver: "alice" }],
      2450,
    );
    assert.deepEqual(
      [none.allowed, bob.allowed, rejected.allowed, alice.allowed],
      [false, true, false, false],
    );
    assert.deepEqual((await h.decisions("r_5"))[0]?.reasons, ["t-pay-needs-approval"]);
    assert.deepEqual((await h.decisions("r_6"))[0]?.reasons, [gPay.id]);
  } finally {
    await h.close();
  }
});

test("C-a6f9dbd3 hooked-pay with a node grant and then a hook rule", async () => {
  const h = await openHarness();
  try {
    await settled("grant lookup", () => h.grant(G_LOOKUP));
    await settled("grant pay", () => h.grant({ ...G_PAYH, versionHash: h.hashes.HP }));
    await settled("deploy", () => h.deploy(""));

    const r1 = await settled("hooked-pay runs", () => h.run("HP", INPUT, "r_1"));
    assert.equal(r1.state, "failed");
    const rows1 = await h.decisions("r_1");
    assert.equal(rows1.length, 3);
    const hook1 = rows1[2];
    assert.ok(hook1 !== undefined);
    assert.deepEqual(r1.error, {
      code: "INTERPRETER_TOOL_DENIED",
      message: 'tool call of "pay" is not permitted (policy)',
      node: "pay",
      details: { reason: "policy", decisionId: hook1.decisionId, hook: "pay:post:notify" },
    });
    assert.equal(hook1.resource, 'Block::"tenant_a/hooked-pay/pay:post:notify"');
    assert.equal(hook1.nodeId, "pay");
    assert.equal(hook1.decision, "deny");
    assert.deepEqual(hook1.reasons, []);
    assert.equal(h.tools.calls().filter((c) => c.ref === "erp.create_payment@1").length, 1);
    const pay1 = finalRowOf(await stepsOf(h, "r_1"), "pay");
    assert.ok(pay1 !== undefined);
    assert.equal(pay1.state, "failed");
    assert.equal(pay1.policyDecisionId, rows1[1]?.decisionId);

    await settled("deploy HOOK_OK", () => h.deploy(HOOK_OK));
    const r2 = await settled("hooked-pay runs again", () => h.run("HP", INPUT, "r_2"));
    assert.equal(r2.state, "completed");
    const rows2 = await h.decisions("r_2");
    assert.deepEqual(
      rows2.map((r) => r.decision),
      ["allow", "allow", "allow"],
    );
    assert.deepEqual(rows2[2]?.reasons, ["t-hook-send-ok"]);
    assert.equal(rows2[2]?.resource, 'Block::"tenant_a/hooked-pay/pay:post:notify"');
    const slack = h.tools.calls().filter((c) => c.callHeader === "r_2:pay:post:notify:1");
    assert.equal(slack.length, 1);
    assert.equal(slack[0]?.ref, "slack.post_message@1");
    assert.equal(slack[0]?.idempotencyKey, PAY_IDEM_KEY_HOOK);
    const pay2 = finalRowOf(await stepsOf(h, "r_2"), "pay");
    assert.ok(pay2 !== undefined);
    assert.equal(pay2.policyDecisionId, rows2[1]?.decisionId);
  } finally {
    await h.close();
  }
});
