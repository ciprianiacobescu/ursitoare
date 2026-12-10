/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  LLM_PAGES,
  LLM_TABLES,
  LLM_TITLES,
  flowFromSearch,
  profileFromSearch,
  profilesAccess,
  reviewHref,
} from "./pages.ts";

test("C-7aac531c Q1 the Profiles entry and title are fixed", () => {
  assert.equal(LLM_PAGES.filter((page) => page.id === "admin-profiles").length, 1);
  const entry = LLM_PAGES.find((page) => page.id === "admin-profiles");
  assert.deepEqual(entry, {
    id: "admin-profiles",
    file: "69-admin-profiles.tsx",
    path: "/admin/models/profiles",
    navLabel: null,
    capability: "edit_profile",
  });
  assert.equal(LLM_PAGES.find((page) => page.id === "admin-models")?.navLabel, "Models");
  assert.equal(LLM_TITLES.profiles, "Profiles · Ursitoare");
});

test("C-7aac531c Q2 the three profile tables hold their captions, columns and empty titles", () => {
  const profiles = LLM_TABLES["profiles"];
  assert.ok(profiles !== undefined, "LLM_TABLES.profiles must exist");
  assert.equal(profiles.caption, "Profile list");
  assert.deepEqual(profiles.columns, [
    { key: "profile", header: "Profile", rowHeader: true },
    { key: "aliases", header: "Aliases" },
    { key: "latest", header: "Latest version" },
  ]);
  assert.equal(profiles.emptyTitle, "No profiles yet");

  const versions = LLM_TABLES["versions"];
  assert.ok(versions !== undefined, "LLM_TABLES.versions must exist");
  assert.equal(versions.caption, "Profile versions");
  assert.deepEqual(versions.columns, [
    { key: "version", header: "Version", rowHeader: true },
    { key: "modelAlias", header: "Model alias" },
    { key: "params", header: "Parameters" },
    { key: "retries", header: "Schema retries" },
    { key: "mismatch", header: "On journal mismatch" },
    { key: "notes", header: "Notes" },
  ]);
  assert.equal(versions.emptyTitle, "No versions");

  const confirmations = LLM_TABLES["confirmations"];
  assert.ok(confirmations !== undefined, "LLM_TABLES.confirmations must exist");
  assert.equal(confirmations.caption, "Waiting for owner confirmation");
  assert.deepEqual(confirmations.columns, [
    { key: "change", header: "Change", rowHeader: true },
    { key: "held", header: "Held at" },
    { key: "now", header: "Now" },
    { key: "flags", header: "Flags" },
    { key: "heldBy", header: "Held by" },
    { key: "confirm", header: "Confirm" },
  ]);
  assert.equal(confirmations.emptyTitle, "Nothing waits for this flow");
});

const ACCESS_CASES: readonly {
  readonly capabilities: readonly string[];
  readonly expected: { readProfiles: boolean; editProfiles: boolean; readFlows: boolean; confirm: boolean };
}[] = [
  {
    capabilities: ["read_registry", "edit_profile", "read_flow", "edit_flow"],
    expected: { readProfiles: true, editProfiles: true, readFlows: true, confirm: true },
  },
  {
    capabilities: ["edit_profile"],
    expected: { readProfiles: false, editProfiles: true, readFlows: false, confirm: false },
  },
  {
    capabilities: ["read_registry"],
    expected: { readProfiles: true, editProfiles: false, readFlows: false, confirm: false },
  },
  {
    capabilities: [],
    expected: { readProfiles: false, editProfiles: false, readFlows: false, confirm: false },
  },
];

test("C-7aac531c Q3 each profiles access member comes from its own capability", () => {
  for (const { capabilities, expected } of ACCESS_CASES) {
    let got: ReturnType<typeof profilesAccess> | undefined;
    assert.doesNotThrow(() => {
      got = profilesAccess(new Set(capabilities));
    }, `profilesAccess(${capabilities.join(", ")}) must answer`);
    assert.deepEqual(got, expected);
  }
});

const PROFILE_SEARCH_CASES: readonly (readonly [string, string | null])[] = [
  ["?profile=default&flow=rf-1-core", "default"],
  ["?profile=Bad", null],
  ["", null],
];

const FLOW_SEARCH_CASES: readonly (readonly [string, string | null])[] = [
  ["?profile=default&flow=rf-1-core", "rf-1-core"],
  ["?flow=Bad_Flow", null],
  ["?flow=" + "a".repeat(65), null],
  ["?flow=a&flow=b", "a"],
];

test("C-7aac531c Q4 the first profile and flow search values follow their rules", () => {
  for (const [search, expected] of PROFILE_SEARCH_CASES) {
    let got: string | null | undefined;
    assert.doesNotThrow(() => {
      got = profileFromSearch(search);
    }, `profileFromSearch(${search}) must answer`);
    assert.equal(got, expected, `profileFromSearch(${search})`);
  }
  for (const [search, expected] of FLOW_SEARCH_CASES) {
    let got: string | null | undefined;
    assert.doesNotThrow(() => {
      got = flowFromSearch(search);
    }, `flowFromSearch(${search}) must answer`);
    assert.equal(got, expected, `flowFromSearch(${search})`);
  }
});

const HREF_CASES: readonly (readonly [string | null, string, string])[] = [
  ["default", "rf-1-core", "?profile=default&flow=rf-1-core"],
  [null, "rf-1-core", "?flow=rf-1-core"],
];

test("C-7aac531c Q5 the review href keeps the profile and names the flow", () => {
  for (const [profile, flowId, expected] of HREF_CASES) {
    let got: string | undefined;
    assert.doesNotThrow(() => {
      got = reviewHref(profile, flowId);
    }, `reviewHref(${String(profile)}, ${flowId}) must answer`);
    assert.equal(got, expected);
  }
});
