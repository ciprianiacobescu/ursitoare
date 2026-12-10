import assert from "node:assert/strict";
import { test } from "node:test";

import { VALIDATOR_VERSION } from "../../authoring/validate/version.ts";
import { isValidationStale } from "./validator-version.ts";
import type { VersionState } from "./flows.ts";

test("C-565b53f2 The staleness table", () => {
  const rows: Array<[VersionState, number | null, boolean]> = [
    ["draft", 2, false],
    ["validated", 2, true],
    ["validated", 3, false],
    ["tested", 2, true],
    ["published", 3, false],
    ["deprecated", null, true],
  ];
  for (const [state, version, expected] of rows) {
    assert.equal(isValidationStale(state, version), expected, `${state} ${String(version)}`);
  }
});

test("C-565b53f2 isValidationStale answers the staleness table", () => {
  const rows: Array<[VersionState, number | null, boolean]> = [
    ["draft", null, false],
    ["draft", VALIDATOR_VERSION - 1, false],
    ["draft", VALIDATOR_VERSION, false],
    ["validated", null, true],
    ["validated", VALIDATOR_VERSION - 1, true],
    ["validated", VALIDATOR_VERSION, false],
    ["validated", VALIDATOR_VERSION + 1, false],
    ["tested", null, true],
    ["reviewed", VALIDATOR_VERSION - 1, true],
    ["published", VALIDATOR_VERSION, false],
    ["deprecated", null, true],
  ];
  assert.doesNotThrow(() => {
    for (const [state, version, expected] of rows) {
      assert.equal(isValidationStale(state, version), expected, `${state} ${String(version)}`);
    }
  });
  assert.equal(isValidationStale("validated", null), true);
});
