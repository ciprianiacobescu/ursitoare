// Signature stub (milestone scaffold, docs/decisions/0002): the change that owns this file implements it.

import type {
  BlockDef,
  Catalogue,
  Effect,
  Flow,
  FlowNode,
  HookPhase,
  JsonSchema,
  JsonValue,
  NodeKind,
} from "../authoring/index.ts";
import type { Clock, IdSource } from "../core/index.ts";
import type { DurableRuntime } from "../durable/index.ts";
import type { Permit } from "../pdp/index.ts";
import type { VersionState } from "../registry/index.ts";
import type { RunRecord, RunStore, StepLlm, TenantContext } from "../runs/index.ts";
import type { WorkerSandbox } from "../sandbox/index.ts";
import type { HookTraceEntry, NodeHooks } from "./hooks/types.ts";

export type EffectMode = "live" | "mock" | "stub";

export interface ToolCall {
  tool: string;
  args: JsonValue;
  nodeId: string;
  effectSeq: number;
  phase?: "pre" | "post";
  hookId?: string;
  generation?: number;
}

export interface ToolResult {
  output: JsonValue;
}

export interface RunPrincipal {
  userId: string;
  kind: "human" | "service";
}

export interface StepContext {
  readonly tenant: TenantContext;
  readonly runId: string;
  readonly lineageId: string;
  readonly flowId: string;
  readonly flowHash: string;
  readonly nodeId: string;
  readonly kind: NodeKind;
  readonly mode: EffectMode;
  readonly attempt: number;
  readonly effect: Effect | null;
  readonly unsafeToRetry: boolean;
  readonly idemKey: string | null;
  readonly principal: RunPrincipal;
  readonly now: Date;
  readonly hook?: { phase: HookPhase; label: string };
  readonly authorization?: CallAuthorization;
  readonly taint?: readonly string[];
}

export interface CallAuthorization {
  readonly decisionId: string;
  readonly permit: Permit | null;
}

export interface ToolInvoker {
  invoke(call: ToolCall, ctx: StepContext): Promise<ToolResult>;
  authorize?(call: ToolCall, ctx: StepContext): Promise<CallAuthorization>;
}

export type EffectDecision =
  | { action: "invoke"; idemKey: string | null }
  | { action: "reuse"; idemKey: string; result: ToolResult }
  | { action: "unknown"; idemKey: string };

export interface EffectGate {
  before(call: ToolCall, ctx: StepContext): Promise<EffectDecision>;
  after(call: ToolCall, ctx: StepContext, result: ToolResult): Promise<void>;
}

export interface WorkflowOps {
  readonly workflowId: string;
  runStep<T extends JsonValue>(name: string, fn: () => Promise<T>): Promise<T>;
  sleep(ms: number): Promise<void>;
}

export interface NodeOutcome {
  output: JsonValue | null;
  outcome: string | null;
  next: string | null;
  end: { status: "completed" | "failed" } | null;
  llm?: StepLlm;
}

export interface NodeServices {
  ops: WorkflowOps;
  invoker: ToolInvoker;
  effects: EffectGate;
  resolve(value: unknown): JsonValue;
  block(ref: string): BlockDef | undefined;
  sandbox?: WorkerSandbox;
  hooks?: NodeHooks;
  inputTaint?: () => readonly string[];
  decided?: (decisionId: string) => void;
  llm?: LlmPort;
  pin?(ref: string): LlmPin | undefined;
  ownerTeam?: string;
  context?: ContextPort;
}

export interface NodeRuntime {
  execute(node: FlowNode, ctx: StepContext, services: NodeServices): Promise<NodeOutcome>;
}

export interface LoadedVersion {
  flowId: string;
  hash: string;
  state: VersionState;
  ownerTeam: string;
  flow: Flow;
  readonly stale?: true;
}

export type VersionLoader = (
  ctx: TenantContext,
  flowId: string,
  hash: string,
) => Promise<LoadedVersion | null>;

export interface InterpreterDeps {
  store: RunStore;
  durable: Pick<DurableRuntime, "enqueue"> | null;
  loadVersion: VersionLoader;
  catalogueFor: (ctx: TenantContext) => Promise<Catalogue>;
  invokerFor: (mode: EffectMode, run: RunRecord) => Promise<ToolInvoker>;
  llmFor?: (mode: EffectMode, run: RunRecord) => Promise<LlmPort>;
  pinsFor?: (
    ctx: TenantContext,
    flowId: string,
    refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[],
  ) => Promise<JsonValue>;
  effects: EffectGate;
  clock: Clock;
  ids: IdSource;
  sandbox?: WorkerSandbox;
  hookObserver?: (nodeId: string, entry: HookTraceEntry) => void;
  context?: ContextPort;
}

export interface StartRunRequest {
  flowId: string;
  hash: string;
  mode: EffectMode;
  input: JsonValue;
  mocks: JsonValue | null;
  principal: RunPrincipal;
  actorChain: readonly string[];
  runId?: string;
}

export interface RunScope {
  inputs: JsonValue;
  nodes: ReadonlyMap<string, { output: JsonValue | null; outcome: string | null }>;
}

export interface LlmPin {
  ref: string;
  profileName: string;
  profileAlias: string;
  profileVersion: number;
  modelAlias: string;
  modelVersion: number;
  providerId: string;
  model: string;
  snapshot: string;
  region: string;
  price: { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string };
  params: { temperature?: number; max_tokens?: number };
  schemaRetries: number;
  onJournalMismatch: "fail" | "live";
}

export interface LlmMessage {
  role: "user" | "assistant";
  content: string;
}

export interface LlmCall {
  tenant: TenantContext;
  runId: string;
  lineageId: string;
  flowId: string;
  ownerTeam: string;
  nodeId: string;
  kind: "llm.extract" | "llm.generate" | "llm.decide";
  mode: EffectMode;
  principal: RunPrincipal;
  stepAttempt: number;
  schemaAttempt: number;
  pin: LlmPin | null;
  system: string;
  messages: readonly LlmMessage[];
  maxTokens: number;
  temperature?: number;
  jsonSchema: JsonSchema;
  taint: readonly string[];
}

export interface LlmOutcome {
  responseRef: string;
  usage: { inputTokens: number; outputTokens: number } | null;
  snapshotReported: string | null;
  costMicros: number | null;
  currency: string | null;
  callId: string;
  decisionId: string | null;
  reused: boolean;
}

export interface LlmPort {
  call(call: LlmCall): Promise<LlmOutcome>;
  text(tenant: TenantContext, outcome: LlmOutcome): Promise<string>;
}

export interface ContextEntry {
  source: string;
  tier?: string;
  scope?: { tenant?: string; role?: string; step?: string };
  budget?: { max_tokens?: number; max_age?: string };
}

export interface ContextRequest {
  tenant: TenantContext;
  runId: string;
  flowId: string;
  nodeId: string;
  principal: RunPrincipal;
  entries: readonly ContextEntry[];
  totalTokens: number | null;
}

export interface ContextProvenance {
  uri: string;
  version: number;
  digest: string;
  estimate: number;
  status: "included" | "absent";
}

export interface ContextPort {
  assemble(req: ContextRequest): Promise<ContextProvenance[]>;
  render(tenant: TenantContext, provenance: readonly ContextProvenance[]): Promise<string>;
}
