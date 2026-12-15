/// <reference types="node" />
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import { registerRunMessages, RUN_MESSAGES } from "./messages.ts";
import { testRunFormErrors } from "./test-run.ts";

const NODE_TEXT =
  "A mock does not fit its node. Check the mocks against the node's output.";

test("C-e48e825e the invalid-mock text is the node text in the catalogue on an empty node id", () => {
  assert.doesNotThrow(() => registerRunMessages(), "the run messages register");

  assert.equal(
    RUN_MESSAGES.TEST_MOCK_INVALID,
    NODE_TEXT,
    "the catalogue holds the node text",
  );

  const emptyNode = testRunFormErrors(
    new ApiRequestError(422, "TEST_MOCK_INVALID", "m", {
      details: {
        problems: [{ nodeId: "", index: 0, reason: "schema", detail: "/status enum" }],
      },
    }),
  );
  assert.deepEqual(
    emptyNode,
    { mocks: `${NODE_TEXT} First problem: mocks (schema /status enum).` },
    "an empty node id uses the catalogue node text",
  );
});

test("C-e48e825e the test run panel shows testRunFormErrors without rewriting its text", () => {
  const url = new URL("./TestRunPanel.tsx", import.meta.url);
  assert.ok(existsSync(url), "TestRunPanel.tsx exists");
  const panel = existsSync(url) ? readFileSync(url, "utf8") : "";

  assert.ok(
    panel.includes("setSubmitErrors(testRunFormErrors(error))"),
    "the panel shows the form errors as they are",
  );
  for (const token of ["MOCK_TEXT_REWRITES", "llmMockErrors"]) {
    assert.equal(
      panel.includes(token),
      false,
      `TestRunPanel.tsx holds no ${token} workaround`,
    );
  }
  assert.equal(
    panel.includes("block's output"),
    false,
    "TestRunPanel.tsx holds no second copy of the block wording",
  );
});
