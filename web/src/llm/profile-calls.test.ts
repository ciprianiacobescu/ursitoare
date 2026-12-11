/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import { llmErrorMessage, registerLlmMessages } from "./messages.ts";
import {
  confirmChange,
  loadConfirmations,
  loadFlowIds,
  type ConfirmationView,
} from "./confirmations.ts";
import type { MoveResultView } from "./models.ts";
import {
  loadProfile,
  loadProfiles,
  moveProfileAlias,
  saveProfileVersion,
  type ProfileDetail,
  type ProfileSummary,
} from "./profiles.ts";

assert.doesNotThrow(() => registerLlmMessages(), "the LLM messages register");
assert.doesNotThrow(() => registerLlmMessages(), "registering twice does not throw");

const PS1: ProfileSummary = {
  name: "default",
  aliases: [{ alias: "production", version: 1 }],
  latestVersion: 2,
};
const PS2: ProfileSummary = { name: "fast", aliases: [], latestVersion: 1 };

const PD: ProfileDetail = {
  name: "default",
  versions: [
    {
      version: 1,
      modelAlias: "haiku-fast",
      params: {},
      schemaRetries: 2,
      onJournalMismatch: "fail",
      notes: null,
      createdBy: "u_carol",
      createdAt: "2026-12-01T10:00:00.000000Z",
    },
    {
      version: 2,
      modelAlias: "haiku-fast",
      params: { temperature: 0.2, max_tokens: 512 },
      schemaRetries: 3,
      onJournalMismatch: "live",
      notes: "second",
      createdBy: "u_alice",
      createdAt: "2026-12-01T10:00:00.000000Z",
    },
  ],
  aliases: [{ alias: "production", version: 1 }],
};

const MOVE: MoveResultView = {
  name: "default",
  alias: "production",
  kind: "profile",
  from: null,
  to: 1,
  authorityChange: false,
  guardsConsequential: false,
  affectedFlows: [],
};

const CF: ConfirmationView = {
  kind: "profile",
  ref: "default@production",
  heldVersion: 1,
  headVersion: 2,
  flags: ["guards_consequential"],
  heldBy: "u_carol",
  heldAt: "2026-12-01T10:00:00.000000Z",
};

const CONFIRMED = { kind: "profile", ref: "default@production", from: 1, to: 2 } as const;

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

type RecordingApi = Api<"get"> & Api<"post"> & Api<"put">;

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
    async put<T>(path: string, body?: unknown, opts?: unknown): Promise<T> {
      calls.push({ method: "put", path, body, opts });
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

function sameError(expected: unknown): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    assert.equal(error, expected, "the engine error passes through unchanged");
    return true;
  };
}

function apiError(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, "m", { details });
}

test("C-b22a6cce L1 to L3 the profile reads and the version save use their routes", async () => {
  const L1 = recordingApi([
    { items: [PS1], next_cursor: "c1" },
    { items: [PS2], next_cursor: null },
  ]);
  assert.deepEqual(
    await settled(loadProfiles(L1.api)),
    [PS1, PS2],
    "L1 both profile pages are read in order",
  );
  assert.deepEqual(
    L1.calls,
    [
      { method: "get", path: "/profiles", body: undefined, opts: { query: { limit: 200 } } },
      {
        method: "get",
        path: "/profiles",
        body: undefined,
        opts: { query: { limit: 200, cursor: "c1" } },
      },
    ],
    "L1 the two pages carry the page limit and the cursor",
  );

  const L1_BAD = recordingApi([{ items: [PS1, 5], next_cursor: null }]);
  await assert.rejects(
    loadProfiles(L1_BAD.api),
    invalidResponse,
    "L1 an unreadable profile item is refused",
  );
  assert.equal(L1_BAD.calls.length, 1, "L1 the bad list is read once");

  const L2 = recordingApi([PD]);
  assert.deepEqual(
    await settled(loadProfile(L2.api, "default")),
    PD,
    "L2 the profile detail is read",
  );
  assert.deepEqual(
    L2.calls,
    [{ method: "get", path: "/profiles/default", body: undefined, opts: undefined }],
    "L2 one get of the detail with no options",
  );

  const L2_OTHER = recordingApi([{ ...PD, name: "other" }]);
  await assert.rejects(
    loadProfile(L2_OTHER.api, "default"),
    invalidResponse,
    "L2 an answer for another name is refused",
  );
  assert.equal(L2_OTHER.calls.length, 1, "L2 the mismatched detail is read once");

  const L2_BAD = recordingApi([PD]);
  await assert.rejects(
    loadProfile(L2_BAD.api, "Bad"),
    rangeError,
    "L2 a malformed name is refused before the call",
  );
  assert.equal(L2_BAD.calls.length, 0, "L2 no call is made for a bad name");

  const L3 = recordingApi([{ name: "default", version: 3 }]);
  assert.equal(
    await settled(saveProfileVersion(L3.api, "default", { modelAlias: "haiku-fast" }, "k1")),
    3,
    "L3 the saved version number is returned",
  );
  assert.deepEqual(
    L3.calls,
    [
      {
        method: "post",
        path: "/profiles/default/versions",
        body: { modelAlias: "haiku-fast" },
        opts: { headers: { "Idempotency-Key": "k1" } },
      },
    ],
    "L3 one post to the version route with the key",
  );
});

test("C-b22a6cce L4 to L6 bad profile calls and answers are refused", async () => {
  const L4_NAME = recordingApi([{ name: "default", version: 3 }]);
  await assert.rejects(
    saveProfileVersion(L4_NAME.api, "Bad", { modelAlias: "x" }, "k"),
    rangeError,
    "L4 a malformed name is refused",
  );
  assert.equal(L4_NAME.calls.length, 0, "L4 no call is made for a bad name");

  const L4_BODY = recordingApi([{ name: "default", version: 3 }]);
  await assert.rejects(
    saveProfileVersion(L4_BODY.api, "default", "s", "k"),
    rangeError,
    "L4 a body that is not an object is refused",
  );
  assert.equal(L4_BODY.calls.length, 0, "L4 no call is made for a bad body");

  const L4_KEY = recordingApi([{ name: "default", version: 3 }]);
  await assert.rejects(
    saveProfileVersion(L4_KEY.api, "default", { modelAlias: "x" }, " "),
    rangeError,
    "L4 a blank key is refused",
  );
  assert.equal(L4_KEY.calls.length, 0, "L4 no call is made for a blank key");

  const L4_BAD: readonly unknown[] = [
    { junk: 1 },
    { name: "x", version: 1 },
    { name: "default", version: 0 },
  ];
  for (const reply of L4_BAD) {
    const L4 = recordingApi([reply]);
    await assert.rejects(
      saveProfileVersion(L4.api, "default", { modelAlias: "x" }, "k"),
      invalidResponse,
      "L4 an unreadable version answer is refused",
    );
    assert.equal(L4.calls.length, 1, "L4 the bad answer is read once");
  }

  const L5 = recordingApi([MOVE]);
  assert.deepEqual(
    await settled(moveProfileAlias(L5.api, "default", "production", { version: 1 }, "k2")),
    MOVE,
    "L5 the moved alias returns the parsed move result",
  );
  assert.deepEqual(
    L5.calls,
    [
      {
        method: "put",
        path: "/profiles/default/aliases/production",
        body: { version: 1 },
        opts: { headers: { "Idempotency-Key": "k2" } },
      },
    ],
    "L5 one put to the alias route with the key",
  );

  const L6_ALIAS = recordingApi([MOVE]);
  await assert.rejects(
    moveProfileAlias(L6_ALIAS.api, "default", "Prod", { version: 1 }, "k"),
    rangeError,
    "L6 a malformed alias is refused",
  );
  assert.equal(L6_ALIAS.calls.length, 0, "L6 no call is made for a bad alias");

  const L6_BAD: readonly unknown[] = [
    { ...MOVE, kind: "model_alias" },
    { ...MOVE, alias: "candidate" },
    { junk: 1 },
  ];
  for (const reply of L6_BAD) {
    const L6 = recordingApi([reply]);
    await assert.rejects(
      moveProfileAlias(L6.api, "default", "production", { version: 1 }, "k"),
      invalidResponse,
      "L6 an unreadable or mismatched move result is refused",
    );
    assert.equal(L6.calls.length, 1, "L6 the bad answer is read once");
  }
});

test("C-b22a6cce L7 to L9 the flow and confirmation reads use their routes", async () => {
  const L7 = recordingApi([
    { items: [{ flowId: "rf-1-core", ownerTeam: "finance" }], next_cursor: null },
  ]);
  assert.deepEqual(
    await settled(loadFlowIds(L7.api)),
    ["rf-1-core"],
    "L7 the flow ids are read",
  );
  assert.deepEqual(
    L7.calls,
    [{ method: "get", path: "/flows", body: undefined, opts: { query: { limit: 200 } } }],
    "L7 one get of the flow list with the page limit",
  );

  const L7_BAD = recordingApi([{ items: [{ flowId: "Bad" }], next_cursor: null }]);
  await assert.rejects(
    loadFlowIds(L7_BAD.api),
    invalidResponse,
    "L7 a malformed flow id is refused",
  );
  assert.equal(L7_BAD.calls.length, 1, "L7 the bad flow list is read once");

  const L8 = recordingApi([{ items: [CF] }]);
  assert.deepEqual(
    await settled(loadConfirmations(L8.api, "rf-1-core")),
    [CF],
    "L8 the confirmation view is read",
  );
  assert.deepEqual(
    L8.calls,
    [
      {
        method: "get",
        path: "/flows/rf-1-core/llm-confirmations",
        body: undefined,
        opts: undefined,
      },
    ],
    "L8 one get of the confirmation list with no options",
  );

  const L8_EMPTY = recordingApi([{ items: [] }]);
  assert.deepEqual(
    await settled(loadConfirmations(L8_EMPTY.api, "rf-1-core")),
    [],
    "L8 an empty confirmation list is read",
  );

  const L9_FLOW = recordingApi([{ items: [CF] }]);
  await assert.rejects(
    loadConfirmations(L9_FLOW.api, "Bad"),
    rangeError,
    "L9 a malformed flow id is refused",
  );
  assert.equal(L9_FLOW.calls.length, 0, "L9 no call is made for a bad flow id");

  const L9_BAD: readonly unknown[] = [{ junk: 1 }, { items: [{ ...CF, kind: "x" }] }];
  for (const reply of L9_BAD) {
    const L9 = recordingApi([reply]);
    await assert.rejects(
      loadConfirmations(L9.api, "rf-1-core"),
      invalidResponse,
      "L9 an unreadable confirmation answer is refused",
    );
    assert.equal(L9.calls.length, 1, "L9 the bad answer is read once");
  }

  const FORBIDDEN = apiError(403, "FORBIDDEN");
  const L9_FORBIDDEN = recordingApi([FORBIDDEN]);
  await assert.rejects(
    loadConfirmations(L9_FORBIDDEN.api, "rf-1-core"),
    sameError(FORBIDDEN),
    "L9 the engine refusal passes through",
  );
  assert.equal(L9_FORBIDDEN.calls.length, 1, "L9 the refused read is attempted once");
});

test("C-b22a6cce L10 and L11 a confirmation posts its head version and refuses bad input", async () => {
  const L10 = recordingApi([CONFIRMED]);
  assert.deepEqual(
    await settled(confirmChange(L10.api, "rf-1-core", CF, "k3")),
    CONFIRMED,
    "L10 the confirmed change is returned",
  );
  assert.deepEqual(
    L10.calls,
    [
      {
        method: "post",
        path: "/flows/rf-1-core/llm-confirmations",
        body: { kind: "profile", ref: "default@production", to: 2 },
        opts: { headers: { "Idempotency-Key": "k3" } },
      },
    ],
    "L10 one post to the confirmations route with the shown head and key",
  );

  const L11_FLOW = recordingApi([CONFIRMED]);
  await assert.rejects(
    confirmChange(L11_FLOW.api, "Bad", CF, "k"),
    rangeError,
    "L11 a malformed flow id is refused",
  );
  assert.equal(L11_FLOW.calls.length, 0, "L11 no call is made for a bad flow id");

  const L11_KEY = recordingApi([CONFIRMED]);
  await assert.rejects(
    confirmChange(L11_KEY.api, "rf-1-core", CF, " "),
    rangeError,
    "L11 a blank key is refused",
  );
  assert.equal(L11_KEY.calls.length, 0, "L11 no call is made for a blank key");

  const L11_BAD: readonly unknown[] = [
    { junk: 1 },
    { kind: "profile", ref: "x@y", from: 1, to: 2 },
  ];
  for (const reply of L11_BAD) {
    const L11 = recordingApi([reply]);
    await assert.rejects(
      confirmChange(L11.api, "rf-1-core", CF, "k"),
      invalidResponse,
      "L11 an unreadable or mismatched confirmation is refused",
    );
    assert.equal(L11.calls.length, 1, "L11 the bad answer is read once");
  }

  const HEAD_MOVED = apiError(409, "IN_USE", { reason: "head_moved" });
  const L11_HEAD = recordingApi([HEAD_MOVED]);
  await assert.rejects(
    confirmChange(L11_HEAD.api, "rf-1-core", CF, "k"),
    sameError(HEAD_MOVED),
    "L11 the moved-head refusal passes through",
  );
  assert.equal(L11_HEAD.calls.length, 1, "L11 the refused write is attempted once");
});

test("C-b22a6cce E1 to E5 each refusal has its fixed text", () => {
  const ROWS: readonly (readonly [string, unknown, string])[] = [
    [
      "E1 a moved head",
      apiError(409, "IN_USE", { reason: "head_moved" }),
      "The change moved after you reviewed it. The list now shows the new state; review it and confirm again.",
    ],
    [
      "E2 nothing pending",
      apiError(422, "OPERATION_REFUSED", { reason: "nothing_pending" }),
      "Nothing is waiting for confirmation on this flow any more. The list shows the current state.",
    ],
    [
      "E3 a missing profile version",
      apiError(404, "NOT_FOUND", { ref: "default@production", reason: "version" }),
      "That profile has no such version.",
    ],
    [
      "E4 a missing profile",
      apiError(404, "NOT_FOUND", { name: "nope" }),
      "That profile does not exist.",
    ],
    [
      "E5 a team still mapped is unchanged",
      apiError(409, "IN_USE"),
      "This team is still the target of a group mapping. Remove that mapping first.",
    ],
    [
      "E5 a missing model alias is unchanged",
      apiError(404, "NOT_FOUND", { modelAlias: "x" }),
      "That model alias does not exist.",
    ],
    [
      "E5 a missing alias version is unchanged",
      apiError(404, "NOT_FOUND", { modelAlias: "x", reason: "version" }),
      "That alias has no such version.",
    ],
    [
      "E5 a missing provider is unchanged",
      apiError(404, "NOT_FOUND", { providerId: "x", reason: "missing" }),
      "That provider does not exist.",
    ],
    [
      "E5 a provider id conflict is unchanged",
      apiError(409, "ALREADY_EXISTS", { id: "claude" }),
      "A provider with that id already exists. Choose another id.",
    ],
    [
      "E5 a disabled provider is unchanged",
      apiError(422, "OPERATION_REFUSED", { reason: "provider_disabled" }),
      "That provider is disabled.",
    ],
    [
      "E5 a forbidden answer with a decision id is unchanged",
      apiError(403, "FORBIDDEN", { decisionId: "dec_1" }),
      "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1",
    ],
  ];
  assert.equal(ROWS.length, 11, "E1 to E5 hold eleven rows");
  for (const [label, error, expected] of ROWS) {
    assert.equal(llmErrorMessage(error), expected, label);
  }
});
