/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import {
  createAliasGrant,
  loadAliasGrants,
  revokeAliasGrant,
  type AliasGrantView,
} from "./grants.ts";
import { llmErrorMessage, registerLlmMessages } from "./messages.ts";

assert.equal(typeof loadAliasGrants, "function");
assert.equal(typeof createAliasGrant, "function");
assert.equal(typeof revokeAliasGrant, "function");
assert.equal(typeof llmErrorMessage, "function");
assert.doesNotThrow(() => registerLlmMessages(), "the LLM messages register");
assert.doesNotThrow(() => registerLlmMessages(), "registering twice does not throw");

const G: AliasGrantView = {
  id: "alias_grant_000000000001",
  subject: { kind: "role", role: "author" },
  modelAlias: "haiku-fast",
  state: "active",
  createdBy: "u_carol",
  createdAt: "2026-12-01T10:00:00.000000Z",
  revokedAt: null,
  deployed: false,
};

const GR: AliasGrantView = {
  ...G,
  state: "revoked",
  revokedAt: "2026-12-01T11:00:00.000000Z",
};

const ROLE_BODY = {
  subject: { kind: "role", role: "author" },
  modelAlias: "haiku-fast",
};

async function settled<T>(p: Promise<T>): Promise<T> {
  await assert.doesNotReject(p, "the call must not reject");
  return await p;
}

interface RecordedCall {
  method: string;
  path: string;
  body: unknown;
  opts: unknown;
}

type RecordingApi = Api<"get"> & Api<"post">;

function recordingApi(replies: readonly unknown[]): {
  calls: RecordedCall[];
  api: RecordingApi;
} {
  const calls: RecordedCall[] = [];
  let index = 0;
  function answer<T>(): T {
    const reply = replies[Math.min(index, replies.length - 1)];
    index += 1;
    if (reply instanceof Error) throw reply;
    return reply as T;
  }
  const api = {
    async get<T>(path: string, opts?: unknown): Promise<T> {
      calls.push({ method: "get", path, body: undefined, opts });
      return answer<T>();
    },
    async post<T>(path: string, body?: unknown, opts?: unknown): Promise<T> {
      calls.push({ method: "post", path, body, opts });
      return answer<T>();
    },
  } as unknown as RecordingApi;
  return { calls, api };
}

function rangeError(error: unknown): boolean {
  assert.ok(error instanceof RangeError, "a RangeError is thrown before the call");
  return true;
}

function invalidResponse(error: unknown): boolean {
  assert.ok(error instanceof ApiRequestError, "an ApiRequestError is thrown");
  assert.equal(error.status, 200, "the refusal has status 200");
  assert.equal(error.code, "INVALID_RESPONSE", "the refusal has code INVALID_RESPONSE");
  return true;
}

test("C-65d1102f L1 the grant list is read in one get of the grants route", async () => {
  const L1 = recordingApi([{ items: [G], next_cursor: null }]);
  assert.deepEqual(await settled(loadAliasGrants(L1.api)), [G], "L1 the view of G is returned");
  assert.deepEqual(
    L1.calls,
    [
      {
        method: "get",
        path: "/model-grants",
        body: undefined,
        opts: { query: { limit: 200 } },
      },
    ],
    "L1 one get of the model grants list with the page limit",
  );

  const L1_BAD = recordingApi([{ items: [G, 5], next_cursor: null }]);
  await assert.rejects(
    loadAliasGrants(L1_BAD.api),
    invalidResponse,
    "L1 an unreadable grant in the list is refused",
  );
  assert.equal(L1_BAD.calls.length, 1, "L1 the bad page is read once");
});

test("C-65d1102f L2 a grant is created with its body and idempotency key", async () => {
  const L2 = recordingApi([G]);
  assert.deepEqual(
    await settled(createAliasGrant(L2.api, ROLE_BODY, "k4")),
    G,
    "L2 the created grant is the parsed view",
  );
  assert.deepEqual(
    L2.calls,
    [
      {
        method: "post",
        path: "/model-grants",
        body: ROLE_BODY,
        opts: { headers: { "Idempotency-Key": "k4" } },
      },
    ],
    "L2 one post to the grants route with the body and key",
  );

  const L2_BODY = recordingApi([G]);
  await assert.rejects(
    createAliasGrant(L2_BODY.api, "s", "k4"),
    rangeError,
    "L2 a body that is not an object is refused",
  );
  assert.equal(L2_BODY.calls.length, 0, "L2 no call is made for a bad body");

  const L2_KEY = recordingApi([G]);
  await assert.rejects(
    createAliasGrant(L2_KEY.api, ROLE_BODY, " "),
    rangeError,
    "L2 a blank key is refused",
  );
  assert.equal(L2_KEY.calls.length, 0, "L2 no call is made for a blank key");

  const L2_BAD = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    createAliasGrant(L2_BAD.api, ROLE_BODY, "k4"),
    invalidResponse,
    "L2 an unreadable created grant is refused",
  );
  assert.equal(L2_BAD.calls.length, 1, "L2 the unreadable answer is read once");
});

test("C-65d1102f L3 a grant is revoked by id and must answer that grant", async () => {
  const L3 = recordingApi([GR]);
  const revoked = await settled(revokeAliasGrant(L3.api, "alias_grant_000000000001"));
  assert.deepEqual(revoked, GR, "L3 the revoked grant is the parsed view");
  assert.equal(revoked.state, "revoked", "L3 the answer is the revoked state");
  assert.deepEqual(
    L3.calls,
    [
      {
        method: "post",
        path: "/model-grants/alias_grant_000000000001/revoke",
        body: {},
        opts: undefined,
      },
    ],
    "L3 one post to the revoke route with an empty body and no options",
  );

  const L3_BAD_ID = recordingApi([GR]);
  await assert.rejects(
    revokeAliasGrant(L3_BAD_ID.api, "Bad"),
    rangeError,
    "L3 a bad grant id is refused",
  );
  assert.equal(L3_BAD_ID.calls.length, 0, "L3 no call is made for a bad id");

  const L3_MISMATCH = recordingApi([G]);
  await assert.rejects(
    revokeAliasGrant(L3_MISMATCH.api, "alias_grant_000000000002"),
    invalidResponse,
    "L3 an answer about a different grant is refused",
  );
  assert.equal(L3_MISMATCH.calls.length, 1, "L3 the wrong grant answer is read once");
});

test("C-65d1102f an engine error passes through each grant call unchanged", async () => {
  const failure = new ApiRequestError(503, "EGRESS_UNAVAILABLE", "m");

  const L1 = recordingApi([failure]);
  await assert.rejects(loadAliasGrants(L1.api), (error: unknown): boolean => error === failure, "L1 keeps the error");

  const L2 = recordingApi([failure]);
  await assert.rejects(
    createAliasGrant(L2.api, ROLE_BODY, "k4"),
    (error: unknown): boolean => error === failure,
    "L2 keeps the error",
  );

  const L3 = recordingApi([failure]);
  await assert.rejects(
    revokeAliasGrant(L3.api, "alias_grant_000000000001"),
    (error: unknown): boolean => error === failure,
    "L3 keeps the error",
  );
});

function apiError(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, "m", { details });
}

test("C-65d1102f E1 to E3 each grant refusal has its fixed text and earlier texts stay", () => {
  const ROWS: readonly (readonly [string, unknown, string])[] = [
    [
      "E1 the grant limit",
      apiError(422, "OPERATION_REFUSED", { reason: "limit" }),
      "This tenant already has 256 active alias grants. Revoke one first.",
    ],
    [
      "E2 a missing grant",
      apiError(404, "NOT_FOUND", { id: "alias_grant_000000000099" }),
      "That grant does not exist.",
    ],
    [
      "E3 a missing model alias is unchanged",
      apiError(404, "NOT_FOUND", { modelAlias: "x" }),
      "That model alias does not exist.",
    ],
    [
      "E3 a missing provider is unchanged",
      apiError(404, "NOT_FOUND", { providerId: "x", reason: "missing" }),
      "That provider does not exist.",
    ],
    [
      "E3 a disabled provider is unchanged",
      apiError(422, "OPERATION_REFUSED", { reason: "provider_disabled" }),
      "That provider is disabled.",
    ],
    [
      "E3 a provider id conflict is unchanged",
      apiError(409, "ALREADY_EXISTS", { id: "claude" }),
      "A provider with that id already exists. Choose another id.",
    ],
    [
      "E3 a forbidden answer keeps its decision id",
      apiError(403, "FORBIDDEN", { decisionId: "dec_1" }),
      "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1",
    ],
  ];
  assert.equal(ROWS.length, 7, "E1, E2 and the five E3 rows are covered");
  for (const [label, error, expected] of ROWS) {
    assert.equal(llmErrorMessage(error), expected, label);
  }
});
