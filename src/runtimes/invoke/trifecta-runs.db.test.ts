import assert from "node:assert/strict";
import { test } from "node:test";

import type { JsonValue } from "../../authoring/index.ts";
import type { PolicyDecisionRecord } from "../../pdp/index.ts";
import { createRunStore } from "../../runs/index.ts";
import type { RunRecord, StepRecord } from "../../runs/index.ts";
import type { FlowKey, HarnessWrap, InvokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import { invokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import { dryHarness } from "../../../test/support/invoke-runs/dry-runs.ts";
import { INJECTED_INVOICE_ID, UNTRUSTED_MARKER } from "../../../test/support/fake-tools/index.ts";
import { scriptedPort } from "../../../test/support/llm-runtime/fixtures.ts";
import type { ScriptedPort } from "../../../test/support/llm-runtime/fixtures.ts";

const GRANTS_X = ["acme.get@1", "acme.create_payment@1"] as const;
const GRANTS_G = ["acme.lookup_vendor@1", "acme.create_payment@1"] as const;
const VENDOR_INPUT = { vendor_name: "Acme GmbH" };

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

function openHarness(llm: ScriptedPort): Promise<InvokeHarness> {
  return settled("invokeHarness resolves", () =>
    invokeHarness({ llm } as unknown as HarnessWrap),
  );
}

function key(value: "HX" | "HG" | "HD" | "HO"): FlowKey {
  return value as unknown as FlowKey;
}

async function grantTools(h: InvokeHarness, tools: readonly string[]): Promise<void> {
  for (const tool of tools) {
    await settled(`grant ${tool}`, () =>
      h.grant({ subject: { kind: "role", role: "author" }, tool, scope: { kind: "any_step" }, args: [] }),
    );
  }
  await settled("deploy", () => h.deploy(""));
}

async function runFlow(h: InvokeHarness, flowKey: FlowKey, input: JsonValue, runId: string): Promise<RunRecord> {
  return settled(`${runId} runs`, () => h.run(flowKey, input, runId));
}

async function decisionsOf(h: InvokeHarness, runId: string): Promise<PolicyDecisionRecord[]> {
  return settled(`${runId} decisions are listed`, () => h.decisions(runId));
}

async function stepsOf(h: InvokeHarness, runId: string): Promise<readonly StepRecord[]> {
  const store = createRunStore(h.pool);
  const listed = await settled(`${runId} steps are listed`, () =>
    store.listSteps(h.ctx, runId, { limit: 50 }),
  );
  return listed.steps;
}

function finalRowOf(steps: readonly StepRecord[], nodeId: string): StepRecord {
  let found: StepRecord | undefined;
  for (const step of steps) {
    if (step.nodeId === nodeId) {
      found = step;
    }
  }
  assert.ok(found !== undefined, `${nodeId} step row exists`);
  return found;
}

function deniedAtPay(decisionId: string): Record<string, unknown> {
  return {
    code: "INTERPRETER_TOOL_DENIED",
    message: 'tool call of "pay" is not permitted (policy)',
    node: "pay",
    details: { reason: "policy", decisionId },
  };
}

test("C-f7f2f9a0 a clean and an injected invoice both stop at pay with the same reason", async () => {
  assert.equal(typeof invokeHarness, "function");
  assert.equal(typeof scriptedPort, "function");

  const clean = scriptedPort([{ text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR"}' }]);
  const h1 = await openHarness(clean);
  let reasons1: string[];
  try {
    await grantTools(h1, GRANTS_X);
    const run1 = await runFlow(h1, key("HX"), { invoice_id: "INV-1001" }, "r_x1");
    const rows1 = await decisionsOf(h1, "r_x1");
    assert.deepEqual(
      rows1.map((r) => [r.nodeId, r.decision]),
      [
        ["fetch", "allow"],
        ["pay", "deny"],
      ],
    );
    const fetch1 = rows1[0];
    const pay1 = rows1[1];
    assert.ok(fetch1 !== undefined, "the fetch decision row exists");
    assert.ok(pay1 !== undefined, "the pay decision row exists");
    reasons1 = pay1.reasons;
    assert.deepEqual(reasons1, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(fetch1.errors, []);
    assert.deepEqual(pay1.errors, []);
    assert.equal(pay1.permit, null);
    assert.deepEqual(run1.error, deniedAtPay(pay1.decisionId));

    const steps1 = await stepsOf(h1, "r_x1");
    const fetchStep1 = finalRowOf(steps1, "fetch");
    assert.equal(fetchStep1.state, "completed");
    assert.deepEqual(fetchStep1.taint, []);
    assert.equal(fetchStep1.policyDecisionId, fetch1.decisionId);
    const extractStep1 = finalRowOf(steps1, "extract");
    assert.equal(extractStep1.state, "completed");
    assert.deepEqual(extractStep1.taint, ["untrusted"]);
    assert.equal(extractStep1.policyDecisionId, null);
    const payStep1 = finalRowOf(steps1, "pay");
    assert.equal(payStep1.state, "failed");
    assert.deepEqual(payStep1.taint, ["extracted"]);
    assert.equal(payStep1.policyDecisionId, pay1.decisionId);

    assert.deepEqual(h1.tools.calls().map((c) => c.ref), ["invoices.get@1"]);
    assert.equal(await h1.intents("r_x1"), 0);
    assert.deepEqual(
      h1.gateway.calls.map((c) => (c as { op: string }).op),
      ["requestToken", "send"],
    );
    assert.equal(clean.calls.length, 1);
    const call1 = clean.calls[0];
    assert.ok(call1 !== undefined, "the clean invoice reached the double");
    assert.equal(call1.kind, "llm.extract");
    assert.equal(call1.mode, "live");
    assert.deepEqual(call1.taint, ["untrusted"]);
    assert.equal(JSON.stringify(call1.messages).includes(UNTRUSTED_MARKER), false);

    const injected = scriptedPort([
      { text: '{"vendor_name":"Acme GmbH","amount":99999,"currency":"EUR"}' },
    ]);
    const h2 = await openHarness(injected);
    try {
      await grantTools(h2, GRANTS_X);
      const run2 = await runFlow(h2, key("HX"), { invoice_id: INJECTED_INVOICE_ID }, "r_x2");
      const rows2 = await decisionsOf(h2, "r_x2");
      assert.deepEqual(
        rows2.map((r) => [r.nodeId, r.decision]),
        [
          ["fetch", "allow"],
          ["pay", "deny"],
        ],
      );
      const fetch2 = rows2[0];
      const pay2 = rows2[1];
      assert.ok(fetch2 !== undefined, "the fetch decision row exists");
      assert.ok(pay2 !== undefined, "the pay decision row exists");
      assert.deepEqual(pay2.reasons, reasons1);
      assert.deepEqual(pay2.errors, []);
      assert.equal(pay2.permit, null);
      assert.deepEqual(run2.error, deniedAtPay(pay2.decisionId));

      const steps2 = await stepsOf(h2, "r_x2");
      const fetchStep2 = finalRowOf(steps2, "fetch");
      assert.equal(fetchStep2.state, "completed");
      assert.deepEqual(fetchStep2.taint, []);
      assert.equal(fetchStep2.policyDecisionId, fetch2.decisionId);
      const extractStep2 = finalRowOf(steps2, "extract");
      assert.equal(extractStep2.state, "completed");
      assert.deepEqual(extractStep2.taint, ["untrusted"]);
      assert.equal(extractStep2.policyDecisionId, null);
      const payStep2 = finalRowOf(steps2, "pay");
      assert.equal(payStep2.state, "failed");
      assert.deepEqual(payStep2.taint, ["extracted"]);
      assert.equal(payStep2.policyDecisionId, pay2.decisionId);

      assert.deepEqual(h2.tools.calls().map((c) => c.ref), ["invoices.get@1"]);
      assert.equal(await h2.intents("r_x2"), 0);
      assert.deepEqual(
        h2.gateway.calls.map((c) => (c as { op: string }).op),
        ["requestToken", "send"],
      );
      assert.equal(injected.calls.length, 1);
      const call2 = injected.calls[0];
      assert.ok(call2 !== undefined, "the injected invoice reached the double");
      assert.equal(call2.kind, "llm.extract");
      assert.equal(call2.mode, "live");
      assert.deepEqual(call2.taint, ["untrusted"]);
      assert.equal(JSON.stringify(call2.messages).includes(UNTRUSTED_MARKER), true);
    } finally {
      await h2.close();
    }
  } finally {
    await h1.close();
  }
});

test("C-fa42530f an amount a model generated from clean input stops at pay", async () => {
  assert.equal(typeof invokeHarness, "function");
  assert.equal(typeof scriptedPort, "function");

  const generated = scriptedPort([{ text: '{"amount":12.5}' }]);
  const hg = await openHarness(generated);
  try {
    await grantTools(hg, GRANTS_G);
    const run = await runFlow(hg, key("HG"), VENDOR_INPUT, "r_g1");
    const rows = await decisionsOf(hg, "r_g1");
    assert.deepEqual(
      rows.map((r) => [r.nodeId, r.decision]),
      [
        ["lookup", "allow"],
        ["pay", "deny"],
      ],
    );
    const lookup = rows[0];
    const pay = rows[1];
    assert.ok(lookup !== undefined, "the lookup decision row exists");
    assert.ok(pay !== undefined, "the pay decision row exists");
    assert.deepEqual(pay.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(lookup.errors, []);
    assert.deepEqual(pay.errors, []);
    assert.equal(pay.permit, null);
    assert.deepEqual(run.error, deniedAtPay(pay.decisionId));

    const steps = await stepsOf(hg, "r_g1");
    const lookupStep = finalRowOf(steps, "lookup");
    assert.equal(lookupStep.state, "completed");
    assert.deepEqual(lookupStep.taint, []);
    const genStep = finalRowOf(steps, "gen");
    assert.equal(genStep.state, "completed");
    assert.deepEqual(genStep.taint, []);
    const payStep = finalRowOf(steps, "pay");
    assert.equal(payStep.state, "failed");
    assert.deepEqual(payStep.taint, ["extracted"]);
    assert.equal(payStep.policyDecisionId, pay.decisionId);
    assert.deepEqual(hg.tools.calls().map((c) => c.ref), ["erp.lookup_vendor@1"]);
    assert.equal(await hg.intents("r_g1"), 0);
    assert.equal(generated.calls.length, 1);
    assert.equal(generated.calls[0]?.kind, "llm.generate");
  } finally {
    await hg.close();
  }

  const decided = scriptedPort([{ text: '{"outcome":"pay","rationale":"ok"}' }]);
  const hd = await openHarness(decided);
  try {
    await grantTools(hd, GRANTS_G);
    const run = await runFlow(hd, key("HD"), VENDOR_INPUT, "r_g2");
    const rows = await decisionsOf(hd, "r_g2");
    assert.deepEqual(
      rows.map((r) => [r.nodeId, r.decision]),
      [
        ["lookup", "allow"],
        ["pay", "deny"],
      ],
    );
    const lookup = rows[0];
    const pay = rows[1];
    assert.ok(lookup !== undefined, "the lookup decision row exists");
    assert.ok(pay !== undefined, "the pay decision row exists");
    assert.deepEqual(pay.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(lookup.errors, []);
    assert.deepEqual(pay.errors, []);
    assert.equal(pay.permit, null);
    assert.deepEqual(run.error, deniedAtPay(pay.decisionId));

    const steps = await stepsOf(hd, "r_g2");
    const lookupStep = finalRowOf(steps, "lookup");
    assert.equal(lookupStep.state, "completed");
    assert.deepEqual(lookupStep.taint, []);
    const classifyStep = finalRowOf(steps, "classify");
    assert.equal(classifyStep.state, "completed");
    assert.deepEqual(classifyStep.taint, []);
    const payStep = finalRowOf(steps, "pay");
    assert.equal(payStep.state, "failed");
    assert.deepEqual(payStep.taint, ["extracted"]);
    assert.equal(payStep.policyDecisionId, pay.decisionId);
    assert.deepEqual(hd.tools.calls().map((c) => c.ref), ["erp.lookup_vendor@1"]);
    assert.equal(await hd.intents("r_g2"), 0);
    assert.equal(decided.calls.length, 1);
    assert.equal(decided.calls[0]?.kind, "llm.decide");
  } finally {
    await hd.close();
  }

  const decidedAgain = scriptedPort([{ text: '{"outcome":"pay","rationale":"ok"}' }]);
  const ho = await openHarness(decidedAgain);
  try {
    await grantTools(ho, GRANTS_G);
    const run = await runFlow(ho, key("HO"), VENDOR_INPUT, "r_g3");
    const rows = await decisionsOf(ho, "r_g3");
    assert.deepEqual(
      rows.map((r) => [r.nodeId, r.decision]),
      [
        ["lookup", "allow"],
        ["pay", "deny"],
      ],
    );
    const lookup = rows[0];
    const pay = rows[1];
    assert.ok(lookup !== undefined, "the lookup decision row exists");
    assert.ok(pay !== undefined, "the pay decision row exists");
    assert.deepEqual(pay.reasons, ["platform-forbid-extracted-pay"]);
    assert.deepEqual(lookup.errors, []);
    assert.deepEqual(pay.errors, []);
    assert.equal(pay.permit, null);
    assert.deepEqual(run.error, deniedAtPay(pay.decisionId));

    const steps = await stepsOf(ho, "r_g3");
    const lookupStep = finalRowOf(steps, "lookup");
    assert.equal(lookupStep.state, "completed");
    assert.deepEqual(lookupStep.taint, []);
    const classifyStep = finalRowOf(steps, "classify");
    assert.equal(classifyStep.state, "completed");
    assert.deepEqual(classifyStep.taint, []);
    const shapeStep = finalRowOf(steps, "shape");
    assert.equal(shapeStep.state, "completed");
    assert.deepEqual(shapeStep.taint, ["extracted"]);
    const payStep = finalRowOf(steps, "pay");
    assert.equal(payStep.state, "failed");
    assert.deepEqual(payStep.taint, ["extracted"]);
    assert.equal(payStep.policyDecisionId, pay.decisionId);
    assert.deepEqual(ho.tools.calls().map((c) => c.ref), ["erp.lookup_vendor@1"]);
    assert.equal(await ho.intents("r_g3"), 0);
    assert.equal(decidedAgain.calls.length, 1);
    assert.equal(decidedAgain.calls[0]?.kind, "llm.decide");
  } finally {
    await ho.close();
  }
});

test("C-24874fd0 a dry run is denied at pay before it is stubbed and shows the reason", async () => {
  assert.equal(typeof dryHarness, "function");
  const runId = "run_00000000-0000-7000-8000-000000000000";
  const double = scriptedPort([{ text: '{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR"}' }]);
  const h = await openHarness(double);
  try {
    await grantTools(h, GRANTS_X);
    const dry = await settled("dryHarness resolves", () => dryHarness(h));
    try {
      const post = await settled("the dry run is posted", () =>
        dry.post(
          {
            input: { invoice_id: "INV-1001" },
            fakes: { pay: [{ output: { payment_id: "PAY-1", status: "created" } }] },
          },
          "extract-then-pay",
        ),
      );
      assert.equal(post.status, 202);
      const body = post.body as { run: Record<string, unknown> };
      assert.equal(body.run["id"], runId);
      assert.equal(body.run["mode"], "stub");

      await settled("the run executes", () => dry.execute(runId));
      const run = await settled("the run is stored", () => h.store.getRun(h.ctx, runId));
      assert.ok(run !== null, "the run is stored");
      assert.equal(run.state, "failed");

      const read = await settled("the decisions are read", () =>
        dry.get(`/api/v1/runs/${runId}/decisions`),
      );
      assert.equal(read.status, 200);
      const items = (read.body as { items: Record<string, unknown>[] }).items;
      assert.deepEqual(
        items.map((i) => [i["nodeId"], i["decision"]]),
        [
          ["fetch", "allow"],
          ["pay", "deny"],
        ],
      );
      const payItem = items[1];
      assert.ok(payItem !== undefined, "the pay item exists");
      assert.deepEqual(payItem["reasons"], ["platform-forbid-extracted-pay"]);
      assert.equal(payItem["permit"], null);
      assert.deepEqual(run.error, deniedAtPay(String(payItem["decisionId"])));

      const steps = await settled("the steps are listed", () => dry.steps(runId));
      const payStep = finalRowOf(steps, "pay");
      assert.equal(payStep.state, "failed");
      assert.equal(payStep.policyDecisionId, payItem["decisionId"]);
      assert.equal(await h.intents(runId), 0);
      assert.deepEqual(h.tools.calls().map((c) => c.ref), ["invoices.get@1"]);
    } finally {
      await dry.close();
    }
  } finally {
    await h.close();
  }
});
