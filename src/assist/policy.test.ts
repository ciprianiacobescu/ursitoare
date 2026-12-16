import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

import { fixedClock, sequentialIds } from "../core/index.ts";
import { usesWholeArgs } from "../grants/args.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir, userEntity } from "../pdp/index.ts";
import type { Decision, PolicyEngine, PrincipalEntity } from "../pdp/index.ts";

const FRAGMENT = join(import.meta.dirname, "policy", "author.cedar");
const tempDirs: string[] = [];

after(async () => {
  for (const dir of tempDirs) await rm(dir, { recursive: true, force: true });
});

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

async function engineOver(srcDir: string): Promise<PolicyEngine> {
  return createPolicyEngine({
    srcDir,
    clock: fixedClock("2026-12-16T09:00:00Z"),
    ids: sequentialIds(),
    logger: silentLogger(),
  });
}

async function decide(engine: PolicyEngine, userId: string, role: string): Promise<Decision> {
  const principal: PrincipalEntity = { tenantId: "tenant_a", userId, kind: "human", roles: [role], teams: [] };
  const user = userEntity(principal);
  const tenant = { uid: { type: "Tenant", id: "tenant_a" }, attrs: { tenant: "tenant_a" }, parents: [] };
  return engine.check({
    principal: user.uid,
    action: "author_flow",
    resource: tenant.uid,
    context: {},
    entities: [user, tenant],
  });
}

test("C-cda5a077 the shipped fragments allow author_flow to role author with its reason", async () => {
  const engine = await engineOver(defaultSrcDir());
  const alice = await decide(engine, "alice", "author");
  assert.equal(alice.decision, "allow");
  assert.deepEqual(alice.reasons, ["assist-author-flow-author"]);
  assert.deepEqual(alice.errors, []);
});

test("C-cda5a077 other roles are denied author_flow and the empty engine denies alice", async () => {
  const engine = await engineOver(defaultSrcDir());
  const alice = await decide(engine, "alice", "author");
  assert.equal(alice.decision, "allow", "alice is allowed");
  for (const [userId, role] of [
    ["bob", "approver"],
    ["carol", "tenant_admin"],
  ] as const) {
    const decision = await decide(engine, userId, role);
    assert.equal(decision.decision, "deny", `${userId} is denied`);
    assert.deepEqual(decision.reasons, [], `${userId} reasons`);
    assert.deepEqual(decision.errors, [], `${userId} errors`);
  }
  const emptyDir = await mkdtemp(join(tmpdir(), "assist-src-"));
  tempDirs.push(emptyDir);
  const empty = await decide(await engineOver(emptyDir), "alice", "author");
  assert.equal(empty.decision, "deny");
  assert.deepEqual(empty.reasons, []);
});

test("C-cda5a077 the fragment text names its id and passes the whole-argument rule", () => {
  assert.ok(existsSync(FRAGMENT), "src/assist/policy/author.cedar exists");
  const text = readFileSync(FRAGMENT, "utf8");
  assert.ok(text.includes("assist-author-flow-author"), "policy id");
  assert.equal(usesWholeArgs([text]), false);
});
