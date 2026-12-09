Every test opens with `assert.equal(typeof <function under test>, "function")` per function it calls, wraps each call to new code (`attempt` sync, `settle` async: `p.then((v) => v, (e: unknown) => e)`) so a stub's throw fails by assertion, closes what it opens in `finally` (rigs, fakes, pools, engines), has no `.`, `[` or `::` in its name, and starts with the C-id of its scenario (printed below, derived from capability, requirement and scenario names). A member that this unit adds to an existing type (`RunStore.putPayload`) is reached in red through a cast. Red tests import from the file the Interfaces header names, never from an `index.ts`. Rows: `test-plan.md` and `test-plan-errors.md`. Only `*.test.ts` files are test paths: helpers under `test/support/` are written in the green step. A task that changes a frozen test names it as `path::full title`. Timing: the crash rows wait at most 20 s through `waitForRun` and `waitFor`; nothing else waits on a clock. No criterion is stack-only. Only `pnpm run test <path>` runs anything.

## 1. putPayload

- [x] 1.1 Write `src/runs/store/put-payload.db.test.ts` first (two tests: "One value gives one digest and one row, and the same digest in the memory store" (`C-24627d9a`, row U1) and "An oversized or unstorable value is refused and stores nothing" (`C-5cae2f54`, row U2)), and in the same red step replace the `RunStore` literal of the helper of three frozen test files by a spread of the inner store (`design.md` § Frozen tests; typing only: each of their tests passes before and after, so none is named); then add `putPayload` to `RunStore` and `createRunStore` in `src/runs/store/run-store.ts` and to `createMemoryRunStore` in `src/runs/store/memory-store.ts` (design decision 5). Run the new file, then `pnpm run test src/runs/store/store-contract.test.ts`, `src/runs/store/isolation.test.ts`, `src/interpreter/authorize-rows.test.ts`, `src/interpreter/taint-rows.test.ts` and `src/interpreter/hooks/taint.test.ts`

## 2. The port: a permitted call and a stub run

- [ ] 2.1 Write the two tests first, over the scaffolded `test/support/llm-port/rig.ts`: `src/runtimes/llm/port.db.test.ts` ("A permitted call is decided, journaled before it is sent and answered by reference" (`C-baa07558`), row P1) and `src/runtimes/llm/stub-run.db.test.ts` ("A stub run of a one-node extract flow completes with one journal row and equal step columns" (`C-39ce983b`), row X1); then fill `startPortRig` and the rig's values in `test/support/llm-port/rig.ts` (`test-plan.md` § Fixtures) and create `src/runtimes/llm/port.ts` with `createLlmPort`: the principal, the request, `prepareCall`, `putPayload`, `journal.begin` with the labels of design decision 3, `sendCall` on the prepared object, `collectEvents`, the response payload, `journal.complete` and the outcome of design decision 2, plus `text`; add the value export lines of `src/runtimes/index.ts` (`createLlmPort`). Run both files

## 3. Refusals before the journal

- [ ] 3.1 Write `src/runtimes/llm/port-refusals.db.test.ts` first ("Unknown principals, missing pins and denials leave no journal row" (`C-a57b6888`), rows D1 to D4); then make `call` refuse a null pin, an unknown principal and a failing principal lookup before any decision row, and map `LLM_DENIED` to `INTERPRETER_LLM_DENIED` with `decisionId`. Run it

## 4. Reuse and the mismatch rule

- [ ] 4.1 Write `src/runtimes/llm/port-reuse.db.test.ts` first ("A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts" (`C-63860f56`), rows R1 to R6); then handle `begin` answering `reuse` (the record's reference, usage, snapshot, cost and call id, the new decision id, `reused: true`) and the refusal of a mismatch under `onJournalMismatch` `fail`. Run it

## 5. The error table

- [ ] 5.1 Write `src/runtimes/llm/port-errors.db.test.ts` first ("Each provider, call-path, journal and payload failure maps to one reason" (`C-70229305`), rows F1 to F21 of `test-plan-errors.md`); then add the mapping function (design decision 4) to `call` and `text`, and the `journal.fail` close after `begin` with `errorCode` and the swallowed rejection. Run it and `pnpm run test src/runtimes/llm/port.db.test.ts`, `port-refusals.db.test.ts` and `port-reuse.db.test.ts`

## 6. Pins

- [ ] 6.1 Write `src/runtimes/llm/pins.db.test.ts` first ("A held flow keeps its version, another follows the head and an unknown profile names its node" (`C-43b99045`), rows K1 to K3); then create `src/runtimes/llm/pins.ts` with `createPinsFor` (design decision 6) and add its export line to `src/runtimes/index.ts`. Run it

## 7. The wiring in main

- [ ] 7.1 Write `src/main.llmport.test.ts` first ("With egress stub and live runs reach the real port and without it they stay refused" (`C-261eaeb9`), rows M1 to M3); then make the named edit of `src/main.ts` (design decision 7). Run it and, as held checks, `pnpm run test src/main.llmruns.test.ts`, `src/main.dryruns.test.ts`, `src/main.mockruns.test.ts`, `src/main.codeblocks.test.ts`, `src/main.openapi-tools.test.ts` and `test/arch`

## 8. The crash proof

- [ ] 8.1 Write `src/runtimes/llm/crash.test.ts` first (two tests: "Killed after the answer, the call is reused on restart" (`C-f2b383bf`, row C1) and "Killed after the send, the call is issued again with both attempts kept" (`C-91804536`, row C2); the fakes run in the test process and their URLs go to the engine through `args`, so the counts survive the kill); then fill `start` in `test/support/crash/llm-scenario.ts` (design decision 8: the pool, `createRunStore`, `createLlmJournal`, the policy engine with `t-allow-llm`, the real gateway with `sendStream` wrapped to hit `after:llm.send`, `createLlmPort`, `pinsFor` answering `PINS`, `launchDurable` with `ctx.stepObserver`, `startRun` of `ONE_LLM` in mode `live`). Run it, then, as the whole-unit check, `pnpm run test src/runtimes`, `src/runs`, `src/interpreter` and `src/main.llmport.test.ts`
