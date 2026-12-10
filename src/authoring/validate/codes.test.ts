import assert from "node:assert/strict";
import { test } from "node:test";

import {
  FLOW_ERROR_CODES,
  FLOW_RESERVED_CODES,
  FLOW_WARNING_CODES,
} from "./codes.ts";
import { EXPECTED_ERROR_CODES } from "../../../test/support/error-codes.ts";

const EXPECTED_WARNING_CODES: readonly string[] = [
  "W_LETHAL_TRIFECTA",
  "W_TAINT_TO_OPAQUE_CALL",
  "W_OPTIONAL_REFERENCE",
  "W_SUSPICIOUS_INTERPOLATION",
  "W_CODE_FORBIDDEN_API",
];

const EXPECTED_RESERVED_CODES: readonly string[] = ["INTERNAL_ERROR"];

test("C-8919e1d9 The code lists are exact", () => {
  assert.equal(FLOW_ERROR_CODES.length, 48, "there are 48 error codes");
  assert.equal(new Set(FLOW_ERROR_CODES).size, 48, "error codes are distinct");

  const firstGroup = FLOW_ERROR_CODES.slice(0, 19);
  const secondGroup = FLOW_ERROR_CODES.slice(19, 36);
  const thirdGroup = FLOW_ERROR_CODES.slice(36);
  assert.equal(firstGroup.length, 19);
  assert.equal(secondGroup.length, 17);
  assert.equal(thirdGroup.length, 12);
  assert.ok(
    firstGroup.every((code) => code.startsWith("L1_")),
    "the first 19 codes are L1 codes",
  );
  assert.ok(
    secondGroup.every((code) => code.startsWith("L2_")),
    "the next 17 codes are L2 codes",
  );
  assert.ok(
    thirdGroup.every((code) => code.startsWith("L3_")),
    "the last 12 codes are L3 codes",
  );
  assert.deepEqual(
    [...FLOW_ERROR_CODES],
    [...EXPECTED_ERROR_CODES],
    "the error codes are exactly the codes of codes.md in order",
  );

  assert.deepEqual(
    [...FLOW_WARNING_CODES],
    [...EXPECTED_WARNING_CODES],
    "the warning codes are exactly the warning codes of codes.md in order",
  );

  assert.deepEqual(
    [...FLOW_RESERVED_CODES],
    [...EXPECTED_RESERVED_CODES],
    "the reserved code is INTERNAL_ERROR",
  );

  const allCodes = [
    ...FLOW_ERROR_CODES,
    ...FLOW_WARNING_CODES,
    ...FLOW_RESERVED_CODES,
  ];
  assert.equal(
    new Set(allCodes).size,
    allCodes.length,
    "no code appears in two lists",
  );
});
