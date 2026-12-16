Every test opens with `assert.equal(typeof <function under test>, "function")` per function it calls, wraps each call to new code (`attempt` sync, `settle` async) so a stub's throw fails by assertion, closes what it opens in `finally`, has no `.`, `[` or `::` in its name, and starts with the C-id of its scenario. Red tests import from the file the Interfaces header names, never from an `index.ts`. Rows: `test-plan.md`. A scenario with several tests gives each its C-id. A member this unit adds to an existing type (`NodeServices.context`, `InterpreterDeps.context`) is reached in red through a cast. No frozen test is edited. Helpers under `test/support/` are written in the green step. Timing: the crash rows wait at most 20 s through `waitForRun`; nothing else waits on a clock. No criterion is stack-only. Only `pnpm run test <path>` runs anything.

## 1. Rendering

- [x] 1.1 Write `src/runtimes/context/render.test.ts` first (`C-c0b9dd41`, row A1); then fill `CONTEXT_BLOCK_NOTE` and `renderContextBlock` in the scaffolded `src/runtimes/context/assemble.ts` (design decision 4). Run `pnpm run test src/runtimes/context/render.test.ts`.

## 2. The port: facts, decisions, event

- [x] 2.1 Write `src/runtimes/context/assemble.db.test.ts` first (five tests: `C-3aab6856` row A2, `C-a0413048` row A4, `C-0aa0cbfb` row A5, `C-3336389c` row A6, `C-05db87b6` rows A7 and A8) over the scaffolded rig; then fill `startContextRig` and the constants and flows of `test/support/context-assembly/rig.ts` (`test-plan.md` § Fixtures), and in `src/runtimes/context/assemble.ts` `readContextRequest` and `createContextPort` (`assemble` steps 1 to 4 and 8 and `render`; design decisions 2 to 4), and add the value export line of `createContextPort` to `src/runtimes/index.ts`. Run `pnpm run test src/runtimes/context/assemble.db.test.ts`, then `pnpm run test src/runtimes/context/render.test.ts`.

## 3. Age and budgets

- [x] 3.1 Write `src/runtimes/context/assemble-budgets.db.test.ts` first (two tests: `C-3dd7f2ec` row A9, `C-0856e974` rows A10 and A11); then add `parseMaxAge` and steps 0 and 5 to 7 of `assemble` (design decision 2). Run `pnpm run test src/runtimes/context/assemble-budgets.db.test.ts`, then `pnpm run test src/runtimes/context/assemble.db.test.ts`.

## 4. The runtime hook

- [x] 4.1 Write `src/interpreter/runtimes/context.test.ts` first (two tests: `C-7f148eae` row A3, `C-5df652b1` row A12) and `src/interpreter/runtimes/llm-context.test.ts` (`C-97abfeda`, row A19); then add `context?` to `NodeServices` and `InterpreterDeps` in `src/interpreter/types.ts`, `contextBlockOf` and `CONTEXT_REASONS` in `src/interpreter/runtimes/context.ts`, the named edit of `src/interpreter/runtimes/llm.ts` (each of the three runtimes calls `contextBlockOf` after its hooks, port, pin and input checks and builds `system` as the restated requirement says). Run `pnpm run test src/interpreter/runtimes/context.test.ts` and `pnpm run test src/interpreter/runtimes/llm-context.test.ts`, then as held checks `pnpm run test src/interpreter/runtimes/llm.test.ts`, `pnpm run test src/interpreter/llm-run.test.ts` and `pnpm run test src/interpreter/llm-hooks.test.ts`.

## 5. Wiring and the run

- [x] 5.1 Write `src/interpreter/context-run.test.ts` (`C-5ce05261`, row A13), `src/main.context.test.ts` (`C-5ce05261`, row A14) and `src/runtimes/context/stub-run.db.test.ts` (`C-b50a6dec`, one test: row A17, then row A18) first; then make the named edit of the `NodeServices` literal in `src/interpreter/visit.ts` and of the interpreter-deps block in `src/main.ts` (design decision 7). Run the three files, then as held checks `pnpm run test src/main.runs.test.ts`, `pnpm run test src/main.dryruns.test.ts`, `pnpm run test src/main.mockruns.test.ts`, `pnpm run test src/interpreter/execute.test.ts`, `pnpm run test src/interpreter/execute-failures.test.ts` and `pnpm run test test/arch`.

## 6. The crash proof

- [x] 6.1 Write `src/runtimes/context/crash.test.ts` first (two tests: `C-0b195e80` row A15, `C-280f29fc` row A16); then fill `start` in `test/support/crash/context-scenario.ts` (design decision 9); no production code is new. Run `pnpm run test src/runtimes/context/crash.test.ts`, then `pnpm run test src/runtimes` and `pnpm run test src/interpreter`.
