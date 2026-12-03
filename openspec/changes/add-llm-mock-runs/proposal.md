## Why

U68 gives the three LLM kinds a runtime behind an injected port, but nothing answers that port in a test run: the test route still takes no mocks for LLM nodes and `main` wires no port. This unit makes a mock run of a flow with LLM nodes work end to end: the mock checks of LLM nodes, a mock port that answers from the run's stored mocks, the wiring in `main`, and the refusal of hooks on LLM nodes.

Observable result: a test run of `rf-1-core` with six mocks (`fetch_invoice`, `extract`, `lookup_vendor`, `classify`, `pay`, `notify_rejection`) completes through `main` in seven step rows; `extract` stores the invoice text as its input and `classify` routes `auto_approve` to `pay`; the same post with only the four block mocks is 422 `TEST_MOCK_MISSING` naming `classify` and `extract`; when no egress is configured, `main` leaves `pinsFor` unset and a stub or live start of the flow is refused `llm_unavailable` (U68p wires `pinsFor` when egress is configured); a hook of any kind on an LLM node fails the run `INTERPRETER_LLM_FAILED` `hooks_unsupported` before any hook or call runs.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the mock runs of LLM flows and the fail-closed hooks. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `test/support/llm-runtime/mock-fixtures.ts` and the test files of `tasks.md`. Capability `node-llm`: ADDED two requirements. MODIFIED, each requirement restated whole: `flow-testing` (two) and `hooks-runtime` (one).
- Edited by name: `src/interpreter/{mocks,index,visit}.ts`, `src/interpreter/runtimes/llm.ts` (one refusal at the top of `execute`), `src/main.ts` (one line in the interpreter deps) and the tests `src/api/test-run-refusals.test.ts` and `src/interpreter/runtimes/llm.test.ts` (one added test each). No migration, API route, API error code, Cedar action, dependency, module edge or frozen test.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, the fixture constants hold the values of `test-plan.md`). Not scaffolded: the value export line for `createMockLlmPort` and `testRunLlm` in `src/interpreter/index.ts`; the `llm.*` handling in `checkMocks`; the hooks refusal in `llm.ts`; the `runOwnPre` skip in `visit.ts`; the `main.ts` line.
- **Depends on:** `add-llm-node-runtimes` (U68, in plan): the runtimes, `LlmPort`, `InterpreterDeps.llmFor`, `llmOutputSchema`, `test/support/llm-runtime/fixtures.ts` and the interpreter plumbing. Merged names are restated in `delivered-shapes.md`.
- **Frozen tests:** none is edited (`design.md` § Frozen tests). The count ledger holds: this unit adds no migration (28 files after U68) and no route.
- **Rulings:** E8 and D1 (mock runs answer `llm.*` nodes from the run's mocks; a fake keyed by an `llm.*` node stays `not_an_effect`), D2 and D54 (the two `flow-testing` requirements are owned here; `flow-testing:56` is U68's), D79 (the split of U68), D7 and D8.
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/interpreter/mocks.ts
export function createMockLlmPort(mocks: TestMocks): LlmPort;
export function testRunLlm(store: RunStore): NonNullable<InterpreterDeps["llmFor"]>;
// test/support/llm-runtime/mock-fixtures.ts
export const LLM_MOCKS: TestMocks;
export const PORT_MOCKS: TestMocks;
```

**Interfaces taken:** From `add-llm-node-runtimes`: `LlmPort`, `LlmCall`, `LlmOutcome`, `llmOutputSchema`, `llmExtractRuntime`, `scriptedPort`, `llmServices`, `stepCtx`, `ONE_LLM`, `EX`, `PIN`.

## Out of scope

The runtimes, the pins, the step columns and the L1 fields (U68); the real port, `pinsFor` and the real `llmFor` (U68p); the Test run panel rows for LLM nodes (U70c); the `flow-testing:56` change for the moved `kind_unsupported` rows and `flow-testing:102` (U68 and none); hooks on LLM nodes that run (a later change).
