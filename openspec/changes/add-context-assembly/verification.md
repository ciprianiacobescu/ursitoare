# Verification: openspec:add-context-assembly: PASS (round 1)

traceability: 17/17 criteria covered by a discriminating test

- Base: `3e51aeae89539ecb53150eab36aaa2017e8c4e21`
- Head: `23b48bb24d5ff03e4a1ae2ef4f8b7b8abde325f4`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `fe0b6bcd27775d2579140dca89745b60d239dad1d6d4e201b13a97f51a53e612`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@3e51aeae89 contained |
| 1 | integrity | ok | 426.9 | 11 sub-checks (+1 unfrozen by human answers); scope: 22 changed file(s) |
| 2 | build | ok | 44.2 |  |
| 3 | tests | ok | 684.7 |  |
| 4 | traceability | ok | 0.3 | 17/17 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/interpreter/runtimes/context.ts, src/interpreter/runtimes/llm.ts, src/interpreter/types.ts, src/interpreter/visit.ts, src/main.ts and 4 more |
| 8 | s1 judge | ok | 0.6 | 14/17 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 194.2 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261216T1121Z-6722/014-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261216T1121Z-6722/015-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261216T1121Z-6722/016-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261216T1121Z-6722/017-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261216T1121Z-6722/018-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261216T1121Z-6722/019-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261216T1121Z-6722/020-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 6 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/interpreter/context-run.test.ts, src/interpreter/runtimes/context.test.ts, src/interpreter/runtimes/context.ts, src/interpreter/runtimes/llm-context.test.ts, src/interpreter/runtimes/llm.ts (+13 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4248 of 4248 base tests pass on the unit's code with its 8 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/runtimes/context/crash.test.ts kept at head for the run (task 6.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/runtimes/context/crash.test.ts (task 6.1, unfrozen by Q-001 (agent))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-c0b9dd41 | context-sources › The approved facts render as one delimited block › Rendering is fixed | covered | src.runtimes.context.render.test.ts::C-c0b9dd41 a fact text is never altered (passed, red_assertion); src.runtimes.context.render.test.ts::C-c0b9dd41 renderContextBlock fixes the delimiters and the note (passed, red_assertion) | - | 0.78 |
| C-3aab6856 | context-sources › The read check carries the declared tier › The tier sent to the policy follows the declaration | covered | src.runtimes.context.assemble.db.test.ts::C-3aab6856 the tier sent to the policy follows the declaration (passed, red_assertion) | - | 0.89 |
| C-7f148eae | context-sources › A context node assembles in its own durable step and keeps provenance only › No context entries and mock mode change nothing | covered | src.interpreter.runtimes.context.test.ts::C-7f148eae no context entries and mock mode change nothing (passed, red_assertion) | - | 0.88 |
| C-a0413048 | context-sources › A context node assembles in its own durable step and keeps provenance only › A fact reaches the call and the step stores provenance only | covered | src.runtimes.context.assemble.db.test.ts::C-a0413048 a fact reaches the call and the step stores provenance only (passed, red_assertion) | - | 0.78 |
| C-0aa0cbfb | context-sources › A context node assembles in its own durable step and keeps provenance only › Entries keep their declared order and a source is read once | covered | src.runtimes.context.assemble.db.test.ts::C-0aa0cbfb entries keep their declared order and a source is read once (passed, red_assertion) | - | 0.91 |
| C-3336389c | context-sources › A denied fact is absent and an unreadable one fails the step › A denial is absence | covered | src.runtimes.context.assemble.db.test.ts::C-3336389c a denial is absence (passed, red_assertion) | - | 0.91 |
| C-05db87b6 | context-sources › A denied fact is absent and an unreadable one fails the step › Missing, retired and unreadable facts fail the step with a reason | covered | src.runtimes.context.assemble.db.test.ts::C-05db87b6 missing retired and unreadable facts fail with a reason (passed, red_assertion) | - | 0.72 |
| C-3dd7f2ec | context-sources › Age and budgets fail the step and nothing is cut › Age is measured from the head version | covered | src.runtimes.context.assemble-budgets.db.test.ts::C-3dd7f2ec age is measured from the head version (passed, red_assertion) | - | 0.85 |
| C-0856e974 | context-sources › Age and budgets fail the step and nothing is cut › Budgets fail, nothing is cut and a malformed entry is invalid | covered | src.runtimes.context.assemble-budgets.db.test.ts::C-0856e974 budgets fail nothing is cut and a malformed entry is invalid (passed, red_assertion) | - | 0.92 |
| C-5df652b1 | context-sources › The runtime asks the port and fails closed without one › The runtime runs the step once, before its attempts, and checks its preconditions first | covered | src.interpreter.runtimes.context.test.ts::C-5df652b1 the runtime runs the context step once before its attempts and checks preconditions first (passed, red_assertion) | - | - |
| C-5ce05261 | context-sources › The interpreter hands the port to the node and main binds it › The port reaches the node and its failures reach the run | covered | src.interpreter.context-run.test.ts::C-5ce05261 the interpreter hands the port to the node and its failures reach the run (passed, red_assertion); src.main.context.test.ts::C-5ce05261 main binds the context port over the database pool (passed, red_assertion) | - | - |
| C-0b195e80 | context-sources › A crash leaves the facts of the recorded step and at-least-once records › A kill after the context step reuses the recorded versions | covered | src.runtimes.context.crash.test.ts::C-0b195e80 killed after the context step the recorded versions are rendered (passed, red_assertion) | - | 0.90 |
| C-280f29fc | context-sources › A crash leaves the facts of the recorded step and at-least-once records › A kill inside the context step runs it again | covered | src.runtimes.context.crash.test.ts::C-280f29fc killed inside the context step it runs again with at-least-once records (passed, red_assertion) | - | 0.92 |
| C-b50a6dec | context-sources › A stub run sends the approved fact to the provider › The fake LLM sees the fact and a changed fact is a journal mismatch | covered | src.runtimes.context.stub-run.db.test.ts::C-b50a6dec a stub run sends the approved fact to the provider and a changed fact is a journal mismatch (passed, red_assertion) | - | 0.91 |
| C-b9630fa2 | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › Extract, generate and decide build their calls and answer | covered | src.interpreter.runtimes.llm.test.ts::C-b9630fa2 extract generate and decide build their calls and answer (passed, pass_to_pass) | - | 0.85 |
| C-1eb3fd5d | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › A fenced or invalid answer is retried with the error text and the retries are bounded | covered | src.interpreter.runtimes.llm.test.ts::C-1eb3fd5d a fenced or invalid answer is retried with the error text and the retries are bounded (passed, pass_to_pass) | - | 0.91 |
| C-97abfeda | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › The context block sits between the instructions and the suffix | covered | src.interpreter.runtimes.llm-context.test.ts::C-97abfeda the context block sits between the instructions and the suffix (passed, red_assertion) | - | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-context-assembly/.l4/ledger/r-20261216T0057Z-c4de.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-assembly/.l4/ledger/r-20261216T1121Z-6722.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-assembly/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-assembly/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/interpreter/context-run.test.ts` |  | relevant | new test file |
| `src/interpreter/runtimes/context.test.ts` |  | relevant | new test file |
| `src/interpreter/runtimes/context.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/runtimes/llm-context.test.ts` |  | relevant | new test file |
| `src/interpreter/runtimes/llm.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/types.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/visit.ts` | interpreter | relevant | named in the spec |
| `src/main.context.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `src/runtimes/context/assemble-budgets.db.test.ts` |  | relevant | new test file |
| `src/runtimes/context/assemble.db.test.ts` |  | relevant | new test file |
| `src/runtimes/context/assemble.ts` | runtimes | relevant | named in the spec |
| `src/runtimes/context/crash.test.ts` |  | relevant | new test file |
| `src/runtimes/context/render.test.ts` |  | relevant | new test file |
| `src/runtimes/context/stub-run.db.test.ts` |  | relevant | new test file |
| `src/runtimes/index.ts` | runtimes | relevant | named in the spec |
| `test/support/context-assembly/rig.ts` | test | relevant | named in the spec |
| `test/support/crash/context-scenario.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/interpreter/runtimes/context.ts, src/interpreter/runtimes/llm.ts, src/interpreter/types.ts, src/interpreter/visit.ts, src/main.ts and 4 more

### Tests

4450 of 4450 passed, 0 failed, 0 errored, 0 skipped.
17 of 17 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-c0b9dd41 | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3aab6856 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7f148eae | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a0413048 | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0aa0cbfb | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3336389c | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05db87b6 | ok | 0.720 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3dd7f2ec | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0856e974 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5df652b1 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5ce05261 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-0b195e80 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-280f29fc | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b50a6dec | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b9630fa2 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1eb3fd5d | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-97abfeda | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-c0b9dd41 | context-sources › The approved facts render as one delimited block › Rendering is fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-3aab6856 | context-sources › The read check carries the declared tier › The tier sent to the policy follows the declaration | pass | pass | the judge passed it and a discriminating test passes |
| C-7f148eae | context-sources › A context node assembles in its own durable step and keeps provenance only › No context entries and mock mode change nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-a0413048 | context-sources › A context node assembles in its own durable step and keeps provenance only › A fact reaches the call and the step stores provenance only | pass | pass | the judge passed it and a discriminating test passes |
| C-0aa0cbfb | context-sources › A context node assembles in its own durable step and keeps provenance only › Entries keep their declared order and a source is read once | pass | pass | the judge passed it and a discriminating test passes |
| C-3336389c | context-sources › A denied fact is absent and an unreadable one fails the step › A denial is absence | pass | pass | the judge passed it and a discriminating test passes |
| C-05db87b6 | context-sources › A denied fact is absent and an unreadable one fails the step › Missing, retired and unreadable facts fail the step with a reason | pass | pass | the judge passed it and a discriminating test passes |
| C-3dd7f2ec | context-sources › Age and budgets fail the step and nothing is cut › Age is measured from the head version | pass | pass | the judge passed it and a discriminating test passes |
| C-0856e974 | context-sources › Age and budgets fail the step and nothing is cut › Budgets fail, nothing is cut and a malformed entry is invalid | pass | pass | the judge passed it and a discriminating test passes |
| C-5df652b1 | context-sources › The runtime asks the port and fails closed without one › The runtime runs the step once, before its attempts, and checks its preconditions first | pass | pass | the judge passed it and a discriminating test passes |
| C-5ce05261 | context-sources › The interpreter hands the port to the node and main binds it › The port reaches the node and its failures reach the run | pass | pass | the judge passed it and a discriminating test passes |
| C-0b195e80 | context-sources › A crash leaves the facts of the recorded step and at-least-once records › A kill after the context step reuses the recorded versions | pass | pass | the judge passed it and a discriminating test passes |
| C-280f29fc | context-sources › A crash leaves the facts of the recorded step and at-least-once records › A kill inside the context step runs it again | pass | pass | the judge passed it and a discriminating test passes |
| C-b50a6dec | context-sources › A stub run sends the approved fact to the provider › The fake LLM sees the fact and a changed fact is a journal mismatch | pass | pass | the judge passed it and a discriminating test passes |
| C-b9630fa2 | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › Extract, generate and decide build their calls and answer | pass | pass | the judge passed it and a discriminating test passes |
| C-1eb3fd5d | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › A fenced or invalid answer is retried with the error text and the retries are bounded | pass | pass | the judge passed it and a discriminating test passes |
| C-97abfeda | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › The context block sits between the instructions and the suffix | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] assemble dedupes entries before shape validation (spec gap) (criterion C-0856e974): assemble applies distinctEntries (first entry of a source wins; a repeat and its budget ignored) before validShape, so a repeated source whose duplicate entry declares an invalid source, max_age or max_tokens is silently dropped instead of failing context_invalid. The spec lists shape validation as step 0 before any read, and no scenario pins down a repeated-but-invalid entry, so two reasonable implementations differ here.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.interpreter.context-run.test.ts::C-5ce05261 the interpreter hands the port to the node and its failures reach the run` (task 5.1): passed
- `src.interpreter.runtimes.context.test.ts::C-5df652b1 the runtime runs the context step once before its attempts and checks preconditions first` (task 4.1): passed
- `src.interpreter.runtimes.context.test.ts::C-7f148eae no context entries and mock mode change nothing` (task 4.1): passed
- `src.interpreter.runtimes.llm-context.test.ts::C-97abfeda the context block sits between the instructions and the suffix` (task 4.1): passed
- `src.main.context.test.ts::C-5ce05261 main binds the context port over the database pool` (task 5.1): passed
- `src.runtimes.context.assemble-budgets.db.test.ts::C-0856e974 budgets fail nothing is cut and a malformed entry is invalid` (task 3.1): passed
- `src.runtimes.context.assemble-budgets.db.test.ts::C-3dd7f2ec age is measured from the head version` (task 3.1): passed
- `src.runtimes.context.assemble.db.test.ts::C-05db87b6 missing retired and unreadable facts fail with a reason` (task 2.1): passed
- `src.runtimes.context.assemble.db.test.ts::C-0aa0cbfb entries keep their declared order and a source is read once` (task 2.1): passed
- `src.runtimes.context.assemble.db.test.ts::C-3336389c a denial is absence` (task 2.1): passed
- `src.runtimes.context.assemble.db.test.ts::C-3aab6856 the tier sent to the policy follows the declaration` (task 2.1): passed
- `src.runtimes.context.assemble.db.test.ts::C-a0413048 a fact reaches the call and the step stores provenance only` (task 2.1): passed
- `src.runtimes.context.crash.test.ts::C-0b195e80 killed after the context step the recorded versions are rendered` (task 6.1): passed
- `src.runtimes.context.crash.test.ts::C-280f29fc killed inside the context step it runs again with at-least-once records` (task 6.1): passed
- `src.runtimes.context.render.test.ts::C-c0b9dd41 a fact text is never altered` (task 1.1): passed
- `src.runtimes.context.render.test.ts::C-c0b9dd41 renderContextBlock fixes the delimiters and the note` (task 1.1): passed
- `src.runtimes.context.stub-run.db.test.ts::C-b50a6dec a stub run sends the approved fact to the provider and a changed fact is a journal mismatch` (task 5.1): passed
