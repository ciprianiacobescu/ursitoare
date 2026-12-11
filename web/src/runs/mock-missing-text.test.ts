/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import { registerRunMessages } from "./messages.ts";
import { testRunFormErrors } from "./test-run.ts";

test("C-05503a05 the missing-mock text names every node", () => {
  assert.doesNotThrow(() => registerRunMessages(), "the run messages register");

  const missing = testRunFormErrors(
    new ApiRequestError(422, "TEST_MOCK_MISSING", "m", {
      details: { nodes: ["extract", "pay"] },
    }),
  );
  assert.deepEqual(
    missing,
    {
      mocks:
        "A node has no mock. Add a list of mocks for every node. Missing: extract, pay.",
    },
    "the missing-mock text names every node",
  );

  const invalid = testRunFormErrors(
    new ApiRequestError(422, "TEST_MOCK_INVALID", "m", {
      details: {
        problems: [{ nodeId: "extract", index: 0, reason: "schema", detail: "/ required" }],
      },
    }),
  );
  assert.deepEqual(
    invalid,
    {
      mocks:
        "A mock does not fit its node. Check the mocks against the node's output. First problem: extract (schema / required).",
    },
    "the invalid-mock text names the node, not a block",
  );
});
