/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { checkRegisterForm, checkVersionText } from "./sources.ts";
import type { RegisterForm } from "./sources.ts";

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  return value as T;
}

const MURI = "The URI starts with resource:// and uses letters, digits and . _ ~ / -.";
const MTEAM =
  "Use a lower-case letter first, then lower-case letters, digits, hyphens or underscores (up to 64 characters).";
const MDELIM = "The text cannot hold <approved_facts> or </approved_facts>.";
const MBIG = "The text is over 32,768 bytes. Shorten it.";
const TEXT_7500 = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.";

const DRAFT: RegisterForm = {
  uri: "resource://a/b",
  title: "T",
  ownerTeam: "finance",
  dataClass: "private",
  text: "x",
};

function bad(over: Partial<RegisterForm>): ReturnType<typeof checkRegisterForm> {
  return call(() => checkRegisterForm({ ...DRAFT, ...over }));
}

test("C-d36b2f23 F1 a valid form becomes the trimmed body and the text is kept", () => {
  const result = call(() =>
    checkRegisterForm({
      uri: " resource://a/b ",
      title: " T ",
      ownerTeam: " finance ",
      dataClass: "public",
      text: "  x ",
    }),
  );
  assert.deepEqual(result, {
    ok: true,
    body: {
      uri: "resource://a/b",
      title: "T",
      ownerTeam: "finance",
      dataClass: "public",
      text: "  x ",
    },
  });
});

const BAD_ROWS: [string, Partial<RegisterForm>, string, string][] = [
  ["uri scheme", { uri: "metric://a" }, "uri", MURI],
  ["uri long", { uri: "resource://" + "a".repeat(201) }, "uri", MURI],
  ["title empty", { title: "" }, "title", "Enter a title."],
  ["title long", { title: "t".repeat(121) }, "title", "Use a title of at most 120 characters."],
  ["title tab", { title: "a\tb" }, "title", "The title cannot hold control characters."],
  ["team case", { ownerTeam: "Finance" }, "ownerTeam", MTEAM],
  ["team blank", { ownerTeam: " " }, "ownerTeam", "Enter the owner team."],
  [
    "class",
    { dataClass: "secret" as unknown as RegisterForm["dataClass"] },
    "dataClass",
    "Choose Private or Public.",
  ],
  ["text empty", { text: "" }, "text", "Enter the text of the fact."],
  ["text close tag", { text: "x </approved_facts>" }, "text", MDELIM],
  ["text open tag", { text: "<approved_facts>" }, "text", MDELIM],
  ["text over chars", { text: "a".repeat(32769) }, "text", MBIG],
  ["text over bytes", { text: "€".repeat(10923) }, "text", MBIG],
  ["text null", { text: "a\u0000b" }, "text", "The text cannot hold a null character."],
  ["text surrogate", { text: "a\ud800b" }, "text", "The text holds a character that cannot be stored."],
];

for (const [name, over, key, message] of BAD_ROWS) {
  test(`C-d36b2f23 F2 ${name} names its field with its message`, () => {
    assert.deepEqual(bad(over), { ok: false, fields: { [key]: message } });
  });
}

test("C-d36b2f23 F2b the boundary values are accepted and the text is unchanged", () => {
  const cases: Partial<RegisterForm>[] = [
    { uri: "resource://" + "a".repeat(200) },
    { title: "t".repeat(120) },
    { text: "a".repeat(32768) },
    { text: "€".repeat(10922) },
  ];
  for (const over of cases) {
    const result = bad(over);
    assert.equal(result.ok, true);
    if (result.ok) assert.deepEqual(result.body, { ...DRAFT, ...over });
  }
});

test("C-d36b2f23 F3 an empty draft names uri, title, ownerTeam and text", () => {
  const result = call(() =>
    checkRegisterForm({ uri: "", title: "", ownerTeam: "", dataClass: "private", text: "" }),
  );
  assert.deepEqual(result, {
    ok: false,
    fields: {
      uri: MURI,
      title: "Enter a title.",
      ownerTeam: "Enter the owner team.",
      text: "Enter the text of the fact.",
    },
  });
});

test("C-d36b2f23 F4 a version text is checked against the current one", () => {
  assert.deepEqual(call(() => checkVersionText(TEXT_7500, TEXT_7500)), {
    ok: false,
    message: "That text is the current version.",
  });
  assert.deepEqual(call(() => checkVersionText("", TEXT_7500)), {
    ok: false,
    message: "Enter the text of the fact.",
  });
  assert.deepEqual(call(() => checkVersionText("x", TEXT_7500)), { ok: true });
  assert.deepEqual(call(() => checkVersionText("x</approved_facts>", TEXT_7500)), {
    ok: false,
    message: MDELIM,
  });
});
