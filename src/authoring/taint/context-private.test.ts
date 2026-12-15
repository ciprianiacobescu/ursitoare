import assert from "node:assert/strict";
import { test } from "node:test";

import { loadTestCatalogue } from "../../../test/support/catalogue/loader.ts";
import type { Catalogue, Flow } from "../format/index.ts";
import { validateFlow } from "../validate/index.ts";
import { capabilityEvidence, flowCapabilities } from "./index.ts";

const URI = "resource://policies/ap-limits";

interface SourceDef {
  uri: string;
  tier: "approved";
  dataClass: "public" | "private";
}

type Mode = "private" | "public" | "undefined" | "none";

function withContext(mode: Mode): Catalogue {
  const base: Catalogue = loadTestCatalogue();
  if (mode === "none") return base;
  return {
    ...base,
    contextSource(uri: string): SourceDef | undefined {
      if (mode === "undefined" || uri !== URI) return undefined;
      return { uri, tier: "approved", dataClass: mode };
    },
  } as Catalogue;
}

function flowOf(node: Record<string, unknown>): Flow {
  return { nodes: { ex: node } } as unknown as Flow;
}

function extract(entry: unknown): Record<string, unknown> {
  return { kind: "llm.extract", context: [entry] };
}

const APPROVED = { source: URI, tier: "approved" };
const SITE = [{ at: "/nodes/ex/context/0", tool: URI }];

function check(flow: Flow, catalogue: Catalogue) {
  const ev = capabilityEvidence(flow, catalogue);
  const flags = flowCapabilities(flow, catalogue);
  return { ev, flags };
}

test("C-fef85bb8 P1 a private source is a reads_private site on each of the four kinds", () => {
  const nodes: Record<string, unknown>[] = [
    extract(APPROVED),
    { kind: "llm.generate", context: [APPROVED] },
    { kind: "llm.decide", context: [APPROVED] },
    { kind: "agent", tools: [], context: [APPROVED] },
  ];
  for (const node of nodes) {
    const { ev, flags } = check(flowOf(node), withContext("private"));
    assert.deepEqual(ev.reads_private, SITE, String(node.kind));
    assert.deepEqual(ev.reads_untrusted, []);
    assert.deepEqual(ev.unknown, []);
    assert.deepEqual(flags, { reads_untrusted: false, reads_private: true, has_send_or_pay: false });
  }
});

test("C-fef85bb8 P2 a public source and a catalogue without the member add nothing", () => {
  const priv = check(flowOf(extract(APPROVED)), withContext("private"));
  assert.equal(priv.ev.reads_private.length, 1);
  for (const mode of ["public", "none"] as const) {
    const { ev, flags } = check(flowOf(extract(APPROVED)), withContext(mode));
    assert.deepEqual(ev.reads_private, [], mode);
    assert.deepEqual(ev.reads_untrusted, []);
    assert.deepEqual(ev.unknown, []);
    assert.deepEqual(flags, { reads_untrusted: false, reads_private: false, has_send_or_pay: false });
  }
});

test("C-fef85bb8 P3 a lookup answering undefined fails closed like private", () => {
  const flow = flowOf(extract(APPROVED));
  const unknown = check(flow, withContext("undefined"));
  const priv = check(flow, withContext("private"));
  assert.deepEqual(unknown.ev.reads_private, SITE);
  assert.deepEqual(unknown, priv);
});

test("C-fef85bb8 P4 an unreviewed private source is both untrusted and private", () => {
  const { ev, flags } = check(
    flowOf(extract({ source: URI, tier: "unreviewed" })),
    withContext("private"),
  );
  assert.deepEqual(ev.reads_untrusted, SITE);
  assert.deepEqual(ev.reads_private, SITE);
  assert.deepEqual(flags, { reads_untrusted: true, reads_private: true, has_send_or_pay: false });
});

test("C-fef85bb8 P5 an entry that is not an object gives the empty-tool site in both lists", () => {
  const { ev } = check(flowOf(extract(5)), withContext("private"));
  const site = [{ at: "/nodes/ex/context/0", tool: "" }];
  assert.deepEqual(ev.reads_untrusted, site);
  assert.deepEqual(ev.reads_private, site);
});

function lethal(mode: "private" | "public") {
  const flow = {
    ursitoare: "0.1",
    flow: "fixture",
    version: "1.0.0",
    inputs: { type: "object", properties: {} },
    start: "fetch",
    nodes: {
      fetch: { kind: "block", uses: "http.get@1", with: { url: "https://example.com/a" }, next: "ex" },
      ex: {
        kind: "llm.extract",
        input: { text: "hello" },
        instructions: "Summarise.",
        output_schema: {
          type: "object",
          properties: { summary: { type: "string" } },
          required: ["summary"],
        },
        context: [APPROVED],
        next: "notify",
      },
      notify: {
        kind: "block",
        uses: "mail.send@1",
        with: { to: "a@example.com", subject: "s", body: "b" },
        next: "done",
      },
      done: { kind: "end", status: "completed" },
    },
  };
  return validateFlow(flow, withContext(mode));
}

test("C-cf602d4e P10 a private fact completes the lethal trifecta", () => {
  const result = lethal("private");
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
  assert.deepEqual(result.warnings, [
    {
      layer: "L3",
      code: "W_LETHAL_TRIFECTA",
      node: null,
      path: "/nodes",
      message:
        "flow reads untrusted content (http.get@1), reads private data (resource://policies/ap-limits) and can send or pay (mail.send@1)",
    },
  ]);
});

test("C-cf602d4e P11 a public fact leaves no warning", () => {
  const result = lethal("public");
  assert.equal(result.ok, true);
  assert.deepEqual(result.warnings, []);
  assert.equal(lethal("private").warnings.length, 1);
});
