import assert from "node:assert/strict";
import { test } from "node:test";

import type { ToolArgType } from "../pdp/index.ts";
import { narrowDecimalArgs, policyTokens, usesWholeArgs } from "./args.ts";

const TYPES: Readonly<Record<string, ToolArgType>> = {
  amount: "decimal",
  price: "decimal",
  limit: "Long",
  memo: "String",
};

function tokens(texts: readonly string[]): ReadonlySet<string> {
  let result: ReadonlySet<string> | undefined;
  assert.doesNotThrow(() => {
    result = policyTokens(texts);
  }, "policyTokens");
  assert.ok(result !== undefined, "policyTokens returned no result");
  return result;
}

function whole(texts: readonly string[]): boolean {
  let result: boolean | undefined;
  assert.doesNotThrow(() => {
    result = usesWholeArgs(texts);
  }, "usesWholeArgs");
  assert.ok(result !== undefined, "usesWholeArgs returned no result");
  return result;
}

function narrow(
  types: Readonly<Record<string, ToolArgType>>,
  named: ReadonlySet<string>,
  keepAll?: boolean,
): Readonly<Record<string, ToolArgType>> {
  let result: Readonly<Record<string, ToolArgType>> | undefined;
  assert.doesNotThrow(() => {
    result = narrowDecimalArgs(types, named, keepAll);
  }, "narrowDecimalArgs");
  assert.ok(result !== undefined, "narrowDecimalArgs returned no result");
  return result;
}

const PERMIT = 'permit (...) when { context.args has "amount" && context.args["amount"].greaterThan(decimal("1.0000")) }';

test("C-2266555d Tokens and narrowing", () => {
  assert.equal(typeof policyTokens, "function");
  assert.equal(typeof narrowDecimalArgs, "function");

  assert.deepEqual(
    tokens([PERMIT]),
    new Set(["0000", "1", "amount", "args", "context", "decimal", "greaterThan", "has", "permit", "when"]),
  );
  assert.deepEqual(tokens([]), new Set());
  assert.deepEqual(tokens([""]), new Set());
  assert.deepEqual(tokens(["a_b-c9 // price", "x\u0000y"]), new Set(["a_b", "c9", "price", "x", "y"]));

  const named = new Set(["amount"]);
  const first = narrow(TYPES, named);
  assert.deepEqual(first, { amount: "decimal", limit: "Long", memo: "String" });
  assert.deepEqual(Object.keys(first), ["amount", "limit", "memo"]);
  assert.notStrictEqual(first, TYPES);

  const kept = narrow(TYPES, named, true);
  assert.deepEqual(kept, { amount: "decimal", price: "decimal", limit: "Long", memo: "String" });
  assert.deepEqual(Object.keys(kept), ["amount", "price", "limit", "memo"]);
  assert.notStrictEqual(kept, TYPES);

  const none = narrow(TYPES, new Set());
  assert.deepEqual(none, { limit: "Long", memo: "String" });
  assert.deepEqual(Object.keys(none), ["limit", "memo"]);
  assert.notStrictEqual(none, TYPES);

  assert.deepEqual(TYPES, { amount: "decimal", price: "decimal", limit: "Long", memo: "String" });
  assert.deepEqual(Object.keys(TYPES), ["amount", "price", "limit", "memo"]);
});

interface WholeRow {
  readonly name: string;
  readonly texts: readonly string[];
  readonly answer: boolean;
}

const ROWS: readonly WholeRow[] = [
  { name: "W1", texts: ["context.args.amount"], answer: false },
  { name: "W2", texts: ['context.args["amount"]'], answer: false },
  { name: "W3", texts: ['context.args has "amount"'], answer: false },
  { name: "W4", texts: ["context . args . amount"], answer: false },
  { name: "W5", texts: ["[context.args].contains(context.args)"], answer: true },
  { name: "W6", texts: ["context.args == context.args"], answer: true },
  { name: "W7", texts: ['context["args"] == context["args"]'], answer: true },
  { name: "W8", texts: ['context["args"].memo'], answer: false },
  { name: "W9", texts: ["context == context"], answer: true },
  { name: "W10", texts: ['context.tool == Tool::"t" && context has args'], answer: false },
  { name: "W11", texts: ["context.argsx"], answer: false },
  { name: "W12", texts: ['context.args has "pr\\u{69}ce"'], answer: true },
  { name: "W13a", texts: [], answer: false },
  { name: "W13b", texts: [""], answer: false },
  { name: "W14", texts: ["context.args.amount", "context == context"], answer: true },
  { name: "W15", texts: ['@id("a") // the context\n'], answer: false },
  { name: "W16", texts: ["context.args"], answer: true },
  { name: "W17", texts: ['context[ "args" ] == {"amount": decimal("1.0000")}'], answer: true },
  { name: "W18", texts: ['context.// c\nargs == {"amount": decimal("1.0000")}'], answer: true },
  { name: "W19", texts: ['context.\u0085args == {"amount": decimal("1.0000")}'], answer: true },
  { name: "W20", texts: ["context.args // c\n.amount"], answer: true },
  {
    name: "W21",
    texts: [
      'permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)\nwhen { context.args has "model_alias" && context.args["model_alias"] == "long-context" };',
    ],
    answer: false,
  },
  {
    name: "W22",
    texts: [
      'permit (principal, action, resource)\n// the context decides\nwhen { context.args has "a" && context.args["a"] == "x" };',
    ],
    answer: false,
  },
  { name: "W23", texts: ['// say "hi\ncontext.args.x == "a"'], answer: false },
  { name: "W24", texts: ['when { context.args has "u" && context.args["u"] == "http://x" };'], answer: false },
  {
    name: "W25",
    texts: ['permit (principal, action, resource) when { context.args["a"] == "context }'],
    answer: true,
  },
];

test("C-3d0d917a Reads the names do not show", () => {
  assert.equal(typeof usesWholeArgs, "function");
  assert.equal(typeof narrowDecimalArgs, "function");

  const types: Readonly<Record<string, ToolArgType>> = { amount: "decimal", price: "decimal" };
  for (const row of ROWS) {
    const answer = whole(row.texts);
    assert.equal(answer, row.answer, row.name);
    if (answer) {
      assert.deepEqual(narrow(types, new Set(), true), { amount: "decimal", price: "decimal" }, `${row.name} keepAll`);
    }
    assert.deepEqual(
      narrow(types, new Set(), answer),
      answer ? { amount: "decimal", price: "decimal" } : {},
      `${row.name} narrowed`,
    );
  }
});
