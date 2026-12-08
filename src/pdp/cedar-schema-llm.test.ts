import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import { ACTIONS } from "./actions.ts";
import { buildSchema } from "./cedar-schema.ts";
import { createPolicyEngine, defaultSrcDir, entityRef, type PolicyRequest } from "./index.ts";

assert.equal(typeof buildSchema, "function");
assert.equal(typeof createPolicyEngine, "function");

const ALIAS_POLICY =
  '@id("t-prod-alias") permit (principal, action == Action::"invoke_llm", resource) when { context.args has model_alias && context.args.model_alias == "production" };';
const P_ALLOW = '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);';
const P_EU =
  '@id("t-eu-only") permit (principal, action == Action::"invoke_llm", resource) when { context.region == "eu" };';
const P_NO_EXT =
  '@id("t-no-extracted") forbid (principal, action == Action::"invoke_llm", resource) when { context.taint.contains("extracted") };';
const P_NO_UNT =
  '@id("t-no-untrusted") forbid (principal, action == Action::"invoke_llm", resource) when { context.taint.contains("untrusted") };';

const ALIAS_LINE = "type LlmArgs = { model_profile?: String, model_alias?: String, tools?: Set<String> };";
const INVOKE_LLM_CEDAR =
  "action invoke_llm appliesTo { principal: User, resource: [Tenant, Block], context: { args: LlmArgs, taint: Set<String>, provider: String, region: String, run_initiator?: User } };";
const D_A = "4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function engine(...texts: string[]) {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: texts.map((text, index) => ({
      id: `t-${index}`,
      layer: "tenant" as const,
      text,
    })),
    clock: fixedClock("2026-12-01T10:00:00.000Z"),
    ids: sequentialIds(1),
    logger: silentLogger(),
  });
}

async function settle<T>(fn: () => Promise<T>): Promise<T> {
  let value: T | undefined;
  await assert.doesNotReject(async () => {
    value = await fn();
  });
  assert.ok(value !== undefined, "the promise resolved");
  return value as T;
}

function requestFor(alias: string): PolicyRequest {
  const user = {
    uid: { type: "User", id: "tenant_a/u_carol" },
    attrs: {
      tenant: "tenant_a",
      kind: "human",
      roles: [entityRef("Role", "author")],
      teams: [entityRef("Team", "tenant_a/finance")],
    },
    parents: [
      { type: "Role", id: "author" },
      { type: "Team", id: "tenant_a/finance" },
    ],
  };
  return {
    principal: { type: "User", id: "tenant_a/u_carol" },
    action: "invoke_llm",
    resource: { type: "Block", id: "tenant_a/rf-1-core/extract" },
    context: {
      args: { model_alias: alias },
      taint: ["untrusted"],
      provider: "claude",
      region: "eu",
      run_initiator: entityRef("User", "tenant_a/u_carol"),
    },
    egress: {
      method: "POST",
      host: "llm.fake.test",
      path: "/v1/messages",
      bodyDigest: D_A,
      serviceId: S1,
      ttlSeconds: 60,
    },
    entities: [
      user,
      {
        uid: { type: "Block", id: "tenant_a/rf-1-core/extract" },
        attrs: {
          tenant: "tenant_a",
          kind: "llm.extract",
          flow: entityRef("Flow", "tenant_a/rf-1-core"),
        },
        parents: [],
      },
      {
        uid: { type: "Flow", id: "tenant_a/rf-1-core" },
        attrs: {
          tenant: "tenant_a",
          owner_team: entityRef("Team", "tenant_a/finance"),
          reviewed: false,
        },
        parents: [],
      },
      {
        uid: { type: "Team", id: "tenant_a/finance" },
        attrs: { tenant: "tenant_a" },
        parents: [],
      },
    ],
  };
}

test("C-3bc877a5 M1 the schema line names the model alias exactly once", () => {
  const lines = buildSchema().split("\n");
  assert.equal(lines.filter((line) => line === ALIAS_LINE).length, 1);
});

test("C-3bc877a5 M4 the invoke_llm action text still names LlmArgs", () => {
  const lines = buildSchema().split("\n");
  assert.equal(lines.filter((line) => line === ALIAS_LINE).length, 1);
  assert.equal(ACTIONS.invoke_llm.cedar, INVOKE_LLM_CEDAR);
});

test("C-3bc877a5 M2 the tenant policy reads the model alias from the request", async () => {
  const pdp = await settle(() => engine(ALIAS_POLICY));
  const allowed = await settle(() => pdp.check(requestFor("production")));
  assert.equal(allowed.decision, "allow");
  assert.deepEqual(allowed.reasons, ["t-prod-alias"]);
  assert.deepEqual(allowed.errors, []);

  const denied = await settle(() => pdp.check(requestFor("staging")));
  assert.equal(denied.decision, "deny");
  assert.deepEqual(denied.reasons, []);
});

test("C-3bc877a5 M3 every tenant policy text loads without a backslash or bare context", async () => {
  const texts = [ALIAS_POLICY, P_ALLOW, P_EU, P_NO_EXT, P_NO_UNT];
  for (const text of texts) {
    assert.ok(!text.includes("\\"), "a policy text holds a backslash");
    assert.ok(!/\bcontext\b(?!\.)/.test(text), "a policy text holds a bare context");
  }
  await settle(() => engine(...texts));
});
