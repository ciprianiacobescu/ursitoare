import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import {
  createPolicyEngine,
  defaultSrcDir,
  loadPolicyFragments,
  type PolicyEngine,
  type PolicyRequest,
  type PrincipalEntity,
  tenantEntity,
  userEntity,
} from "../pdp/index.ts";

const FRAGMENT = join(import.meta.dirname, "policy", "audit-sink.cedar");
const FRAGMENT_ID = "audit/policy/audit-sink.cedar";
const POLICY_ID = "audit-sink-emit-audit";

const FRAGMENT_TEXT = [
  '@id("audit-sink-emit-audit")',
  'permit (principal in Role::"mintkey:sink", action == Action::"emit_audit", resource)',
  'when { principal.kind == "service" };',
  "",
].join("\n");

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: {
      write(_line: string): void {},
    },
  });
}

function principalWith(
  tenantId: string,
  userId: string,
  kind: "human" | "service",
  roles: readonly string[],
): PrincipalEntity {
  return { tenantId, userId, kind, roles, teams: [] };
}

function requestFor(
  principal: PrincipalEntity,
  action: string,
  resourceTenant = "tenant_a",
): PolicyRequest {
  const user = userEntity(principal);
  const tenant = tenantEntity(resourceTenant);
  return {
    principal: user.uid,
    action,
    resource: tenant.uid,
    context: {},
    entities: [user, tenant],
  };
}

async function engineOverDefaultSources(): Promise<PolicyEngine> {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    clock: fixedClock("2026-10-31T00:00:00Z"),
    ids: sequentialIds(),
    logger: silentLogger(),
  });
}

test("C-3cfdcf72 only the sink principal may emit", async () => {
  assert.equal(existsSync(FRAGMENT), true, "the audit sink fragment exists");
  assert.equal(
    await readFile(FRAGMENT, "utf8"),
    FRAGMENT_TEXT,
    "the fragment is the three lines of the spec",
  );

  const sources = await loadPolicyFragments(defaultSrcDir());
  assert.deepEqual(
    sources
      .filter((source) => source.id === FRAGMENT_ID)
      .map(({ id, layer }) => ({ id, layer })),
    [{ id: FRAGMENT_ID, layer: "platform" }],
    "the fragment is a platform source",
  );

  let engine: PolicyEngine | undefined;
  await assert.doesNotReject(async () => {
    engine = await engineOverDefaultSources();
  }, "createPolicyEngine");
  assert.ok(engine !== undefined, "no engine");
  const pdp = engine;

  assert.equal(pdp.actions.length, 26, "the catalogue holds 26 actions");
  assert.deepEqual(
    pdp.policies.filter((policy) => policy.id === POLICY_ID),
    [{ id: POLICY_ID, layer: "platform" }],
    "the fragment's policy is loaded",
  );

  const broker = principalWith("tenant_a", "mintkey-broker", "service", ["mintkey:sink"]);
  const proxy = principalWith("tenant_a", "mintkey-proxy", "service", ["mintkey:sink"]);
  for (const sink of [broker, proxy]) {
    const decision = await pdp.check(requestFor(sink, "emit_audit"));
    assert.equal(decision.decision, "allow", `${sink.userId} is denied emit_audit`);
    assert.deepEqual(decision.reasons, [POLICY_ID], `${sink.userId} reasons`);
    assert.deepEqual(decision.errors, [], `${sink.userId} errors`);
  }

  const crossTenant = await pdp.check(requestFor(broker, "emit_audit", "tenant_b"));
  assert.equal(crossTenant.decision, "deny", "a sink principal is allowed another tenant's emit");
  assert.deepEqual(
    crossTenant.reasons,
    ["platform-cross-tenant-forbid"],
    "cross-tenant reasons",
  );

  const others: readonly [string, PrincipalEntity][] = [
    [
      "service with tenant roles",
      principalWith("tenant_a", "svc-1", "service", [
        "tenant_admin",
        "author",
        "approver",
        "auditor",
      ]),
    ],
    ["service without roles", principalWith("tenant_a", "svc-1", "service", [])],
    ["human with the sink role", principalWith("tenant_a", "alice", "human", ["mintkey:sink"])],
    ["service with the underscored role", principalWith("tenant_a", "svc-1", "service", ["mintkey_sink"])],
  ];
  for (const [label, candidate] of others) {
    const decision = await pdp.check(requestFor(candidate, "emit_audit"));
    assert.equal(decision.decision, "deny", `${label} is allowed emit_audit`);
    assert.deepEqual(decision.reasons, [], `${label} reasons`);
    assert.deepEqual(decision.errors, [], `${label} errors`);
  }

  for (const action of ["read_audit", "manage_tenant"] as const) {
    const decision = await pdp.check(requestFor(broker, action));
    assert.equal(decision.decision, "deny", `the sink principal is allowed ${action}`);
    assert.deepEqual(decision.errors, [], `sink principal ${action} errors`);
  }

  const readSelf = await pdp.check(requestFor(broker, "read_self"));
  assert.equal(readSelf.decision, "allow", "the sink principal is denied read_self");
  assert.deepEqual(readSelf.reasons, ["platform-read-self"], "read_self reasons");
  assert.deepEqual(readSelf.errors, [], "read_self errors");
});
