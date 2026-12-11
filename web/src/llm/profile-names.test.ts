/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { LLM_NAMES } from "./messages.ts";

assert.equal(typeof LLM_NAMES, "object");

const N1: readonly (readonly [string, string])[] = [
  ["profilesHeading", "Profiles"],
  ["savedProfiles", "Saved profiles"],
  ["profileName", "Profile name"],
  ["newProfile", "New profile"],
  ["profileModelAlias", "Model alias of this profile"],
  ["chooseModelAlias", "Choose a model alias"],
  ["temperature", "Temperature"],
  ["maxTokens", "Max tokens"],
  ["schemaRetries", "Schema retries"],
  ["journalMismatch", "On journal mismatch"],
  ["mismatchDefault", "Default (fail the run)"],
  ["mismatchFail", "Fail the run"],
  ["mismatchLive", "Call the provider live"],
  ["notes", "Notes"],
  ["saveVersion", "Save version"],
  ["profileAliasField", "Alias"],
  ["profileVersionField", "Version"],
  ["profileMoveForm", "Move alias"],
  ["profileCreated", "Profile {name} created with version {n}."],
  ["versionSaved", "Version {n} saved."],
  ["profilePanel", "Profile {name}"],
  ["profileMissing", "No profile has that name."],
  ["openModels", "Open models"],
  ["pendingHeading", "Pending confirmations"],
  ["flowField", "Flow"],
  ["chooseFlow", "Choose a flow"],
  ["confirmFor", "Confirm for {flow}"],
  ["confirmNeeds", "This change needs the owner team to confirm it before {flow} uses it."],
  ["reviewFlow", "Review {flow}"],
  ["confirmedText", "Confirmed {ref} for {flow}: it now uses version {n}."],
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

test("C-de173ea4 N1 N2 the profile names are fixed and no value is a navigation label", () => {
  assert.equal(N1.length, 30, "N1 holds 30 keys");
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
