import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { invokeToolRequest, sampleRequest } from "../../test/support/policy-samples.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, type PolicyEngine, type PolicyEngineOptions } from "./policy-engine.ts";
import type { Decision, PolicyRequest, PolicySource } from "./types.ts";
import { entityRef } from "./values.ts";

const T_ALL: PolicySource = {
  id: "t-src",
  layer: "tenant",
  text: '@id("t-all") permit (principal, action, resource);',
};

const T_RULE: PolicySource = {
  id: "t-rule",
  layer: "tenant",
  text: '@id("t-extracted-needs-approval") forbid (principal, action == Action::"invoke_tool", resource) when { context.taint.contains("extracted") && ["write", "send"].contains(context.tool.effect) } unless { !context.approvals.isEmpty() };',
};

const tempDirs: string[] = [];

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: {
      write(_line: string): void {},
    },
  });
}

async function engineWith(sources: readonly PolicySource[]): Promise<PolicyEngine> {
  const srcDir = await mkdtemp(join(tmpdir(), "pdp-src-"));
  tempDirs.push(srcDir);
  const options: PolicyEngineOptions = {
    srcDir,
    clock: fixedClock("2026-10-25T09:00:00Z"),
    ids: sequentialIds(),
    logger: silentLogger(),
  };
  if (sources.length > 0) {
    options.tenantPolicies = sources;
  }
  return createPolicyEngine(options);
}

async function openEngine(sources: readonly PolicySource[]): Promise<PolicyEngine> {
  let engine: PolicyEngine | undefined;
  await assert.doesNotReject(async () => {
    engine = await engineWith(sources);
  }, "createPolicyEngine");
  assert.ok(engine !== undefined, "no engine");
  return engine;
}

after(async () => {
  for (const dir of tempDirs) {
    await rm(dir, { recursive: true, force: true });
  }
});

async function checkOf(engine: PolicyEngine, request: PolicyRequest): Promise<Decision> {
  let decision: Decision | undefined;
  await assert.doesNotReject(async () => {
    decision = await engine.check(request);
  }, "check");
  assert.ok(decision !== undefined, "no decision");
  return decision;
}

function assertDecision(
  decision: Decision,
  expected: "allow" | "deny",
  reasons: readonly string[],
  label: string,
): void {
  assert.equal(decision.decision, expected, `${label} decision`);
  assert.deepEqual(decision.reasons, reasons, `${label} reasons`);
  assert.deepEqual(decision.errors, [], `${label} errors`);
}

function payReq(effect: string, taint: readonly string[], n: number, kind = "block"): PolicyRequest {
  const request = invokeToolRequest({ effect, taint, blockKind: kind });
  return {
    ...request,
    context: {
      ...request.context,
      approvals:
        n === 0
          ? []
          : [{ approver: entityRef("User", "tenant_a/bob"), role: entityRef("Role", "approver") }],
    },
  };
}

test("C-e4c46247 an extracted pay with no approval is denied by the platform", async () => {
  const permitAll = await openEngine([T_ALL]);
  const withoutTenant = await openEngine([]);

  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted"], 0)),
    "deny",
    ["platform-forbid-extracted-pay"],
    "P1",
  );
  assertDecision(
    await checkOf(withoutTenant, payReq("pay", ["extracted"], 0)),
    "deny",
    ["platform-forbid-extracted-pay"],
    "P2",
  );
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted", "untrusted"], 0)),
    "deny",
    ["platform-forbid-extracted-pay", "platform-forbid-untrusted-egress"],
    "P3",
  );
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted"], 0, "agent")),
    "deny",
    ["platform-forbid-agent-consequential", "platform-forbid-extracted-pay"],
    "P4",
  );
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted"], 0, "hook")),
    "deny",
    ["platform-forbid-extracted-pay"],
    "P19",
  );
});

test("C-3153efa8 an approval, a clean taint or another effect lets the platform stand aside", async () => {
  const permitAll = await openEngine([T_ALL]);

  const withApproval = await checkOf(permitAll, payReq("pay", ["extracted"], 1));
  const withoutApproval = await checkOf(permitAll, payReq("pay", ["extracted"], 0));
  assertDecision(withApproval, "allow", ["t-all"], "P5");
  assert.deepEqual(
    [withApproval.decision, withoutApproval.decision],
    ["allow", "deny"],
    "an approval lifts the extracted-pay forbid",
  );
  assertDecision(await checkOf(permitAll, payReq("pay", [], 0)), "allow", ["t-all"], "P6");
  for (const effect of ["write", "send", "read"]) {
    assertDecision(
      await checkOf(permitAll, payReq(effect, ["extracted"], 0)),
      "allow",
      ["t-all"],
      `P7-P9 ${effect}`,
    );
  }
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["untrusted"], 0)),
    "deny",
    ["platform-forbid-untrusted-egress"],
    "P10",
  );
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted", "untrusted"], 1)),
    "deny",
    ["platform-forbid-untrusted-egress"],
    "P11",
  );
  assertDecision(
    await checkOf(permitAll, payReq("pay", ["extracted"], 1, "agent")),
    "deny",
    ["platform-forbid-agent-consequential"],
    "P12",
  );
  const llm = sampleRequest("invoke_llm");
  const llmTainted: PolicyRequest = {
    ...llm,
    context: { ...llm.context, taint: ["extracted", "untrusted"] },
  };
  assertDecision(await checkOf(permitAll, llmTainted), "allow", ["t-all"], "P13");
});

test("C-1d7a31a7 C-e4c46247 a tenant rule requires an approval for an extracted write or send", async () => {
  const engine = await openEngine([T_ALL, T_RULE]);

  const write = await checkOf(engine, payReq("write", ["extracted"], 0));
  const send = await checkOf(engine, payReq("send", ["extracted"], 0));
  assertDecision(write, "deny", ["t-extracted-needs-approval"], "P14");
  assertDecision(send, "deny", ["t-extracted-needs-approval"], "P15");
  assertDecision(
    await checkOf(engine, payReq("read", ["extracted"], 0)),
    "allow",
    ["t-all"],
    "P16",
  );
  assert.deepEqual(
    [write.reasons, send.reasons, (await checkOf(engine, payReq("pay", ["extracted"], 0))).reasons],
    [
      ["t-extracted-needs-approval"],
      ["t-extracted-needs-approval"],
      ["platform-forbid-extracted-pay"],
    ],
    "the tenant rule covers write and send while the platform covers pay",
  );
  assertDecision(
    await checkOf(engine, payReq("write", ["extracted"], 1)),
    "allow",
    ["t-all"],
    "P17",
  );
  assertDecision(
    await checkOf(engine, payReq("send", ["extracted"], 1)),
    "allow",
    ["t-all"],
    "P18",
  );
});
