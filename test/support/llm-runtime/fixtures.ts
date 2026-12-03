// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type { Flow, FlowNode, JsonSchema, JsonValue, NodeKind } from "../../../src/authoring/index.ts";
import type {
  EffectMode,
  LlmCall,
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

export function scriptedPort(_answers: readonly ScriptedAnswer[]): ScriptedPort {
  throw new Error("not implemented");
}

export function stepCtx(_kind: NodeKind, _mode: EffectMode, _attempt?: number): StepContext {
  throw new Error("not implemented");
}

export function llmServices(_opts: {
  port?: LlmPort;
  pins?: Readonly<Record<string, LlmPin>>;
  inputs?: JsonValue;
  taint?: readonly string[];
  ownerTeam?: string;
}): { services: NodeServices; steps: string[]; stored: JsonValue[] } {
  throw new Error("not implemented");
}
