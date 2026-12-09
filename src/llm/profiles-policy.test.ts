import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { usesWholeArgs } from "../grants/index.ts";
import { createLogger } from "../observability/index.ts";
import {
  createPolicyEngine,
  defaultSrcDir,
  loadPolicyFragments,
  PLATFORM_SOURCE,
  type PolicyEngine,
  type PolicyRequest,
  type PrincipalEntity,
  tenantEntity,
  userEntity,
} from "../pdp/index.ts";

const PROFILES_CEDAR = join(import.meta.dirname, "policy", "profiles.cedar");

const EXPECTED_TEXT = [
  '@id("llm-profiles-edit-admin")',
  'permit (principal in Role::"tenant_admin", action == Action::"edit_profile", resource);',
  "",
  '@id("llm-profiles-edit-author")',
  'permit (principal in Role::"author", action == Action::"edit_profile", resource);',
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

function principalWith(roles: readonly string[]): PrincipalEntity {
  return { tenantId: "tenant_a", userId: "pat", kind: "human", roles, teams: [] };
}

function requestFor(
  principal: PrincipalEntity,
  action: string,
  context: Record<string, unknown> = {},
): PolicyRequest {
  const user = userEntity(principal);
  const tenant = tenantEntity("tenant_a");
  return {
    principal: user.uid,
    action,
    resource: tenant.uid,
    context,
    entities: [user, tenant],
  } as PolicyRequest;
}

function engine(): Promise<PolicyEngine> {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    clock: fixedClock("2026-12-09T00:00:00Z"),
    ids: sequentialIds(),
    logger: silentLogger(),
  });
}

test("C-9fa58508 F1 the fragment file holds the exact text", async () => {
  assert.equal(existsSync(PROFILES_CEDAR), true);
  const text = await readFile(PROFILES_CEDAR, "utf8").catch(() => "");
  assert.equal(text.trimEnd(), EXPECTED_TEXT.trimEnd());
  assert.equal(text.includes("\r"), false);
});

test("C-9fa58508 F2 the fragment is loaded as a platform source", async () => {
  const sources = await loadPolicyFragments(defaultSrcDir());
  assert.deepEqual(
    sources
      .filter((source) => source.id === "llm/policy/profiles.cedar")
      .map((source) => ({ id: source.id, layer: source.layer })),
    [{ id: "llm/policy/profiles.cedar", layer: "platform" }],
  );
  assert.equal(PLATFORM_SOURCE.layer, "platform");
});

test("C-9fa58508 F3 edit_profile is allowed to an admin and an author only", async () => {
  const pdp = await engine();
  const admin = await pdp.check(requestFor(principalWith(["tenant_admin"]), "edit_profile"));
  assert.deepEqual(admin.errors, []);
  assert.equal(admin.decision, "allow");
  assert.deepEqual(admin.reasons, ["llm-profiles-edit-admin"]);
  const author = await pdp.check(requestFor(principalWith(["author"]), "edit_profile"));
  assert.equal(author.decision, "allow");
  assert.deepEqual(author.reasons, ["llm-profiles-edit-author"]);
  for (const roles of [["approver"], ["auditor"], []] as const) {
    const deny = await pdp.check(requestFor(principalWith(roles), "edit_profile"));
    assert.equal(deny.decision, "deny", `${roles.join(",")} is allowed edit_profile`);
    assert.deepEqual(deny.reasons, []);
  }
});

test("C-9fa58508 F4 no shipped fragment permits invoke_llm", async () => {
  const pdp = await engine();
  const context = {
    args: { model_alias: "haiku-fast" },
    taint: [],
    provider: "fake_llm",
    region: "eu",
  };
  for (const role of ["author", "tenant_admin"]) {
    const result = await pdp.check(requestFor(principalWith([role]), "invoke_llm", context));
    assert.equal(result.decision, "deny");
    assert.deepEqual(result.reasons, []);
  }
  // a permit for edit_profile exists, so the engine is not simply empty
  const edit = await pdp.check(requestFor(principalWith(["author"]), "edit_profile"));
  assert.equal(edit.decision, "allow");
});

test("C-9fa58508 F5 the fragment lists edit_profile and keeps decimal narrowing on", async () => {
  const pdp = await engine();
  const allowed = await pdp.allowedActions(principalWith(["author"]), ["edit_profile"]);
  assert.deepEqual(allowed, ["edit_profile"]);
  const text = await readFile(PROFILES_CEDAR, "utf8").catch(() => "");
  assert.notEqual(text, "");
  assert.equal(text.includes("\\"), false);
  assert.equal(/\bcontext\b/.test(text), false);
  assert.equal(/\bargs\b/.test(text), false);
  assert.equal(usesWholeArgs([text]), false);
  const sources = await loadPolicyFragments(defaultSrcDir());
  assert.equal(usesWholeArgs([PLATFORM_SOURCE.text, ...sources.map((source) => source.text)]), false);
});
