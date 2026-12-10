/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  aliasRows,
  modelBody,
  moveBody,
  moveLines,
  moveText,
  parseModelAlias,
  parseMoveResult,
  versionDraft,
  type ModelAliasView,
  type ModelDraft,
  type MoveResultView,
} from "./models.ts";

assert.equal(typeof parseModelAlias, "function");
assert.equal(typeof modelBody, "function");
assert.equal(typeof moveBody, "function");
assert.equal(typeof parseMoveResult, "function");
assert.equal(typeof moveText, "function");
assert.equal(typeof moveLines, "function");
assert.equal(typeof aliasRows, "function");
assert.equal(typeof versionDraft, "function");

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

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

const DM: ModelDraft = {
  alias: "haiku-fast",
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "claude-haiku-2026-12-01",
  inputPrice: "1000000",
  outputPrice: "5000000",
  currency: "USD",
  retireOn: "",
};

test("C-f2e88092 A1 the view is read and the row is built", () => {
  assert.deepEqual(call(() => parseModelAlias(MA)), MA, "A1 the view has no extra member");

  const withFirstBinding = call(() =>
    parseModelAlias({ ...MA, retireOn: "2027-03-01", firstBinding: [] }),
  );
  assert.deepEqual(
    withFirstBinding,
    { ...MA, retireOn: "2027-03-01" },
    "A1 the retire date is read and firstBinding is ignored",
  );

  assert.deepEqual(
    call(() => aliasRows([MA])),
    [
      {
        alias: "haiku-fast",
        head: "1 of 5",
        provider: "claude",
        region: "us",
        model: "claude-haiku",
        snapshot: "claude-haiku-2026-12-01",
        price: "1000000 in, 5000000 out USD",
        retires: "none",
      },
    ],
    "A1 the row carries the alias, head, provider, region and price",
  );
});

test("C-f2e88092 A2 ten malformed aliases are refused", () => {
  const MALFORMED: readonly (readonly [string, unknown])[] = [
    ["A2 not an object", 5],
    ["A2 bad alias", { ...MA, alias: "Bad" }],
    ["A2 lower-case currency", { ...MA, price: { ...MA.price, currency: "usd" } }],
    ["A2 negative input rate", { ...MA, price: { ...MA.price, inputMicrosPerMtok: -1 } }],
    ["A2 fractional output rate", { ...MA, price: { ...MA.price, outputMicrosPerMtok: 1.5 } }],
    ["A2 impossible calendar date", { ...MA, retireOn: "2026-02-30" }],
    ["A2 zero versions", { ...MA, versions: 0 }],
    ["A2 upper-case region", { ...MA, region: "US" }],
    ["A2 null price", { ...MA, price: null }],
    ["A2 string current version", { ...MA, currentVersion: "1" }],
  ];
  assert.equal(MALFORMED.length, 10, "A2 holds ten malformed values");
  for (const [label, raw] of MALFORMED) {
    assert.equal(call(() => parseModelAlias(raw)), null, label);
  }
});

test("C-f2e88092 A3 the body carries no region", () => {
  assert.deepEqual(
    call(() => modelBody(DM)),
    {
      ok: true,
      body: {
        alias: "haiku-fast",
        providerId: "claude",
        model: "claude-haiku",
        snapshot: "claude-haiku-2026-12-01",
        price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
      },
    },
    "A3 the alias body",
  );

  assert.deepEqual(
    call(() => modelBody({ ...DM, alias: null, retireOn: "2027-03-01" })),
    {
      ok: true,
      body: {
        providerId: "claude",
        model: "claude-haiku",
        snapshot: "claude-haiku-2026-12-01",
        price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
        retireOn: "2027-03-01",
      },
    },
    "A3 a draft with no alias and a retire date",
  );

  assert.deepEqual(
    call(() => modelBody({ ...DM, inputPrice: " 0 " })),
    {
      ok: true,
      body: {
        alias: "haiku-fast",
        providerId: "claude",
        model: "claude-haiku",
        snapshot: "claude-haiku-2026-12-01",
        price: { inputMicrosPerMtok: 0, outputMicrosPerMtok: 5000000, currency: "USD" },
      },
    },
    "A3 a trimmed rate of zero is sent as zero",
  );

  const withRegion = call(() => modelBody({ ...DM, region: "eu" } as ModelDraft));
  assert.ok(withRegion.ok, "A3 the region-bearing draft is valid");
  assert.deepEqual(
    Object.keys(withRegion.body as Record<string, unknown>),
    ["alias", "providerId", "model", "snapshot", "price"],
    "A3 a region member in the draft is not sent",
  );
});

test("C-f2e88092 A4 twelve bad drafts name their field", () => {
  const ALIAS_MESSAGE =
    "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter.";
  const PROVIDER_MESSAGE = "Choose a provider.";
  const MODEL_MESSAGE = "Enter the model name, 1 to 128 characters.";
  const SNAPSHOT_MESSAGE = "Enter the snapshot name, 1 to 128 characters.";
  const MMIC = "Enter a whole number of micro units, 0 or more.";
  const CURRENCY_MESSAGE = "Enter three capital letters, such as USD.";
  const RETIRE_MESSAGE = "Enter a date as YYYY-MM-DD.";
  const BAD: readonly (readonly [string, ModelDraft, string, string])[] = [
    ["A4 empty alias", { ...DM, alias: "" }, "alias", ALIAS_MESSAGE],
    ["A4 upper-case alias", { ...DM, alias: "Bad" }, "alias", ALIAS_MESSAGE],
    ["A4 empty provider", { ...DM, providerId: "" }, "providerId", PROVIDER_MESSAGE],
    ["A4 blank model", { ...DM, model: " " }, "model", MODEL_MESSAGE],
    ["A4 long snapshot", { ...DM, snapshot: "s".repeat(129) }, "snapshot", SNAPSHOT_MESSAGE],
    ["A4 fractional input price", { ...DM, inputPrice: "1.5" }, "inputPrice", MMIC],
    ["A4 negative input price", { ...DM, inputPrice: "-1" }, "inputPrice", MMIC],
    ["A4 leading-zero input price", { ...DM, inputPrice: "01" }, "inputPrice", MMIC],
    ["A4 empty output price", { ...DM, outputPrice: "" }, "outputPrice", MMIC],
    ["A4 lower-case currency", { ...DM, currency: "usd" }, "currency", CURRENCY_MESSAGE],
    ["A4 impossible date", { ...DM, retireOn: "2026-02-30" }, "retireOn", RETIRE_MESSAGE],
    ["A4 short date", { ...DM, retireOn: "2027-3-1" }, "retireOn", RETIRE_MESSAGE],
  ];
  assert.equal(BAD.length, 12, "A4 holds twelve bad drafts");
  for (const [label, draft, field, message] of BAD) {
    assert.deepEqual(call(() => modelBody(draft)), { ok: false, field, message }, label);
  }
});

test("C-f2e88092 A5 a move body accepts a version of one or more", () => {
  assert.deepEqual(call(() => moveBody(6)), { ok: true, body: { version: 6 } }, "A5 version 6");
  for (const version of [0, 1.5, Number.NaN, 2147483648]) {
    assert.deepEqual(
      call(() => moveBody(version)),
      { ok: false, message: "Choose a version number of 1 or more." },
      `A5 refuses ${String(version)}`,
    );
  }
});

const FLOW1 = {
  flowId: "rf-1-core",
  flags: ["widens_residency"],
  needsConfirmation: true,
  diffHash: "adh1_a",
};
const FLOW2 = {
  flowId: "triage-reads",
  flags: [],
  needsConfirmation: false,
  diffHash: "adh1_b",
};
const MR: MoveResultView = {
  name: "haiku-fast",
  alias: "haiku-fast",
  kind: "model_alias",
  from: 1,
  to: 2,
  authorityChange: true,
  guardsConsequential: false,
  affectedFlows: [FLOW1, FLOW2],
};
const FB: MoveResultView = {
  name: "fast",
  alias: "production",
  kind: "profile",
  from: null,
  to: 1,
  authorityChange: true,
  guardsConsequential: false,
  affectedFlows: [
    {
      flowId: "triage-named",
      flags: ["widens_residency"],
      needsConfirmation: false,
      diffHash: "adh1_c",
      firstBinding: true,
    },
  ],
};

test("C-f2e88092 A6 a move result is read and worded", () => {
  assert.deepEqual(call(() => parseMoveResult(MR)), MR, "A6 the move result is read unchanged");
  assert.equal(
    call(() => moveText(MR)),
    "Moved haiku-fast from version 1 to 2.",
    "A6 the move text names the alias and both versions",
  );
  assert.deepEqual(
    call(() => moveLines(MR)),
    ["rf-1-core: widens_residency, needs confirmation", "triage-reads: no flags"],
    "A6 each flow gets its line",
  );

  assert.deepEqual(call(() => parseMoveResult(FB)), FB, "A6 a first binding keeps from null");
  assert.equal(
    call(() => moveText(FB)),
    "Bound fast to version 1 (first binding).",
    "A6 the first binding is worded",
  );
  assert.deepEqual(
    call(() => moveLines(FB)),
    ["triage-named: widens_residency, first binding"],
    "A6 the first binding line is worded",
  );

  assert.equal(
    call(() => moveText({ ...MR, to: 1 })),
    "haiku-fast is already at version 1.",
    "A6 a move to the current version says so",
  );
  assert.deepEqual(
    call(() => moveLines({ ...MR, affectedFlows: [] })),
    ["No flow is affected."],
    "A6 a move with no flows says so",
  );
});

test("C-f2e88092 A6 eight malformed move results are refused", () => {
  const MALFORMED: readonly (readonly [string, unknown])[] = [
    ["A6 from zero", { ...MR, from: 0 }],
    ["A6 string from", { ...MR, from: "1" }],
    ["A6 unknown kind", { ...MR, kind: "x" }],
    ["A6 firstBinding false", { ...MR, affectedFlows: [{ ...FLOW1, firstBinding: false }] }],
    ["A6 string needsConfirmation", { ...MR, affectedFlows: [{ ...FLOW2, needsConfirmation: "yes" }] }],
    ["A6 bad flag", { ...MR, affectedFlows: [{ ...FLOW1, flags: ["Bad Flag"] }] }],
    ["A6 to zero", { ...MR, to: 0 }],
    ["A6 flows not an array", { ...MR, affectedFlows: "x" }],
  ];
  assert.equal(MALFORMED.length, 8, "A6 holds eight malformed results");
  for (const [label, raw] of MALFORMED) {
    assert.equal(call(() => parseMoveResult(raw)), null, label);
  }
});

test("C-f2e88092 A7 the version draft starts from the head version without a retire date", () => {
  const view = call(() => parseModelAlias(MA));
  assert.ok(view !== null, "A7 the alias is read");
  const EXPECTED: ModelDraft = {
    alias: null,
    providerId: "claude",
    model: "claude-haiku",
    snapshot: "claude-haiku-2026-12-01",
    inputPrice: "1000000",
    outputPrice: "5000000",
    currency: "USD",
    retireOn: "",
  };
  assert.deepEqual(call(() => versionDraft(view)), EXPECTED, "A7 the draft of the head version");

  const retiring = call(() => parseModelAlias({ ...MA, retireOn: "2027-03-01" }));
  assert.ok(retiring !== null, "A7 the retiring alias is read");
  assert.deepEqual(
    call(() => versionDraft(retiring)),
    EXPECTED,
    "A7 an old retire date is not carried over",
  );
});
