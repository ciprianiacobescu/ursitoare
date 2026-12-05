import assert from "node:assert/strict";
import { test } from "node:test";

import type { BlockDef, Catalogue, Flow } from "../authoring/index.ts";
import { emptyCatalogue } from "../authoring/index.ts";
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

const EMPTYF: AuthorityFacts = {
  tools: [],
  effects: [],
  consequentialNodes: [],
  egressHosts: [],
  credentials: [],
  skillsAndContext: [],
  residency: [],
  guards: [],
};

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value)) deepFreeze(v);
  }
  return value;
}

const WALK = {
  ursitoare: "0.1",
  flow: "walk",
  version: "1.0.0",
  inputs: { type: "object" },
  start: "lookup",
  hooks: [
    {
      id: "audit",
      match: { nodes: ["lookup"] },
      post: { id: "rule-hook", kind: "block", uses: "mail.send@1", with: {} },
    },
  ],
  nodes: {
    lookup: {
      kind: "block",
      uses: "erp.lookup_vendor@1",
      with: {},
      pre: [
        { id: "h1", kind: "block", uses: "docs.fetch@1", with: {} },
        { id: "c1", kind: "code", source: "return { action: 'continue' };" },
      ],
      next: "gen",
    },
    gen: {
      kind: "llm.generate",
      input: {},
      instructions: "Summarise.",
      output_schema: { type: "object" },
      model_profile: "fast",
      skills: ["triage", "summarise"],
      context: [{ source: "kb.search" }, { source: "mail.inbox" }],
      next: "ag",
    },
    ag: {
      kind: "agent",
      input: {},
      goal: "Find it.",
      tools: ["docs.fetch@1", "erp.create_payment@1"],
      max_steps: 3,
      output_schema: { type: "object" },
      profile: "researcher@production",
      skills: ["triage"],
      pre: [{ id: "h2", kind: "block", uses: "http.post@1", with: {} }],
      next: "done",
    },
    done: { kind: "end", status: "completed" },
  },
} as unknown as Flow;

const WALK_TOOLS = ["docs.fetch@1", "erp.create_payment@1", "erp.lookup_vendor@1", "mail.send@1"];

test("C-947a797e hooks, agent tools, skills and context are walked and an agent takes no hooks", () => {
  deepFreeze(WALK);
  const { resolvers, calls } = rec({
    credentialOf: () => "",
    residencyOf: (n) =>
      n.nodeId === "gen" ? { provider: "openai", region: "us" } : { provider: "anthropic", region: "eu" },
  });
  let facts: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    facts = authorityFactsOf(WALK, CAT, resolvers);
  });
  assert.deepEqual(facts, {
    tools: WALK_TOOLS,
    effects: ["pay", "read", "send"],
    consequentialNodes: [],
    egressHosts: [],
    credentials: [],
    skillsAndContext: ["context:kb.search", "context:mail.inbox", "skill:summarise", "skill:triage"],
    residency: [
      { provider: "anthropic", region: "eu" },
      { provider: "openai", region: "us" },
    ],
    guards: [],
  });
  assert.deepEqual(calls.egress, WALK_TOOLS);
  assert.deepEqual(calls.cred, WALK_TOOLS);
  assert.deepEqual(calls.res, [
    { nodeId: "gen", kind: "llm.generate", profile: null, modelProfile: "fast" },
    { nodeId: "ag", kind: "agent", profile: "researcher@production", modelProfile: null },
  ]);
  assert.deepEqual(calls.beh, []);
});

test("C-447c7d7e empty and malformed flows give empty facts and no resolver call", () => {
  const flows = [{ nodes: {} }, {}, { nodes: "x" }] as unknown as Flow[];
  for (const flow of flows) {
    const { resolvers, calls } = rec();
    let facts: AuthorityFacts | undefined;
    assert.doesNotThrow(() => {
      facts = authorityFactsOf(flow, CAT, resolvers);
    });
    assert.deepEqual(facts, EMPTYF);
    assert.deepEqual(calls, { egress: [], cred: [], res: [], beh: [] });
  }
  // a real answer too, so the empty answers are not a stub's zero value
  const { resolvers } = rec();
  let walked: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    walked = authorityFactsOf(WALK, CAT, resolvers);
  });
  assert.deepEqual(walked?.tools, WALK_TOOLS);
});

test("C-447c7d7e an unknown tool and malformed fields are tolerated", () => {
  const flow = JSON.parse(
    '{"start":"a","nodes":{"s":"text","n":null,"l":[],"b":{"kind":"block","uses":7},"ag":{"kind":"agent","tools":["docs.fetch@1",7,null],"skills":"triage","context":[null,{"source":3},{"source":"kb.search"}]},"__proto__":{"kind":"block","uses":"erp.create_payment@1","with":{}},"g":{"kind":"block","uses":"ghost.tool@9","with":{}}}}',
  ) as Flow;
  const { resolvers, calls } = rec();
  let facts: AuthorityFacts | undefined;
  assert.doesNotThrow(() => {
    facts = authorityFactsOf(flow, CAT, resolvers);
  });
  assert.deepEqual(facts, {
    tools: ["docs.fetch@1", "erp.create_payment@1", "ghost.tool@9"],
    effects: ["pay", "read"],
    consequentialNodes: ["__proto__"],
    egressHosts: [],
    credentials: [],
    skillsAndContext: ["context:kb.search"],
    residency: [],
    guards: [],
  });
  const tools = ["docs.fetch@1", "erp.create_payment@1", "ghost.tool@9"];
  assert.deepEqual(calls.egress, tools);
  assert.deepEqual(calls.cred, tools);
  assert.deepEqual(calls.res, [{ nodeId: "ag", kind: "agent", profile: null, modelProfile: null }]);
  assert.deepEqual(calls.beh, []);
});

test("C-447c7d7e a throwing resolver or catalogue reaches the caller as the same error", () => {
  const boom = new Error("boom");
  const { resolvers } = rec({
    egressHostsOf: () => {
      throw boom;
    },
  });
  assert.throws(
    () => authorityFactsOf(WALK, CAT, resolvers),
    (e: unknown) => e === boom,
  );
  const cat = new Error("cat");
  const badCat: Catalogue = {
    ...emptyCatalogue,
    block(): BlockDef | undefined {
      throw cat;
    },
  };
  assert.throws(
    () => authorityFactsOf(WALK, badCat, rec().resolvers),
    (e: unknown) => e === cat,
  );
});
