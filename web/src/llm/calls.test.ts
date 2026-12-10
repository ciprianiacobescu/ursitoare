/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import { llmErrorMessage, registerLlmMessages } from "./messages.ts";
import {
  registerProvider,
  rotateProviderKey,
  storeProviderKey,
  type ProviderView,
} from "./providers.ts";

assert.equal(typeof registerProvider, "function");
assert.equal(typeof storeProviderKey, "function");
assert.equal(typeof rotateProviderKey, "function");
assert.equal(typeof registerLlmMessages, "function");
assert.equal(typeof llmErrorMessage, "function");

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
  const outcome = await p.then(
    (value) => ({ ok: value as T }),
    (error: unknown) => ({ err: error }),
  );
  assert.ok(!("err" in outcome), `the call must not reject: ${String((outcome as { err?: unknown }).err)}`);
  return (outcome as { ok: T }).ok;
}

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

test("C-173fc146 C1 to C3 the calls use their routes, bodies and keys", async () => {
  const C1 = postApi([PV1]);
  assert.deepEqual(
    await settled(registerProvider(C1.api, { id: "claude" }, "k1")),
    { ok: VIEW1 },
    "C1 the registered provider is the parsed view",
  );
  assert.deepEqual(
    C1.calls,
    [
      {
        method: "POST",
        path: "/llm-providers",
        body: { id: "claude" },
        opts: { headers: { "Idempotency-Key": "k1" } },
      },
    ],
    "C1 one post to the list route with the idempotency key",
  );

  const C2 = postApi([
    {
      id: "c",
      serviceId: "s",
      authScheme: "API_KEY_HEADER",
      headerName: "x-api-key",
      targetOrigin: "https://api.anthropic.com",
      keyVersion: 1,
    },
  ]);
  assert.deepEqual(
    await settled(storeProviderKey(C2.api, "claude", { value: "v" }, "k2")),
    { ok: 1 },
    "C2 the stored key returns its version",
  );
  assert.deepEqual(
    C2.calls,
    [
      {
        method: "POST",
        path: "/llm-providers/claude/credential",
        body: { value: "v" },
        opts: { headers: { "Idempotency-Key": "k2" } },
      },
    ],
    "C2 one post to the credential route",
  );

  const C3 = postApi([{ keyVersion: 2 }]);
  assert.deepEqual(
    await settled(rotateProviderKey(C3.api, "claude", { value: "v" }, "k3")),
    { ok: 2 },
    "C3 the rotated key returns its new version",
  );
  assert.deepEqual(
    C3.calls,
    [
      {
        method: "POST",
        path: "/llm-providers/claude/credential/rotate",
        body: { value: "v" },
        opts: { headers: { "Idempotency-Key": "k3" } },
      },
    ],
    "C3 one post to the rotate route",
  );
});

test("C-173fc146 X1 to X6 bad ids, keys and bodies reject before the answer", async () => {
  const X1 = postApi([{ keyVersion: 1 }]);
  await assert.rejects(
    storeProviderKey(X1.api, "Bad", { value: "v" }, "k"),
    rangeError,
    "X1 a bad provider id is refused",
  );
  assert.equal(X1.calls.length, 0, "X1 no call is made");

  const X2 = postApi([{ keyVersion: 1 }]);
  await assert.rejects(
    storeProviderKey(X2.api, "claude", { value: "v" }, " "),
    rangeError,
    "X2 a blank key is refused",
  );
  assert.equal(X2.calls.length, 0, "X2 no call is made");

  const X3 = postApi([{ keyVersion: 1 }]);
  await assert.rejects(
    storeProviderKey(X3.api, "claude", "str", "k"),
    rangeError,
    "X3 a body that is not an object is refused",
  );
  assert.equal(X3.calls.length, 0, "X3 no call is made");

  const X4 = postApi([{ junk: 1 }]);
  await assert.rejects(
    storeProviderKey(X4.api, "claude", { value: "v" }, "k"),
    invalidResponse,
    "X4 an unreadable key answer is refused",
  );
  assert.equal(X4.calls.length, 1, "X4 one call is made");

  const X5 = postApi([{ junk: 1 }]);
  await assert.rejects(
    registerProvider(X5.api, { id: "x" }, "k"),
    invalidResponse,
    "X5 an unreadable provider answer is refused",
  );
  assert.equal(X5.calls.length, 1, "X5 one call is made");

  const X6 = postApi([{ junk: 1 }]);
  await assert.rejects(
    rotateProviderKey(X6.api, "claude", { value: "v" }, "k"),
    invalidResponse,
    "X6 an unreadable rotation answer is refused",
  );
  assert.equal(X6.calls.length, 1, "X6 one call is made");
});

const SK_SECRET = "sk-" + "secret";

function apiError(status: number, code: string, details?: unknown): ApiRequestError {
  return new ApiRequestError(status, code, "m", { details });
}

const FALLBACK = "Something went wrong. Try again, and tell an administrator if it keeps happening.";

test("C-173fc146 E1 to E20 each refusal has its fixed text", () => {
  assert.doesNotThrow(() => registerLlmMessages(), "E the LLM messages register");
  assert.doesNotThrow(() => registerLlmMessages(), "E registering twice does not throw");

  const ROWS: readonly (readonly [string, unknown, string])[] = [
    [
      "E1 a provider id conflict",
      apiError(409, "ALREADY_EXISTS", { id: "claude" }),
      "A provider with that id already exists. Choose another id.",
    ],
    [
      "E2 a key conflict",
      apiError(409, "ALREADY_EXISTS", { llmProviderId: "claude" }),
      "This provider already has a key. Rotate it instead.",
    ],
    [
      "E3 an unnamed conflict",
      apiError(409, "ALREADY_EXISTS"),
      "That name is already taken. Choose another.",
    ],
    [
      "E4 a missing provider by llmProviderId",
      apiError(404, "NOT_FOUND", { llmProviderId: "claude" }),
      "That provider does not exist.",
    ],
    [
      "E5 a missing provider by providerId",
      apiError(404, "NOT_FOUND", { providerId: "claude", reason: "missing" }),
      "That provider does not exist.",
    ],
    [
      "E6 any other missing item",
      apiError(404, "NOT_FOUND"),
      "That item does not exist, or you cannot see it.",
    ],
    [
      "E7 a forbidden answer with a decision id",
      apiError(403, "FORBIDDEN", { decisionId: "dec_1" }),
      "You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1",
    ],
    [
      "E8 a forbidden answer without a decision id",
      apiError(403, "FORBIDDEN"),
      "You are not allowed to do this. If you think you should be, give the decision id to an administrator.",
    ],
    [
      "E9 a no-key-needed refusal",
      apiError(422, "OPERATION_REFUSED", { reason: "no_key_needs_ollama" }),
      "Only a local Ollama provider can be registered without a key.",
    ],
    [
      "E10 a scheme refusal",
      apiError(422, "OPERATION_REFUSED", { reason: "scheme" }),
      "Use an https origin. Tick Local origin for an http or private-address origin.",
    ],
    [
      "E11 a prototype-named reason",
      apiError(422, "OPERATION_REFUSED", { reason: "__proto__" }),
      "The engine refused this operation.",
    ],
    [
      "E12 an unnamed refusal",
      apiError(422, "OPERATION_REFUSED"),
      "The engine refused this operation.",
    ],
    [
      "E13 an unconfigured vault",
      apiError(503, "EGRESS_UNAVAILABLE", { reason: "vault_not_configured" }),
      "The key vault is not configured. Ask an operator.",
    ],
    [
      "E14 an unavailable vault",
      apiError(503, "EGRESS_UNAVAILABLE", { reason: "unavailable" }),
      "The key vault is unavailable. Try again in a moment.",
    ],
    [
      "E15 an unqualified egress failure",
      apiError(503, "EGRESS_UNAVAILABLE"),
      "The key vault is unavailable. Try again in a moment.",
    ],
    [
      "E16 a field error that echoes the value",
      apiError(400, "VALIDATION_FAILED", { fields: { "body/value": SK_SECRET } }),
      "Some of the information is not valid. Check it and try again.",
    ],
    [
      "E17 a reused idempotency key",
      apiError(422, "IDEMPOTENCY_KEY_REUSED"),
      FALLBACK,
    ],
    ["E18 a plain error holding the value", new Error(SK_SECRET), FALLBACK],
    [
      "E19 a network failure",
      apiError(0, "NETWORK_ERROR"),
      "Cannot reach the engine. Check your connection and try again.",
    ],
    [
      "E20 not_url",
      apiError(422, "OPERATION_REFUSED", { reason: "not_url" }),
      "Enter an origin such as https://api.example.com.",
    ],
    [
      "E20 credentials",
      apiError(422, "OPERATION_REFUSED", { reason: "credentials" }),
      "The origin must not contain a user name or password.",
    ],
    [
      "E20 path",
      apiError(422, "OPERATION_REFUSED", { reason: "path" }),
      "The origin must be a host only. Put a path in Base path.",
    ],
    [
      "E20 loopback",
      apiError(422, "OPERATION_REFUSED", { reason: "loopback" }),
      "A loopback address is not allowed.",
    ],
    [
      "E20 link_local",
      apiError(422, "OPERATION_REFUSED", { reason: "link_local" }),
      "A link-local address is not allowed.",
    ],
    [
      "E20 metadata",
      apiError(422, "OPERATION_REFUSED", { reason: "metadata" }),
      "A cloud metadata address is not allowed.",
    ],
    [
      "E20 private",
      apiError(422, "OPERATION_REFUSED", { reason: "private" }),
      "A private address needs Local origin ticked.",
    ],
    [
      "E20 service_name",
      apiError(422, "OPERATION_REFUSED", { reason: "service_name" }),
      "That host name belongs to an internal service.",
    ],
    [
      "E20 ipv6",
      apiError(422, "OPERATION_REFUSED", { reason: "ipv6" }),
      "An IPv6 address is not supported. Use a host name.",
    ],
    [
      "E20 no_key_needed",
      apiError(422, "OPERATION_REFUSED", { reason: "no_key_needed" }),
      "This provider needs no key.",
    ],
  ];
  assert.equal(ROWS.length, 30, "E1 to E20 hold 30 rows");
  for (const [label, error, expected] of ROWS) {
    assert.equal(call(() => llmErrorMessage(error)), expected, label);
  }

  for (const error of [
    apiError(400, "VALIDATION_FAILED", { fields: { "body/value": SK_SECRET } }),
    new Error(SK_SECRET),
  ]) {
    assert.ok(!call(() => llmErrorMessage(error)).includes(SK_SECRET), "the request value is never shown");
  }
});
