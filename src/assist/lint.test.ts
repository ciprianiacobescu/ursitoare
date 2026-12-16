import assert from "node:assert/strict";
import { test } from "node:test";

import type { Flow } from "../authoring/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import type { LintFinding, LintGrant, LintInput } from "./lint.ts";
import { lintFlow } from "./lint.ts";

type Attempt<T> = T | { threw: string };

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return call();
  } catch (error) {
    return { threw: error instanceof Error ? error.message : String(error) };
  }
}

const FLOW_DOC = {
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
};

const FLOW = FLOW_DOC as unknown as Flow;

function flowOf(nodes: Record<string, unknown>): Flow {
  return { nodes } as unknown as Flow;
}

function blk(uses: unknown): Record<string, unknown> {
  return { kind: "block", uses, with: {} };
}

function llm(kind: string, extra: Record<string, unknown>): Record<string, unknown> {
  return { kind, input: {}, instructions: "x", ...extra };
}

function withEx(patch: Record<string, unknown>, drop: readonly string[] = []): Flow {
  const nodes: Record<string, unknown> = { ...FLOW_DOC.nodes };
  const ex: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(nodes.ex as Record<string, unknown>)) {
    if (!drop.includes(key)) ex[key] = value;
  }
  Object.assign(ex, patch);
  nodes.ex = ex;
  return { ...FLOW_DOC, nodes } as unknown as Flow;
}

const G1: LintGrant = {
  id: "g1",
  subject: { kind: "role", role: "author" },
  tool: "invoices.get@1",
};

function gp(
  subject: LintGrant["subject"],
  tool = "erp.create_payment@1",
): LintGrant {
  return { id: "g2", subject, tool };
}

function grantWith(extra: Record<string, unknown>): LintGrant {
  return {
    id: "g3",
    subject: { kind: "role", role: "author" },
    tool: "erp.create_payment@1",
    ...extra,
  } as LintGrant;
}

const INPUT: LintInput = {
  userId: "u1",
  roles: ["author"],
  grants: [G1],
  aliases: new Map<string, string | null>([["ex", "haiku-fast"]]),
  invokable: new Set<string>(["haiku-fast"]),
};

const ALL: readonly LintGrant[] = [G1, gp({ kind: "role", role: "author" })];
const NONE: LintInput = {
  ...INPUT,
  grants: ALL,
  invokable: new Set<string>(),
};

function ng(node: string, uses: string): LintFinding {
  return {
    code: "LINT_NO_GRANT",
    node,
    path: `/nodes/${node}/uses`,
    message: `block "${uses}" has no grant for your roles or your user; ask an administrator for a grant`,
  };
}

function dn(node: string, path: string, alias: string): LintFinding {
  return {
    code: "LINT_LLM_DENIED",
    node,
    path,
    message: `model alias "${alias}" is not granted to you; the node could not call a model`,
  };
}

const FETCH = ng("fetch", "invoices.get@1");
const PAY = ng("pay", "erp.create_payment@1");
const EX = dn("ex", "/nodes/ex/profile", "haiku-fast");

test("C-c97e4c52 A block no grant covers is one finding", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(attempt(() => lintFlow(FLOW, INPUT)), [PAY], "G1");
  assert.deepEqual(
    attempt(() => lintFlow(FLOW, { ...INPUT, grants: [] })),
    [FETCH, PAY],
    "G2",
  );
  assert.deepEqual(
    attempt(() => lintFlow(FLOW, { ...INPUT, roles: [] })),
    [FETCH, PAY],
    "G3",
  );
});

test("C-162d078b A grant by role or by user counts and another subject's does not", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [G1, gp({ kind: "user", userId: "u1" })],
      }),
    ),
    [],
    "G4",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [G1, gp({ kind: "role", role: "approver" })],
      }),
    ),
    [PAY],
    "G5",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [G1, gp({ kind: "user", userId: "u2" })],
      }),
    ),
    [PAY],
    "G6",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [
          G1,
          gp({ kind: "role", role: "author" }, "erp.create_payment@2"),
        ],
      }),
    ),
    [PAY],
    "G7",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        roles: ["approver", "author"],
        grants: [G1, gp({ kind: "role", role: "approver" })],
      }),
    ),
    [],
    "G8",
  );
});

test("C-449f3186 A grant's scope and arguments are not read", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [
          G1,
          grantWith({
            scope: { kind: "node", flowId: "other-flow", nodeId: "n9" },
            args: [{ arg: "amount", op: "lte", value: 100 }],
          }),
        ],
      }),
    ),
    [],
    "E1",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, {
        ...INPUT,
        grants: [G1, grantWith({ scope: { kind: "any_step" } })],
      }),
    ),
    [],
    "E2",
  );
});

test("C-a8269984 A model alias the human may not invoke is one finding at the profile field", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(attempt(() => lintFlow(FLOW, NONE)), [EX], "D1");
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, { ...NONE, invokable: new Set<string>(["haiku-fast"]) }),
    ),
    [],
    "D2",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(FLOW, { ...NONE, invokable: new Set<string>(["opus-big"]) }),
    ),
    [EX],
    "D3",
  );
  assert.deepEqual(
    attempt(() => lintFlow(withEx({ model_profile: "fast" }, ["profile"]), NONE)),
    [dn("ex", "/nodes/ex/model_profile", "haiku-fast")],
    "D4",
  );
  assert.deepEqual(
    attempt(() => lintFlow(withEx({ model_profile: "fast" }), NONE)),
    [EX],
    "D5",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(withEx({ profile: 5, model_profile: "fast" }), NONE),
    ),
    [dn("ex", "/nodes/ex/model_profile", "haiku-fast")],
    "D6",
  );
  assert.deepEqual(
    attempt(() => lintFlow(withEx({ profile: 5 }), NONE)),
    [dn("ex", "/nodes/ex", "haiku-fast")],
    "D7",
  );
  assert.deepEqual(
    attempt(() => lintFlow(withEx({}, ["profile"]), NONE)),
    [dn("ex", "/nodes/ex", "haiku-fast")],
    "D8",
  );
  for (const [label, aliases] of [
    ["D9a", new Map<string, string | null>([["ex", null]])],
    ["D9b", new Map<string, string | null>()],
    ["D9c", new Map<string, string | null>([["fetch", "haiku-fast"]])],
  ] as const) {
    assert.deepEqual(
      attempt(() => lintFlow(FLOW, { ...NONE, aliases })),
      [],
      label,
    );
  }
  assert.deepEqual(
    attempt(() =>
      lintFlow(
        flowOf({
          e: llm("llm.extract", {}),
          g: llm("llm.generate", {}),
          d: llm("llm.decide", {}),
        }),
        {
          ...NONE,
          aliases: new Map<string, string | null>([
            ["e", "a1"],
            ["g", "a2"],
            ["d", "a1"],
          ]),
          invokable: new Set<string>(["a2"]),
        },
      ),
    ),
    [dn("d", "/nodes/d", "a1"), dn("e", "/nodes/e", "a1")],
    "D10",
  );
});

test("C-4a4bf6e5 Findings are ordered by path, once per node and code, with escaped paths", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(
    attempt(() =>
      lintFlow(loadTestFlow("rf-1-invoice-intake"), {
        userId: "u1",
        roles: [],
        grants: [],
        aliases: new Map<string, string | null>([
          ["classify", "haiku-fast"],
          ["extract", "haiku-fast"],
        ]),
        invokable: new Set<string>(),
      }),
    ),
    [
      dn("classify", "/nodes/classify", "haiku-fast"),
      dn("extract", "/nodes/extract", "haiku-fast"),
      ng("fetch_invoice", "invoices.get@1"),
      ng("lookup_vendor", "erp.lookup_vendor@1"),
      ng("notify_rejection", "mail.send@1"),
      ng("pay", "erp.create_payment@1"),
    ],
    "O1",
  );
  assert.deepEqual(
    attempt(() =>
      lintFlow(
        flowOf({
          b: blk("erp.create_payment@1"),
          a: blk("erp.create_payment@1"),
          "a/b~c": blk("x@1"),
        }),
        { ...INPUT, grants: [] },
      ),
    ),
    [
      ng("a", "erp.create_payment@1"),
      { ...ng("a/b~c", "x@1"), path: "/nodes/a~1b~0c/uses" },
      ng("b", "erp.create_payment@1"),
    ],
    "O2",
  );
});

test("C-0d6b2c8f Other node kinds are not linted", () => {
  assert.equal(typeof lintFlow, "function");

  assert.deepEqual(
    attempt(() =>
      lintFlow(
        flowOf({
          ag: { kind: "agent", tools: ["erp.create_payment@1"], profile: "a@b" },
          de: { kind: "delegate", flow: "x" },
          sf: { kind: "subflow", flow: "x" },
          ha: { kind: "human.approval" },
          c: { kind: "code", language: "js" },
        }),
        {
          ...NONE,
          grants: [],
          aliases: new Map<string, string | null>([["ag", "x"]]),
        },
      ),
    ),
    [],
    "K1",
  );
});
