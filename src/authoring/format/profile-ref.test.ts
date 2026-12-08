import assert from "node:assert/strict";
import { test } from "node:test";

import {
  EFFECTIVE_VECTORS,
  PROFILE_REF_VECTORS,
} from "../../../test/support/profile-ref-vectors.ts";
import { effectiveProfileRef, emptyCatalogue, parseProfileRef, profileRefKey } from "./catalogue.ts";
import type { ProfileRef } from "./catalogue.ts";

function parse(text: unknown, field: "profile" | "model_profile"): ProfileRef | undefined {
  let result: ProfileRef | undefined = undefined;
  let returned = false;
  assert.doesNotThrow(() => {
    result = parseProfileRef(text as string, field);
    returned = true;
  });
  assert.equal(returned, true, "parseProfileRef returned");
  return result;
}

function keyOf(ref: ProfileRef): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = profileRefKey(ref);
  });
  return result;
}

function effective(node: { profile?: unknown; model_profile?: unknown }): {
  field: "profile" | "model_profile";
  text: string;
  key: string;
} {
  let result:
    | { field: "profile" | "model_profile"; text: string; key: string }
    | undefined = undefined;
  assert.doesNotThrow(() => {
    result = effectiveProfileRef(node);
  });
  assert.ok(result !== undefined, "effectiveProfileRef returned");
  return result;
}

test("C-72022d34 every profile vector row parses and keys as the table says", () => {
  assert.equal(typeof parseProfileRef, "function");
  assert.equal(typeof profileRefKey, "function");
  assert.equal(PROFILE_REF_VECTORS.length, 21);
  for (const [index, row] of PROFILE_REF_VECTORS.entries()) {
    const parsed = parse(row.text, row.field);
    assert.deepEqual(parsed ?? null, row.parsed, `V${index + 1} parsed`);
    if (row.parsed !== null) {
      assert.equal(keyOf(row.parsed), row.key, `V${index + 1} key`);
    }
  }
});

test("C-72022d34 every effective vector row gives its field text and key", () => {
  assert.equal(typeof effectiveProfileRef, "function");
  assert.equal(EFFECTIVE_VECTORS.length, 9);
  for (const [index, row] of EFFECTIVE_VECTORS.entries()) {
    assert.deepEqual(
      effective(row.node),
      { field: row.field, text: row.text, key: row.key },
      `W${index + 1}`,
    );
  }
});

test("C-72022d34 a non-string text is undefined and the empty catalogue has no default profile", () => {
  assert.equal(typeof parseProfileRef, "function");
  assert.deepEqual(parse("a@b", "profile"), {
    kind: "profile_alias",
    name: "a",
    alias: "b",
  });
  assert.equal(parse(5, "profile"), undefined);
  assert.equal(parse(null, "model_profile"), undefined);
  assert.equal(emptyCatalogue.modelProfile("default@production"), undefined);
});
