/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import type { MoveResultView } from "./models.ts";
import {
  aliasMoveBody,
  aliasNameOk,
  confirmNotes,
  newProfileCheck,
  parseProfile,
  parseProfileDetail,
  profileMoveText,
  profileNameOk,
  profileRows,
  versionBody,
  versionRows,
  type ProfileDetail,
  type ProfileSummary,
  type ProfileVersionView,
  type VersionDraft,
} from "./profiles.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

const PS1: ProfileSummary = {
  name: "default",
  aliases: [{ alias: "production", version: 1 }],
  latestVersion: 2,
};
const PS2: ProfileSummary = { name: "fast", aliases: [], latestVersion: 1 };

const V1: ProfileVersionView = {
  version: 1,
  modelAlias: "haiku-fast",
  params: {},
  schemaRetries: 2,
  onJournalMismatch: "fail",
  notes: null,
  createdBy: "u_carol",
  createdAt: "2026-12-01T10:00:00.000000Z",
};
const V2: ProfileVersionView = {
  version: 2,
  modelAlias: "haiku-fast",
  params: { temperature: 0.2, max_tokens: 512 },
  schemaRetries: 3,
  onJournalMismatch: "live",
  notes: "second",
  createdBy: "u_alice",
  createdAt: "2026-12-01T10:00:00.000000Z",
};
const PD: ProfileDetail = {
  name: "default",
  versions: [V1, V2],
  aliases: [{ alias: "production", version: 1 }],
};

const VD: VersionDraft = {
  modelAlias: "haiku-fast",
  temperature: "",
  maxTokens: "",
  schemaRetries: "",
  onJournalMismatch: "",
  notes: "",
};

const MR: MoveResultView = {
  name: "default",
  alias: "production",
  kind: "profile",
  from: 1,
  to: 2,
  authorityChange: false,
  guardsConsequential: true,
  affectedFlows: [
    {
      flowId: "rf-1-core",
      flags: ["guards_consequential"],
      needsConfirmation: true,
      diffHash: "adh1_a",
    },
    {
      flowId: "triage-reads",
      flags: [],
      needsConfirmation: false,
      diffHash: "adh1_b",
    },
  ],
};

test("C-bea7b368 P1 a profile and its detail are read and their rows are built", () => {
  assert.deepEqual(call(() => parseProfile(PS1)), PS1, "P1 the profile view");
  assert.deepEqual(
    call(() => parseProfile({ ...PS1, extra: 1 })),
    PS1,
    "P1 unnamed members are ignored",
  );
  assert.deepEqual(call(() => parseProfileDetail(PD)), PD, "P1 the detail view");

  assert.deepEqual(
    call(() => profileRows([PS1, PS2])),
    [
      { profile: "default", aliases: "production: version 1", latest: "Version 2" },
      { profile: "fast", aliases: "none", latest: "Version 1" },
    ],
    "P1 the profile rows",
  );

  assert.deepEqual(
    call(() => versionRows(PD)),
    [
      {
        version: "1",
        modelAlias: "haiku-fast",
        params: "defaults",
        retries: "2",
        mismatch: "fail",
        notes: "none",
      },
      {
        version: "2",
        modelAlias: "haiku-fast",
        params: "temperature 0.2, max tokens 512",
        retries: "3",
        mismatch: "live",
        notes: "second",
      },
    ],
    "P1 the version rows",
  );
});

test("C-bea7b368 P2 every malformed profile is refused", () => {
  assert.deepEqual(call(() => parseProfile(PS1)), PS1, "P2 a valid profile is still read");

  const BAD_SUMMARY: readonly (readonly [string, unknown])[] = [
    ["P2 not an object", null],
    ["P2 zero latest version", { name: "x", aliases: [], latestVersion: 0 }],
  ];
  for (const [label, raw] of BAD_SUMMARY) {
    assert.equal(call(() => parseProfile(raw)), null, label);
  }

  const BAD_DETAIL: readonly (readonly [string, unknown])[] = [
    ["P2 detail not an object", "x"],
    ["P2 version zero", { ...PD, versions: [{ ...V1, version: 0 }, V2] }],
    ["P2 upper-case alias", { ...PD, aliases: [{ alias: "Prod", version: 1 }] }],
    ["P2 unknown parameter", { ...PD, versions: [{ ...V1, params: { top_p: 1 } }, V2] }],
    [
      "P2 temperature out of range",
      { ...PD, versions: [{ ...V1, params: { temperature: 3 } }, V2] },
    ],
    ["P2 schema retries out of range", { ...PD, versions: [{ ...V1, schemaRetries: 6 }, V2] }],
    ["P2 unknown mismatch", { ...PD, versions: [{ ...V1, onJournalMismatch: "maybe" }, V2] }],
    ["P2 upper-case name", { ...PD, name: "Bad" }],
    ["P2 versions not an array", { ...PD, versions: "x" }],
    ["P2 notes not a string", { ...PD, versions: [{ ...V1, notes: 5 }, V2] }],
  ];
  for (const [label, raw] of BAD_DETAIL) {
    assert.equal(call(() => parseProfileDetail(raw)), null, label);
  }
});

test("C-bea7b368 P3 a version draft becomes a body that leaves empty optional fields out", () => {
  assert.deepEqual(
    call(() => versionBody(VD)),
    { ok: true, body: { modelAlias: "haiku-fast" } },
    "P3 an empty draft sends only the model alias",
  );

  assert.deepEqual(
    call(() =>
      versionBody({
        ...VD,
        temperature: " 0.2 ",
        maxTokens: "512",
        schemaRetries: "3",
        onJournalMismatch: "live",
        notes: "third",
      }),
    ),
    {
      ok: true,
      body: {
        modelAlias: "haiku-fast",
        params: { temperature: 0.2, max_tokens: 512 },
        schemaRetries: 3,
        onJournalMismatch: "live",
        notes: "third",
      },
    },
    "P3 a full draft sends every checked field",
  );

  assert.deepEqual(
    call(() => versionBody({ ...VD, temperature: "0" })),
    { ok: true, body: { modelAlias: "haiku-fast", params: { temperature: 0 } } },
    "P3 a temperature of zero is kept",
  );

  assert.deepEqual(
    call(() =>
      versionBody({
        ...VD,
        temperature: "2",
        maxTokens: "65536",
        schemaRetries: "0",
        notes: "n".repeat(2000),
      }),
    ),
    {
      ok: true,
      body: {
        modelAlias: "haiku-fast",
        params: { temperature: 2, max_tokens: 65536 },
        schemaRetries: 0,
        notes: "n".repeat(2000),
      },
    },
    "P3 the edge values are accepted",
  );
});

test("C-bea7b368 P4 every bad version draft names its field and message", () => {
  const TEMPERATURE = "Enter a number from 0 to 2, with at most 3 decimals.";
  const MAX_TOKENS = "Enter a whole number from 1 to 65536.";
  const SCHEMA_RETRIES = "Enter a whole number from 0 to 5.";
  const NOTES = "Enter notes of at most 2000 characters, with no NUL.";
  const MODEL_ALIAS = "Choose a model alias.";
  const BAD: readonly (readonly [string, VersionDraft, string, string])[] = [
    ["P4 temperature 3", { ...VD, temperature: "3" }, "temperature", TEMPERATURE],
    ["P4 temperature -1", { ...VD, temperature: "-1" }, "temperature", TEMPERATURE],
    ["P4 temperature four decimals", { ...VD, temperature: "0.1234" }, "temperature", TEMPERATURE],
    ["P4 temperature not a number", { ...VD, temperature: "abc" }, "temperature", TEMPERATURE],
    ["P4 max tokens 0", { ...VD, maxTokens: "0" }, "maxTokens", MAX_TOKENS],
    ["P4 max tokens too big", { ...VD, maxTokens: "65537" }, "maxTokens", MAX_TOKENS],
    ["P4 max tokens fractional", { ...VD, maxTokens: "1.5" }, "maxTokens", MAX_TOKENS],
    ["P4 schema retries 6", { ...VD, schemaRetries: "6" }, "schemaRetries", SCHEMA_RETRIES],
    ["P4 schema retries -1", { ...VD, schemaRetries: "-1" }, "schemaRetries", SCHEMA_RETRIES],
    ["P4 notes too long", { ...VD, notes: "n".repeat(2001) }, "notes", NOTES],
    ["P4 notes with a NUL", { ...VD, notes: "a\u0000b" }, "notes", NOTES],
    ["P4 empty model alias", { ...VD, modelAlias: "" }, "modelAlias", MODEL_ALIAS],
    ["P4 bad model alias", { ...VD, modelAlias: "Bad" }, "modelAlias", MODEL_ALIAS],
  ];
  for (const [label, draft, field, message] of BAD) {
    assert.deepEqual(call(() => versionBody(draft)), { ok: false, field, message }, label);
  }
});

test("C-bea7b368 P5 a new profile name is checked against the list", () => {
  assert.deepEqual(
    call(() => newProfileCheck(" brand-new ", [PS1, PS2])),
    { ok: true, name: "brand-new" },
    "P5 a fresh name is trimmed and accepted",
  );
  assert.deepEqual(
    call(() => newProfileCheck("default", [PS1, PS2])),
    { ok: false, message: "A profile with that name exists. Open it to save a version." },
    "P5 a name the list holds is refused",
  );

  const BAD_NAME =
    "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
  assert.deepEqual(
    call(() => newProfileCheck("Bad Name", [])),
    { ok: false, message: BAD_NAME },
    "P5 a malformed name is refused",
  );
  assert.deepEqual(
    call(() => newProfileCheck("", [])),
    { ok: false, message: BAD_NAME },
    "P5 the empty name is refused",
  );

  assert.equal(call(() => profileNameOk("a".repeat(64))), true, "P5 a 64-character name is valid");
  assert.equal(call(() => profileNameOk("a".repeat(65))), false, "P5 a 65-character name is not");
  assert.equal(call(() => aliasNameOk("a".repeat(32))), true, "P5 a 32-character alias is valid");
  assert.equal(call(() => aliasNameOk("a".repeat(33))), false, "P5 a 33-character alias is not");
});

test("C-bea7b368 P6 an alias move body trims the alias and checks the version", () => {
  assert.deepEqual(
    call(() => aliasMoveBody({ alias: " production ", version: " 1 " })),
    { ok: true, alias: "production", body: { version: 1 } },
    "P6 a trimmed alias and version become the body",
  );

  const ALIAS_MESSAGE =
    "Use 1 to 32 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
  const VERSION_MESSAGE = "Choose a version number of 1 or more.";
  assert.deepEqual(
    call(() => aliasMoveBody({ alias: "Prod", version: "1" })),
    { ok: false, field: "alias", message: ALIAS_MESSAGE },
    "P6 a bad alias is named first",
  );
  for (const version of ["0", "x", "2147483648", ""]) {
    assert.deepEqual(
      call(() => aliasMoveBody({ alias: "a", version })),
      { ok: false, field: "version", message: VERSION_MESSAGE },
      `P6 refuses version ${JSON.stringify(version)}`,
    );
  }
  assert.deepEqual(
    call(() => aliasMoveBody({ alias: "a".repeat(33), version: "1" })),
    { ok: false, field: "alias", message: ALIAS_MESSAGE },
    "P6 a 33-character alias is refused",
  );
});

test("C-bea7b368 P7 the move text and the confirmation notes follow the result", () => {
  assert.equal(
    call(() => profileMoveText(MR)),
    "Moved default@production from version 1 to 2.",
    "P7 a move words both versions",
  );
  assert.equal(
    call(() => profileMoveText({ ...MR, from: null, to: 1, affectedFlows: [] })),
    "Bound default@production to version 1 (first binding). It takes effect at once.",
    "P7 a first binding takes effect at once",
  );
  assert.equal(
    call(() => profileMoveText({ ...MR, from: 2 })),
    "default@production is already at version 2.",
    "P7 a move to the current version says so",
  );

  assert.deepEqual(
    call(() => confirmNotes(MR)),
    [
      {
        flowId: "rf-1-core",
        text: "This change needs the owner team to confirm it before rf-1-core uses it.",
      },
    ],
    "P7 only the flow that needs confirmation gets a note",
  );
  assert.deepEqual(
    call(() => confirmNotes({ ...MR, affectedFlows: [] })),
    [],
    "P7 a move with no flows has no note",
  );
});
