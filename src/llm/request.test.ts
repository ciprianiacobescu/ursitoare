import assert from "node:assert/strict";
import { test } from "node:test";

import {
  entityRef,
  type Egress,
  type PolicyRequest,
  type PrincipalEntity,
  userEntity,
} from "../pdp/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { invokeLlmRequest } from "./request.ts";

assert.equal(typeof invokeLlmRequest, "function");

type RequestInput = Parameters<typeof invokeLlmRequest>[0];

const D_A = "4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";

const CTX: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const CAROL: PrincipalEntity = {
  tenantId: "tenant_a",
  userId: "u_carol",
  kind: "human",
  roles: ["author"],
  teams: ["finance"],
};
const FLOW = { id: "rf-1-core", ownerTeam: "finance" };
const EG: Egress = {
  method: "POST",
  host: "llm.fake.test",
  path: "/v1/messages",
  bodyDigest: D_A,
  serviceId: S1,
  ttlSeconds: 60,
};

function input(over: Partial<RequestInput> = {}): RequestInput {
  return {
    ctx: CTX,
    principal: CAROL,
    flow: FLOW,
    nodeId: "extract",
    nodeKind: "llm.extract",
    providerId: "claude",
    region: "eu",
    modelAlias: "production",
    modelProfile: null,
    taint: ["untrusted"],
    egress: EG,
    ...over,
  };
}

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  });
  assert.ok(value !== undefined, "the call returned");
  return value as T;
}

function expected(): PolicyRequest {
  return {
    principal: { type: "User", id: "tenant_a/u_carol" },
    action: "invoke_llm",
    resource: { type: "Block", id: "tenant_a/rf-1-core/extract" },
    context: {
      args: { model_alias: "production" },
      taint: ["untrusted"],
      provider: "claude",
      region: "eu",
      run_initiator: entityRef("User", "tenant_a/u_carol"),
    },
    egress: EG,
    entities: [
      userEntity(CAROL),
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
      { uid: { type: "Team", id: "tenant_a/finance" }, attrs: { tenant: "tenant_a" }, parents: [] },
    ],
  };
}

test("C-9fa721b5 Q1 the request is exact for each input", () => {
  assert.deepEqual(attempt(() => invokeLlmRequest(input())), expected());
});

test("C-9fa721b5 Q2 a model profile joins the alias in args", () => {
  const want = expected();
  want.context.args = { model_alias: "production", model_profile: "careful@production" };
  assert.deepEqual(
    attempt(() => invokeLlmRequest(input({ modelProfile: "careful@production" }))),
    want,
  );
});

test("C-9fa721b5 Q3 a null egress leaves no egress key", () => {
  const request = attempt(() => invokeLlmRequest(input({ egress: null })));
  assert.ok(!Object.hasOwn(request, "egress"), "the egress key is absent");
  const want = expected();
  delete want.egress;
  assert.deepEqual(request, want);
});

test("C-9fa721b5 Q4 the taint is copied and an empty taint stays empty", () => {
  assert.deepEqual(attempt(() => invokeLlmRequest(input({ taint: [] }))).context.taint, []);

  const source = ["a"];
  const request = attempt(() => invokeLlmRequest(input({ taint: source })));
  source.push("b");
  assert.deepEqual(request.context.taint, ["a"]);
  assert.notEqual(request.context.taint, source);
  const want = expected();
  want.context.taint = ["a"];
  assert.deepEqual(request, want);
});

test("C-9fa721b5 Q5 the principal keeps its own tenant while the resource keeps tenant_a", () => {
  const other = { ...CAROL, tenantId: "tenant_b" };
  const request = attempt(() => invokeLlmRequest(input({ principal: other })));
  assert.deepEqual(request.principal, { type: "User", id: "tenant_b/u_carol" });
  assert.deepEqual(request.entities[0], userEntity(other));
  assert.deepEqual(request.resource, { type: "Block", id: "tenant_a/rf-1-core/extract" });
  assert.deepEqual(request.entities.slice(1), expected().entities.slice(1));
});
