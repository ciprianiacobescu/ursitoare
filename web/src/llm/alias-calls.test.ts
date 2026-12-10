/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import { llmErrorMessage, registerLlmMessages } from "./messages.ts";
import {
  addModelVersion,
  createModel,
  loadModels,
  moveModel,
  type ModelAliasView,
  type MoveResultView,
} from "./models.ts";

assert.equal(typeof loadModels, "function");
assert.equal(typeof createModel, "function");
assert.equal(typeof addModelVersion, "function");
assert.equal(typeof moveModel, "function");
assert.equal(typeof llmErrorMessage, "function");

const MA: ModelAliasView = {
  alias: "haiku-fast",
  currentVersion: 1,
  providerId: "claude",
  region: "us",
  model: "claude-haiku",
  snapshot: "claude-haiku-2026-12-01",
  price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
  retireOn: null,
  versions: 5,
  updatedBy: "u_carol",
  updatedAt: "2026-12-01T10:00:00.000000Z",
};

const MOVE6: MoveResultView = {
  name: "haiku-fast",
  alias: "haiku-fast",
  kind: "model_alias",
  from: 1,
  to: 6,
  authorityChange: false,
  guardsConsequential: false,
  affectedFlows: [],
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

test("C-eded972b C1 to C3 the alias calls use their routes, bodies and keys", async () => {
  const C1 = recordingApi([{ ...MA, firstBinding: [] }]);
  assert.deepEqual(
    await settled(createModel(C1.api, { alias: "haiku-fast" }, "k5")),
    MA,
    "C1 the created alias is the parsed view",
  );
  assert.deepEqual(
    C1.calls,
    [
      {
        method: "post",
        path: "/models",
        body: { alias: "haiku-fast" },
        opts: { headers: { "Idempotency-Key": "k5" } },
      },
    ],
    "C1 one post to the models route with the key",
  );

  const C2 = recordingApi([{ alias: "haiku-fast", version: 6 }]);
  assert.equal(
    await settled(addModelVersion(C2.api, "haiku-fast", { providerId: "claude" }, "k6")),
    6,
    "C2 the added version returns its number",
  );
  assert.deepEqual(
    C2.calls,
    [
      {
        method: "post",
        path: "/models/haiku-fast/versions",
        body: { providerId: "claude" },
        opts: { headers: { "Idempotency-Key": "k6" } },
      },
    ],
    "C2 one post to the version route with the key",
  );

  const C3 = recordingApi([MOVE6]);
  assert.deepEqual(
    await settled(moveModel(C3.api, "haiku-fast", { version: 6 }, "k7")),
    MOVE6,
    "C3 the moved head returns the parsed move result",
  );
  assert.deepEqual(
    C3.calls,
    [
      {
        method: "put",
        path: "/models/haiku-fast/current",
        body: { version: 6 },
        opts: { headers: { "Idempotency-Key": "k7" } },
      },
    ],
    "C3 one put to the current route with the key",
  );
});

test("C-eded972b C4 and C5 the alias list is read page by page", async () => {
  const C4 = recordingApi([{ items: [MA], next_cursor: null }]);
  assert.deepEqual(await settled(loadModels(C4.api)), [MA], "C4 the first page is read");
  assert.deepEqual(
    C4.calls,
    [{ method: "get", path: "/models", body: undefined, opts: { query: { limit: 200 } } }],
    "C4 one get of the models list with the page limit",
  );

  const C5 = recordingApi([
    { items: [MA], next_cursor: "c1" },
    { items: [{ ...MA, alias: "sonnet-big" }], next_cursor: null },
  ]);
  assert.deepEqual(
    await settled(loadModels(C5.api)),
    [MA, { ...MA, alias: "sonnet-big" }],
    "C5 both pages are read in order",
  );
  assert.deepEqual(
    C5.calls,
    [
      { method: "get", path: "/models", body: undefined, opts: { query: { limit: 200 } } },
      {
        method: "get",
        path: "/models",
        body: undefined,
        opts: { query: { limit: 200, cursor: "c1" } },
      },
    ],
    "C5 the second page carries the cursor",
  );
});

test("C-eded972b X1 to X5 bad aliases, bodies and keys reject before the answer", async () => {
  const X1 = recordingApi([MOVE6]);
  await assert.rejects(
    moveModel(X1.api, "Bad", { version: 1 }, "k"),
    rangeError,
    "X1 a bad alias on a move is refused",
  );
  assert.equal(X1.calls.length, 0, "X1 no call is made");

  const X2 = recordingApi([{ alias: "haiku-fast", version: 1 }]);
  await assert.rejects(
    addModelVersion(X2.api, "Bad", { providerId: "c" }, "k"),
    rangeError,
    "X2 a bad alias on a version is refused",
  );
  assert.equal(X2.calls.length, 0, "X2 no call is made");

  const X3 = recordingApi([MA]);
  await assert.rejects(
    createModel(X3.api, "str", "k"),
    rangeError,
    "X3 a body that is not an object is refused",
  );
  assert.equal(X3.calls.length, 0, "X3 no call is made");

  const X4 = recordingApi([MA]);
  await assert.rejects(
    createModel(X4.api, { alias: "x" }, " "),
    rangeError,
    "X4 a blank key is refused",
  );
  assert.equal(X4.calls.length, 0, "X4 no call is made");

  const X5_CREATE = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    createModel(X5_CREATE.api, { alias: "x" }, "k"),
    invalidResponse,
    "X5 an unreadable created alias is refused",
  );
  assert.equal(X5_CREATE.calls.length, 1, "X5 create makes one call");

  const X5_VERSION = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    addModelVersion(X5_VERSION.api, "haiku-fast", { providerId: "c" }, "k"),
    invalidResponse,
    "X5 an unreadable added version is refused",
  );
  assert.equal(X5_VERSION.calls.length, 1, "X5 version makes one call");

  const X5_MOVE = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    moveModel(X5_MOVE.api, "haiku-fast", { version: 1 }, "k"),
    invalidResponse,
    "X5 an unreadable move result is refused",
  );
  assert.equal(X5_MOVE.calls.length, 1, "X5 move makes one call");

  const X5_LIST = recordingApi([{ junk: 1 }]);
  await assert.rejects(
    loadModels(X5_LIST.api),
    invalidResponse,
    "X5 an unreadable alias page is refused",
  );
  assert.equal(X5_LIST.calls.length, 1, "X5 list makes one call");
});

function apiError(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, "m", { details });
}

test("C-eded972b E1 to E5 each alias refusal has its fixed text", () => {
  assert.doesNotThrow(() => registerLlmMessages(), "E the LLM messages register");

  const ROWS: readonly (readonly [string, unknown, string])[] = [
    [
      "E1 a model alias name conflict",
      apiError(409, "ALREADY_EXISTS", { kind: "model_alias", name: "haiku-fast" }),
      "A model alias with that name already exists. Choose another name.",
    ],
    [
      "E2 a missing alias version",
      apiError(404, "NOT_FOUND", { modelAlias: "x", reason: "version" }),
      "That alias has no such version.",
    ],
    [
      "E3 a missing model alias",
      apiError(404, "NOT_FOUND", { modelAlias: "x" }),
      "That model alias does not exist.",
    ],
    [
      "E4 a disabled provider",
      apiError(422, "OPERATION_REFUSED", { reason: "provider_disabled", providerId: "us_llm" }),
      "That provider is disabled.",
    ],
    [
      "E5 a provider id conflict is unchanged",
      apiError(409, "ALREADY_EXISTS", { id: "claude" }),
      "A provider with that id already exists. Choose another id.",
    ],
    [
      "E5 a missing provider is unchanged",
      apiError(404, "NOT_FOUND", { providerId: "x" }),
      "That provider does not exist.",
    ],
  ];
  assert.equal(ROWS.length, 6, "E1 to E5 hold six rows");
  for (const [label, error, expected] of ROWS) {
    assert.equal(llmErrorMessage(error), expected, label);
  }
});
