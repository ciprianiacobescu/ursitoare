## Why

An LLM node can name approved facts in its `context`; nothing yet puts one into a call. This unit does: the interpreter gets a context port, `runtimes` implements it over the store and the policy engine, and each LLM runtime asks it in a durable step of its own, `<nodeId>:context`. The step checks `read_context` per fact (a denial makes the fact absent), applies `max_age` and the token budgets (a breach fails the step and nothing is cut), stores provenance only and appends the `context.assembled` event; the text is rendered after the step from the immutable version rows.

Observable result: alice (`author`) runs a `stub` flow whose `llm.extract` node names `resource://policies/ap-limits`; the fake LLM sees `[resource://policies/ap-limits@1]` and the fact's text in the system text, and the run holds one `read_context` decision and one `context.assembled` event without the text. A tenant policy forbidding the source for `author` leaves the fact out; a stale or over-budget fact or a retired source fails the node with a `context_*` reason; a mock run assembles nothing; a kill after the context step renders the recorded versions.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the context port, its assembly step and the wiring that lets an LLM node receive an approved fact. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/interpreter/runtimes/context.ts`, `src/runtimes/context/assemble.ts`, `test/support/context-assembly/rig.ts`, `test/support/crash/context-scenario.ts` and the test files of `tasks.md`. Capability `context-sources` ADDED (nine requirements); `node-llm` MODIFIED: `The three runtimes build one fixed prompt and answer an object that matches the node's schema`, restated whole with the context step, the block and the changed extract suffix, its two scenarios kept byte for byte and one added.
- Edited by name: `src/interpreter/types.ts` (four interfaces, `context?` on `NodeServices` and `InterpreterDeps`), `src/interpreter/runtimes/llm.ts` (one call of `contextBlockOf` per runtime and the system text), `src/interpreter/visit.ts` (one spread), the export lines of `src/interpreter/index.ts` and `src/runtimes/index.ts`, `src/main.ts` (one assignment). No migration, route, API code, Cedar action or fragment, dependency, module edge, web change or `docs/` edit; no frozen count moves.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `CONTEXT_BLOCK_NOTE` holds its text; the rig's constants hold the values of `test-plan.md`), with the type-only export lines of `src/interpreter/index.ts` and `src/runtimes/index.ts`. Not scaffolded: `NodeServices.context` and `InterpreterDeps.context`, the value export line of `createContextPort`, the edits of `llm.ts`, `visit.ts` and `main.ts`, and the test files.
- **Depends on:** in plan: U71 `add-context-sources` (the readers, `recordContextAssembly`, the `read_context` permit and context fields) and U71v `add-context-validation` (a node can name only a registered source). Merged and archived: U68 `add-llm-node-runtimes` (the runtimes, `LlmCall`, `LlmPort`, the fixtures), U68m `add-llm-mock-runs` (mock mode and the refusal of hooks on LLM nodes), U68p `add-llm-port` (the real port, the port rig, the crash scenario of its kind, the `main.ts` deps block), U62 `add-fake-llm-provider` (`startFakeLlm`) U67 `add-model-profiles` (the run pins that `PINS` instantiates) and U67e `add-profile-validation` (`effectiveProfileRef`, which the restated text uses). `delivered-shapes.md` restates every name used.
- **Frozen tests:** none is edited (`design.md` § Frozen tests). The restated requirement gets one new test, `C-97abfeda`, in `src/interpreter/runtimes/llm-context.test.ts`.
- **Interfaces taken:** From `add-context-sources`: `readContextFacts`, `readContextVersions`, `recordContextAssembly`, `ContextAssemblyEntry`, `ContextActor`, `registerContextSourceTx`, `addContextVersionTx`. From `add-llm-node-runtimes`: `LlmCall`, `LlmPort`, `llmExtractRuntime`, `llmGenerateRuntime`, `llmDecideRuntime`, `PIN`, `PINS`, `EX`, `GEN`, `DEC`, `llmServices`, `scriptedPort`, `stepCtx`. From `add-llm-port`: `createLlmPort`, `startPortRig`, `PortRig`. From `add-fake-llm-provider`: `startFakeLlm`, `FakeLlm`. Shapes: `delivered-shapes.md`.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/interpreter/types.ts (new interfaces; the interpreter imports no runtimes)
export interface ContextEntry { source: string; tier?: string; scope?: { tenant?: string; role?: string; step?: string }; budget?: { max_tokens?: number; max_age?: string } }
export interface ContextRequest { tenant: TenantContext; runId: string; flowId: string; nodeId: string; principal: RunPrincipal; entries: readonly ContextEntry[]; totalTokens: number | null }
export interface ContextProvenance { uri: string; version: number; digest: string; estimate: number; status: "included" | "absent" }
export interface ContextPort { assemble(req: ContextRequest): Promise<ContextProvenance[]>; render(tenant: TenantContext, provenance: readonly ContextProvenance[]): Promise<string> }
//   members of existing interfaces (not scaffolded): NodeServices gains context?: ContextPort; InterpreterDeps gains context?: ContextPort
// src/interpreter/runtimes/context.ts
export const CONTEXT_REASONS: readonly string[];
export function contextBlockOf(node: FlowNode, ctx: StepContext, services: NodeServices): Promise<string>;
// src/runtimes/context/assemble.ts (createContextPort exported from src/runtimes/index.ts)
export interface ContextPortDeps { pool: TenantPool; policy: Pick<PolicyEngine, "check">; principals: (ctx: TenantContext, userId: string) => Promise<PrincipalEntity | null>; clock: Clock }
export function createContextPort(deps: ContextPortDeps): ContextPort;
export const CONTEXT_BLOCK_NOTE: string;
export function renderContextBlock(facts: readonly { uri: string; version: number; text: string }[]): string;
export function parseMaxAge(text: string): number | null;
export function readContextRequest(input: { tenantId: string; principal: PrincipalEntity; source: string; tier: string; digest: string }): PolicyRequest;
// test/support/context-assembly/rig.ts
export const URI_LIMITS: string;
export const URI_REGION: string;
export const TEXT_7500: string;
export const TEXT_9000: string;
export const TEXT_REGION: string;
export const CTX_ONE: Flow;
export const CTX_TWO: Flow;
export function ctxVersion(flow: Flow): LoadedVersion;
export interface DecisionRow { decisionId: string; action: string; decision: string; runId: string | null; nodeId: string | null; principal: string; resource: string }
export interface ContextRigOptions { db?: TestDatabase; ctx?: TenantContext; facts?: boolean; policies?: readonly PolicySource[]; principals?: ContextPortDeps["principals"]; clock?: Clock }
export interface ContextRig { db: TestDatabase; ctx: TenantContext; port: ContextPort; portWith(over: Partial<ContextPortDeps>): ContextPort; requestOf(over?: Partial<ContextRequest>): ContextRequest; decisions(runId: string): Promise<DecisionRow[]>; events(runId: string): Promise<AuditEventRecord[]>; addVersion(uri: string, text: string, at: string): Promise<void>; retire(uri: string): Promise<void>; close(): Promise<void> }
export function startContextRig(opts?: ContextRigOptions): Promise<ContextRig>;
// test/support/crash/context-scenario.ts
export const start: ScenarioStart;
```

## Out of scope

Truncation of a fact to fit a budget; `on_unanswerable` routing; scopes that narrow a read (facts are tenant-wide in Phase 1); retrieval, metric and memory sources; a step trace column; any change to a label; context for the `agent` kind, which has no runtime; the validator, the store and the admin page.
