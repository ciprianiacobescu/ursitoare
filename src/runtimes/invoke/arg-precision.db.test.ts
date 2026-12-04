import assert from "node:assert/strict";
import { test } from "node:test";

import type { JsonValue } from "../../authoring/index.ts";
import type { StepContext, ToolCall } from "../../interpreter/index.ts";
import type { PolicyRuntime } from "../../grants/index.ts";
import type { PolicyRequest } from "../../pdp/index.ts";
import { invokeHarness } from "../../../test/support/invoke-runs/harness.ts";
import type { HarnessWrap, InvokeHarness } from "../../../test/support/invoke-runs/harness.ts";

const T0 = "2026-11-06T10:00:00.000Z";
const INPUT = { vendor_name: "Acme GmbH", amount: 12.5 };
const MESSAGE = 'tool call of "pay" is not permitted (args_unconvertible)';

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

const FORBID =
  '@id("t-pay-needs-approval") forbid (principal, action == Action::"invoke_tool", resource is Block) when { context.tool == Tool::"tenant_a/acme.create_payment@1" && context.args has "amount" && context.args["amount"].greaterThan(decimal("1000.0000")) } unless { context.approvers_by_role has "approver" && !context.approvers_by_role["approver"].isEmpty() };';

const WHOLE =
  '@id("t-whole") forbid (principal, action == Action::"invoke_tool", resource is Block) when { context.tool == Tool::"tenant_a/acme.flag_vendor@1" && [context.args].contains(context.args) };';

const PAY: ToolCall = {
  tool: "acme.create_payment@1",
  args: { vendor_id: "V-ACME", amount: 2450, currency: "EUR", reference: "inv-1" },
  nodeId: "pay",
  effectSeq: 0,
};

function ctxOf(runId: string): StepContext {
  return {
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
    taint: [],
    approvals: [],
  } as unknown as StepContext;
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

function recordingPolicy(seen: { args: unknown[] }): NonNullable<HarnessWrap["policy"]> {
  return (real) =>
    ({
      engine: Object.assign(Object.create(real.engine) as object, {
        check: (req: PolicyRequest) => {
          seen.args.push((req.context as { args?: unknown }).args);
          return real.engine.check(req);
        },
      }),
      toolArgs: (tenantId: string) => real.toolArgs(tenantId),
      reload: (tenantId: string) => real.reload(tenantId),
    }) as unknown as PolicyRuntime;
}

interface Denied {
  code?: unknown;
  message?: unknown;
  node?: unknown;
  details?: unknown;
}

interface Attempt {
  error: Denied | null;
  rows: number;
  gateway: number;
  recorded: unknown[];
}

async function attempt(
  h: InvokeHarness,
  seen: { args: unknown[] },
  row: string,
  args: JsonValue,
): Promise<Attempt> {
  const runId = `r_${row}`;
  const run = await settled(`${row} start resolves`, () => h.start("H1", INPUT, runId));
  const inv = await settled(`${row} liveInvoker resolves`, () => h.path.liveInvoker(run));
  assert.ok(inv.authorize !== undefined, `${row} invoker has authorize`);
  seen.args.length = 0;
  let error: Denied | null = null;
  try {
    await inv.authorize({ ...PAY, args }, ctxOf(runId));
  } catch (e) {
    error = e as Denied;
  }
  const rows = await h.decisions(runId);
  return {
    error,
    rows: rows.length,
    gateway: h.gateway.calls.length,
    recorded: [...seen.args],
  };
}

async function allowed(a: Attempt, row: string, recorded: unknown): Promise<void> {
  assert.equal(a.error, null, `${row} is allowed`);
  assert.equal(a.rows, 1, `${row} has one decision row`);
  assert.equal(a.gateway, 0, `${row} sends nothing`);
  assert.deepEqual(a.recorded, [recorded], `${row} records the converted args`);
}

async function refused(
  a: Attempt,
  row: string,
  arg: string,
  cause: string,
): Promise<void> {
  assert.ok(a.error !== null, `${row} is refused`);
  assert.equal(a.error.code, "INTERPRETER_TOOL_DENIED", `${row} code`);
  assert.equal(a.error.message, MESSAGE, `${row} message`);
  assert.equal(a.error.node, "pay", `${row} node`);
  assert.deepEqual(
    a.error.details,
    { reason: "args_unconvertible", arg, cause },
    `${row} details`,
  );
  assert.deepEqual(Object.keys(a.error.details as object).sort(), ["arg", "cause", "reason"], `${row} keys`);
  assert.equal(a.rows, 0, `${row} has no decision row`);
  assert.equal(a.gateway, 0, `${row} sends nothing`);
  assert.deepEqual(a.recorded, [], `${row} reaches no policy check`);
}

test("C-cec72ed8 An unconvertible argument is named and an unnamed decimal is not checked", async () => {
  assert.equal(typeof invokeHarness, "function");
  const seen: { args: unknown[] } = { args: [] };
  const h = await settled("invokeHarness resolves", () =>
    invokeHarness({ policy: recordingPolicy(seen) }),
  );
  try {
    await settled("grant lookup", () => h.grant(G_LOOKUP));
    await settled("grant pay", () => h.grant({ ...G_PAY, versionHash: h.hashes.H1 }));

    await settled("deploy empty for L1 and L2", () => h.deploy(""));
    const converted = { currency: "EUR", reference: "inv-1", vendor_id: "V-ACME" };
    await allowed(
      await attempt(h, seen, "L1", {
        vendor_id: "V-ACME",
        amount: "12",
        currency: "EUR",
        reference: "inv-1",
      }),
      "L1",
      converted,
    );
    await allowed(
      await attempt(h, seen, "L2", {
        vendor_id: "V-ACME",
        amount: 1.23456,
        currency: "EUR",
        reference: "inv-1",
      }),
      "L2",
      converted,
    );

    await settled("deploy FORBID for L3 to L7", () => h.deploy(FORBID));
    await refused(
      await attempt(h, seen, "L3", {
        vendor_id: "V-ACME",
        amount: "12",
        currency: "EUR",
        reference: "inv-1",
      }),
      "L3",
      "amount",
      "type",
    );
    await refused(
      await attempt(h, seen, "L4", {
        vendor_id: "V-ACME",
        amount: 1.23456,
        currency: "EUR",
        reference: "inv-1",
      }),
      "L4",
      "amount",
      "precision",
    );
    await refused(
      await attempt(h, seen, "L5", { vendor_id: 5, amount: 2 }),
      "L5",
      "vendor_id",
      "type",
    );
    await refused(await attempt(h, seen, "L6", "x"), "L6", "", "type");
    await refused(await attempt(h, seen, "L7", { url_host: "a" }), "L7", "url_host", "reserved");

    await settled("deploy WHOLE for L8", () => h.deploy(WHOLE));
    await refused(
      await attempt(h, seen, "L8", {
        vendor_id: "V-ACME",
        amount: 12.34567,
        currency: "EUR",
        reference: "inv-1",
      }),
      "L8",
      "amount",
      "precision",
    );
    assert.equal(h.gateway.calls.length, 0);
  } finally {
    await h.close();
  }
});
