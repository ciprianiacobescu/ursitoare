/// <reference types="node" />
import assert from "node:assert/strict";
import { test } from "node:test";

import { ApiRequestError } from "../api/client.ts";
import {
  mockNotes,
  mockRowsFromText,
  mockTextFromRows,
  mockableNodes,
  rowSyncStart,
  rowSyncStep,
  rowSyncView,
  seedMockText,
} from "./mock-rows.ts";
import type { MockNode } from "./mock-rows.ts";

assert.equal(typeof mockableNodes, "function");
assert.equal(typeof mockRowsFromText, "function");
assert.equal(typeof mockTextFromRows, "function");
assert.equal(typeof rowSyncStart, "function");
assert.equal(typeof rowSyncStep, "function");
assert.equal(typeof rowSyncView, "function");
assert.equal(typeof seedMockText, "function");
assert.equal(typeof mockNotes, "function");

const NOT_SET = Symbol("not set");

function call<T>(run: () => T): T {
  let value: T | typeof NOT_SET = NOT_SET;
  assert.doesNotThrow(() => {
    value = run();
  }, "the call must not throw");
  assert.ok(value !== NOT_SET, "the call returned a value");
  return value as T;
}

type MockableWithLlm = (canonical: unknown, opts?: { llm?: boolean }) => MockNode[];

const withLlm = mockableNodes as unknown as MockableWithLlm;

const RF1 = {
  flow: "rf-1-core",
  start: "fetch_invoice",
  version: "1.0.0",
  ursitoare: "0.1",
  inputs: {
    type: "object",
    required: ["invoice_id"],
    properties: { invoice_id: { type: "string" } },
  },
  nodes: {
    fetch_invoice: { kind: "block", uses: "invoices.get@1", next: "extract" },
    extract: {
      kind: "llm.extract",
      input: { text: "${{ nodes.fetch_invoice.output.raw_text }}" },
      instructions:
        "Extract the vendor name, the total amount, the currency and the due date from the invoice text.",
      output_schema: {
        type: "object",
        properties: {
          vendor_name: { type: "string" },
          amount: { type: "number" },
          currency: { type: "string" },
          due_date: { type: "string" },
        },
        required: ["vendor_name", "amount", "currency"],
      },
      next: "lookup_vendor",
    },
    lookup_vendor: { kind: "block", uses: "erp.lookup_vendor@1", next: "normalize" },
    normalize: { kind: "code", language: "js", next: "classify" },
    classify: {
      kind: "llm.decide",
      input: {
        vendor_status: "${{ nodes.lookup_vendor.output.status }}",
        amount: "${{ nodes.normalize.output.amount }}",
      },
      instructions: "Reject blocked vendors. Send large amounts for review. Auto-approve the rest.",
      outcomes: ["auto_approve", "needs_review", "reject"],
      cases: {
        auto_approve: "pay",
        needs_review: "notify_rejection",
        reject: "notify_rejection",
      },
    },
    pay: { kind: "block", uses: "erp.create_payment@1", next: "done" },
    notify_rejection: { kind: "block", uses: "mail.send@1", next: "rejected" },
    done: { kind: "end", status: "completed" },
    rejected: { kind: "end", status: "completed" },
  },
};

const D = {
  flow: "demo-pay",
  start: "lookup",
  version: "1.0.0",
  ursitoare: "0.1",
  inputs: {
    type: "object",
    required: ["vendor_name", "amount"],
    properties: { amount: { type: "number" }, vendor_name: { type: "string" } },
  },
  nodes: {
    pay: { kind: "block", next: "done", uses: "erp.create_payment@1" },
    done: { kind: "end", status: "completed" },
    route: {
      kind: "switch",
      on: "${{ nodes.lookup.output.status }}",
      cases: { active: "pay" },
      default: "blocked",
    },
    lookup: { kind: "block", next: "route", uses: "erp.lookup_vendor@1" },
    blocked: { kind: "end", status: "failed" },
  },
};

const ODD = {
  nodes: {
    b: { kind: "block", uses: "x@1" },
    a: { kind: "llm.extract", uses: "y@1" },
    c: { kind: "llm.decide", outcomes: ["p"] },
    d: { kind: "agent" },
    e: { kind: "llm.foo" },
    f: 5,
    g: { kind: "llm.generate" },
  },
};

const UNR = {
  start: "b",
  nodes: {
    a: { kind: "llm.generate", next: "end1" },
    b: { kind: "block", uses: "x@1", next: "c" },
    c: { kind: "llm.extract", next: "end1" },
    end1: { kind: "end", status: "completed" },
  },
};

const ids = (nodes: readonly MockNode[]): string[] => nodes.map((n) => n.nodeId);

test("C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks", () => {
  const plain = [
    { nodeId: "fetch_invoice", uses: "invoices.get@1" },
    { nodeId: "lookup_vendor", uses: "erp.lookup_vendor@1" },
    { nodeId: "notify_rejection", uses: "mail.send@1" },
    { nodeId: "pay", uses: "erp.create_payment@1" },
  ];

  assert.deepEqual(mockableNodes(RF1), plain);

  assert.deepEqual(withLlm(RF1, { llm: true }), [
    { nodeId: "fetch_invoice", uses: "invoices.get@1" },
    { nodeId: "extract", uses: "", kind: "llm.extract" },
    { nodeId: "lookup_vendor", uses: "erp.lookup_vendor@1" },
    { nodeId: "classify", uses: "", kind: "llm.decide" },
    { nodeId: "notify_rejection", uses: "mail.send@1" },
    { nodeId: "pay", uses: "erp.create_payment@1" },
  ]);

  assert.deepEqual(withLlm(RF1, {}), plain);
  assert.deepEqual(withLlm(RF1, { llm: false }), plain);
  assert.deepEqual(withLlm(RF1, undefined), plain);

  assert.deepEqual(withLlm(D, { llm: true }), [
    { nodeId: "lookup", uses: "erp.lookup_vendor@1" },
    { nodeId: "pay", uses: "erp.create_payment@1" },
  ]);

  assert.deepEqual(withLlm(null, { llm: true }), []);
  assert.deepEqual(withLlm({ nodes: [] }, { llm: true }), []);

  assert.deepEqual(withLlm(ODD, { llm: true }), [
    { nodeId: "a", uses: "", kind: "llm.extract" },
    { nodeId: "b", uses: "x@1" },
    { nodeId: "c", uses: "", kind: "llm.decide" },
    { nodeId: "g", uses: "", kind: "llm.generate" },
  ]);

  assert.deepEqual(ids(withLlm(UNR, { llm: true })), ["b", "c", "a"]);
  assert.deepEqual(ids(mockableNodes(UNR)), ["b"]);
});

test("C-9d92e3e9 LLM answers write and read the same text as block answers", () => {
  const nl = withLlm(RF1, { llm: true });
  const nb = mockableNodes(RF1);

  const emptyRows = (nodes: readonly MockNode[]): { nodeId: string; answers: string[] }[] =>
    nodes.map((n) => ({ nodeId: n.nodeId, answers: [] }));

  const extractAnswer = '{"vendor_name":"Acme","amount":120.5,"currency":"USD"}';
  const classifyAnswer = '{"outcome":"reject","rationale":"r"}';
  const y2Text = JSON.stringify(
    { extract: [{ output: { vendor_name: "Acme", amount: 120.5, currency: "USD" } }] },
    null,
    2,
  );
  const t3 = JSON.stringify(
    {
      extract: [{ output: { vendor_name: "Acme", amount: 120.5, currency: "USD" } }],
      classify: [{ output: { outcome: "reject", rationale: "r" } }],
    },
    null,
    2,
  );
  const kept = "Kept in step with the answers above.";
  const mismatch = "The JSON no longer matches the answer rows; it is used as written.";
  const notJson = "This is not valid JSON.";

  const y1 = rowSyncStart(nl, "{}");
  assert.equal(nl.length, 6);
  assert.equal(y1.text, "{}");
  assert.equal(y1.source, "json");
  assert.deepEqual(y1.rows, emptyRows(nl));
  assert.deepEqual(rowSyncView(nl, y1), {
    answerErrors: {},
    jsonError: null,
    hint: kept,
    formError: null,
    blocked: false,
  });

  const y2 = rowSyncStep(nl, y1, { type: "answer", nodeId: "extract", index: 0, value: extractAnswer });
  assert.equal(y2.text, y2Text);
  assert.equal(y2.source, "rows");
  assert.deepEqual(rowSyncView(nl, y2).answerErrors, {});
  assert.equal(rowSyncView(nl, y2).blocked, false);

  const y3 = rowSyncStep(nl, y2, { type: "answer", nodeId: "classify", index: 0, value: classifyAnswer });
  assert.equal(y3.text, t3);
  assert.equal(y3.source, "rows");
  assert.deepEqual(rowSyncView(nl, y3).answerErrors, {});
  assert.equal(rowSyncView(nl, y3).blocked, false);

  const y4 = rowSyncStep(nl, y3, { type: "add", nodeId: "extract" });
  assert.equal(y4.text, t3);
  assert.equal(y4.source, "rows");
  assert.deepEqual(y4.rows.find((row) => row.nodeId === "extract")?.answers, [extractAnswer, ""]);
  assert.deepEqual(rowSyncView(nl, y4).answerErrors, {});
  assert.equal(rowSyncView(nl, y4).blocked, false);

  const y5 = rowSyncStep(nl, y3, { type: "answer", nodeId: "classify", index: 0, value: "{" });
  assert.equal(y5.text, y2Text);
  assert.equal(y5.source, "rows");
  assert.deepEqual(rowSyncView(nl, y5).answerErrors, { "Output 1 for classify": notJson });
  assert.equal(rowSyncView(nl, y5).blocked, true);
  const attempted = rowSyncStep(nl, y5, { type: "attempt" });
  assert.equal(
    rowSyncView(nl, attempted).formError,
    "Fix the answers that are not valid JSON before you start.",
  );

  assert.equal(mockRowsFromText(t3, nb), null);
  const y6 = rowSyncStart(nb, t3);
  assert.equal(y6.text, t3);
  assert.equal(y6.source, "json");
  assert.deepEqual(y6.rows, emptyRows(nb));
  assert.deepEqual(rowSyncView(nb, y6), {
    answerErrors: {},
    jsonError: null,
    hint: mismatch,
    formError: null,
    blocked: false,
  });

  const errorText = '{"classify":[{"error":{"code":"E","message":"m"}}]}';
  const y7 = rowSyncStep(nl, y3, { type: "text", text: errorText });
  assert.equal(y7.text, errorText);
  assert.deepEqual(y7.rows, y3.rows);
  assert.equal(mockRowsFromText(errorText, nl), null);
  assert.deepEqual(rowSyncView(nl, y7).answerErrors, {});
  assert.equal(rowSyncView(nl, y7).blocked, false);
  assert.equal(rowSyncView(nl, y7).hint, mismatch);

  const rows = mockRowsFromText(t3, nl);
  assert.notEqual(rows, null);
  assert.deepEqual(mockTextFromRows(rows ?? []), { ok: true, text: t3 });
});

test("C-94b40ff0 A starting answer is seeded once into an untouched text", () => {
  const nl = withLlm(RF1, { llm: true });

  const s1 = JSON.stringify(
    {
      extract: [{ output: {} }],
      classify: [{ output: { outcome: "auto_approve", rationale: "ok" } }],
    },
    null,
    2,
  );

  assert.equal(call(() => seedMockText(RF1, "{}")), s1);

  const t3 = JSON.stringify(
    {
      extract: [{ output: { vendor_name: "Acme", amount: 120.5, currency: "USD" } }],
      classify: [{ output: { outcome: "reject", rationale: "r" } }],
    },
    null,
    2,
  );
  for (const t of ['{"pay":[]}', "{ }", "", t3]) {
    assert.equal(call(() => seedMockText(RF1, t)), t);
  }

  assert.equal(call(() => seedMockText(D, "{}")), "{}");
  assert.equal(call(() => seedMockText(null, "{}")), "{}");
  assert.equal(call(() => seedMockText({ nodes: [] }, "{}")), "{}");

  const dec = (outcomes: unknown): unknown => {
    const d: Record<string, unknown> = { kind: "llm.decide" };
    if (outcomes !== undefined) d["outcomes"] = outcomes;
    return { start: "g", nodes: { g: { kind: "llm.generate", next: "d" }, d } };
  };

  const decideCases: { outcomes: unknown; expected: string }[] = [
    { outcomes: undefined, expected: "" },
    { outcomes: [], expected: "" },
    { outcomes: [5, "b"], expected: "" },
    { outcomes: "yes", expected: "" },
    { outcomes: ["yes", "no"], expected: "yes" },
  ];
  for (const { outcomes, expected } of decideCases) {
    const parsed = JSON.parse(call(() => seedMockText(dec(outcomes), "{}"))) as Record<
      string,
      unknown
    >;
    assert.deepEqual(parsed, {
      g: [{ output: {} }],
      d: [{ output: { outcome: expected, rationale: "ok" } }],
    });
  }

  const s5 = rowSyncStart(nl, s1);
  assert.equal(s5.text, s1);
  assert.equal(s5.source, "json");
  assert.deepEqual(s5.rows, [
    { nodeId: "fetch_invoice", answers: [] },
    { nodeId: "extract", answers: ["{}"] },
    { nodeId: "lookup_vendor", answers: [] },
    {
      nodeId: "classify",
      answers: ['{\n  "outcome": "auto_approve",\n  "rationale": "ok"\n}'],
    },
    { nodeId: "notify_rejection", answers: [] },
    { nodeId: "pay", answers: [] },
  ]);
  assert.deepEqual(rowSyncView(nl, s5), {
    answerErrors: {},
    jsonError: null,
    hint: "Kept in step with the answers above.",
    formError: null,
    blocked: false,
  });
});

test("C-6d1d5895 A refusal of the engine is noted on the rows it names", () => {
  const refusal = (code: string, details: unknown): ApiRequestError =>
    new ApiRequestError(422, code, "m", { details });
  const notes = (error: unknown): Record<string, string> => call(() => mockNotes(error));
  const missing = "Add an answer for this node.";
  const noFit = "The answer does not fit the node's output";

  assert.deepEqual(notes(refusal("TEST_MOCK_MISSING", { nodes: ["classify", "extract"] })), {
    classify: missing,
    extract: missing,
  });

  assert.deepEqual(
    notes(
      refusal("TEST_MOCK_INVALID", {
        problems: [
          { nodeId: "classify", index: 0, reason: "schema", detail: "/outcome enum" },
          { nodeId: "classify", index: 1, reason: "shape", detail: "output is not JSON" },
          { nodeId: "extract", index: null, reason: "missing" },
        ],
      }),
    ),
    { classify: `${noFit} (schema /outcome enum).`, extract: missing },
  );

  const oddDetails: unknown[] = [
    undefined,
    null,
    {},
    { problems: "x" },
    { problems: [5, { nodeId: 5 }, { nodeId: "" }, { reason: "schema" }] },
    { nodes: "x" },
  ];
  for (const code of ["TEST_MOCK_MISSING", "TEST_MOCK_INVALID"]) {
    for (const details of oddDetails) {
      assert.deepEqual(notes(refusal(code, details)), {});
    }
  }

  assert.deepEqual(
    notes(
      refusal("TEST_MOCK_INVALID", {
        problems: [
          { nodeId: "p", reason: "", detail: "" },
          { nodeId: "q", reason: "schema" },
        ],
      }),
    ),
    { p: `${noFit}.`, q: `${noFit} (schema).` },
  );

  assert.deepEqual(notes(refusal("OPERATION_REFUSED", { nodes: ["x"] })), {});
  assert.deepEqual(notes(new Error("x")), {});
  assert.deepEqual(notes(null), {});

  const proto = notes(
    refusal("TEST_MOCK_INVALID", {
      problems: [{ nodeId: "__proto__", reason: "schema", detail: "/ required" }],
    }),
  );
  assert.deepEqual(Object.keys(proto), ["__proto__"]);
  assert.equal(Object.hasOwn(proto, "__proto__"), true);
  assert.equal(Object.getPrototypeOf(proto), Object.prototype);
  assert.equal(proto["__proto__"], `${noFit} (schema / required).`);
});
