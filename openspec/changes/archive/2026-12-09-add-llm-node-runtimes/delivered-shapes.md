# Delivered shapes used by add-llm-node-runtimes

Declarations from merged code, main@65a542e3, read line by line. In-plan names (`PinnedProfile`, `RunPins`, `ProfileError`, `pinsFor`, `effectiveProfileRef`) come from the proposals of `add-model-profiles` and `add-profile-validation`.

```ts
// src/interpreter/types.ts:21-153
export type EffectMode = "live" | "mock" | "stub";
export interface RunPrincipal { userId: string; kind: "human" | "service" }
export interface StepContext { readonly tenant: TenantContext; readonly runId: string; readonly lineageId: string; readonly flowId: string; readonly flowHash: string; readonly nodeId: string; readonly kind: NodeKind; readonly mode: EffectMode; readonly attempt: number; /* effect, unsafeToRetry, idemKey, principal, now, hook?, authorization?, taint? */ }   // no owner team
export interface NodeOutcome { output: JsonValue | null; outcome: string | null; next: string | null; end: { status: "completed" | "failed" } | null }
export interface NodeServices { ops: WorkflowOps; invoker: ToolInvoker; effects: EffectGate; resolve(value: unknown): JsonValue; block(ref: string): BlockDef | undefined; sandbox?: WorkerSandbox; hooks?: NodeHooks; inputTaint?: () => readonly string[]; decided?: (decisionId: string) => void }
export interface NodeRuntime { execute(node: FlowNode, ctx: StepContext, services: NodeServices): Promise<NodeOutcome> }
export interface InterpreterDeps { store: RunStore; durable: Pick<DurableRuntime, "enqueue"> | null; loadVersion: VersionLoader; catalogueFor: (ctx: TenantContext) => Promise<Catalogue>; invokerFor: (mode: EffectMode, run: RunRecord) => Promise<ToolInvoker>; effects: EffectGate; clock: Clock; ids: IdSource; sandbox?: WorkerSandbox; hookObserver?: (nodeId: string, entry: HookTraceEntry) => void }
// WorkflowOps: workflowId, runStep<T extends JsonValue>(name, fn): Promise<T>, sleep(ms)
// src/interpreter/errors.ts:1-99: InterpreterErrorCode (26 members), INTERPRETER_ERROR_CODES (:29), class InterpreterError(code, message, node?, details?: Record<string, string | string[]>) (:68), toInterpreterError(value): InterpreterError | null (:87, copies a value whose `code` is in the list)
// src/interpreter/registry.ts:6   export const SUPPORTED_KINDS: readonly NodeKind[] = ["block", "code", "end", "switch", "wait"];
// src/interpreter/schema.ts:9    export function checkSchema(schema: unknown, data: JsonValue): { ok: true } | { ok: false; path: string; keyword: string }   // path "/" for the root, keyword of the first Ajv error
// src/interpreter/start.ts:33    export async function startRun(deps: InterpreterDeps, ctx: TenantContext, req: StartRunRequest): Promise<RunRecord>
//   order: loadVersion, draft, stale, unsupported kinds, missing blocks, input check (:79), run id, createRun, enqueue
// src/interpreter/visit.ts        inputFor (:83, default branch null), deniedDecisionId (:43: details.decisionId unless details has `hook`), writeFinal (:214), services literal (:323)
// src/interpreter/execute.ts      usesInvoker = some node of kind "block" (:230); an absent invoker fails the run INTERPRETER_NO_INVOKER (:232-243)
// src/runs/store/types.ts         NewRun (:45), RunRecord (:60), StepWrite (:105: runId, nodeId, effectSeq, turn, attempt, generation, seq, kind, state, input, output, outcome, error, taint, policyDecisionId, idemKey, hooks?, startedAt, endedAt), StepRecord (:127)
// src/runs/store/run-store.ts     RunStore: createRun, recordStep(ctx, StepWrite): StepRecord, getPayload(ctx, sha256), listSteps
// src/authoring/format/types.ts:109 LlmTuning { model_profile?, profile?, skills?, skill_mode?, context?, context_budget? }; LlmDecideNode = node & LlmFields & { outcomes: string[]; cases: {...} } (:145)
// src/authoring/validate/schema.ts:21 const TUNING (profile, skills, skill_mode, context, context_budget); n_llm_decide (:156); variant(kind, required, properties, { tuning }) spreads TUNING for the four LLM kinds
// src/authoring/format/canonical.ts:119 export function stableStringify(value: unknown): string   // JSON.stringify of the key-sorted value
// src/interpreter/refs.ts:73      export function resolveValue(value: unknown, scope: RunScope): JsonValue
```

- `block.ts` (`src/interpreter/runtimes/block.ts`) is the pattern: it reads `services.hooks` and calls `services.ops.runStep(nodeId, …)`; every step name goes through `attemptStepName` (`<name>` at attempt 1, `<name>:r<attempt>` after), and the first `runStep` of a visit writes the `started` row.
- `src/db/migrations/0310_run_data.sql:80` grants `UPDATE` on ten `step_execution` columns; `0425_step_hooks.sql` adds a column and its own `GRANT UPDATE` the same way this unit does.
- `docs/authoring/format.md` lists the tuning fields in its "Node kinds" section; `src/authoring/format/doc-terms.ts` holds `NODE_V02_FIELDS`.
