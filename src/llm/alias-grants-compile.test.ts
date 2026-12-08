import assert from "node:assert/strict";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { createLogger } from "../observability/index.ts";
import {
  createPolicyEngine,
  defaultSrcDir,
  type PolicyEngine,
  type PolicyRequest,
  type PrincipalEntity,
} from "../pdp/index.ts";
import { usesWholeArgs } from "../grants/args.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { compileAliasGrant, type AliasGrantRecord } from "./alias-grants.ts";
import { invokeLlmRequest } from "./request.ts";

const TENANT = "tenant_a";
const U0 = "2026-12-01T10:00:00.000000Z";
const U1 = "2026-12-01T11:00:00.000000Z";
const G1 = "alias_grant_000000000001";
const G2 = "alias_grant_000000000002";
const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");

const TEXT_ROLE = [
  '@id("alias_grant_000000000001")',
  'permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)',
  'when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };',
].join("\n");

const TEXT_USER = [
  '@id("alias_grant_000000000002")',
  'permit (principal == User::"tenant_a/u_alice", action == Action::"invoke_llm", resource is Block)',
  'when { context.args has "model_alias" && context.args["model_alias"] == "opus-big" };',
].join("\n");

const INJ_ROLE = 'author" || true || "';
const INJ_ALIAS = 'x" || true || "';
const BSL = "a\\u{69}";

const BASE: AliasGrantRecord = {
  id: G1,
  subject: { kind: "role", role: "author" },
  modelAlias: "haiku-fast",
  state: "active",
  createdBy: "u_carol",
  createdAt: U0,
  revokedAt: null,
};

function rec(over: Partial<AliasGrantRecord> = {}): AliasGrantRecord {
  return { ...BASE, ...over };
}

function attempt<T>(fn: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = fn();
  }, "the call under test");
  assert.ok(value !== undefined, "the call returned no value");
  return value;
}

function compiledText(tenant: string, grant: AliasGrantRecord): string {
  const result = attempt(() => compileAliasGrant(tenant, grant));
  assert.ok(result !== null, "the grant compiled to a permit");
  return result.text;
}

function expectInvalid(tenant: string, grant: AliasGrantRecord, field: string): void {
  assert.throws(
    () => compileAliasGrant(tenant, grant),
    (error: unknown) => {
      const actual = error as { code?: unknown; details?: unknown };
      assert.equal(actual.code, "LLM_REQUEST_INVALID");
      assert.deepEqual(actual.details, { field, reason: "bad_value" });
      return true;
    },
  );
}

function silentLogger() {
  return createLogger({
    level: "silent",
    destination: {
      write(_line: string): void {},
    },
  });
}

const CTX_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };

function principal(userId: string, roles: readonly string[]): PrincipalEntity {
  return { tenantId: "tenant_a", userId, kind: "human", roles, teams: [] };
}

function request(ctx: TenantContext, who: PrincipalEntity, alias: string): PolicyRequest {
  return invokeLlmRequest({
    ctx,
    principal: who,
    flow: { id: "rf-1-core", ownerTeam: "finance" },
    nodeId: "extract",
    nodeKind: "llm.extract",
    providerId: "claude",
    region: "eu",
    modelAlias: alias,
    modelProfile: null,
    taint: ["untrusted"],
    egress: null,
  });
}

async function outcome(
  engine: PolicyEngine,
  req: PolicyRequest,
): Promise<[string, readonly string[], readonly string[]]> {
  const decision = await engine.check(req);
  return [decision.decision, decision.reasons, decision.errors];
}

function whole(texts: readonly string[]): boolean {
  let result: boolean | undefined;
  assert.doesNotThrow(() => {
    result = usesWholeArgs(texts);
  }, "usesWholeArgs");
  assert.ok(result !== undefined, "usesWholeArgs returned no result");
  return result;
}

test("C-e8149bb9 C1 an active role grant compiles to the role permit", () => {
  assert.equal(typeof compileAliasGrant, "function");
  assert.deepEqual(attempt(() => compileAliasGrant(TENANT, rec())), { id: G1, text: TEXT_ROLE });
});

test("C-e8149bb9 C2 C3 a user grant compiles and a revoked grant compiles to null", () => {
  assert.equal(typeof compileAliasGrant, "function");
  const user = rec({
    id: G2,
    subject: { kind: "user", userId: "u_alice" },
    modelAlias: "opus-big",
  });
  assert.deepEqual(attempt(() => compileAliasGrant(TENANT, user)), { id: G2, text: TEXT_USER });

  const revoked = rec({ state: "revoked", revokedAt: U1 });
  assert.equal(attempt(() => compileAliasGrant(TENANT, revoked)), null, "C3 revoked");
  const badRoleRevoked = rec({
    state: "revoked",
    revokedAt: U1,
    subject: { kind: "role", role: "Bad Role" },
  });
  assert.equal(attempt(() => compileAliasGrant(TENANT, badRoleRevoked)), null, "C3 bad role revoked");
});

test("C-be52fe1d C4 unsafe identifiers name their field and reason", () => {
  assert.equal(typeof compileAliasGrant, "function");
  expectInvalid(TENANT, rec({ subject: { kind: "role", role: INJ_ROLE } }), "role");
  expectInvalid(TENANT, rec({ subject: { kind: "role", role: "Author" } }), "role");
  expectInvalid(TENANT, rec({ subject: { kind: "user", userId: "a/b" } }), "userId");
  expectInvalid(TENANT, rec({ modelAlias: INJ_ALIAS }), "modelAlias");
  expectInvalid(TENANT, rec({ modelAlias: BSL }), "modelAlias");
  expectInvalid(TENANT, rec({ modelAlias: "Haiku" }), "modelAlias");
  expectInvalid(TENANT, rec({ id: "alias_grant_AB" }), "id");
  expectInvalid("bad tenant", rec(), "tenant");
});

test("C-be52fe1d C5 the two permits load and answer the eight requests", async () => {
  assert.equal(typeof compileAliasGrant, "function");
  assert.equal(typeof createPolicyEngine, "function");
  assert.equal(typeof invokeLlmRequest, "function");

  const role = attempt(() => compileAliasGrant(TENANT, rec()));
  const user = attempt(() =>
    compileAliasGrant(
      TENANT,
      rec({ id: G2, subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" }),
    ),
  );
  assert.ok(role !== null && user !== null, "both grants compiled");

  let engine: PolicyEngine | undefined;
  await assert.doesNotReject(async () => {
    engine = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      tenantPolicies: [
        { id: `extra/${role.id}`, layer: "tenant", text: role.text },
        { id: `extra/${user.id}`, layer: "tenant", text: user.text },
      ],
      clock: CLOCK,
      ids: sequentialIds(1),
      logger: silentLogger(),
    });
  }, "createPolicyEngine");
  assert.ok(engine !== undefined, "no engine");
  const loaded = engine;

  assert.deepEqual(
    loaded.policies.filter((policy) => policy.layer === "tenant").map((policy) => policy.id),
    [G1, G2],
    "the tenant sources",
  );

  const bob = principal("u_bob", ["author"]);
  const approver = principal("u_bob", ["approver"]);
  const alice = principal("u_alice", ["approver"]);
  const zed = principal("u_zed", []);
  const carol = principal("u_carol", ["tenant_admin"]);

  assert.deepEqual(
    await outcome(loaded, request(CTX_A, bob, "haiku-fast")),
    ["allow", [G1], []],
    "C5 role grant",
  );
  assert.deepEqual(
    await outcome(loaded, request(CTX_A, bob, "opus-big")),
    ["deny", [], []],
    "C5 other alias",
  );
  assert.deepEqual(
    await outcome(loaded, request(CTX_A, approver, "haiku-fast")),
    ["deny", [], []],
    "C5 other principal",
  );
  assert.deepEqual(
    await outcome(loaded, request(CTX_A, alice, "opus-big")),
    ["allow", [G2], []],
    "C5 user grant",
  );
  assert.deepEqual(
    await outcome(loaded, request(CTX_A, alice, "haiku-fast")),
    ["deny", [], []],
    "C5 user other alias",
  );
  assert.deepEqual(
    await outcome(loaded, request(CTX_A, zed, "opus-big")),
    ["deny", [], []],
    "C5 no role",
  );

  let bare: PolicyEngine | undefined;
  await assert.doesNotReject(async () => {
    bare = await createPolicyEngine({
      srcDir: defaultSrcDir(),
      clock: CLOCK,
      ids: sequentialIds(1),
      logger: silentLogger(),
    });
  }, "createPolicyEngine with no tenant source");
  assert.ok(bare !== undefined, "no bare engine");
  assert.deepEqual(
    await outcome(bare, request(CTX_A, bob, "haiku-fast")),
    ["deny", [], []],
    "C5 no tenant source",
  );
  assert.deepEqual(
    await outcome(bare, request(CTX_A, carol, "haiku-fast")),
    ["deny", [], []],
    "C5 tenant_admin without a grant",
  );
});

test("C-be52fe1d C6 compiled texts keep whole-argument narrowing off", () => {
  assert.equal(typeof compileAliasGrant, "function");
  assert.equal(typeof usesWholeArgs, "function");

  const roleContext = compiledText(TENANT, rec({
    subject: { kind: "role", role: "context" },
    modelAlias: "long-context",
  }));
  const userContext = compiledText("acme-context", rec({
    id: G2,
    subject: { kind: "user", userId: "context" },
    modelAlias: "context",
  }));
  const aliasContext = compiledText(TENANT, rec({ modelAlias: "long-context" }));

  for (const text of [TEXT_ROLE, TEXT_USER]) {
    assert.equal(text.includes("\\"), false, "no backslash");
    assert.equal(/\bcontext\b(?!\.args)/.test(text), false, "context is followed by .args");
    assert.equal(/\bargs\b(?! has|\[")/.test(text), false, "args is followed by has or an index");
  }

  assert.equal(whole([TEXT_ROLE]), false, "C6 role text");
  assert.equal(whole([TEXT_USER]), false, "C6 user text");
  assert.equal(whole([roleContext]), false, "C6 role named context");
  assert.equal(whole([userContext]), false, "C6 tenant and user named context");
  assert.equal(whole([aliasContext]), false, "C6 alias named context");
});
