/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  confirmBody,
  confirmDialogText,
  confirmRows,
  parseConfirmation,
  type ConfirmationView,
} from "./confirmations.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

const CF: ConfirmationView = {
  kind: "profile",
  ref: "default@production",
  heldVersion: 1,
  headVersion: 2,
  flags: ["guards_consequential"],
  heldBy: "u_carol",
  heldAt: "2026-12-01T10:00:00.000000Z",
};
const CA: ConfirmationView = {
  ...CF,
  kind: "model_alias",
  ref: "haiku-fast",
  flags: ["widens_residency"],
};

test("C-f1d56654 C1 a confirmation is read and its body carries the head version", () => {
  assert.deepEqual(call(() => parseConfirmation(CF)), CF, "C1 the confirmation view");

  assert.deepEqual(
    call(() => confirmBody(CF)),
    { kind: "profile", ref: "default@production", to: 2 },
    "C1 a profile body carries the head version",
  );
  assert.deepEqual(
    call(() => confirmBody(CA)),
    { kind: "model_alias", ref: "haiku-fast", to: 2 },
    "C1 a model alias body carries the head version",
  );
});

test("C-f1d56654 C2 every malformed confirmation is refused", () => {
  assert.deepEqual(
    call(() => parseConfirmation(CF)),
    CF,
    "C2 a valid confirmation is still read",
  );

  const BAD: readonly (readonly [string, unknown])[] = [
    ["C2 kind alias", { ...CF, kind: "alias" }],
    ["C2 a profile ref without an alias", { ...CF, ref: "default" }],
    ["C2 a model alias ref with an at sign", { ...CA, ref: "a@b" }],
    ["C2 a held version of zero", { ...CF, heldVersion: 0 }],
    ["C2 a fractional head version", { ...CF, headVersion: 1.5 }],
    ["C2 flags that are not an array", { ...CF, flags: "x" }],
    ["C2 a flag with a space and a capital", { ...CF, flags: ["Bad Flag"] }],
    ["C2 a holder that is not a string", { ...CF, heldBy: 5 }],
  ];
  for (const [label, raw] of BAD) {
    assert.equal(call(() => parseConfirmation(raw)), null, label);
  }
});

test("C-f1d56654 C3 the confirmation rows word the change, versions, flags and holder", () => {
  assert.deepEqual(
    call(() => confirmRows([CA, CF, { ...CF, flags: [] }])),
    [
      {
        change: "Model alias haiku-fast",
        held: "Version 1",
        now: "Version 2",
        flags: "widens_residency",
        heldBy: "u_carol",
      },
      {
        change: "Profile default@production",
        held: "Version 1",
        now: "Version 2",
        flags: "guards_consequential",
        heldBy: "u_carol",
      },
      {
        change: "Profile default@production",
        held: "Version 1",
        now: "Version 2",
        flags: "no flags",
        heldBy: "u_carol",
      },
    ],
    "C3 the three rows",
  );
});

test("C-f1d56654 C4 the dialog text names both versions and keeps the kit limits", () => {
  assert.deepEqual(
    call(() => confirmDialogText("rf-1-core", CF)),
    {
      title: "Confirm default@production for rf-1-core",
      description:
        "rf-1-core keeps version 1 until you confirm. Confirming moves it to version 2. Flags: guards_consequential.",
      action: "Confirm version 2",
    },
    "C4 the dialog text of the plan",
  );

  const long: ConfirmationView = {
    ...CF,
    ref: `${"a".repeat(64)}@${"b".repeat(32)}`,
    flags: ["guards_consequential", "widens_residency", "adds_authority", "changes_cost"],
  };
  const text = call(() => confirmDialogText("a".repeat(64), long));
  assert.ok(text.title.length > 0 && text.title.length <= 120, "C4 the title fits 120");
  assert.ok(
    text.description.length > 0 && text.description.length <= 300,
    "C4 the description fits 300",
  );
  assert.ok(text.action.length > 0 && text.action.length <= 40, "C4 the action fits 40");
});
