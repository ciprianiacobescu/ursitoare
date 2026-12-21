/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import type { Api } from "../admin/shared.ts";
import { contextErrorMessage, registerContextMessages } from "./messages.ts";
import { addContextVersion, registerContextSource, retireContextSource } from "./sources.ts";

const ID0 = "ctx_00000000-0000-7000-8000-000000000000";
const AT = "2026-12-10T09:00:00.000000Z";
const URI = "resource://policies/ap-limits";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";
const DET0 = {
  id: ID0,
  uri: URI,
  title: "AP approval limits",
  ownerTeam: "finance",
  dataClass: "private",
  tier: "approved",
  state: "active",
  currentVersion: 1,
  createdBy: "u_carol",
  createdAt: AT,
  updatedAt: AT,
  digest: D1,
  tokens: 15,
  versions: [
    {
      version: 1,
      digest: D1,
      tokens: 15,
      retired: false,
      createdBy: "u_carol",
      createdAt: AT,
      text: "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.",
    },
  ],
};

interface Recorded {
  path: string;
  body: unknown;
  opts: unknown;
}

function fake(answers: unknown[]): { api: Api<"post">; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const api = {
    post(path: string, body?: unknown, opts?: unknown): Promise<unknown> {
      calls.push({ path, body, opts });
      return Promise.resolve(answers[Math.min(calls.length - 1, answers.length - 1)]);
    },
  };
  return { api: api as unknown as Api<"post">, calls };
}

function invalid(e: unknown): boolean {
  assert.ok(e instanceof ApiRequestError);
  assert.equal(e.status, 200);
  assert.equal(e.code, "INVALID_RESPONSE");
  return true;
}

function keyOpts(key: string): unknown {
  return { headers: { "Idempotency-Key": key } };
}

test("C-209335d2 C1 register posts the body with its key and returns the detail", async () => {
  const { api, calls } = fake([DET0]);
  const detail = await registerContextSource(api, { uri: URI }, "k1");
  assert.deepEqual(detail, DET0);
  assert.deepEqual(calls, [{ path: "/context-sources", body: { uri: URI }, opts: keyOpts("k1") }]);
});

test("C-209335d2 C2 add version posts the text with its key", async () => {
  const { api, calls } = fake([DET0]);
  const detail = await addContextVersion(api, ID0, "t", "k2");
  assert.deepEqual(detail, DET0);
  assert.deepEqual(calls, [
    { path: `/context-sources/${ID0}/versions`, body: { text: "t" }, opts: keyOpts("k2") },
  ]);
});

test("C-209335d2 C3 retire posts an empty object with its key", async () => {
  const { api, calls } = fake([DET0]);
  const detail = await retireContextSource(api, ID0, "k3");
  assert.deepEqual(detail, DET0);
  assert.deepEqual(calls, [{ path: `/context-sources/${ID0}/retire`, body: {}, opts: keyOpts("k3") }]);
});

test("C-209335d2 X1 to X5 a bad id, key or body rejects RangeError with no call", async () => {
  const runs: Array<(api: Api<"post">) => Promise<unknown>> = [
    (api) => addContextVersion(api, "bad", "t", "k"),
    (api) => retireContextSource(api, "bad", "k"),
    (api) => registerContextSource(api, {}, " "),
    (api) => addContextVersion(api, ID0, "t", ""),
    (api) => registerContextSource(api, "str", "k"),
  ];
  const ok = fake([DET0]);
  assert.deepEqual(await registerContextSource(ok.api, { uri: URI }, "k"), DET0);
  for (const [i, run] of runs.entries()) {
    const { api, calls } = fake([DET0]);
    let promise: Promise<unknown> | undefined;
    try {
      promise = run(api);
    } catch (e) {
      assert.fail(`row X${i + 1} threw instead of rejecting: ${String(e)}`);
    }
    await assert.rejects(promise, RangeError);
    assert.equal(calls.length, 0, `row X${i + 1}`);
  }
});

test("C-209335d2 X6 an answer that is not a detail rejects INVALID_RESPONSE after one call", async () => {
  const ok = fake([DET0]);
  assert.deepEqual(await retireContextSource(ok.api, ID0, "k"), DET0);
  const runs: Array<(api: Api<"post">) => Promise<unknown>> = [
    (api) => addContextVersion(api, ID0, "t", "k"),
    (api) => retireContextSource(api, ID0, "k"),
    (api) => registerContextSource(api, {}, "k"),
  ];
  for (const run of runs) {
    const { api, calls } = fake([{ junk: 1 }]);
    await assert.rejects(run(api), invalid);
    assert.equal(calls.length, 1);
  }
});

function E(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, "sk-secret", { details });
}

const GENERIC = "Something went wrong. Try again, and tell an administrator if it keeps happening.";
const FORBIDDEN = "You are not allowed to do this. If you think you should be, give the decision id to an administrator.";

const ROWS: Array<[string, unknown, string]> = [
  ["E1", E(409, "ALREADY_EXISTS", { uri: URI }), "That URI is already registered, even if the source is retired. Choose another URI."],
  ["E2", E(409, "CONTEXT_SOURCE_RETIRED"), "This source is retired. Its text can no longer change."],
  ["E3", E(422, "OPERATION_REFUSED", { reason: "limit" }), "The tenant already has 500 active sources. Retire one first."],
  ["E4", E(422, "OPERATION_REFUSED", { reason: "versions" }), "This source already has 100 versions. Retire it and register a new source."],
  ["E5", E(422, "OPERATION_REFUSED", { reason: "unchanged" }), "That text is the current version."],
  ["E6", E(422, "OPERATION_REFUSED", { reason: "__proto__" }), "The engine refused this operation."],
  ["E7", E(422, "OPERATION_REFUSED"), "The engine refused this operation."],
  ["E8", E(403, "FORBIDDEN", { decisionId: "dec_1" }), `${FORBIDDEN} Decision id: dec_1`],
  ["E9", E(403, "FORBIDDEN"), FORBIDDEN],
  ["E10", E(404, "NOT_FOUND"), "That source does not exist."],
  ["E11", E(413, "PAYLOAD_TOO_LARGE"), "The text is too large. Use at most 32,768 bytes."],
  ["E12", E(400, "VALIDATION_FAILED", { fields: [{ field: "body/text", message: "delimiter" }] }), "Some of the information is not valid. Check it and try again."],
  ["E13", E(503, "AUTHZ_UNAVAILABLE"), "Authorization is unavailable right now. Try again in a moment."],
  ["E14", E(503, "ENGINE_KEY_REQUIRED"), "Paging is unavailable because the engine key is not configured."],
  ["E15", E(500, "INTERNAL"), "The engine hit an unexpected problem. Try again, and tell an administrator if it keeps happening."],
  ["E16", E(401, "UNAUTHENTICATED"), "You are not signed in, or your session has ended. Sign in and try again."],
  ["E17", E(403, "CSRF_INVALID"), "This page is out of date. Reload it and try again."],
  ["E18", E(422, "IDEMPOTENCY_KEY_REUSED"), GENERIC],
  ["E19", new ApiRequestError(0, "NETWORK_ERROR", "sk-secret"), "Cannot reach the engine. Check your connection and try again."],
  ["E20", new ApiRequestError(200, "INVALID_RESPONSE", "sk-secret"), "The engine sent an answer this page cannot read."],
  ["E21", new Error("sk-secret"), GENERIC],
];

test("C-209335d2 E1 to E21 each refusal has its fixed text and never the server message", () => {
  assert.doesNotThrow(() => {
    registerContextMessages();
    registerContextMessages();
  });
  assert.equal(ROWS.length, 21);
  for (const [row, error, text] of ROWS) {
    let got = "";
    assert.doesNotThrow(() => {
      got = contextErrorMessage(error);
    }, row);
    assert.equal(got, text, row);
    assert.ok(!got.includes("sk-secret"), row);
  }
});
