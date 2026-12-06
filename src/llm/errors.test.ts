import assert from "node:assert/strict";
import { test } from "node:test";

import { LlmError } from "./errors.ts";
import type { LlmErrorCode } from "./errors.ts";

test("C-78be221b each of the thirteen codes builds an LlmError", () => {
  const codes: readonly LlmErrorCode[] = [
    "LLM_DENIED",
    "LLM_CREDENTIAL_MISSING",
    "LLM_ADAPTER_MISSING",
    "LLM_REQUEST_INVALID",
    "LLM_PROVIDER_REFUSED",
    "LLM_RATE_LIMITED",
    "LLM_PROVIDER_ERROR",
    "LLM_STREAM_INVALID",
    "LLM_UNAVAILABLE",
    "LLM_ORIGIN_REFUSED",
    "LLM_PROVIDER_EXISTS",
    "LLM_PROVIDER_NOT_FOUND",
    "LLM_CAPABILITY_MISSING",
  ];

  for (const code of codes) {
    const error = new LlmError(code, "m", { a: "1" });
    assert.ok(error instanceof Error, `${code} is an Error`);
    assert.ok(error instanceof LlmError, `${code} is an LlmError`);
    assert.equal(error.name, "LlmError", `${code} sets the name`);
    assert.equal(error.code, code, `${code} keeps its code`);
    assert.equal(error.message, "m", `${code} keeps its message`);
    assert.deepEqual(error.details, { a: "1" }, `${code} keeps its details`);
  }

  const withoutDetails = new LlmError("LLM_DENIED", "m");
  assert.deepEqual(withoutDetails.details, {});
});
