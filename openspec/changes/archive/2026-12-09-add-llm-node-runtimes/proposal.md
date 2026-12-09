## Why

The interpreter has no runtime for `llm.extract`, `llm.generate` and `llm.decide`, so `rf-1-core` cannot start. This unit gives the three kinds one runtime each, behind a port the interpreter does not implement: one fixed prompt, one call per attempt, a schema check with bounded retries, a call and cost budget, the run's pins, the step columns and the node fields `budget` and `abstain_outcome`. The mock port, the mock checks of the test route, the wiring in `main` and the fail-closed hooks are U68m's; the real port, the journal wiring and the real `llmFor` are U68p's.

Observable result: a stub run of a one-node `llm.extract` flow, started with pins and a port double, completes with the call carrying the pin, `ownerTeam` and input labels, and its step row keeps `model_alias`, both snapshots and the cost (`cost_micros` above 2^31 included) and the decision id; an invalid first answer with `budget: { max_calls: 1 }` fails `INTERPRETER_LLM_BUDGET`; a stub or live start of `rf-1-core` without `pinsFor` is refused `llm_unavailable`; `rf-1-core` is no longer refused for its kinds, and a flow with `human.approval` still is, with kinds `["human.approval"]`.

`attempt` has two meanings. The journal's `attempt` is the schema-retry index within one node visit, starting at 1. The step's `attempt` is the node retry (the hook retry), and the journal's `generation` is the step's `attempt` minus 1. `effect_seq` and `turn` are 0 in M9. In the runtime the journal's `attempt` is `LlmCall.schemaAttempt` and the step's is `LlmCall.stepAttempt`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the three LLM node runtimes, budgets, pins at start, the step columns and the node fields. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/interpreter/runtimes/llm.ts`, `src/db/migrations/0680_step_llm.sql`, `test/support/llm-runtime/fixtures.ts` and the test files of `tasks.md`. Capability `node-llm` ADDED. MODIFIED, each requirement restated whole: `interpreter` (two), `flow-testing` (one), `flow-format` and `run-data` (one each).
- Edited by name: `src/interpreter/{errors,types,registry,index,visit,execute,start}.ts`, `src/runs/{index.ts,store/types,store/step-repository,store/memory-store,store/validate}.ts`, `src/authoring/validate/schema.ts`, `src/authoring/format/{types,doc-terms}.ts`, `docs/authoring/format.md` and the frozen tests below; `src/main.ts` is not touched. No API route, API error code, Cedar action, dependency or module edge.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, the fixture constants hold the values of `test-plan.md`), and the type-only export lines of `src/interpreter/index.ts` and `src/runs/index.ts` for the types below. Not scaffolded: migration `0680_step_llm.sql`; `NodeServices.llm`, `pin` and `ownerTeam`, `NodeOutcome.llm`, `InterpreterDeps.llmFor` and `pinsFor`, `StepWrite.llm` and `StepRecord.llm` (declared in the Interfaces below); the five error-code entries of `errors.ts`; the registrations in `index.ts` and `SUPPORTED_KINDS`; the L1 entries `budget` and `abstain_outcome`, `LlmTuning.budget`, `LlmDecideNode.abstain_outcome`, the doc terms and the format paragraph; the edits of `visit.ts`, `execute.ts`, `start.ts` and the step stores; the frozen-test edits (red steps).
- **Depends on:** `add-model-profiles` (U67, in plan): the run's `pins` column and the shape under `run.pins`; `add-profile-validation` (U67e, in plan): `effectiveProfileRef`; `add-profile-editing` (U67b, in plan): no name, only the order of the frozen migration literal (its `0675`, and U67c's `0676` before it, come first, so this unit moves 27 to 28). U33, U40 and U40b are merged (`delivered-shapes.md`).
- **Frozen tests (`design.md` § Frozen tests):** `src/interpreter/registry.test.ts::C-f3de9ac6`, `src/interpreter/start.test.ts::C-d807f118`, `src/api/test-run-refusals.test.ts::C-7d9b0050` (two tests; they use the flow `await-approval`, which has no LLM node, so U68m's mock checks do not touch them), `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed` and `reset-recovery.test.ts::C-fe275e04` (27 migration files become 28, five lines). The 72 OpenAPI paths hold (no route).
- **Rulings:** E7 (step columns and node `budget`), E8 and D1 (the runtime reads no pin in mock mode; stub and live need one), E9 (the sentence above), D2 and D54 (this unit owns `interpreter:8` and `:72` and `flow-testing:56`; U68m owns `flow-testing:8` and `:23` and `hooks-runtime:22`), D79 (the split), D55 (`abstain_outcome`, read by nothing here), D53 and D61 (taint labels come from `producedTaint`; U68b changes its rows), D72 (U68p passes the digest), D7 and D8 (no API code, no action).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/runs/store/types.ts
export interface StepLlm { modelAlias: string; snapshotResolved: string; snapshotReported: string | null; costMicros: number | null; currency: string | null }
// src/interpreter/types.ts
export interface LlmPin { ref: string; profileName: string; profileAlias: string; profileVersion: number; modelAlias: string; modelVersion: number; providerId: string; model: string; snapshot: string; region: string; price: { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string }; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live" }
export interface LlmMessage { role: "user" | "assistant"; content: string }
export interface LlmCall { tenant: TenantContext; runId: string; lineageId: string; flowId: string; ownerTeam: string; nodeId: string; kind: "llm.extract" | "llm.generate" | "llm.decide"; mode: EffectMode; principal: RunPrincipal; stepAttempt: number; schemaAttempt: number; pin: LlmPin | null; system: string; messages: readonly LlmMessage[]; maxTokens: number; temperature?: number; jsonSchema: JsonSchema; taint: readonly string[] }
export interface LlmOutcome { responseRef: string; usage: { inputTokens: number; outputTokens: number } | null; snapshotReported: string | null; costMicros: number | null; currency: string | null; callId: string; decisionId: string | null; reused: boolean }
export interface LlmPort { call(call: LlmCall): Promise<LlmOutcome>; text(tenant: TenantContext, outcome: LlmOutcome): Promise<string> }
// src/interpreter/runtimes/llm.ts
export const llmExtractRuntime: NodeRuntime;
export const llmGenerateRuntime: NodeRuntime;
export const llmDecideRuntime: NodeRuntime;
export function llmOutputSchema(node: FlowNode): JsonSchema | null;
export const LLM_LIMITS: Readonly<{ defaultMaxTokens: number; maxRetries: number; maxBudgetCalls: number }>;   // { defaultMaxTokens: 1024, maxRetries: 5, maxBudgetCalls: 10 }, Object.freeze
// test/support/llm-runtime/fixtures.ts
export const PIN: LlmPin;
export const PINS: { v: 1; profiles: Record<string, LlmPin> };
export const EX: FlowNode;
export const GEN: FlowNode;
export const DEC: FlowNode;
export const LOOKUP: FlowNode;
export const DECIDE_SCHEMA: JsonSchema;
export const ONE_LLM: Flow;
export const AWAIT_APPROVAL: Flow;
export interface ScriptedAnswer { text: string; costMicros?: number | null; snapshotReported?: string | null; decisionId?: string | null }
export interface ScriptedPort extends LlmPort { calls: LlmCall[] }
export function scriptedPort(answers: readonly ScriptedAnswer[]): ScriptedPort;
export function stepCtx(kind: NodeKind, mode: EffectMode, attempt?: number): StepContext;
export function llmServices(opts: { port?: LlmPort; pins?: Readonly<Record<string, LlmPin>>; inputs?: JsonValue; taint?: readonly string[]; ownerTeam?: string }): { services: NodeServices; steps: string[]; stored: JsonValue[] };
// src/interpreter/types.ts: members of existing interfaces (not scaffolded; added in tasks 3.1 and 8.1)
//   NodeServices gains   llm?: LlmPort; pin?(ref: string): LlmPin | undefined; ownerTeam?: string;
//   NodeOutcome gains    llm?: StepLlm;
//   InterpreterDeps gains llmFor?: (mode: EffectMode, run: RunRecord) => Promise<LlmPort>;
//                         pinsFor?: (ctx: TenantContext, flowId: string, refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[]) => Promise<JsonValue>;
// src/runs/store/types.ts: StepWrite gains llm?: StepLlm; StepRecord gains llm?: StepLlm (present only when model_alias is stored)
```

**Interfaces taken:** From `add-model-profiles`: `PinnedProfile`, `RunPins`, `ProfileError`, `pinsFor`. From `add-profile-validation`: `effectiveProfileRef`.

## Out of scope

The mock port, `checkMocks` for LLM nodes, the `main` wiring, the `rf-1-core` mock run and hooks on LLM nodes (U68m); the real port, `RunStore.putPayload`, the real `llmFor` and `pinsFor` wiring and the crash proof (U68p); the L2 check of `abstain_outcome`, `VALIDATOR_VERSION`, the taint algebra for `llm.generate` and `llm.decide` and the injected fixture (U68b); the abstain rule for unattended versions (M11); the platform forbid at `pay` (U69); the Test run panel rows for LLM nodes (U70c); agents, `foreach`, tool calls by an LLM node, a per-run budget and a tenant spend quota; a conformance-kit option for the LLM runtimes.
