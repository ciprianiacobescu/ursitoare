## Why

U68 gives the three LLM node runtimes a port they call; nothing yet answers it for `stub` and `live` runs. This unit is that port: it asks the policy first, writes the journal row before anything is sent, sends the one brokered request, stores the request and the answer as run payloads and hands the runtime references only. It also adds `RunStore.putPayload`, pins that honour the owner-confirmation holds, the wiring in `main` and the crash proof that a kill at either end of a call leaves one journal row.

Observable result: a stub-mode call of a one-node `llm.extract` flow through the engine, with a permit and the fake LLM, completes; its step row keeps `model_alias` `haiku-fast`, `snapshot_reported` `haiku-2026-12-01-b` and `cost_micros` 101 `USD`, the same as the one `llm_call` row; a call with no permit writes a decision row and no journal row; a repeat is a `reuse` and the provider sees one request; a kill after the provider's answer and a kill after the send each end in a completed run with one journal row.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the real LLM port, `RunStore.putPayload`, the pins wiring and the crash proof. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

`attempt` has two meanings. The journal's `attempt` is the schema-retry index within one node visit, starting at 1 (`LlmCall.schemaAttempt`). The step's `attempt` is the node retry (`LlmCall.stepAttempt`), and the journal's `generation` is the step's `attempt` minus 1. `effect_seq` and `turn` are 0 in M9.

## What Changes

- New `src/runtimes/llm/{port,pins}.ts`, `test/support/llm-port/rig.ts`, `test/support/crash/llm-scenario.ts` and the test files of `tasks.md`. Capabilities: `node-llm` ADDED (eight requirements), `run-data` ADDED (one). No requirement is MODIFIED.
- Edited by name: `src/runs/store/{run-store,memory-store}.ts` (`putPayload`), `src/runtimes/index.ts` (export lines), `src/main.ts` (the interpreter deps) and the helper of three frozen test files (typing only, below). No migration, API route, API error code, Cedar action or fragment, dependency, module edge, egress site or `docs/` edit. The ledger holds at 28 migration files and 72 OpenAPI paths (delta 0 and 0).

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `CALL`, `REQUEST` and `D_REQ` hold the values of `test-plan.md`), and the type-only export lines of `src/runtimes/index.ts`. Not scaffolded: `RunStore.putPayload` and its two implementations; the value export lines of `src/runtimes/index.ts`; the edit of `src/main.ts`; the frozen-test edits (red steps).
- **Depends on:** `add-llm-node-runtimes` (U68): `LlmPort`, `LlmCall`, `LlmOutcome`, the `llmFor` and `pinsFor` slots, `PIN`, `PINS`, `ONE_LLM`; `add-llm-mock-runs` (U68m): `testRunLlm`, the factory kept for `mock` runs; `add-llm-call-path` (U63c): `prepareCall`, `sendCall`, `collectEvents`, `LlmCallDeps`; `add-llm-openai-ollama` (U64): the adapter table of four kinds, reached through `defaultAdapters`; `add-call-journal` (U66): `LlmJournal`; `add-model-profiles` (U67): `pinsFor`, `ConfirmationReader`; `add-profile-editing` (U67b): `createConfirmationReader`, `holdTx`; `add-llm-providers` (U63): `LlmError`, `getLlmProvider`; `add-fake-llm-provider` (U62): `startFakeLlm`, tests only. Merged names: `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `RunStore` gains a required member, so the store helper of three test files that build a literal without a spread becomes a spread of the inner store (typing only, no assertion changes; every test of the files passes before and after, so none is named): `src/interpreter/authorize-rows.test.ts`, `src/interpreter/taint-rows.test.ts`, `src/interpreter/hooks/taint.test.ts`. The card named none of them (found by `tsc` on a scratch copy). Held (run, except `src/main.llmruns.test.ts::C-67c24867`, which is U68m's and read from its plan): `src/runs/store/store-contract.test.ts`, `src/main.llmruns.test.ts::C-67c24867`, `src/main.dryruns.test.ts`, `src/main.mockruns.test.ts`.
- **Rulings:** D35 (the split), D1 (stub and live call the provider, journaled and costed), D50 (the port writes no audit event: the decision row is the audit of a call), D37 (node input only in the user message, taken from the call), D69 (the journal row carries the call's output labels), D71 (both `LLM_REQUEST_INVALID` shapes are mapped; `attempt` at least 1), D72 (`complete` gets the digest `prepareCall` produced), D79 (the mock port is U68m's), D7 and D8 (no API code, no action); review M3 (a denial is not journaled).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/runtimes/llm/port.ts (exported from src/runtimes/index.ts)
export interface LlmPortDeps { store: RunStore; journal: LlmJournal; call: LlmCallDeps; principals: (ctx: TenantContext, userId: string) => Promise<PrincipalEntity | null>; clock: Clock }
export function createLlmPort(deps: LlmPortDeps): LlmPort;
// src/runtimes/llm/pins.ts (exported from src/runtimes/index.ts)
export function createPinsFor(deps: { pool: TenantPool; confirmations: ConfirmationReader }): NonNullable<InterpreterDeps["pinsFor"]>;
// src/runs/store/run-store.ts: RunStore gains the member below; createRunStore (same file) and createMemoryRunStore (src/runs/store/memory-store.ts) implement it
//   putPayload(ctx: TenantContext, value: PayloadValue): Promise<string>   // the sha256 of the canonical JSON
// test/support/llm-port/rig.ts
export const T0: string;
export const S1: string;
export const CLAUDE: LlmProviderRecord;
export const CALL: LlmCall;
export const REQUEST: LlmRequest;
export const D_REQ: string;
export interface PortRigOptions { fake?: FakeLlmOptions; policies?: readonly PolicySource[]; call?: (real: LlmCallDeps) => Partial<LlmCallDeps>; journal?: (real: LlmJournal) => Partial<LlmJournal>; store?: (real: RunStore) => Partial<RunStore>; principals?: LlmPortDeps["principals"]; clock?: Clock }
export interface PortRig { db: TestDatabase; ctx: TenantContext; fake: FakeLlm; egress: FakeEgress; port: LlmPort; deps: LlmPortDeps; events: string[]; callOf(over?: Partial<LlmCall>): LlmCall; runOf(runId: string): Promise<void>; close(): Promise<void> }
export function startPortRig(opts?: PortRigOptions): Promise<PortRig>;
// test/support/crash/llm-scenario.ts
export const start: ScenarioStart;
```

**Interfaces taken:** From `add-llm-node-runtimes`: `LlmPort`, `LlmCall`, `LlmOutcome`, `LlmPin`. From `add-llm-mock-runs`: `testRunLlm`. From `add-llm-call-path`: `prepareCall`, `sendCall`, `collectEvents`, `defaultAdapters`, `LlmCallDeps`, `LlmRequest`. From `add-call-journal`: `LlmJournal`, `createLlmJournal`, `JournalError`, `CallBegin`, `CallEnd`, `CallRecord`. From `add-model-profiles`: `pinsFor`, `ConfirmationReader`. From `add-profile-editing`: `createConfirmationReader`, `holdTx`. From `add-llm-providers`: `LlmError`, `getLlmProvider`, `LlmProviderRecord`. From `add-fake-llm-provider`: `startFakeLlm`, `FakeLlm`, `FakeLlmOptions`.

## Out of scope

The runtimes, the mock port and the step columns (U68, U68m); the journal, the call path and the adapters (U66, U63c, U64); the provider and alias stores and the owner confirmation (U63, U67, U67b); a stream abort signal or a custom stream limit (the engine's own idle, total and byte limits apply); a per-run budget; any web change. The one manual dry run with a real provider is the delegate's (`test-plan.md` § Manual run).
