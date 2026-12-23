/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import { FALLBACK_MESSAGE, messageFor } from "../kit/messages.ts";
import { assistErrorMessage } from "./messages.ts";

assert.equal(typeof assistErrorMessage, "function");

const SECRET = "sk-secret";

function err(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, SECRET, { details });
}

function refused(reason: string, extra?: Record<string, unknown>): ApiRequestError {
  return err(422, "OPERATION_REFUSED", { reason, ...extra });
}

const ALIAS_TEXT = (alias: string): string =>
  `The author model alias "${alias}" is not set up. Ask an administrator to create it on the Models page and grant it to authors.`;

const ROWS: readonly { name: string; error: unknown; text: string }[] = [
  {
    name: "E1",
    error: refused("rounds_exhausted"),
    text: "This request has used its 5 rounds. Describe the flow again to start a new request.",
  },
  {
    name: "E2",
    error: refused("request_ended"),
    text: "This request has ended. Describe the flow again to start a new request.",
  },
  {
    name: "E3",
    error: refused("round_running"),
    text: "A round of this request is still running. Wait a moment and try again.",
  },
  {
    name: "E4",
    error: refused("round_abandoned"),
    text: "That round did not finish and was closed. Describe the flow again to start a new request.",
  },
  {
    name: "E5",
    error: refused("author_alias_unconfigured", { alias: "haiku-fast" }),
    text: ALIAS_TEXT("haiku-fast"),
  },
  {
    name: "E6",
    error: refused("author_alias_unconfigured"),
    text: ALIAS_TEXT("author"),
  },
  {
    name: "E7",
    error: refused("author_alias_unconfigured", { alias: "Bad Alias!" }),
    text: ALIAS_TEXT("author"),
  },
  {
    name: "E8",
    error: refused("prompt_too_large"),
    text: "The model request would be too large. Shorten the description or ask an administrator to trim the registry.",
  },
  {
    name: "E9",
    error: refused("__proto__"),
    text: "The engine refused this operation.",
  },
  {
    name: "E10",
    error: err(403, "FORBIDDEN", { decisionId: "dec_1" }),
    text: "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1",
  },
  {
    name: "E11",
    error: err(503, "EGRESS_UNAVAILABLE"),
    text: "Calls to models are not set up on this server. Ask an administrator.",
  },
  {
    name: "E12",
    error: err(409, "IDEMPOTENCY_IN_PROGRESS"),
    text: "The round is still running. Wait a moment and try again.",
  },
  {
    name: "E13",
    error: err(422, "IDEMPOTENCY_KEY_REUSED"),
    text: "This page repeated a request with other content. Reload the page and try again.",
  },
  { name: "E14", error: err(404, "NOT_FOUND"), text: messageFor("NOT_FOUND") },
  {
    name: "E15",
    error: err(400, "VALIDATION_FAILED"),
    text: messageFor("VALIDATION_FAILED"),
  },
  {
    name: "E16",
    error: err(503, "AUTHZ_UNAVAILABLE"),
    text: messageFor("AUTHZ_UNAVAILABLE"),
  },
  { name: "E17", error: new Error(SECRET), text: FALLBACK_MESSAGE },
];

function call<T>(run: () => T): T {
  let value: T | undefined;
  assert.doesNotThrow(() => {
    value = run();
  });
  return value as T;
}

test("C-28e67eb5 Errors are fixed texts", () => {
  for (const row of ROWS) {
    const answer = call(() => assistErrorMessage(row.error));
    assert.equal(answer, row.text, `${row.name} gives its fixed text`);
    assert.ok(!answer.includes(SECRET), `${row.name} hides the server message`);
  }
  assert.ok(
    call(() => assistErrorMessage(err(403, "FORBIDDEN", { decisionId: "dec_1" }))).endsWith(
      "Decision id: dec_1",
    ),
    "a forbidden answer ends with the decision id",
  );
  assert.equal(
    call(() => assistErrorMessage(refused("unknown_reason"))),
    "The engine refused this operation.",
    "an unknown refusal reason gives the generic text",
  );
  assert.equal(
    call(() => assistErrorMessage(refused("author_alias_unconfigured", { alias: "a".repeat(64) }))),
    ALIAS_TEXT("author"),
    "an overlong alias falls back to author",
  );
});
