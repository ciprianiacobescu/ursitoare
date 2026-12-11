# Verification: openspec:add-web-llm-mocks: FAIL (round 1)

traceability: not checked (an earlier step failed)

- Base: `efbc124fe158ec2bf4e5ffa0dd52551121c93e70`
- Head: `1a9c51a607cb7fa0fd4817549cc4aa538c5daca3`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 0 call(s), prompt sha256 `-`

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base main@efbc124fe1 contained |
| 1 | integrity | failed | 1928.9 | a pre-existing test fails on the unit's code; scope: 12 changed file(s) |
| 2 | build | not_run | 0.0 | an earlier step failed |
| 3 | tests | not_run | 0.0 | an earlier step failed |
| 4 | traceability | not_run | 0.0 | an earlier step failed |
| 4a | audit sampling | not_run | 0.0 | an earlier step failed |
| 5 | ui test generation | not_run | 0.0 | an earlier step failed |
| 6 | quality | not_run | 0.0 | an earlier step failed |
| 8 | s1 judge | not_run | 0.0 | an earlier step failed |
| 9 | judge | not_run | 0.0 | an earlier step failed |
| 10 | aggregation | ok | 0.0 | FAIL |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 5 task(s): red and green compared |
| test path freeze | ok | 5 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/journeys/m4-runs.test.ts, test/journeys/m5-code-hooks.test.ts, web/src/runs/TestRunPanel.tsx, web/src/runs/llm-mock-panels.test.ts, web/src/runs/messages.ts (+4 more) |
| tdd history | ok | 5 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | failed | 4163 of 4164 base tests pass on the unit's code with its 7 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (named by the task text, plan:m9@0db43ba46c5d12b4)
- test.journeys.m5-code-hooks.test.ts::C-1f095289 alice and bob run demo-hooks and alice meets the X3 rule (named by the task text, plan:m9@0db43ba46c5d12b4)
- web.src.runs.test-run.test.ts::C-c7363684: testRunFormErrors explains missing and invalid mocks (named by the task text, plan:m9@0db43ba46c5d12b4)

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm_mocks.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-mocks/.l4/ledger/r-20261211T0700Z-243f.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-mocks/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/journeys/m4-runs.test.ts` |  | relevant | named in the spec |
| `test/journeys/m5-code-hooks.test.ts` |  | relevant | named in the spec |
| `web/src/runs/TestRunPanel.tsx` | web | relevant | named in the spec |
| `web/src/runs/llm-mock-panels.test.ts` |  | relevant | new test file |
| `web/src/runs/messages.ts` | web | relevant | named in the spec |
| `web/src/runs/mock-missing-text.test.ts` |  | relevant | new test file |
| `web/src/runs/mock-rows-llm.test.ts` |  | relevant | new test file |
| `web/src/runs/mock-rows.ts` | web | relevant | named in the spec |
| `web/src/runs/test-run.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not run.

### Tests

Tests-ran check not run.

## Criteria

None judged.

## Findings

- [blocker, deterministic] a pre-existing test fails on the unit's code: web.src.runs.test-run.test.ts::C-c7363684: testRunFormErrors explains refusals of the engine (AssertionError: a problem without a node names the mocks)

## Fix unit

Fix unit 1 is created for these tasks:
- F-2813828d a pre-existing test fails on the unit's code

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.runs.llm-mock-panels.test.ts::C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not` (task 4.1): not in the report
- `web.src.runs.mock-missing-text.test.ts::C-05503a05 the missing-mock text names every node` (task 5.1): not in the report
- `web.src.runs.mock-rows-llm.test.ts::C-6d1d5895 A refusal of the engine is noted on the rows it names` (task 3.1): not in the report
- `web.src.runs.mock-rows-llm.test.ts::C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks` (task 1.1): not in the report
- `web.src.runs.mock-rows-llm.test.ts::C-94b40ff0 A starting answer is seeded once into an untouched text` (task 2.1): not in the report
- `web.src.runs.mock-rows-llm.test.ts::C-9d92e3e9 LLM answers write and read the same text as block answers` (task 1.1): not in the report

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.models-part.test.ts::C-7f74b022 P6 the models part starts with an empty env and closes (task 1.1 green attempt 1)
- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 2.1 green attempt 1)
- src.cli.setup.bootstrap-chain.test.ts::C-d5ac552b five steps twice on a fresh cluster (task 2.1 green attempt 1)
- src.sandbox.deadline.test.ts::C-8bb9cb9b: the watchdog message names a custom grace (task 3.1 red attempt 1)
- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 4.1 red attempt 1)
