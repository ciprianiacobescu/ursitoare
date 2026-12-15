import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { type ActionName } from "./actions.ts";
import { defaultSrcDir } from "./fragments.ts";
import { createPolicyEngine, type PolicyEngine } from "./policy-engine.ts";
import { tenantEntity, userEntity, type PrincipalEntity } from "./principal.ts";
import type { Decision, PolicyRequest, PolicySource } from "./types.ts";

const URI = "resource://policies/ap-limits";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";

const TENANT_FORBID: PolicySource = {
  id: "tenant/forbid",
  layer: "tenant",
  text: [
    '@id("tenant-forbid-ap-limits")',
    'forbid (principal in Role::"approver", action == Action::"read_context", resource)',
    'when { context has source && context.source == "resource://policies/ap-limits" };',
    "",
  ].join("\n"),
};

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: {
      write(_line: string): void {},
    },
  });
}

function principal(tenantId: string, userId: string, roles: readonly string[]): PrincipalEntity {
  return { tenantId, userId, kind: "human", roles, teams: [] };
}

const ALICE = principal("tenant_a", "alice", ["author"]);
const BOB = principal("tenant_a", "bob", ["approver"]);
const CAROL = principal("tenant_a", "carol", ["tenant_admin"]);
const NORA = principal("tenant_a", "nora", []);
const MALLORY = principal("tenant_b", "mallory", ["author"]);

async function engine(): Promise<PolicyEngine> {
  let created: PolicyEngine | undefined;
  await assert.doesNotReject(async () => {
    created = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      tenantPolicies: [TENANT_FORBID],
      clock: fixedClock("2026-12-10T09:00:00Z"),
      ids: sequentialIds(),
      logger: silentLogger(),
    });
  }, "createPolicyEngine");
  assert.ok(created !== undefined, "no engine");
  return created;
}

function requestFor(
  who: PrincipalEntity,
  action: ActionName,
  context: Record<string, unknown>,
  tenantId = "tenant_a",
): PolicyRequest {
  const user = userEntity(who);
  const tenant = tenantEntity(tenantId);
  return {
    principal: user.uid,
    action,
    resource: tenant.uid,
    context,
    entities: [user, tenant],
  };
}

async function ask(
  pdp: PolicyEngine,
  who: PrincipalEntity,
  action: ActionName,
  context: Record<string, unknown>,
  tenantId = "tenant_a",
): Promise<Decision> {
  let decision: Decision | undefined;
  await assert.doesNotReject(async () => {
    decision = await pdp.check(requestFor(who, action, context, tenantId));
  }, `check ${action}`);
  assert.ok(decision !== undefined, `no decision for ${action}`);
  return decision;
}

test("C-98349419 a tenant policy forbids the approver one source", async () => {
  const pdp = await engine();
  const decision = await ask(pdp, BOB, "read_context", {
    source: URI,
    tier: "approved",
    digest: "sha256:" + "a".repeat(64),
  });
  assert.equal(decision.decision, "deny", "the forbidden source is not denied");
  assert.deepEqual(decision.reasons, ["tenant-forbid-ap-limits"], "wrong reasons");
  assert.deepEqual(decision.errors, [], "the denial has errors");
});

test("C-98349419 every member reads another source and a request without fields", async () => {
  const pdp = await engine();
  const other = await ask(pdp, BOB, "read_context", {
    source: "resource://policies/other",
    tier: "approved",
    digest: D1,
  });
  assert.equal(other.decision, "allow", "bob may not read another source");
  assert.deepEqual(other.reasons, ["registry-context-read-members"], "wrong reasons for another source");
  assert.deepEqual(other.errors, [], "the other-source read has errors");

  const bare = await ask(pdp, BOB, "read_context", {});
  assert.equal(bare.decision, "allow", "bob may not read without fields");
  assert.deepEqual(bare.reasons, ["registry-context-read-members"], "wrong reasons without fields");
  assert.deepEqual(bare.errors, [], "the fieldless read has errors");

  const nora = await ask(pdp, NORA, "read_context", {});
  assert.equal(nora.decision, "allow", "nora may not read");
  assert.deepEqual(nora.reasons, ["registry-context-read-members"], "wrong reasons for nora");
  assert.deepEqual(nora.errors, [], "the nora read has errors");
});

test("C-98349419 cross-tenant reads are denied and the capabilities list the read", async () => {
  const pdp = await engine();
  const cross = await ask(pdp, MALLORY, "read_context", {}, "tenant_a");
  assert.equal(cross.decision, "deny", "a cross-tenant read is allowed");
  assert.deepEqual(cross.reasons, ["platform-cross-tenant-forbid"], "wrong cross-tenant reasons");
  assert.deepEqual(cross.errors, [], "the cross-tenant denial has errors");

  const bob = await pdp.allowedActions(BOB, [
    "read_context",
    "register_context_source",
    "read_self",
  ]);
  assert.deepEqual(bob, ["read_context", "read_self"], "wrong capabilities for bob");

  const carol = await pdp.allowedActions(CAROL, [
    "read_context",
    "register_context_source",
    "read_self",
  ]);
  assert.deepEqual(
    carol,
    ["read_context", "register_context_source", "read_self"],
    "wrong capabilities for carol",
  );
});

test("C-98349419 only the tenant admin registers a source", async () => {
  const pdp = await engine();
  const alice = await ask(pdp, ALICE, "register_context_source", {});
  assert.equal(alice.decision, "deny", "alice may register a source");
  assert.deepEqual(alice.reasons, [], "the author denial has reasons");
  assert.deepEqual(alice.errors, [], "the author denial has errors");

  const carol = await ask(pdp, CAROL, "register_context_source", {});
  assert.equal(carol.decision, "allow", "carol may not register a source");
  assert.deepEqual(carol.reasons, ["registry-context-register-admin"], "wrong reasons for carol");
  assert.deepEqual(carol.errors, [], "the admin permit has errors");
});
