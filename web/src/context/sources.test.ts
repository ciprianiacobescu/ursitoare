/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import type { Api } from "../admin/shared.ts";
import {
  loadContextDetail,
  loadContextSources,
  parseContextDetail,
  parseContextSource,
} from "./sources.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  return value as T;
}

const ID0 = "ctx_00000000-0000-7000-8000-000000000000";
const ID1 = "ctx_00000000-0000-7000-8000-000000000001";
const AT = "2026-12-10T09:00:00.000000Z";
const URI = "resource://policies/ap-limits";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";
const D1 = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9";

const SRC0 = {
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
};
const SRC1 = { ...SRC0, id: ID1, uri: "resource://p/b" };
const VER1 = {
  version: 1,
  digest: D1,
  tokens: 15,
  retired: false,
  createdBy: "u_carol",
  createdAt: AT,
  text: TEXT_7500,
};
const DET0 = { ...SRC0, digest: D1, tokens: 15, versions: [VER1] };

const LIST_KEYS = [
  "id",
  "uri",
  "title",
  "ownerTeam",
  "dataClass",
  "tier",
  "state",
  "currentVersion",
  "createdBy",
  "createdAt",
  "updatedAt",
];

interface Recorded {
  method: string;
  path: string;
  opts?: unknown;
}

function fake(answers: unknown[]): { api: Api<"get">; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const api = {
    get(path: string, opts?: unknown): Promise<unknown> {
      calls.push(opts === undefined ? { method: "GET", path } : { method: "GET", path, opts });
      const i = Math.min(calls.length - 1, answers.length - 1);
      const answer = answers[i];
      if (answer instanceof Error) return Promise.reject(answer);
      return Promise.resolve(answer);
    },
  };
  return { api: api as unknown as Api<"get">, calls };
}

function invalid(e: unknown): boolean {
  assert.ok(e instanceof ApiRequestError);
  assert.equal(e.status, 200);
  assert.equal(e.code, "INVALID_RESPONSE");
  return true;
}

test("C-48482c34 P1 a list item keeps its 11 members and drops digest and tokens", () => {
  const row = call(() => parseContextSource({ ...SRC0, digest: D1, tokens: 15 }));
  assert.deepEqual(row, SRC0);
  assert.deepEqual(Object.keys(row ?? {}).sort(), [...LIST_KEYS].sort());
});

test("C-48482c34 P2 each of 18 malformed items is null", () => {
  const bad: unknown[] = [
    "x",
    null,
    [],
    { ...SRC0, currentVersion: "1" },
    { ...SRC0, uri: undefined },
    { ...SRC0, dataClass: "secret" },
    { ...SRC0, tier: "unreviewed" },
    { ...SRC0, state: "gone" },
    { ...SRC0, id: "ctx_x" },
    { ...SRC0, uri: "metric://a" },
    { ...SRC0, title: "" },
    { ...SRC0, ownerTeam: "Finance" },
    { ...SRC0, createdAt: "yesterday" },
    { ...SRC0, createdAt: "2026-12-10T09:00:00Z" },
    { ...SRC0, currentVersion: 0 },
    { ...SRC0, currentVersion: 102 },
    { ...SRC0, createdBy: 5 },
    { ...SRC0, updatedAt: undefined },
  ];
  assert.equal(bad.length, 18);
  assert.deepEqual(call(() => parseContextSource(SRC0)), SRC0);
  for (const [i, raw] of bad.entries()) {
    assert.equal(call(() => parseContextSource(raw)), null, `malformed item ${i}`);
  }
});

test("C-48482c34 P3 a detail has 14 members and 7 per version and drops extras", () => {
  const detail = call(() =>
    parseContextDetail({ ...DET0, extra: 1, versions: [{ ...VER1, extra: 1 }] }),
  );
  assert.deepEqual(detail, DET0);
  assert.deepEqual(Object.keys(detail ?? {}).sort(), [...LIST_KEYS, "digest", "tokens", "versions"].sort());
  assert.deepEqual(Object.keys(detail?.versions[0] ?? {}).sort(), [
    "createdAt",
    "createdBy",
    "digest",
    "retired",
    "text",
    "tokens",
    "version",
  ]);
  const many = Array.from({ length: 101 }, (_, i) => ({ ...VER1, version: i + 1 }));
  assert.equal(call(() => parseContextDetail({ ...DET0, versions: many }))?.versions.length, 101);
});

test("C-48482c34 P4 each of 14 malformed details is null", () => {
  const bad: unknown[] = [
    { ...DET0, tokens: "15" },
    { ...DET0, digest: undefined },
    { ...DET0, digest: "md5:x" },
    { ...DET0, versions: [] },
    { ...DET0, versions: undefined },
    { ...DET0, versions: [{ ...VER1, retired: "no" }] },
    { ...DET0, versions: [{ ...VER1, digest: "md5:x" }] },
    { ...DET0, versions: [{ ...VER1, createdAt: "yesterday" }] },
    { ...DET0, versions: [{ ...VER1, text: "" }] },
    { ...DET0, versions: [{ ...VER1, text: "a".repeat(32769) }] },
    { ...DET0, versions: [{ ...VER1, tokens: 0 }] },
    { ...DET0, versions: Array.from({ length: 102 }, (_, i) => ({ ...VER1, version: i + 1 })) },
    { ...DET0, tier: "x" },
    SRC0,
  ];
  assert.equal(bad.length, 14);
  assert.deepEqual(call(() => parseContextDetail(DET0)), DET0);
  for (const [i, raw] of bad.entries()) {
    assert.equal(call(() => parseContextDetail(raw)), null, `malformed detail ${i}`);
  }
});

test("C-48482c34 P5 the list is read page by page with the cursor", async () => {
  const { api, calls } = fake([
    { items: [SRC0], next_cursor: "c1" },
    { items: [SRC1], next_cursor: null },
  ]);
  const rows = await loadContextSources(api);
  assert.deepEqual(
    rows.map((r) => r.uri),
    [URI, "resource://p/b"],
  );
  assert.deepEqual(calls, [
    { method: "GET", path: "/context-sources", opts: { query: { limit: 200 } } },
    { method: "GET", path: "/context-sources", opts: { query: { limit: 200, cursor: "c1" } } },
  ]);
});

test("C-48482c34 P6 an unreadable page is refused and a 500 passes through", async () => {
  const cases: [unknown[], number][] = [
    [[{ items: [SRC0, 5], next_cursor: null }], 1],
    [[{ items: [], next_cursor: 5 }], 1],
    [[{ items: [], next_cursor: "c" }], 20],
  ];
  for (const [answers, n] of cases) {
    const { api, calls } = fake(answers);
    await assert.rejects(async () => loadContextSources(api), invalid);
    assert.equal(calls.length, n);
  }

  const failing = fake([new ApiRequestError(500, "INTERNAL", "m", { details: {} })]);
  await assert.rejects(
    async () => loadContextSources(failing.api),
    (e: unknown) => {
      assert.ok(e instanceof ApiRequestError);
      assert.equal(e.status, 500);
      assert.equal(e.code, "INTERNAL");
      return true;
    },
  );
  assert.equal(failing.calls.length, 1);

  const empty = fake([{ items: [], next_cursor: null }]);
  assert.deepEqual(await loadContextSources(empty.api), []);

  const withDigest = fake([{ items: [{ ...SRC0, digest: D1 }], next_cursor: null }]);
  const rows = await loadContextSources(withDigest.api);
  assert.equal(rows.length, 1);
  assert.equal("digest" in (rows[0] ?? {}), false);
});

test("C-48482c34 P7 one detail is read and a bad id or a list item is refused", async () => {
  const ok = fake([DET0]);
  assert.deepEqual(await loadContextDetail(ok.api, ID0), DET0);
  assert.deepEqual(ok.calls, [{ method: "GET", path: "/context-sources/" + ID0 }]);

  const bad = fake([DET0]);
  await assert.rejects(async () => loadContextDetail(bad.api, "ctx_x"), RangeError);
  assert.equal(bad.calls.length, 0);

  const item = fake([SRC0]);
  await assert.rejects(async () => loadContextDetail(item.api, ID0), invalid);
});
