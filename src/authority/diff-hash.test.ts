import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { diffHash } from "./diff.ts";
import type { DiffSubject } from "./types.ts";

assert.equal(typeof diffHash, "function");

const SUBJ: DiffSubject = {
  kind: "flow_versions",
  oldHash: "sha256:" + "a".repeat(64),
  newHash: "sha256:" + "b".repeat(64),
};
const SWAPPED: DiffSubject = {
  kind: "flow_versions",
  newHash: SUBJ.oldHash,
  oldHash: SUBJ.newHash,
};
const ALIAS: DiffSubject = { kind: "alias_move", alias: "production", fromVersion: 1, toVersion: 2 };
const ALIAS_REORDERED: DiffSubject = {
  toVersion: 2,
  fromVersion: 1,
  alias: "production",
  kind: "alias_move",
};
const ALIAS_V3: DiffSubject = { kind: "alias_move", alias: "production", fromVersion: 1, toVersion: 3 };
const PROFILE: DiffSubject = {
  kind: "profile_version",
  name: "default",
  alias: "production",
  fromVersion: 1,
  toVersion: 2,
};
const REGION: DiffSubject = { kind: "provider_region", providerId: "anthropic", from: "us", to: "eu" };

const H1 = "adh1_e1fefcccd820894caf8b01a9aa0d659987e591fb51d488936dc96e0789e9199d";
const H2 = "adh1_3b96de5f4b4ccd6560213b6f7a249c4e071870bcf96c17385b8d369041878d28";
const H3 = "adh1_ed7eef1aa17152aefde4c76280f43f2a4223fb01e4dd0ba3c2094ee4215645e6";
const H3_V3 = "adh1_8615d2c129b2cd94db45abb83db320105322330326e0a465299eecabe97282a7";
const H4 = "adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c";
const H5 = "adh1_59a59b3899c6cab3516860f06a22e8c2cdd75f568c2b134bce764c6d0d4d7f78";

function hash(subject: DiffSubject): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = diffHash(subject);
  });
  return result;
}

function sortedJson(value: unknown): string {
  if (Array.isArray(value)) {
    return "[" + value.map((item) => sortedJson(item)).join(",") + "]";
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter((entry) => entry[1] !== undefined)
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return "{" + entries.map(([key, item]) => JSON.stringify(key) + ":" + sortedJson(item)).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

function rawHash(subject: unknown): string {
  return "adh1_" + createHash("sha256").update(sortedJson(subject), "utf8").digest("hex");
}

test("C-acb3ed3e: H1 diffHash has the prefix and equals sha256 of the sorted-key subject", () => {
  const actual = hash(SUBJ);
  assert.match(actual, /^adh1_[0-9a-f]{64}$/);
  assert.equal(actual, rawHash(SUBJ));
  assert.equal(actual, H1);
});

test("C-acb3ed3e: H2 swapping the flow version hashes differs from H1", () => {
  const actual = hash(SWAPPED);
  assert.match(actual, /^adh1_[0-9a-f]{64}$/);
  assert.equal(actual, H2);
  assert.notEqual(actual, hash(SUBJ));
});

test("C-acb3ed3e: H3 an alias move is member-order stable and toVersion 3 changes it", () => {
  const actual = hash(ALIAS);
  assert.match(actual, /^adh1_[0-9a-f]{64}$/);
  assert.equal(actual, H3);
  assert.equal(hash(ALIAS_REORDERED), actual);
  const v3 = hash(ALIAS_V3);
  assert.match(v3, /^adh1_[0-9a-f]{64}$/);
  assert.equal(v3, H3_V3);
  assert.notEqual(v3, actual);
});

test("C-acb3ed3e: H4 a profile version names its own hash", () => {
  const actual = hash(PROFILE);
  assert.match(actual, /^adh1_[0-9a-f]{64}$/);
  assert.equal(actual, H4);
  assert.notEqual(actual, hash(ALIAS));
});

test("C-acb3ed3e: H5 a provider region change names its own hash", () => {
  const actual = hash(REGION);
  assert.match(actual, /^adh1_[0-9a-f]{64}$/);
  assert.equal(actual, H5);
  assert.notEqual(actual, hash(SUBJ));
});
