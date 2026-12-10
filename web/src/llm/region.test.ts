/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { Api } from "../admin/shared.ts";
import { ApiRequestError } from "../api/client.ts";
import {
  changeProviderRegion,
  parseRegionResult,
  regionBody,
  regionResultText,
  type RegionResultView,
} from "./providers.ts";

assert.equal(typeof regionBody, "function");
assert.equal(typeof parseRegionResult, "function");
assert.equal(typeof regionResultText, "function");
assert.equal(typeof changeProviderRegion, "function");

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
  assert.ok(
    !("err" in outcome),
    `the call must not reject: ${String((outcome as { err?: unknown }).err)}`,
  );
  return (outcome as { ok: T }).ok;
}

interface PutCall {
  method: string;
  path: string;
  body: unknown;
  opts: unknown;
}

function putApi(replies: readonly unknown[]): { calls: PutCall[]; api: Api<"put"> } {
  const calls: PutCall[] = [];
  let index = 0;
  const api = {
    async put<T>(path: string, body?: unknown, opts?: unknown): Promise<T> {
      calls.push({ method: "PUT", path, body, opts });
      const answer = replies[Math.min(index, replies.length - 1)];
      index += 1;
      if (answer instanceof Error) throw answer;
      return answer as T;
    },
  } as unknown as Api<"put">;
  return { calls, api };
}

const MREG =
  "Enter a region of 1 to 32 characters: lower-case letters, digits and hyphens, starting with a letter.";

const RR: RegionResultView = {
  providerId: "claude",
  from: "us",
  to: "eu",
  authorityChange: true,
  affectedFlows: [
    { flowId: "rf-1-core", flags: ["widens_residency"], diffHash: "adh1_abc" },
    { flowId: "triage-reads", flags: [], diffHash: "adh1_def" },
  ],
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

test("C-28452763 G1 a region is trimmed and checked", () => {
  assert.deepEqual(
    call(() => regionBody(" eu ")),
    { ok: true, body: { region: "eu" } },
    "G1 a padded region is trimmed and sent",
  );
  for (const [label, region] of [
    ["G1 upper case", "EU"],
    ["G1 empty", ""],
    ["G1 thirty-three characters", "e".repeat(33)],
  ] as const) {
    assert.deepEqual(
      call(() => regionBody(region)),
      { ok: false, message: MREG },
      label,
    );
  }
});

test("C-28452763 G2 the region change is one keyed PUT to its route", async () => {
  const answer = {
    providerId: "claude",
    from: "us",
    to: "eu",
    authorityChange: false,
    affectedFlows: [],
  };
  const PUT = putApi([answer]);
  assert.deepEqual(
    await settled(changeProviderRegion(PUT.api, "claude", { region: "eu" }, "k4")),
    answer,
    "G2 the changed region is the parsed view",
  );
  assert.deepEqual(
    PUT.calls,
    [
      {
        method: "PUT",
        path: "/llm-providers/claude/region",
        body: { region: "eu" },
        opts: { headers: { "Idempotency-Key": "k4" } },
      },
    ],
    "G2 one PUT to the region route with the key",
  );
});

test("C-28452763 G3 the region result is worded", () => {
  assert.deepEqual(
    call(() => regionResultText(RR)),
    {
      summary: "Region of claude changed from us to eu.",
      lines: ["rf-1-core: widens_residency", "triage-reads: no flags"],
    },
    "G3 the change summary and each flow line",
  );

  assert.deepEqual(
    call(() => regionResultText({ ...RR, from: "eu", affectedFlows: [] })),
    {
      summary: "Region of claude is already eu.",
      lines: ["No flow is affected."],
    },
    "G3 an unchanged region says so and no flow is affected",
  );
});

test("C-28452763 G4 a bad region rejects before the call and a bad answer after it", async () => {
  const BAD_ID = putApi([RR]);
  await assert.rejects(
    changeProviderRegion(BAD_ID.api, "Bad", { region: "eu" }, "k4"),
    rangeError,
    "G4 a bad provider id is refused",
  );
  assert.equal(BAD_ID.calls.length, 0, "G4 no call for a bad id");

  const BAD_BODY = putApi([RR]);
  await assert.rejects(
    changeProviderRegion(BAD_BODY.api, "claude", "str", "k4"),
    rangeError,
    "G4 a body that is not an object is refused",
  );
  assert.equal(BAD_BODY.calls.length, 0, "G4 no call for a bad body");

  const BAD_KEY = putApi([RR]);
  await assert.rejects(
    changeProviderRegion(BAD_KEY.api, "claude", { region: "eu" }, " "),
    rangeError,
    "G4 a blank key is refused",
  );
  assert.equal(BAD_KEY.calls.length, 0, "G4 no call for a blank key");

  const JUNK = putApi([{ junk: 1 }]);
  await assert.rejects(
    changeProviderRegion(JUNK.api, "claude", { region: "eu" }, "k4"),
    invalidResponse,
    "G4 an unreadable answer is INVALID_RESPONSE",
  );
  assert.equal(JUNK.calls.length, 1, "G4 one call before the unreadable answer");

  const BAD_FROM = putApi([{ ...RR, from: 1 }]);
  await assert.rejects(
    changeProviderRegion(BAD_FROM.api, "claude", { region: "eu" }, "k4"),
    invalidResponse,
    "G4 an answer with a non-text from is INVALID_RESPONSE",
  );
  assert.equal(BAD_FROM.calls.length, 1, "G4 one call before the malformed answer");
});

test("C-28452763 G5 a malformed region result is refused", () => {
  assert.equal(
    call(() => parseRegionResult({ ...RR, from: 1 })),
    null,
    "G5 a non-text from is refused",
  );
  assert.equal(
    call(() =>
      parseRegionResult({
        ...RR,
        affectedFlows: [{ flags: [], diffHash: "adh1_abc" }],
      }),
    ),
    null,
    "G5 a flow without an id is refused",
  );
});
