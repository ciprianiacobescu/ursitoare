/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { confirmDialogModel } from "../kit/confirm.ts";
import {
  currentText,
  panelHeading,
  retireDialogText,
  sourceFacts,
  sourceRows,
  versionRows,
} from "./sources.ts";
import type { ContextDetailRow, ContextSourceRow } from "./sources.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  return value as T;
}

const ID0 = "ctx_00000000-0000-7000-8000-000000000000";
const ID1 = "ctx_00000000-0000-7000-8000-000000000001";
const AT = "2026-12-10T09:00:00.000000Z";
const URI = "resource://policies/ap-limits";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const TEXT_9000 = "AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";
const D2 = "sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca";
const LONG = "resource://" + "a".repeat(200);

const SRC0: ContextSourceRow = {
  id: ID0,
  uri: URI,
  title: "AP approval limits",
  ownerTeam: "finance",
  dataClass: "private",
  tier: "approved",
  state: "active",
  currentVersion: 1,
  createdBy: "u_carol",
  createdAt: AT,
  updatedAt: AT,
};
const SRC1: ContextSourceRow = { ...SRC0, id: ID1, uri: "resource://p/b" };
const VER1 = {
  version: 1,
  digest: D1,
  tokens: 15,
  retired: false,
  createdBy: "u_carol",
  createdAt: AT,
  text: TEXT_7500,
};
const VER2 = {
  ...VER1,
  version: 2,
  digest: D2,
  text: TEXT_9000,
  createdAt: "2026-12-10T10:30:00.000000Z",
};
const VER3 = { ...VER2, version: 3, retired: true, createdAt: "2026-12-11T08:05:59.123456Z" };
const DET0: ContextDetailRow = { ...SRC0, digest: D1, tokens: 15, versions: [VER1] };
const D3: ContextDetailRow = {
  ...DET0,
  state: "retired",
  currentVersion: 3,
  digest: D2,
  versions: [VER1, VER2, VER3],
};

test("C-98dea1f4 V1 a list row has names only and no token count", () => {
  const rows = call(() =>
    sourceRows([SRC0, { ...SRC1, dataClass: "public", state: "retired", currentVersion: 3 }]),
  );
  assert.deepEqual(rows, [
    {
      id: ID0,
      source: URI,
      title: "AP approval limits",
      team: "finance",
      dataClass: "Private",
      version: "1",
      state: "Active",
    },
    {
      id: ID1,
      source: "resource://p/b",
      title: "AP approval limits",
      team: "finance",
      dataClass: "Public",
      version: "3",
      state: "Retired",
    },
  ]);
});

test("C-98dea1f4 V2 version rows run newest first", () => {
  assert.deepEqual(call(() => versionRows(D3)), [
    { version: "3", saved: "2026-12-11 08:05 UTC", savedBy: "u_carol", tokens: "15", state: "Retired" },
    { version: "2", saved: "2026-12-10 10:30 UTC", savedBy: "u_carol", tokens: "15", state: "Earlier" },
    { version: "1", saved: "2026-12-10 09:00 UTC", savedBy: "u_carol", tokens: "15", state: "Earlier" },
  ]);
  assert.deepEqual(call(() => versionRows(DET0)), [
    { version: "1", saved: "2026-12-10 09:00 UTC", savedBy: "u_carol", tokens: "15", state: "Current" },
  ]);
});

test("C-98dea1f4 V3 the facts are seven pairs", () => {
  assert.deepEqual(call(() => sourceFacts(DET0)), [
    { term: "URI", value: URI },
    { term: "State", value: "Active" },
    { term: "Version", value: "1" },
    { term: "Tokens", value: "15" },
    { term: "Digest", value: D1 },
    { term: "Data class", value: "Private" },
    { term: "Team", value: "finance" },
  ]);
});

test("C-98dea1f4 V4 the current text is the head version text", () => {
  assert.equal(call(() => currentText(D3)), TEXT_9000);
  assert.equal(call(() => currentText(DET0)), TEXT_7500);
});

test("C-98dea1f4 V5 the retire dialog text is fixed and clips a long uri", () => {
  const short = call(() => retireDialogText(URI));
  assert.deepEqual(short, {
    title: "Retire source?",
    description:
      "Retire resource://policies/ap-limits? Flows that name it fail validation and their runs fail.",
    action: "Confirm retire",
  });
  const long = call(() => retireDialogText(LONG));
  assert.equal(
    long.description,
    "Retire resource://" + "a".repeat(68) + "…? Flows that name it fail validation and their runs fail.",
  );
  assert.equal(long.description.length, 144);
  assert.doesNotThrow(() => confirmDialogModel({ ...short, destructive: true }));
  assert.doesNotThrow(() => confirmDialogModel({ ...long, destructive: true }));
});

test("C-98dea1f4 V6 the panel heading clips a uri to 80 characters", () => {
  assert.equal(call(() => panelHeading(URI)), "Source resource://policies/ap-limits");
  assert.equal(call(() => panelHeading(LONG)), "Source resource://" + "a".repeat(68) + "…");
});
