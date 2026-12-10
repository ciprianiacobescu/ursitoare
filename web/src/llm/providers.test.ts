/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import {
  loadProviders,
  parseProvider,
  providerBody,
  type ProviderDraft,
  type ProviderView,
} from "./providers.ts";

assert.equal(typeof parseProvider, "function");
assert.equal(typeof providerBody, "function");
assert.equal(typeof loadProviders, "function");

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

async function settled<T>(p: Promise<T>): Promise<T> {
  await assert.doesNotReject(p);
  return await p;
}

async function rejectsWith(p: Promise<unknown>, status: number, code: string): Promise<void> {
  await assert.rejects(p, (error: unknown) => {
    assert.ok(error instanceof ApiRequestError);
    assert.equal(error.status, status);
    assert.equal(error.code, code);
    return true;
  });
}

interface GetCall {
  path: string;
  opts: unknown;
}

function getApi(replies: readonly unknown[]): { calls: GetCall[]; api: Api<"get"> } {
  const calls: GetCall[] = [];
  let index = 0;
  const api = {
    async get<T>(path: string, opts?: unknown): Promise<T> {
      calls.push({ path, opts });
      const answer = replies[Math.min(index, replies.length - 1)];
      index += 1;
      if (answer instanceof Error) throw answer;
      return answer as T;
    },
  } as unknown as Api<"get">;
  return { calls, api };
}

const PV1 = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  local: false,
  region: "us",
  state: "active",
  noKeyNeeded: false,
  registeredBy: "u_carol",
  registeredAt: "2026-12-01T10:00:00.000000Z",
  credential: null,
};

const PV2 = {
  id: "router",
  kind: "openai_chat",
  origin: "https://openrouter.ai",
  basePath: "/api/v1",
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  credential: {
    id: "cred_1",
    authScheme: "BEARER_TOKEN",
    headerName: null,
    keyVersion: 2,
    rotatedAt: null,
  },
};

const PV3 = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  basePath: null,
  local: true,
  region: "local",
  state: "active",
  noKeyNeeded: true,
  credential: {
    id: "cred_2",
    authScheme: "API_KEY_HEADER",
    headerName: "x-ursitoare-placeholder",
    keyVersion: 1,
  },
};

const VIEW1: ProviderView = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  basePath: null,
  local: false,
  region: "us",
  state: "active",
  noKeyNeeded: false,
  credential: null,
};

const VIEW2: ProviderView = {
  id: "router",
  kind: "openai_chat",
  origin: "https://openrouter.ai",
  basePath: "/api/v1",
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  credential: { id: "cred_1", authScheme: "BEARER_TOKEN", headerName: null, keyVersion: 2 },
};

const VIEW3: ProviderView = {
  id: "ollama_local",
  kind: "ollama",
  origin: "http://ollama:11434",
  basePath: null,
  local: true,
  region: "local",
  state: "active",
  noKeyNeeded: true,
  credential: {
    id: "cred_2",
    authScheme: "API_KEY_HEADER",
    headerName: "x-ursitoare-placeholder",
    keyVersion: 1,
  },
};

test("C-9ae405d3 A provider view is read strictly and the list is paged", async () => {
  assert.deepEqual(call(() => parseProvider(PV1)), VIEW1, "P1 the first view");
  assert.deepEqual(call(() => parseProvider(PV2)), VIEW2, "P1 the bearer view");
  assert.deepEqual(call(() => parseProvider(PV3)), VIEW3, "P1 the placeholder header view");

  const NO_NEEDED: Record<string, unknown> = { ...PV1 };
  delete NO_NEEDED.noKeyNeeded;
  const MALFORMED: readonly (readonly [string, unknown])[] = [
    ["P2 not an object", "x"],
    ["P2 null", null],
    ["P2 an array", []],
    ["P2 unknown kind", { ...PV1, kind: "gemini" }],
    ["P2 origin not a string", { ...PV1, origin: 5 }],
    ["P2 uppercase region", { ...PV1, region: "US" }],
    ["P2 unknown state", { ...PV1, state: "gone" }],
    ["P2 local not a boolean", { ...PV1, local: "yes" }],
    ["P2 trailing slash in base path", { ...PV1, basePath: "/a/" }],
    ["P2 parent segment in base path", { ...PV1, basePath: "/../x" }],
    ["P2 dot segment in base path", { ...PV1, basePath: "/./x" }],
    ["P2 base path not a string", { ...PV1, basePath: 5 }],
    ["P2 credential not an object", { ...PV1, credential: 5 }],
    [
      "P2 key version zero",
      { ...PV1, credential: { id: "cred_1", authScheme: "BEARER_TOKEN", headerName: null, keyVersion: 0 } },
    ],
    [
      "P2 unknown auth scheme",
      { ...PV1, credential: { id: "cred_1", authScheme: "X", headerName: null, keyVersion: 1 } },
    ],
    [
      "P2 malformed header name",
      { ...PV1, credential: { id: "cred_1", authScheme: "API_KEY_HEADER", headerName: "bad header", keyVersion: 1 } },
    ],
    ["P2 uppercase id", { ...PV1, id: "Bad" }],
    ["P2 no noKeyNeeded", NO_NEEDED],
  ];
  assert.equal(MALFORMED.length, 18, "P2 holds 18 malformed values");
  for (const [label, raw] of MALFORMED) {
    assert.equal(call(() => parseProvider(raw)), null, label);
  }

  const PAGED = getApi([
    { items: [PV1], next_cursor: "c1" },
    { items: [{ ...PV1, id: "gpt" }], next_cursor: null },
  ]);
  assert.deepEqual(await settled(loadProviders(PAGED.api)), [VIEW1, { ...VIEW1, id: "gpt" }]);
  assert.deepEqual(PAGED.calls, [
    { path: "/llm-providers", opts: { query: { limit: 200 } } },
    { path: "/llm-providers", opts: { query: { limit: 200, cursor: "c1" } } },
  ]);

  const BAD_ITEM = getApi([{ items: [PV1, 5], next_cursor: null }]);
  await rejectsWith(loadProviders(BAD_ITEM.api), 200, "INVALID_RESPONSE");
  const BAD_CURSOR = getApi([{ items: [], next_cursor: 5 }]);
  await rejectsWith(loadProviders(BAD_CURSOR.api), 200, "INVALID_RESPONSE");
  const ENDLESS = getApi([{ items: [], next_cursor: "c" }]);
  await rejectsWith(loadProviders(ENDLESS.api), 200, "INVALID_RESPONSE");
  assert.equal(ENDLESS.calls.length, 50, "P4 a cursor that never ends stops after 50 pages");

  const SERVER = new ApiRequestError(500, "INTERNAL", "m");
  const PASSTHROUGH = getApi([SERVER]);
  await assert.rejects(
    loadProviders(PASSTHROUGH.api),
    (error: unknown) => error === SERVER,
    "P4 a server error passes through",
  );
  const EMPTY = getApi([{ items: [], next_cursor: null }]);
  assert.deepEqual(await settled(loadProviders(EMPTY.api)), [], "P4 an empty last page reads no providers");
});

const ID_MESSAGE =
  "Use 1 to 32 characters: lower-case letters, digits and underscores, starting with a letter.";
const KIND_MESSAGE = "Choose a kind.";
const ORIGIN_MESSAGE = "Enter an origin such as https://api.example.com.";
const MBP = "Enter a path such as /api, without a trailing slash or a . or .. segment.";
const MREG =
  "Enter a region of 1 to 32 characters: lower-case letters, digits and hyphens, starting with a letter.";

const DP: ProviderDraft = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  basePath: "",
  region: "us",
  local: false,
  noKeyNeeded: true,
};

test("C-d178bbb8 A provider form becomes the body and each bad field is named", () => {
  assert.deepEqual(call(() => providerBody(DP)), {
    ok: true,
    body: { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" },
  }, "B1 nothing optional is sent for anthropic even when the box is ticked");

  assert.deepEqual(
    call(() =>
      providerBody({
        ...DP,
        id: "router",
        kind: "openai_chat",
        origin: " https://openrouter.ai ",
        basePath: "/api/v1",
        region: "eu",
      }),
    ),
    {
      ok: true,
      body: {
        id: "router",
        kind: "openai_chat",
        origin: "https://openrouter.ai",
        basePath: "/api/v1",
        region: "eu",
      },
    },
    "B2 the path is sent and the origin is trimmed",
  );

  assert.deepEqual(
    call(() =>
      providerBody({
        ...DP,
        id: "ollama_local",
        kind: "ollama",
        origin: "http://ollama:11434",
        region: "local",
        local: true,
      }),
    ),
    {
      ok: true,
      body: {
        id: "ollama_local",
        kind: "ollama",
        origin: "http://ollama:11434",
        local: true,
        region: "local",
        noKeyNeeded: true,
      },
    },
    "B3 local and no key needed are sent for ollama",
  );

  const BAD_FIELDS: readonly (readonly [string, ProviderDraft, string, string])[] = [
    ["B4 bad id", { ...DP, id: "Bad" }, "id", ID_MESSAGE],
    ["B4 empty kind", { ...DP, kind: "" }, "kind", KIND_MESSAGE],
    ["B4 ftp origin", { ...DP, origin: "ftp://x" }, "origin", ORIGIN_MESSAGE],
    ["B4 host only origin", { ...DP, origin: "api.x.com" }, "origin", ORIGIN_MESSAGE],
    ["B4 trailing slash path", { ...DP, basePath: "/api/v1/" }, "basePath", MBP],
    ["B4 parent segment path", { ...DP, basePath: "/a/../b" }, "basePath", MBP],
    ["B4 dot segment path", { ...DP, basePath: "/a/./b" }, "basePath", MBP],
    ["B4 path without a slash", { ...DP, basePath: "api" }, "basePath", MBP],
    ["B4 path over 128 characters", { ...DP, basePath: "/" + "a".repeat(128) }, "basePath", MBP],
    ["B4 empty region", { ...DP, region: "" }, "region", MREG],
    ["B4 uppercase region", { ...DP, region: "US" }, "region", MREG],
    ["B4 region with an underscore", { ...DP, region: "a_b" }, "region", MREG],
    ["B4 region over 32 characters", { ...DP, region: "e".repeat(33) }, "region", MREG],
  ];
  const counts: Record<string, number> = {};
  for (const [, , field] of BAD_FIELDS) counts[field] = (counts[field] ?? 0) + 1;
  assert.deepEqual(counts, { id: 1, kind: 1, origin: 2, basePath: 5, region: 4 });
  for (const [label, draft, field, message] of BAD_FIELDS) {
    assert.deepEqual(call(() => providerBody(draft)), { ok: false, field, message }, label);
  }
});
