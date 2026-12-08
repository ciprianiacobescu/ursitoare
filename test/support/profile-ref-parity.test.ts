import assert from "node:assert/strict";
import { test } from "node:test";

import type { ProfileRef } from "../../src/authoring/format/catalogue.ts";
import {
  effectiveProfileRef,
  parseProfileRef,
  profileRefKey,
} from "../../src/authoring/format/catalogue.ts";
import type { ProfileRefCopy } from "../../src/llm/profile-ref.ts";
import {
  effectiveProfileKey,
  parseProfileRefCopy,
} from "../../src/llm/profile-ref.ts";
import { EFFECTIVE_VECTORS, PROFILE_REF_VECTORS } from "./profile-ref-vectors.ts";

const ALPHABET = ["a", "z", "A", "0", "9", "_", "-", "@", " ", ".", "\n", "é"] as const;

function parseCopy(text: unknown, field: "profile" | "model_profile"): ProfileRefCopy | undefined {
  let result: ProfileRefCopy | undefined = undefined;
  let returned = false;
  assert.doesNotThrow(() => {
    result = parseProfileRefCopy(text as string, field);
    returned = true;
  });
  assert.equal(returned, true, "parseProfileRefCopy returned");
  return result;
}

function parseAuthoring(
  text: unknown,
  field: "profile" | "model_profile",
): ProfileRef | undefined {
  let result: ProfileRef | undefined = undefined;
  let returned = false;
  assert.doesNotThrow(() => {
    result = parseProfileRef(text as string, field);
    returned = true;
  });
  assert.equal(returned, true, "parseProfileRef returned");
  return result;
}

function keyCopy(node: { profile?: unknown; model_profile?: unknown }): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = effectiveProfileKey(node);
  });
  return result;
}

function keyAuthoring(node: { profile?: unknown; model_profile?: unknown }): string {
  let result = "";
  assert.doesNotThrow(() => {
    result = effectiveProfileRef(node).key;
  });
  return result;
}

function keyOfAuthoring(ref: ProfileRef): string {
  let key = "";
  assert.doesNotThrow(() => {
    key = profileRefKey(ref);
  });
  return key;
}

function seededTexts(): string[] {
  const table = PROFILE_REF_VECTORS.map((row) => row.text);
  let state = 20261202;
  const next = (): number => {
    const value = state / 4294967296;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return value;
  };

  const generated: string[] = [];
  for (let row = 0; row < 2000; row += 1) {
    const length = Math.floor(next() * 9);
    let text = "";
    for (let at = 0; at < length; at += 1) {
      text += ALPHABET[Math.floor(next() * ALPHABET.length)] ?? "";
    }
    generated.push(text);
  }
  return [...table, ...generated];
}

test("C-3e174b0f the llm copy and the authoring rule both equal the vector table", () => {
  assert.equal(typeof parseProfileRefCopy, "function");
  assert.equal(typeof parseProfileRef, "function");
  assert.equal(typeof effectiveProfileKey, "function");
  assert.equal(typeof effectiveProfileRef, "function");
  assert.equal(PROFILE_REF_VECTORS.length, 21);
  assert.equal(EFFECTIVE_VECTORS.length, 9);

  for (const [index, row] of PROFILE_REF_VECTORS.entries()) {
    assert.deepEqual(parseCopy(row.text, row.field) ?? null, row.parsed, `V${index + 1} copy`);
    assert.deepEqual(
      parseAuthoring(row.text, row.field) ?? null,
      row.parsed,
      `V${index + 1} authoring`,
    );
    if (row.parsed !== null) {
      const node = row.field === "profile" ? { profile: row.text } : { model_profile: row.text };
      assert.equal(keyCopy(node), row.key, `V${index + 1} copy key`);
      assert.equal(keyOfAuthoring(row.parsed), row.key, `V${index + 1} authoring key`);
    }
  }

  for (const [index, row] of EFFECTIVE_VECTORS.entries()) {
    assert.equal(keyCopy(row.node), row.key, `W${index + 1} copy`);
    assert.equal(keyAuthoring(row.node), row.key, `W${index + 1} authoring`);
  }
});

test("C-3e174b0f the two rules agree on the seeded text and field probes", () => {
  assert.equal(typeof parseProfileRef, "function");
  assert.equal(typeof parseProfileRefCopy, "function");
  const texts = seededTexts();
  assert.equal(texts.length, 2021);

  for (const text of texts) {
    for (const field of ["profile", "model_profile"] as const) {
      assert.deepEqual(
        parseAuthoring(text, field) ?? null,
        parseCopy(text, field) ?? null,
        `${JSON.stringify(text)} as ${field}`,
      );
    }
    const both = { profile: text, model_profile: text };
    assert.equal(keyAuthoring(both), keyCopy(both), `${JSON.stringify(text)} both fields`);
    const legacy = { model_profile: text };
    assert.equal(keyAuthoring(legacy), keyCopy(legacy), `${JSON.stringify(text)} legacy field`);
  }
});
