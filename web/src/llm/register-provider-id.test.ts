/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { registerProvider, type ProviderView } from "./providers.ts";

const PV1 = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  local: false,
  region: "us",
  state: "active",
  noKeyNeeded: false,
  credential: null,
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

interface PostCall {
  method: string;
  path: string;
  body: unknown;
  opts: unknown;
}

function postApi(replies: readonly unknown[]): { calls: PostCall[]; api: Api<"post"> } {
  const calls: PostCall[] = [];
  let index = 0;
  const api = {
    async post<T>(path: string, body?: unknown, opts?: unknown): Promise<T> {
      calls.push({ method: "POST", path, body, opts });
      const answer = replies[Math.min(index, replies.length - 1)];
      index += 1;
      if (answer instanceof Error) throw answer;
      return answer as T;
    },
  } as unknown as Api<"post">;
  return { calls, api };
}

function providerIdError(error: unknown): boolean {
  assert.ok(error instanceof RangeError, "a RangeError is thrown before the call");
  assert.equal(error.message, "The provider id is not valid.");
  return true;
}

test("C-b2a18f9a registerProvider refuses a body without a valid provider id before any call", async () => {
  const BAD_BODIES: readonly (readonly [string, unknown])[] = [
    ["a bad id", { id: "Bad" }],
    ["a missing id", {}],
    ["a non-string id", { id: 7 }],
  ];
  for (const [label, body] of BAD_BODIES) {
    const refused = postApi([PV1]);
    await assert.rejects(
      registerProvider(refused.api, body, "k"),
      providerIdError,
      `${label}: the body is refused before any call`,
    );
    assert.equal(refused.calls.length, 0, `${label}: no post is made`);
  }

  const accepted = postApi([PV1]);
  assert.deepEqual(
    await registerProvider(accepted.api, { id: "claude" }, "k"),
    VIEW1,
    "a valid provider id is accepted",
  );
  assert.equal(accepted.calls.length, 1, "a valid provider id makes one post");
});
