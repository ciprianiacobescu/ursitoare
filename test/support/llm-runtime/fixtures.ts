import type { Flow, FlowNode, JsonSchema, JsonValue, NodeKind } from "../../../src/authoring/index.ts";
import { NO_EFFECT_GATE, memoryWorkflowOps, resolveValue } from "../../../src/interpreter/index.ts";
import type {
  EffectMode,
  LlmCall,
  LlmOutcome,
  LlmPin,
  LlmPort,
  NodeServices,
  StepContext,
} from "../../../src/interpreter/index.ts";

export const PIN: LlmPin = {
  ref: "default@production",
  profileName: "default",
  profileAlias: "production",
  profileVersion: 1,
  modelAlias: "haiku-fast",
  modelVersion: 1,
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  region: "eu",
  price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" },
  params: { temperature: 0, max_tokens: 256 },
  schemaRetries: 2,
  onJournalMismatch: "fail",
};

export const PINS: { v: 1; profiles: Record<string, LlmPin> } = {
  v: 1,
  profiles: { "default@production": PIN },
};

export const EX: FlowNode = {
  kind: "llm.extract",
  input: { text: "${{ inputs.text }}" },
  instructions: "Extract the vendor.",
  output_schema: {
    type: "object",
    properties: { vendor: { type: "string" } },
    required: ["vendor"],
  },
  next: "done",
};

export const GEN: FlowNode = {
  kind: "llm.generate",
  input: { topic: "${{ inputs.topic }}" },
  instructions: "Write a one-line summary.",
  output_schema: {
    type: "object",
    properties: { summary: { type: "string" } },
    required: ["summary"],
  },
  next: "done",
};

// `abstain_outcome` is a member of the decide node type that add-llm-node-runtimes adds (its L1 entries), so the literal is asserted.
export const DEC: FlowNode = {
  kind: "llm.decide",
  input: { status: "${{ inputs.status }}" },
  instructions: "Reject blocked vendors.",
  outcomes: ["approve", "reject"],
  cases: { approve: "pay", reject: "stop" },
  abstain_outcome: "reject",
} as FlowNode;

export const LOOKUP: FlowNode = {
  kind: "block",
  uses: "erp.lookup_vendor@1",
  with: { vendor_name: "${{ inputs.vendor }}" },
  next: "approval",
};

export const DECIDE_SCHEMA: JsonSchema = {
  type: "object",
  properties: { outcome: { enum: ["approve", "reject"] }, rationale: { type: "string" } },
  required: ["outcome", "rationale"],
  additionalProperties: false,
};

export const ONE_LLM: Flow = {
  ursitoare: "0.1",
  flow: "one-llm",
  version: "1.0.0",
  inputs: { type: "object", properties: { text: { type: "string" } }, required: ["text"] },
  start: "ex",
  nodes: {
    ex: EX,
    done: {
      kind: "end",
      status: "completed",
      output: { vendor: "${{ nodes.ex.output.vendor }}" },
    },
  },
};

export const AWAIT_APPROVAL: Flow = {
  ursitoare: "0.1",
  flow: "await-approval",
  version: "1.0.0",
  inputs: { type: "object", properties: { vendor: { type: "string" } }, required: ["vendor"] },
  start: "lookup",
  nodes: {
    lookup: LOOKUP,
    approval: {
      kind: "human.approval",
      assignee_role: "approver",
      summary: "Approve vendor ${{ inputs.vendor }}",
      timeout: "PT1H",
      cases: { approved: "done", rejected: "rejected", timeout: "rejected" },
    },
    done: { kind: "end", status: "completed" },
    rejected: { kind: "end", status: "completed" },
  },
};

export interface ScriptedAnswer {
  text: string;
  costMicros?: number | null;
  snapshotReported?: string | null;
  decisionId?: string | null;
}

export interface ScriptedPort extends LlmPort {
  calls: LlmCall[];
}

export function scriptedPort(answers: readonly ScriptedAnswer[]): ScriptedPort {
  const calls: LlmCall[] = [];
  const texts = new Map<string, string>();
  return {
    calls,
    async call(call: LlmCall): Promise<LlmOutcome> {
      const index = calls.length;
      calls.push(structuredClone(call));
      const answer = answers[index];
      if (answer === undefined) throw new Error("the scripted port has no answer left");
      const cost = answer.costMicros ?? null;
      const responseRef = `resp:${index + 1}`;
      texts.set(responseRef, answer.text);
      return {
        responseRef,
        usage: null,
        snapshotReported: answer.snapshotReported ?? null,
        costMicros: cost,
        currency: cost === null ? null : "USD",
        callId: `call:${index + 1}`,
        decisionId: answer.decisionId ?? null,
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

export function stepCtx(kind: NodeKind, mode: EffectMode, attempt = 1): StepContext {
  return {
    tenant: { tenantId: "tenant_a", reviewProfile: "solo" },
    runId: "conformance",
    lineageId: "conformance",
    flowId: "conformance",
    flowHash: `sha256:${"a".repeat(64)}`,
    nodeId: "node_under_test",
    kind,
    mode,
    attempt,
    effect: null,
    unsafeToRetry: false,
    idemKey: null,
    principal: { userId: "u_conformance", kind: "human" },
    now: new Date("2026-11-02T10:00:00.000Z"),
  };
}

export function llmServices(opts: {
  port?: LlmPort;
  pins?: Readonly<Record<string, LlmPin>>;
  inputs?: JsonValue;
  taint?: readonly string[];
  ownerTeam?: string;
}): { services: NodeServices; steps: string[]; stored: JsonValue[] } {
  const steps: string[] = [];
  const stored: JsonValue[] = [];
  const base = memoryWorkflowOps("conformance");
  const pins = opts.pins ?? {};
  const inputs = opts.inputs ?? {};
  const taint = opts.taint;
  const services: NodeServices = {
    ops: {
      workflowId: base.workflowId,
      async runStep<T extends JsonValue>(name: string, fn: () => Promise<T>): Promise<T> {
        steps.push(name);
        const value = await base.runStep(name, fn);
        stored.push(structuredClone(value));
        return value;
      },
      sleep: (ms: number) => base.sleep(ms),
    },
    invoker: {
      async invoke() {
        throw new Error("no invoker");
      },
    },
    effects: NO_EFFECT_GATE,
    resolve: (value: unknown) => resolveValue(value, { inputs, nodes: new Map() }),
    block: () => undefined,
    pin: (ref: string) => (Object.hasOwn(pins, ref) ? pins[ref] : undefined),
    ...(opts.port === undefined ? {} : { llm: opts.port }),
    ...(taint === undefined ? {} : { inputTaint: () => taint }),
    ...(opts.ownerTeam === undefined ? {} : { ownerTeam: opts.ownerTeam }),
  };
  return { services, steps, stored };
}
