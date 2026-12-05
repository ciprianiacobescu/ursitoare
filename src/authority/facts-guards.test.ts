import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import type { BlockDef, Catalogue, Flow } from "../authoring/index.ts";
import { emptyCatalogue, stableStringify } from "../authoring/index.ts";
import { loadTestFlow } from "../../test/support/catalogue/flows.ts";
import { authorityFactsOf } from "./facts.ts";
import type { AuthorityFacts, FactResolvers, LlmNodeView, Residency } from "./types.ts";

assert.equal(typeof authorityFactsOf, "function");

const EFFECTS: Record<string, BlockDef["effect"]> = {
  "docs.fetch@1": "read",
  "erp.lookup_vendor@1": "read",
  "invoices.get@1": "read",
  "erp.create_payment@1": "pay",
  "mail.send@1": "send",
  "erp.flag_vendor@1": "write",
};

const CAT: Catalogue = {
  ...emptyCatalogue,
  block(ref: string): BlockDef | undefined {
    const effect = EFFECTS[ref];
    if (effect === undefined) return undefined;
    return { effect, input: { type: "object" }, output: { type: "object" } };
  },
};

interface Calls {
  egress: string[];
  cred: string[];
  res: LlmNodeView[];
  beh: LlmNodeView[];
}

function rec(over: Partial<FactResolvers> = {}): { resolvers: FactResolvers; calls: Calls } {
  const calls: Calls = { egress: [], cred: [], res: [], beh: [] };
  const resolvers: FactResolvers = {
    egressHostsOf(ref: string): readonly string[] {
      calls.egress.push(ref);
      return over.egressHostsOf ? over.egressHostsOf(ref) : [];
    },
    credentialOf(ref: string): string | null {
      calls.cred.push(ref);
      return over.credentialOf ? over.credentialOf(ref) : null;
    },
    residencyOf(node: LlmNodeView): Residency | null {
      calls.res.push(node);
      return over.residencyOf ? over.residencyOf(node) : null;
    },
    behaviourOf(node: LlmNodeView): string {
      calls.beh.push(node);
      return over.behaviourOf ? over.behaviourOf(node) : `beh:${node.nodeId}`;
    },
  };
  return { resolvers, calls };
}

function sha(payload: unknown): string {
  return createHash("sha256").update(stableStringify(payload), "utf8").digest("hex");
}

const RF1_DIGEST = "27280f6d82da0a8dd815afdeba5bf6b2443a61e66696bfececa493eef7bdc898";

test("C-f3ee2969 rf-1-core gives four tools, three effects, two consequential nodes, one guard and one pair", () => {
  const flow = loadTestFlow("rf-1-core");
  const hosts: Record<string, string[]> = {
    "invoices.get@1": ["invoices.acme.test"],
    "erp.lookup_vendor@1": ["erp.acme.test:8443"],
    "erp.create_payment@1": ["erp.acme.test:8443"],
    "mail.send@1": ["mail.acme.test"],
  };
  const creds: Record<string, string | null> = {
    "invoices.get@1": "cred-invoices",
    "erp.lookup_vendor@1": "cred-erp",
    "erp.create_payment@1": "cred-erp",
    "mail.send@1": null,
  };
  const { resolvers, calls } = rec({
    egressHostsOf: (ref) => hosts[ref] ?? [],
    credentialOf: (ref) => creds[ref] ?? null,
    residencyOf: () => ({ provider: "anthropic", region: "eu" }),
    behaviourOf: () => "b1",
  });
  let facts: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    facts = authorityFactsOf(flow, CAT, resolvers);
  });
  const tools = ["erp.create_payment@1", "erp.lookup_vendor@1", "invoices.get@1", "mail.send@1"];
  const classify = {
    instructions: "Reject blocked vendors. Send large amounts for review. Auto-approve the rest.",
    outcomes: ["auto_approve", "needs_review", "reject"],
    cases: { auto_approve: "pay", needs_review: "notify_rejection", reject: "notify_rejection" },
    input: [
      {
        field: "input",
        value: {
          vendor_status: "${{ nodes.lookup_vendor.output.status }}",
          amount: "${{ nodes.normalize.output.amount }}",
          is_large: "${{ nodes.normalize.output.is_large }}",
        },
      },
    ],
    profile: null,
    modelProfile: null,
    behaviour: "b1",
  };
  assert.equal(sha(classify), RF1_DIGEST);
  assert.deepEqual(facts, {
    tools,
    effects: ["pay", "read", "send"],
    consequentialNodes: ["notify_rejection", "pay"],
    egressHosts: ["erp.acme.test:8443", "invoices.acme.test", "mail.acme.test"],
    credentials: ["cred-erp", "cred-invoices"],
    skillsAndContext: [],
    residency: [{ provider: "anthropic", region: "eu" }],
    guards: [{ nodeId: "classify", digest: RF1_DIGEST }],
  });
  assert.deepEqual(calls.egress, tools);
  assert.deepEqual(calls.cred, tools);
  assert.deepEqual(calls.res, [
    { nodeId: "extract", kind: "llm.extract", profile: null, modelProfile: null },
    { nodeId: "classify", kind: "llm.decide", profile: null, modelProfile: null },
  ]);
  assert.deepEqual(calls.beh, [{ nodeId: "classify", kind: "llm.decide", profile: null, modelProfile: null }]);
});

type Node = Record<string, unknown>;

function guardFlow(aSend: Node = {}): Flow {
  return {
    ursitoare: "0.1",
    flow: "guard",
    version: "1.0.0",
    inputs: { type: "object" },
    start: "a_send",
    nodes: {
      a_send: {
        kind: "llm.decide",
        input: { amount: "${{ inputs.amount }}" },
        instructions: "Mail if urgent.",
        outcomes: ["x", "y"],
        cases: { x: "via_switch", y: "done" },
        ...aSend,
      },
      via_switch: { kind: "switch", on: "${{ inputs.kind }}", cases: { k: "mail" }, default: "done" },
      mail: { kind: "block", uses: "mail.send@1", with: {}, next: "done" },
      b_read: {
        kind: "llm.decide",
        input: {},
        instructions: "Peek.",
        outcomes: ["x", "y"],
        cases: { x: "peek", y: "done" },
      },
      peek: { kind: "block", uses: "erp.lookup_vendor@1", with: {}, next: "done" },
      c_hook: {
        kind: "llm.decide",
        input: {},
        instructions: "Route.",
        outcomes: ["x"],
        cases: { x: "peek2" },
        profile: "fast@production",
      },
      peek2: {
        kind: "block",
        uses: "erp.lookup_vendor@1",
        with: {},
        next: "done",
        post: [{ id: "detour", kind: "code", source: "return { action: 'continue' };", routes: ["pay"] }],
      },
      d_write: {
        kind: "llm.decide",
        input: {},
        instructions: "Flag.",
        outcomes: ["x"],
        cases: { x: "flag" },
      },
      flag: { kind: "block", uses: "erp.flag_vendor@1", with: {}, next: "done" },
      e_loop: {
        kind: "llm.decide",
        input: {},
        instructions: "Again.",
        outcomes: ["again", "out"],
        cases: { again: "e_loop", out: "done" },
      },
      pay: { kind: "block", uses: "erp.create_payment@1", with: {}, next: "done" },
      done: { kind: "end", status: "completed" },
    },
  } as unknown as Flow;
}

const A_SEND_DIGEST = "e8af15e92a4864e863764e103d20aef7a11667d48c9e85bce9399e85b29fb697";
const C_HOOK_DIGEST = "819c4420f3112b6e38860efdd57278df08c6312ab33e0d89536cc559556495bd";

function aSendDigest(aSend: Node, behaviour = "beh:a_send"): string | undefined {
  const { resolvers } = rec({ behaviourOf: (n) => (n.nodeId === "a_send" ? behaviour : `beh:${n.nodeId}`) });
  let facts: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    facts = authorityFactsOf(guardFlow(aSend), CAT, resolvers);
  });
  return facts?.guards.find((g) => g.nodeId === "a_send")?.digest;
}

test("C-fd5c4af3 a decide node that reaches a send or a pay is a guard and a read, a write or a loop is not", () => {
  const { resolvers, calls } = rec();
  let facts: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    facts = authorityFactsOf(guardFlow(), CAT, resolvers);
  });
  assert.equal(
    sha({
      instructions: "Mail if urgent.",
      outcomes: ["x", "y"],
      cases: { x: "via_switch", y: "done" },
      input: [{ field: "input", value: { amount: "${{ inputs.amount }}" } }],
      profile: null,
      modelProfile: null,
      behaviour: "beh:a_send",
    }),
    A_SEND_DIGEST,
  );
  assert.deepEqual(facts?.guards, [
    { nodeId: "a_send", digest: A_SEND_DIGEST },
    { nodeId: "c_hook", digest: C_HOOK_DIGEST },
  ]);
  assert.deepEqual(facts?.tools, [
    "erp.create_payment@1",
    "erp.flag_vendor@1",
    "erp.lookup_vendor@1",
    "mail.send@1",
  ]);
  assert.deepEqual(facts?.consequentialNodes, ["flag", "mail", "pay"]);
  assert.deepEqual(
    calls.res.map((v) => v.nodeId),
    ["a_send", "b_read", "c_hook", "d_write", "e_loop"],
  );
  assert.deepEqual(calls.beh, [
    { nodeId: "a_send", kind: "llm.decide", profile: null, modelProfile: null },
    { nodeId: "c_hook", kind: "llm.decide", profile: "fast@production", modelProfile: null },
  ]);
});

test("C-fd5c4af3 each field of the digest changes it and tags do not", () => {
  const base = aSendDigest({});
  assert.equal(base, A_SEND_DIGEST);
  const changed = [
    aSendDigest({ instructions: "Mail if very urgent." }),
    aSendDigest({ outcomes: ["y", "x"] }),
    aSendDigest({ cases: { x: "mail", y: "done" } }),
    aSendDigest({ input: { amount: "${{ inputs.amount }}", kind: "${{ inputs.kind }}" } }),
    aSendDigest({ profile: "fast@production" }),
    aSendDigest({ model_profile: "fast" }),
    aSendDigest({}, "beh:a_send:2"),
  ];
  for (const digest of changed) {
    assert.match(digest ?? "", /^[0-9a-f]{64}$/);
    assert.notEqual(digest, base);
  }
  assert.equal(new Set(changed).size, 7);
  assert.equal(aSendDigest({ tags: ["t"] }), base);
});
