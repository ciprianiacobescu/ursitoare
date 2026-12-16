import assert from "node:assert/strict";
import { test } from "node:test";

import type { Flow } from "../authoring/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { lintTargets } from "./lint.ts";

type Attempt<T> = T | { threw: string };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return call();
  } catch (error) {
    return { threw: error instanceof Error ? error.message : String(error) };
  }
}

const FLOW = {
  ursitoare: "0.1",
  flow: "lint-demo",
  version: "1.0.0",
  inputs: { type: "object" },
  start: "fetch",
  nodes: {
    fetch: { kind: "block", uses: "invoices.get@1", with: {}, next: "ex" },
    ex: {
      kind: "llm.extract",
      profile: "default@production",
      input: {},
      instructions: "Extract the amount.",
      output_schema: { type: "object" },
      next: "pay",
    },
    pay: { kind: "block", uses: "erp.create_payment@1", with: {}, next: "done" },
    done: { kind: "end", status: "completed" },
  },
} as unknown as Flow;

function flowOf(nodes: Record<string, unknown>): Flow {
  return { nodes } as unknown as Flow;
}

function blk(uses: unknown): Record<string, unknown> {
  return { kind: "block", uses, with: {} };
}

function llm(kind: string, extra: Record<string, unknown>): Record<string, unknown> {
  return { kind, input: {}, instructions: "x", ...extra };
}

test("C-a51a7792 Targets name the blocks and the model nodes in node-id order", () => {
  assert.equal(typeof lintTargets, "function");

  assert.deepEqual(
    attempt(() => lintTargets(FLOW)),
    {
      blocks: [
        { node: "fetch", uses: "invoices.get@1" },
        { node: "pay", uses: "erp.create_payment@1" },
      ],
      llms: [{ node: "ex", field: "profile" }],
    },
    "T1",
  );

  assert.deepEqual(
    attempt(() => lintTargets(loadTestFlow("rf-1-invoice-intake"))),
    {
      blocks: [
        { node: "fetch_invoice", uses: "invoices.get@1" },
        { node: "lookup_vendor", uses: "erp.lookup_vendor@1" },
        { node: "notify_rejection", uses: "mail.send@1" },
        { node: "pay", uses: "erp.create_payment@1" },
      ],
      llms: [
        { node: "classify", field: null },
        { node: "extract", field: null },
      ],
    },
    "T2",
  );

  assert.deepEqual(
    attempt(() =>
      lintTargets(
        flowOf({
          p1: llm("llm.extract", { profile: "a@b" }),
          p2: llm("llm.generate", { model_profile: "fast" }),
          p3: llm("llm.decide", { profile: "a@b", model_profile: "fast" }),
          p4: llm("llm.extract", { profile: 5, model_profile: "fast" }),
          p5: llm("llm.decide", { profile: 5 }),
          p6: llm("llm.generate", {}),
        }),
      ),
    ),
    {
      blocks: [],
      llms: [
        { node: "p1", field: "profile" },
        { node: "p2", field: "model_profile" },
        { node: "p3", field: "profile" },
        { node: "p4", field: "model_profile" },
        { node: "p5", field: null },
        { node: "p6", field: null },
      ],
    },
    "T3",
  );

  assert.deepEqual(
    attempt(() =>
      lintTargets(
        flowOf({
          u1: blk(5),
          u2: blk(null),
          u3: { kind: "block", with: {} },
          n1: null,
          n2: "x",
          n3: [],
          n4: 7,
          ok: blk("x@1"),
        }),
      ),
    ),
    { blocks: [{ node: "ok", uses: "x@1" }], llms: [] },
    "T4",
  );

  for (const doc of [
    null,
    5,
    "x",
    [],
    {},
    { nodes: null },
    { nodes: [] },
    { nodes: "x" },
    { nodes: 5 },
  ]) {
    assert.deepEqual(
      attempt(() => lintTargets(doc as unknown as Flow)),
      { blocks: [], llms: [] },
      `T5 ${JSON.stringify(doc)}`,
    );
  }

  assert.deepEqual(
    attempt(() =>
      lintTargets(
        flowOf({
          b: blk("x@1"),
          a: blk("x@1"),
          a1: blk("x@1"),
          B: blk("x@1"),
        }),
      ),
    ),
    {
      blocks: [
        { node: "B", uses: "x@1" },
        { node: "a", uses: "x@1" },
        { node: "a1", uses: "x@1" },
        { node: "b", uses: "x@1" },
      ],
      llms: [],
    },
    "T6",
  );
});
