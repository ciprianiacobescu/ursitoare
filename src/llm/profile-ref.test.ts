import assert from "node:assert/strict";
import { test } from "node:test";

import { effectiveProfileKey, parseProfileRefCopy } from "./profile-ref.ts";
import type { ProfileRefCopy } from "./profile-ref.ts";

const N64 = "a" + "b".repeat(63);
const N65 = "a" + "b".repeat(64);
const A32 = "p" + "q".repeat(31);

function parse(text: unknown, field: "profile" | "model_profile"): ProfileRefCopy | undefined {
  let result: ProfileRefCopy | undefined = undefined;
  assert.doesNotThrow(() => {
    result = parseProfileRefCopy(text as string, field);
  });
  return result;
}

function key(node: { profile?: unknown; model_profile?: unknown }): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = effectiveProfileKey(node);
  });
  return result;
}

test("C-892eba39 F1 parses a profile alias, a bare model profile and both at their maximum lengths", () => {
  assert.deepEqual(parse("invoice-extract@production", "profile"), {
    kind: "profile_alias",
    name: "invoice-extract",
    alias: "production",
  });
  assert.deepEqual(parse("fast", "model_profile"), { kind: "model_profile", name: "fast" });
  assert.deepEqual(parse(`${N64}@${A32}`, "profile"), {
    kind: "profile_alias",
    name: N64,
    alias: A32,
  });
});

test("C-892eba39 F2 gives undefined for the ten refused texts", () => {
  const badProfiles = ["fast", "A@b", "a@b@c", "a@1", "a@b\n", `${N65}@b`, `a@${A32}q`];
  for (const text of badProfiles) {
    assert.equal(parse(text, "profile"), undefined, `${JSON.stringify(text)} is not a profile`);
  }

  const badModelProfiles = ["fast@production", "Fast", ""];
  for (const text of badModelProfiles) {
    assert.equal(
      parse(text, "model_profile"),
      undefined,
      `${JSON.stringify(text)} is not a model profile`,
    );
  }
});

test("C-892eba39 F3 gives undefined for a non-string text", () => {
  assert.equal(parse(5, "profile"), undefined);
});

test("C-892eba39 F4 keys the five listed nodes", () => {
  assert.equal(key({}), "default@production");
  assert.equal(key({ model_profile: "fast" }), "fast@production");
  assert.equal(key({ profile: "x@y", model_profile: "fast" }), "x@y");
  assert.equal(key({ profile: 5, model_profile: "fast" }), "fast@production");
  assert.equal(key({ profile: "fast" }), "fast");
});
