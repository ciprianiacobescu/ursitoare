Every test opens with `assert.equal(typeof <function under test>, "function")` per function it calls, wraps each call to new code (`attempt` sync, `settle` async: `p.then((v) => v, (e: unknown) => e)`) so a stub's throw fails by assertion, closes what it opens in `finally`, has no `.`, `[` or `::` in its name, and starts with the C-id of its scenario (printed below, derived from capability, requirement and scenario names). Red tests import from the file the Interfaces header names, never from an `index.ts`. Rows: `test-plan.md`. A scenario with several tests gives all of them its C-id. No frozen test is edited. No criterion is stack-only. Only `pnpm run test <path>` runs anything.

## 1. The mock checks of LLM nodes

- [x] 1.1 Write `test/support/llm-runtime/mock-fixtures.ts` (the helper of the Interfaces, values of `test-plan.md` § Fixtures) and `src/interpreter/mocks-llm.test.ts` with one test first ("LLM nodes need mocks that fit their output schema" (`C-e9735a31`), cases M1 to M6); in `src/api/test-run-refusals.test.ts` add "A flow with LLM nodes runs in mock mode and needs its LLM mocks" (`C-ef3b47c1`, rows T1 to T3). Then make `checkMocks` in `src/interpreter/mocks.ts` need a non-empty list for each reachable `llm.extract`, `llm.generate` and `llm.decide` node and check each `{ output }` against `llmOutputSchema` (design decision 1). Run both files and `pnpm run test src/interpreter/mocks.test.ts`, `src/interpreter/mocks-hooks.test.ts` and `src/api/test-run-routes.test.ts` (frozen)

## 2. The mock port

- [ ] 2.1 Add to `src/interpreter/mocks-llm.test.ts` first "The mock LLM port answers from the mocks and nothing else" (`C-5951fd35`, rows P1 to P7) and write `src/interpreter/llm-mock-run.test.ts` (`C-67c24867`, the memory half of the whole-flow rows; it fails because `testRunLlm` is a stub); then add `createMockLlmPort` and `testRunLlm` to `src/interpreter/mocks.ts` and their value export line to `src/interpreter/index.ts` (design decision 2). Run the file

## 3. The whole flow

- [ ] 3.1 Write `src/main.llmruns.test.ts` first ("rf-1-core completes in mock mode through memory and through main" (`C-67c24867`), the main half, in the pattern of `src/main.mockruns.test.ts::C-28603f65 main binds the interpreter before launching and completes a mock run`); then set `llmFor: testRunLlm(store)` in the interpreter deps of `src/main.ts` (design decision 3). Run it and `pnpm run test src/interpreter/llm-mock-run.test.ts`, `src/main.mockruns.test.ts` and `src/main.dryruns.test.ts` (frozen)

## 4. Hooks fail closed

- [ ] 4.1 Write `src/interpreter/llm-hooks.test.ts` first ("A hook on an LLM node fails it closed before anything runs" (`C-d09d39e4`), rows H1 to H6) and add to `src/interpreter/runtimes/llm.test.ts` a test with the same id for row F8; then refuse `services.hooks` first in `src/interpreter/runtimes/llm.ts` and skip `runOwnPre` for an `llm.*` node in `src/interpreter/visit.ts` (design decision 4). Run both files and, as the whole-unit check, `pnpm run test src/interpreter`, `src/main.llmruns.test.ts` and `src/api/test-run-refusals.test.ts`
