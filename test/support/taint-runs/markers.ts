// The marker oracle (design.md decision 4): runs a flow with doubles that copy UNTRUSTED_MARKER into the
// free strings they answer, then checks that every stored place that holds it lies under a static label.

import type {
  BlockDef,
  Catalogue,
  Flow,
  JsonSchema,
  JsonValue,
  Taint,
} from "../../../src/authoring/index.ts";
import { analyzeTaint } from "../../../src/authoring/index.ts";
import { fixedClock, sequentialIds } from "../../../src/core/index.ts";
import { blocksCatalogue, executeRun, memoryWorkflowOps, NO_EFFECT_GATE, startRun } from "../../../src/interpreter/index.ts";
import type {
  InterpreterDeps,
  LlmCall,
  LlmOutcome,
  LlmPort,
  LoadedVersion,
  ToolInvoker,
} from "../../../src/interpreter/index.ts";
import { createMemoryRunStore } from "../../../src/runs/index.ts";
import type { TenantContext } from "../../../src/runs/index.ts";
import { createWorkerSandbox } from "../../../src/sandbox/index.ts";
import { loadTestCatalogue } from "../catalogue/loader.ts";
import { loadTestFlow } from "../catalogue/flows.ts";
import { UNTRUSTED_MARKER, fixtureFor } from "../fake-tools/fixtures.ts";

export interface MarkerReport {
  flow: string;
  node: string;
  path: string;
  staticTaint: readonly string[];
  problem: string | null;
}

interface Subject {
  flow: Flow;
  catalogue: Catalogue;
  input: JsonValue;
}

const T_A: TenantContext = { tenantId: "tenant_a", reviewProfile: "solo" };
const ALICE = { userId: "u_alice", kind: "human" } as const;
const HASH = `sha256:${"c".repeat(64)}`;
const LEAKY_REF = "ledger.read@1";

function marker(): string {
  return UNTRUSTED_MARKER;
}

function subject(name: string): Subject {
  switch (name) {
    case "rf-1-core":
      return {
        flow: loadTestFlow("rf-1-core"),
        catalogue: loadTestCatalogue(),
        input: { invoice_id: "INV-1005" },
      };
    case "marker-generate":
      return {
        flow: {
          ursitoare: "0.1",
          flow: "marker-generate",
          version: "1.0.0",
          inputs: {
            type: "object",
            properties: { topic: { type: "string" } },
            required: ["topic"],
          },
          start: "gen",
          nodes: {
            gen: {
              kind: "llm.generate",
              input: { topic: "${{ inputs.topic }}" },
              instructions: "Write a note.",
              output_schema: {
                type: "object",
                properties: { note: { type: "string" } },
                required: ["note"],
              },
              next: "done",
            },
            done: { kind: "end", status: "completed" },
          },
        } as unknown as Flow,
        catalogue: blocksCatalogue({}),
        input: { topic: "tea" },
      };
    case "marker-leaky":
      return {
        flow: {
          ursitoare: "0.1",
          flow: "marker-leaky",
          version: "1.0.0",
          inputs: { type: "object", properties: {}, required: [] },
          start: "read",
          nodes: {
            read: { kind: "block", uses: LEAKY_REF, with: {}, next: "done" },
            done: { kind: "end", status: "completed" },
          },
        } as unknown as Flow,
        catalogue: blocksCatalogue({
          [LEAKY_REF]: {
            effect: "read",
            input: { type: "object", properties: {}, required: [] },
            output: {
              type: "object",
              properties: { memo: { type: "string" } },
              required: ["memo"],
            },
          },
        }),
        input: {},
      };
    default:
      throw new Error(`unknown marker flow: ${name}`);
  }
}

function isRecord(value: unknown): value is Record<string, JsonValue> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// An answer built from a schema: free strings come from `free`, the rest is the smallest valid value.
function answerFor(schema: unknown, free: (key: string) => string, key: string): JsonValue {
  if (!isRecord(schema)) return null;
  const choices = schema["enum"];
  if (Array.isArray(choices) && choices.length > 0) return choices[0] as JsonValue;
  if (Object.hasOwn(schema, "const")) return schema["const"] as JsonValue;
  switch (schema["type"]) {
    case "string":
      return free(key);
    case "number":
    case "integer":
      return 1;
    case "boolean":
      return true;
    case "array":
      return [answerFor(schema["items"], free, key)];
    case "object": {
      const props = schema["properties"];
      const out: Record<string, JsonValue> = {};
      if (isRecord(props)) {
        for (const [name, sub] of Object.entries(props)) {
          out[name] = answerFor(sub, free, key === "" ? name : key);
        }
      }
      return out;
    }
    default:
      return null;
  }
}

function defaultLlm(): LlmPort {
  const texts = new Map<string, string>();
  let count = 0;
  return {
    async call(call: LlmCall): Promise<LlmOutcome> {
      count += 1;
      const responseRef = `resp:${count}`;
      texts.set(responseRef, JSON.stringify(answerFor(call.jsonSchema, marker, "")));
      return {
        responseRef,
        usage: null,
        snapshotReported: null,
        costMicros: null,
        currency: null,
        callId: `call:${count}`,
        decisionId: null,
        reused: false,
      };
    },
    async text(_tenant, outcome: LlmOutcome): Promise<string> {
      const text = texts.get(outcome.responseRef);
      if (text === undefined) throw new Error("unknown response");
      return text;
    },
  };
}

function untrustedProperty(def: BlockDef, name: string): boolean {
  return (def.untrusted_fields ?? []).some((entry) => entry.split(".")[0] === name);
}

function toolInvoker(catalogue: Catalogue): ToolInvoker {
  return {
    async invoke(call) {
      if (call.tool === "invoices.get@1") {
        const fixture = fixtureFor(call.tool, call.args as Record<string, unknown>, "k");
        if (!("output" in fixture)) throw new Error("the fake invoice is unknown");
        return { output: fixture.output as JsonValue };
      }
      const def = catalogue.block(call.tool);
      if (def === undefined) throw new Error(`unknown block ${call.tool}`);
      const marked = def.untrusted_result === true || call.tool === LEAKY_REF;
      const output = answerFor(
        def.output as JsonSchema,
        (key) => (marked || untrustedProperty(def, key) ? `note ${marker()}` : "clean"),
        "",
      );
      return { output };
    },
  };
}

function escapePointer(key: string): string {
  return key.replaceAll("~", "~0").replaceAll("/", "~1");
}

function markedPaths(value: unknown, prefix: string, out: string[]): void {
  if (typeof value === "string") {
    if (value.toLowerCase().includes(UNTRUSTED_MARKER.toLowerCase())) out.push(prefix);
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => markedPaths(item, `${prefix}/${index}`, out));
  } else if (isRecord(value)) {
    for (const [key, item] of Object.entries(value)) {
      markedPaths(item, `${prefix}/${escapePointer(key)}`, out);
    }
  }
}

function problemOf(node: string, path: string, taint: readonly string[]): string | null {
  if (taint.includes("untrusted") || taint.includes("extracted")) return null;
  return `marker at ${node} ${path} but static taint is [${taint.join(",")}]`;
}

export async function markerRun(
  flowName: string,
  opts?: { llm?: LlmPort },
): Promise<MarkerReport[]> {
  const { flow, catalogue, input } = subject(flowName);
  const analysis = analyzeTaint(flow, catalogue);
  const port = opts?.llm ?? defaultLlm();
  const store = createMemoryRunStore();
  const pool = createWorkerSandbox({ size: 1 });
  try {
    const version: LoadedVersion = {
      flowId: flowName,
      hash: HASH,
      state: "validated",
      ownerTeam: "finance",
      flow: structuredClone(flow),
    };
    const deps: InterpreterDeps = {
      store,
      durable: null,
      loadVersion: async (_ctx, flowId, hash) =>
        flowId === version.flowId && hash === version.hash ? version : null,
      catalogueFor: async () => catalogue,
      invokerFor: async () => toolInvoker(catalogue),
      llmFor: async () => port,
      effects: NO_EFFECT_GATE,
      clock: fixedClock("2026-11-02T10:00:00Z"),
      ids: sequentialIds(0),
      sandbox: pool,
    };
    await startRun(deps, T_A, {
      flowId: flowName,
      hash: HASH,
      mode: "mock",
      input,
      mocks: null,
      principal: ALICE,
      actorChain: [ALICE.userId],
      runId: "r_1",
    });
    const run = await executeRun(memoryWorkflowOps("r_1"), deps, T_A, "r_1");
    if (run.state !== "completed") {
      throw new Error(`marker run of ${flowName} ended ${run.state}`);
    }
    const listed = await store.listSteps(T_A, "r_1", { limit: 200 });
    const rows = [...listed.steps].sort((a, b) => a.seq - b.seq);
    const reports: MarkerReport[] = [];
    for (const row of rows) {
      if (row.state !== "completed") continue;
      const statics = Object.hasOwn(analysis.nodes, row.nodeId)
        ? analysis.nodes[row.nodeId]
        : undefined;
      for (const [side, ref] of [
        ["input", row.inputRef],
        ["output", row.outputRef],
      ] as const) {
        if (ref === null) continue;
        const payload = await store.getPayload(T_A, ref);
        if (payload === null) continue;
        const paths: string[] = [];
        markedPaths(payload.data, `/${side}`, paths);
        for (const path of paths) {
          const first = path.split("/")[2];
          let taint: Taint = [];
          if (statics !== undefined) {
            taint =
              side === "output" && first !== undefined && Object.hasOwn(statics.fields, first)
                ? (statics.fields[first] as Taint)
                : statics[side];
          }
          reports.push({
            flow: flowName,
            node: row.nodeId,
            path,
            staticTaint: [...taint],
            problem: problemOf(row.nodeId, path, taint),
          });
        }
      }
    }
    return reports;
  } finally {
    await pool.close();
  }
}

export function markerProblems(reports: readonly MarkerReport[]): string[] {
  const out: string[] = [];
  for (const report of reports) {
    if (report.problem !== null) out.push(report.problem);
  }
  return out;
}
