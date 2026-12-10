import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { flowCapabilities } from "../authoring/index.ts";
import { fixedClock, sequentialIds } from "../core/index.ts";
import { usesWholeArgs } from "../grants/args.ts";
import { createLogger } from "../observability/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { loadTestCatalogue } from "../../test/support/catalogue/loader.ts";
import { sampleRequest } from "../../test/support/policy-samples.ts";
import { ACTION_NAMES } from "./actions.ts";
import { PdpError } from "./errors.ts";
import { defaultSrcDir, loadPolicyFragments } from "./fragments.ts";
import { PLATFORM_POLICY_IDS, PLATFORM_SOURCE } from "./platform.ts";
import { createPolicyEngine, type PolicyEngine, type PolicyEngineOptions } from "./policy-engine.ts";
import type { Decision, PolicyRequest, PolicySource } from "./types.ts";

const T_ALL: PolicySource = {
  id: "t-src",
  layer: "tenant",
  text: '@id("t-all") permit (principal, action, resource);',
};

type Flags = readonly [boolean, boolean, boolean];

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

function actReq(flags: Flags, reviewed: boolean): PolicyRequest {
  const request = sampleRequest("activate_flow");
  const [readsUntrusted, readsPrivate, hasSendOrPay] = flags;
  return {
    ...request,
    context: {
      ...request.context,
      flow_capabilities: {
        reads_untrusted: readsUntrusted,
        reads_private: readsPrivate,
        has_send_or_pay: hasSendOrPay,
      },
    },
    entities: request.entities.map((entity) =>
      entity.uid.type === "Flow" && entity.uid.id === request.resource.id
        ? { ...entity, attrs: { ...entity.attrs, reviewed } }
        : entity,
    ),
  };
}

test("C-dc44416a an unreviewed trifecta flow is denied activation", async () => {
  const permitAll = await openEngine([T_ALL]);
  const withoutTenant = await openEngine([]);
  const all: Flags = [true, true, true];

  assertDecision(
    await checkOf(permitAll, actReq(all, false)),
    "deny",
    ["platform-forbid-trifecta-unreviewed"],
    "A1",
  );
  assertDecision(await checkOf(permitAll, actReq(all, true)), "allow", ["t-all"], "A2");
  const partials: readonly (readonly [string, Flags])[] = [
    ["A3", [false, true, true]],
    ["A4", [true, false, true]],
    ["A5", [true, true, false]],
    ["A6", [false, false, false]],
  ];
  for (const [label, flags] of partials) {
    assertDecision(await checkOf(permitAll, actReq(flags, false)), "allow", ["t-all"], label);
  }
  assertDecision(await checkOf(withoutTenant, actReq(all, true)), "deny", [], "A7");
  assertDecision(
    await checkOf(withoutTenant, actReq(all, false)),
    "deny",
    ["platform-forbid-trifecta-unreviewed"],
    "A8",
  );

  const capabilities = flowCapabilities(loadTestFlow("rf-1-core"), loadTestCatalogue());
  assert.deepEqual(
    capabilities,
    { reads_untrusted: true, reads_private: true, has_send_or_pay: true },
    "rf-1-core flags",
  );
  const flags: Flags = [
    capabilities.reads_untrusted,
    capabilities.reads_private,
    capabilities.has_send_or_pay,
  ];
  assertDecision(
    await checkOf(permitAll, actReq(flags, false)),
    "deny",
    ["platform-forbid-trifecta-unreviewed"],
    "A9",
  );
  assertDecision(await checkOf(permitAll, actReq(flags, true)), "allow", ["t-all"], "A10");
});

test("C-ec352b35 the platform text uses no whole-argument form", async () => {
  const text = PLATFORM_SOURCE.text;
  assert.equal(text.includes("\\"), false, "the platform text holds a backslash");
  assert.equal(usesWholeArgs([text]), false, "W1");

  const bodies = text.split("\n\n").filter((body) => body.trim() !== "");
  assert.equal(bodies.length, 6, "the platform text holds six policies");
  for (const [index, body] of bodies.entries()) {
    assert.equal(usesWholeArgs([body]), false, `W2 body ${index}`);
  }

  let fragments: PolicySource[] | undefined;
  await assert.doesNotReject(async () => {
    fragments = await loadPolicyFragments(defaultSrcDir());
  }, "loadPolicyFragments");
  assert.ok(fragments !== undefined, "no fragments");
  assert.equal(
    usesWholeArgs([text, ...fragments.map((fragment) => fragment.text)]),
    false,
    "W3",
  );

  const mutated = `${text}\nforbid (principal, action, resource) when { context == context };\n`;
  assert.equal(usesWholeArgs([mutated]), true, "W4");
});

test("C-3c621d5f the two new platform ids are reserved and every sample request stays allowed", async () => {
  const engine = await openEngine([T_ALL]);
  for (const name of ACTION_NAMES) {
    const decision = await checkOf(engine, sampleRequest(name));
    assertDecision(
      decision,
      "allow",
      name === "read_self" ? ["platform-read-self", "t-all"] : ["t-all"],
      `K1 ${name}`,
    );
  }

  for (const id of ["platform-forbid-extracted-pay", "platform-forbid-trifecta-unreviewed"]) {
    const source: PolicySource = {
      id: "t-dup",
      layer: "tenant",
      text: `@id("${id}") permit (principal, action, resource);`,
    };
    await assert.rejects(engineWith([source]), (error: unknown) => {
      assert.ok(error instanceof PdpError, "the rejection is a PdpError");
      assert.equal(error.code, "PDP_DUPLICATE_ID", "the rejection code");
      assert.deepEqual(error.details, { stage: "policy", ids: [id] }, "the rejection details");
      return true;
    });
  }
});

test("C-370a5607 the six platform ids are sorted and listed", async () => {
  assert.equal(PLATFORM_SOURCE.id, "pdp/platform");
  assert.equal(PLATFORM_SOURCE.layer, "platform");
  const ids = [
    "platform-cross-tenant-forbid",
    "platform-forbid-agent-consequential",
    "platform-forbid-extracted-pay",
    "platform-forbid-trifecta-unreviewed",
    "platform-forbid-untrusted-egress",
    "platform-read-self",
  ];
  assert.deepEqual(PLATFORM_POLICY_IDS, ids, "the platform policy ids");
  assert.deepEqual([...ids].sort(), ids, "the ids are not sorted");
  const engine = await openEngine([]);
  assert.deepEqual(
    engine.policies.filter((policy) => policy.layer === "platform"),
    ids.map((id) => ({ id, layer: "platform" as const })),
    "the engine's platform entries",
  );
});
