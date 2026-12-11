/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_NAMES } from "./messages.ts";

assert.equal(typeof LLM_NAMES, "object");

const N1: readonly (readonly [string, string])[] = [
  ["grantsHeading", "Alias grants"],
  ["createGrant", "Create grant"],
  ["grantTo", "Grant to"],
  ["roleField", "Role"],
  ["userField", "User"],
  ["grantAlias", "Model alias"],
  ["revoke", "Revoke"],
  ["grantNote", "A grant takes effect at the next policy deploy."],
  ["waitingForDeploy", "Waiting for deploy"],
  ["openPolicies", "Open policies"],
  ["grantCreated", "Grant created."],
  ["grantRevoked", "Grant revoked."],
  ["roleHint", "A role name such as author."],
  ["userHint", "A user id such as u_alice."],
  ["grantAliasHint", "The name of an existing model alias, such as haiku-fast."],
];

const NAV_LABELS: ReadonlySet<string> = new Set([
  "Home",
  "Users",
  "Roles and teams",
  "Group mappings",
  "Audit log",
  "Tool servers",
  "Grants",
  "Policies",
  "Flows",
  "Runs",
  "Models",
]);

test("C-a615a4bc N1 N2 the grant names are fixed and no value is a navigation label", () => {
  assert.equal(N1.length, 15, "N1 holds 15 keys");
  for (const [key, value] of N1) {
    assert.equal(LLM_NAMES[key], value, `N1 ${key} has its fixed value`);
  }

  for (const [key, value] of Object.entries(LLM_NAMES)) {
    if (key !== "heading") {
      assert.equal(NAV_LABELS.has(value), false, `N2 ${key} is not a navigation label`);
    }
    assert.equal(value.includes("Ursitoare"), false, `N2 ${key} holds no product name`);
  }
});
