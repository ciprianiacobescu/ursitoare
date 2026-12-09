## Context

U68 ships the runtimes and the interpreter plumbing behind a port it does not implement; this unit answers that port in test runs and closes the hooks gap. Count ledger (addendum): after U67f the base is 27 migration files and the OpenAPI paths of `add-profile-routes`; U68 adds `0680_step_llm.sql` (28); this unit adds no migration and no route.

## Decisions

1. **checkMocks.** A node whose kind is `llm.extract`, `llm.generate` or `llm.decide` is needed like a block when reachable (key = node id, `missing` when absent or empty), and each `{ output }` is checked against `llmOutputSchema(node)` (the same Ajv schema check as a block's output; `detail` is `<path> <keyword>`, for example `/ required` and `/outcome enum`); an `{ error }` entry is accepted. A key that names another node kind stays `not_a_block`. The route's messages are unchanged: `TEST_MOCK_MISSING` keeps `A block node has no mock` (the code registry is frozen, D7).
2. **The mock port.** `createMockLlmPort(mocks)` answers `call` from the list of `call.nodeId` at index `call.stepAttempt - 1`: `responseRef` and `callId` are `mock:<nodeId>:<stepAttempt>`, `usage`, `snapshotReported`, `costMicros`, `currency` and `decisionId` are null and `reused` is false. `text` is stateless: it reads the node id and the attempt from the second and third `:`-separated parts of `mock:<nodeId>:<stepAttempt>` and returns `JSON.stringify` of that entry's `output`, so a replayed durable step reads the same text. A missing node, an exhausted list and an error entry fail `INTERPRETER_LLM_FAILED` with `details.reason` `mock_missing`, `mock_exhausted` and `mock_error` (with `mockCode`), message `mock <reason>`, never the entry's message. `testRunLlm(store)(mode, run)` refuses a mode other than `mock` with `INTERPRETER_NO_LLM` (`details.mode`), as `testRunInvokers` does, loads `run.mocksRef` on the first call and fails `INTERPRETER_LLM_FAILED` `mocks_unavailable` when the run has none.
3. **Wiring.** `main.ts` sets `llmFor: testRunLlm(store)` in the deps built for the interpreter and, when no egress is configured, leaves `pinsFor` unset, so a stub or live start is refused `llm_unavailable` (U68's start rule). U68p wires the real `llmFor` and `pinsFor` when egress is configured: it answers `mock` with `testRunLlm`'s port and the other modes with the real port.
4. **Hooks fail closed.** `HOOKLESS_KINDS` does not list the LLM kinds, so a placement builds a pipeline, and the action matrix allows a plain `continue`, so the matrix alone would let a hook run and its result be ignored. `execute` of the three runtimes therefore throws `INTERPRETER_LLM_FAILED` `hooks_unsupported` first when `services.hooks` is set, and `visit.ts` skips `runOwnPre` for an `llm.*` node, so no own hook runs either. A failure before the first `runStep` writes no step row (as a block that fails to resolve its arguments); the run records the error with `node` set.

## Interfaces

```ts
// src/interpreter/mocks.ts
export function createMockLlmPort(mocks: TestMocks): LlmPort;
export function testRunLlm(store: RunStore): NonNullable<InterpreterDeps["llmFor"]>;
// test/support/llm-runtime/mock-fixtures.ts
export const LLM_MOCKS: TestMocks;
export const PORT_MOCKS: TestMocks;
```

## Frozen tests

None is edited. These hold (run): `src/interpreter/mocks.test.ts` (`route null not_a_block`: a switch), `mocks-hooks.test.ts`, `mock-invoker.test.ts`, `src/api/test-run-routes.test.ts`, `src/api/test-run-refusals.test.ts` (U68's edits), `src/main.{mockruns,dryruns,codeRuns,runs}.test.ts`, `src/interpreter/hooks/*.test.ts`, `test/arch`. `flow-testing:56` (the `kind_unsupported` rows) is U68's.

## UNVERIFIED and verification

No criterion is stack-only and no provider wire shape is used. Ran (Node 24.22.2, scratch copy of main@65a542e3 with prototypes of U68 and this change): every case and row of `test-plan.md`, `tsc`, and 1,106 tests from `src/interpreter`, `src/runs`, `src/authoring`, `src/api`, `src/registry`, `src/runtimes`, `src/db`, `src/main.*` and `test/support`: 1,104 passed (the two failures read `deploy/compose.yaml` and the axe-core licence, which the scratch copy lacks). Each of these edits to the prototype fails the row named: no `runOwnPre` skip in `visit.ts` (H2, H3). Not run as the tests the tasks name: the route rows on the API harness (the route answers were run through `main`).
