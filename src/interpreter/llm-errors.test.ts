import assert from "node:assert/strict";
import { test } from "node:test";

import { InterpreterError, toInterpreterError } from "./errors.ts";

const LLM_CODES = [
  "INTERPRETER_LLM_FAILED",
  "INTERPRETER_LLM_DENIED",
  "INTERPRETER_LLM_OUTPUT_INVALID",
  "INTERPRETER_LLM_BUDGET",
  "INTERPRETER_NO_LLM",
] as const;

test("C-d72ff0bf the five LLM error codes are interpreter codes", () => {
  assert.equal(typeof toInterpreterError, "function");

  for (const code of LLM_CODES) {
    const copied = toInterpreterError({ code });
    assert.ok(copied instanceof InterpreterError, `${code} is not copied as an InterpreterError`);
    assert.equal(copied.code, code, `${code} is not kept`);
  }

  assert.equal(toInterpreterError({ code: "INTERPRETER_LLM_NOPE" }), null);
});
