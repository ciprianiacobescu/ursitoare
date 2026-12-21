/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { CONTEXT_NAMES } from "./messages.ts";

const EXPECTED: Record<string, string> = {
  heading: "Context sources",
  sourcesHeading: "Sources",
  registerForm: "Register a source",
  uri: "Source URI",
  uriHint:
    "For example resource://policies/ap-limits. A URI cannot be reused, even after the source is retired.",
  title: "Title",
  ownerTeam: "Owner team",
  dataClass: "Data class",
  private: "Private",
  public: "Public",
  text: "Text",
  registerSubmit: "Register source",
  registered: "Source registered. Open it to see its versions.",
  panelHeading: "Source {uri}",
  currentText: "Current text",
  versionForm: "New version",
  versionSubmit: "Add version",
  versionAdded: "Version {n} added.",
  retire: "Retire source",
  retireConfirm: "Confirm retire",
  retireTitle: "Retire source?",
  retireDescription: "Retire {uri}? Flows that name it fail validation and their runs fail.",
  retiredDone: "Source retired.",
  retiredNote: "This source is retired. Its URI cannot be used again.",
  sourceMissing: "No source has that id.",
  active: "Active",
  retired: "Retired",
  current: "Current",
  earlier: "Earlier",
};

const NAV_LABELS = [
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
  "Context sources",
];

test("C-98dea1f4 N1 CONTEXT_NAMES holds the 29 names", () => {
  assert.equal(Object.keys(EXPECTED).length, 29);
  for (const [key, value] of Object.entries(EXPECTED)) {
    assert.equal(Object.hasOwn(CONTEXT_NAMES, key) ? CONTEXT_NAMES[key] : undefined, value, key);
  }
});

test("C-98dea1f4 N2 only the heading is a navigation label and none names the product", () => {
  assert.equal(CONTEXT_NAMES["heading"], "Context sources");
  for (const [key, value] of Object.entries(CONTEXT_NAMES)) {
    assert.ok(!value.includes("Ursitoare"), key);
    if (key !== "heading") assert.ok(!NAV_LABELS.includes(value), key);
  }
});
