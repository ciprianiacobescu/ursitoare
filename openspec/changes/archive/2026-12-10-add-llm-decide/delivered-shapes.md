# Delivered shapes used by add-llm-decide

Declarations from merged code, main@bdd596fb. In-plan names come from the proposals of `add-llm-node-runtimes` (U68), `add-fake-llm-provider` (U62) and `add-fake-llm-stack` (U62b).

```ts
// src/authoring/validate/codes.ts:1,51   FLOW_ERROR_CODES: readonly string[] (47: L1 0-18, L2 19-34 ending L2_DECIDE_CASE_EXTRA at :36, L3 35-46); FLOW_WARNING_CODES (5)
// src/authoring/validate/version.ts:4    export const VALIDATOR_VERSION: number = 2;   (MAX_NODE_ID_LENGTH = 128 at :6)
// src/authoring/validate/sink.ts:8       err(layer: Layer, code: string, node: string | null, path: string, message: string): void
// src/authoring/validate/l2.ts:63        export function checkL2(doc: unknown, catalogue: Catalogue, s: Sink): void
//   :20 stringList(value: unknown): string[];  :134-149 case "llm.decide": profile(id, node); outcomes = stringList(node.outcomes); the L2_DECIDE_CASE_MISSING and L2_DECIDE_CASE_EXTRA loops; break
// src/authoring/validate/validate.ts:81  validateFlowText(text: string, format: FlowFormat, catalogue: Catalogue): ValidationResult
// src/authoring/taint/runtime.ts:63      producedTaint(node: unknown, input: Taint, catalogue: Catalogue): ProducedTaint   { output: Taint; fields: Readonly<Record<string, Taint>>; outcome: Taint } (:6)
//   :93 llm.extract = relabelExtract(input); :97 llm.decide = produced(input, [["outcome", NO_TAINT]], NO_TAINT); :124-125 "code" and "llm.generate" share produced(input, [], input)
// src/authoring/taint/labels.ts          Taint = readonly ("extracted" | "untrusted")[]; NO_TAINT; joinTaint(a, b) (canonical order)
// src/authoring/taint/analyze.ts:106    producedOf(id, state, node): ProducedTaint; its `outcome` is `kind === "llm.decide" || kind === "human.approval" ? NO_TAINT : state.output` (:111)
// test/support/error-codes.ts:2          EXPECTED_ERROR_CODES: readonly string[] (47, in the order of codes.md)
// src/authoring/taint/analyze.ts:280     analyzeTaint(flow: Flow, catalogue: Catalogue): TaintAnalysis   { nodes: { [id]: { input; output; fields } }; edges } (:18-37)
// src/interpreter/visit.ts:398           pipeline?.produced() ?? producedTaint(node, rowTaint, request.catalogue) 
// src/interpreter/taint.ts:12            blocksCatalogue(blocks: Readonly<Record<string, BlockDef>>): Catalogue   (block by own key; every other lookup undefined)
// src/interpreter/start.ts:33            startRun(deps: InterpreterDeps, ctx: TenantContext, req: StartRunRequest): Promise<RunRecord>   StartRunRequest { flowId; hash; mode; input; mocks: JsonValue | null; principal; actorChain; runId? } (types.ts:139)
// src/interpreter/execute.ts:185         executeRun(ops: WorkflowOps, deps: InterpreterDeps, ctx: TenantContext, runId: string): Promise<RunRecord>
// src/interpreter/types.ts:23,67         ToolCall { tool; args: JsonValue; nodeId; effectSeq; ... };  ToolInvoker { invoke(call: ToolCall, ctx: StepContext): Promise<ToolResult>; authorize? }
// src/runs/store/run-store.ts:20,25      listSteps(ctx, runId, q: { limit }): Promise<{ steps: StepRecord[] }>;  getPayload(ctx, sha256): Promise<StoredPayload | null>   (StoredPayload.data: PayloadValue)
// src/runs/store/types.ts:127            StepRecord { nodeId; seq; state; inputRef: string | null; outputRef: string | null; outcome; taint: string[]; ... }   (rows hold payload refs, not values)
// src/core/clock.ts:11, ids.ts:63        fixedClock(iso: string): Clock;  sequentialIds(seed = 0): IdSource;   src/sandbox/pool.ts:376 createWorkerSandbox(opts?): WorkerSandbox (closed with `await pool.close()`)
// src/registry/flows/validator-version.ts:5,19   validatorVersionOf(tx, ctx, flowId, hash): Promise<number | null>;  isValidationStale(state, validatorVersion: number | null): boolean   (state !== "draft" && (null || < VALIDATOR_VERSION))
// test/support/flow-cases/index.ts:38,60 flowCases(group: "invalid" | "valid" | "warnings", namePrefix = ""): FlowCase[] (reads the `# expect:` header);  caseCatalogue(): Catalogue
// test/support/catalogue/flows.ts:43,60  parseCatalogueFlow(text: string, label: string): Flow;  loadTestFlow(name: string): Flow
// test/support/fake-tools/fixtures.ts    InvoiceRow { vendor; amount; currency; due } (:95);  INVOICES: Record<string, InvoiceRow> (:102, INV-1001 to INV-1004);  invoicesGet (:146, raw_text = six lines joined by "\n");  fixtureFor(ref: string, input: Record<string, unknown>, key: string): FixtureResult (:177)
```

- `invoices.get@1` (`test/support/catalogue/blocks.v0.json`): effect `read`, output `{ invoice_id, vendor_name, raw_text, received_at }` (`invoice_id` and `raw_text` required), `untrusted_fields` `["raw_text", "vendor_name"]`; `erp.lookup_vendor@1` and `erp.create_payment@1` have no untrusted entry.
- At base `test/support/flow-cases/invalid/` holds 115 files; `runtime.test.ts` `FROZEN_TAINT_TESTS` (:390) checks 16 titles by `test("<title>"`.
- In plan, taken: `LlmPort`, `LlmCall`, `LlmOutcome`, `InterpreterDeps.llmFor?: (mode: EffectMode, run: RunRecord) => Promise<LlmPort>` and `scriptedPort` (`test/support/llm-runtime/fixtures.ts`) from U68; `startFakeLlm(opts?: { rules?, fallback? }): Promise<FakeLlm>` (`origin`, `calls()` with `ruleId`, `close()`) and `FakeLlmRule { id; when: { systemIncludes?; userIncludes?; ... }; reply }` from U62; `STACK_LLM_RULES: readonly FakeLlmRule[]` (five ids) and `STACK_LLM_FALLBACK` from U62b.
