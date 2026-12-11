/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  grantBody,
  grantRows,
  grantStateText,
  parseAliasGrant,
  waitingCount,
  waitingText,
  type AliasGrantView,
} from "./grants.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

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

const ROLE_MESSAGE =
  "Enter a role name: 1 to 32 characters, lower-case letters, digits and underscores, starting with a letter.";
const USER_MESSAGE = "Enter a user id: 1 to 64 letters, digits, underscores and hyphens.";
const ALIAS_MESSAGE = "Enter the name of a model alias.";

test("C-1d57bde6 G1 a grant is read strictly and keeps no extra member", () => {
  assert.deepEqual(call(() => parseAliasGrant(G)), G, "G1 the view is read");

  const userRaw = {
    ...GR,
    subject: { kind: "user", userId: "u_alice" },
    deployed: true,
    extra: 1,
  };
  assert.deepEqual(
    call(() => parseAliasGrant(userRaw)),
    { ...GR, subject: { kind: "user", userId: "u_alice" }, deployed: true },
    "G1 the user view keeps the revoked state, the revoke date and the deploy flag only",
  );
});

const MALFORMED: readonly (readonly [string, unknown])[] = [
  ["G2 an id with a capital letter", { ...G, id: "Alias_grant_1" }],
  ["G2 a subject kind that is not role or user", { ...G, subject: { kind: "group", role: "author" } }],
  ["G2 a role with a space", { ...G, subject: { kind: "role", role: "Bad Role" } }],
  ["G2 a user id with a slash", { ...G, subject: { kind: "user", userId: "a/b" } }],
  ["G2 a model alias in capitals", { ...G, modelAlias: "Bad" }],
  ["G2 a state that is not active or revoked", { ...G, state: "paused" }],
  ["G2 a revoked grant without a revoke date", { ...G, state: "revoked", revokedAt: null }],
  ["G2 an active grant with a revoke date", { ...G, revokedAt: "2026-12-01T11:00:00.000000Z" }],
  ["G2 a deploy flag that is not a boolean", { ...G, deployed: "yes" }],
  ["G2 a created by that is not a string", { ...G, createdBy: 5 }],
];

test("C-1d57bde6 G2 ten malformed grants are refused", () => {
  assert.equal(MALFORMED.length, 10, "G2 holds ten malformed values");
  for (const [label, raw] of MALFORMED) {
    assert.equal(call(() => parseAliasGrant(raw)), null, label);
  }
});

test("C-1d57bde6 G3 each grant states its deploy state and the waiting count follows", () => {
  assert.equal(call(() => grantStateText(G)), "Active, waiting for deploy", "G3 active not deployed");
  assert.equal(
    call(() => grantStateText({ ...G, deployed: true })),
    "Active, deployed",
    "G3 active deployed",
  );
  assert.equal(
    call(() => grantStateText(GR)),
    "Revoked, still in force until the next deploy",
    "G3 revoked not deployed",
  );
  assert.equal(
    call(() => grantStateText({ ...GR, deployed: true })),
    "Revoked",
    "G3 revoked deployed",
  );

  const FOUR = [G, { ...G, deployed: true }, GR, { ...GR, deployed: true }];
  assert.equal(call(() => waitingCount(FOUR)), 2, "G3 two grants wait for a deploy");
  assert.equal(call(() => waitingCount([])), 0, "G3 an empty list waits for nothing");
  assert.equal(call(() => waitingText(2)), "Waiting for deploy: 2", "G3 the waiting line names the count");
});

test("C-1d57bde6 G4 the rows name the grant, its subject, alias and state", () => {
  const second: AliasGrantView = {
    ...GR,
    id: "alias_grant_000000000003",
    subject: { kind: "user", userId: "u_alice" },
    deployed: true,
  };
  assert.deepEqual(call(() => grantRows([G, second])), [
    {
      grant: "alias_grant_000000000001",
      subject: "Role author",
      modelAlias: "haiku-fast",
      state: "Active, waiting for deploy",
    },
    {
      grant: "alias_grant_000000000003",
      subject: "User u_alice",
      modelAlias: "haiku-fast",
      state: "Revoked",
    },
  ]);
});

test("C-1d57bde6 G5 the body carries only the chosen subject", () => {
  assert.deepEqual(
    call(() =>
      grantBody({ kind: "role", role: " author ", userId: "ignored", modelAlias: " haiku-fast " }),
    ),
    {
      ok: true,
      body: { subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" },
    },
    "G5 a role grant sends the role only",
  );
  assert.deepEqual(
    call(() => grantBody({ kind: "user", role: "", userId: "u_alice", modelAlias: "opus-big" })),
    {
      ok: true,
      body: { subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" },
    },
    "G5 a user grant sends the user id only",
  );
});

test("C-1d57bde6 G6 each bad field is named with its message", () => {
  const CASES: readonly (readonly [
    string,
    { kind: "role" | "user"; role: string; userId: string; modelAlias: string },
    "role" | "userId" | "modelAlias",
    string,
  ])[] = [
    [
      "G6 a role with a space",
      { kind: "role", role: "Bad Role", userId: "", modelAlias: "haiku-fast" },
      "role",
      ROLE_MESSAGE,
    ],
    [
      "G6 an empty role",
      { kind: "role", role: "", userId: "", modelAlias: "haiku-fast" },
      "role",
      ROLE_MESSAGE,
    ],
    [
      "G6 a role too long",
      { kind: "role", role: "a".repeat(33), userId: "", modelAlias: "haiku-fast" },
      "role",
      ROLE_MESSAGE,
    ],
    [
      "G6 a user id with a slash",
      { kind: "user", role: "", userId: "a/b", modelAlias: "haiku-fast" },
      "userId",
      USER_MESSAGE,
    ],
    [
      "G6 an empty user id",
      { kind: "user", role: "", userId: "", modelAlias: "haiku-fast" },
      "userId",
      USER_MESSAGE,
    ],
    [
      "G6 a user id too long",
      { kind: "user", role: "", userId: "u".repeat(65), modelAlias: "haiku-fast" },
      "userId",
      USER_MESSAGE,
    ],
    [
      "G6 a model alias in capitals",
      { kind: "role", role: "author", userId: "", modelAlias: "Bad" },
      "modelAlias",
      ALIAS_MESSAGE,
    ],
    [
      "G6 an empty model alias",
      { kind: "role", role: "author", userId: "", modelAlias: "" },
      "modelAlias",
      ALIAS_MESSAGE,
    ],
    [
      "G6 a model alias too long",
      { kind: "role", role: "author", userId: "", modelAlias: "a".repeat(65) },
      "modelAlias",
      ALIAS_MESSAGE,
    ],
  ];
  assert.equal(CASES.length, 9, "G6 holds three roles, three user ids and three aliases");
  for (const [label, draft, field, message] of CASES) {
    assert.deepEqual(call(() => grantBody(draft)), { ok: false, field, message }, label);
  }
});
