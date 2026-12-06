# Verification: openspec:add-exit11-ladder: PASS (round 1)

traceability: 5/5 criteria covered by a discriminating test

- Base: `550d1af25546576f2cd51ad0759a1c9c4898b829`
- Head: `7febccba412f4b206902dfdd1d71a9c12488dcc5`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge, 1 call(s), prompt sha256 `757a2e2bfed50553d3883f58fd5552dcadb816c82fe36c4ae68f5f0eac6daf51`
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@550d1af255 contained |
| 1 | integrity | ok | 336.0 | 11 sub-checks; scope: 13 changed file(s) |
| 2 | build | ok | 38.4 |  |
| 3 | tests | ok | 564.7 |  |
| 4 | traceability | ok | 0.2 | 5/5 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_stack_conformance.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/45-exit11.sh, test/support/stack/exit11.ts |
| 8 | s1 judge | ok | 0.2 | 4/5 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 125.7 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261206T0828Z-7a86/043-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261206T0828Z-7a86/044-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261206T0828Z-7a86/045-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261206T0828Z-7a86/046-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261206T0828Z-7a86/047-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261206T0828Z-7a86/048-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261206T0828Z-7a86/049-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 1 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/45-exit11.sh, test/support/stack/entry-points.test.ts, test/support/stack/exit11-docs.test.ts, test/support/stack/exit11-entry.test.ts, test/support/stack/exit11-run.test.ts (+2 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3614 of 3614 base tests pass on the unit's code with its 6 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-90aa448b | test-fake-llm › A call is complete only when it streamed through the brokered path › A call and a rung are judged by the rows | covered | test.support.stack.exit11.test.ts::C-90aa448b call rows K1 to K5: clean status and headers (passed, red_assertion); test.support.stack.exit11.test.ts::C-90aa448b call rows K6 to K12: span stops error and ordering (passed, red_assertion); test.support.stack.exit11.test.ts::C-90aa448b rung rows Q1 to ... | - | 0.94 |
| C-cee7bbed | test-fake-llm › A rung makes its calls through the broker, the vault and the proxy and records one row › A rung through the fake egress and each way it fails | covered | test.support.stack.exit11-run.test.ts::C-cee7bbed R1 a rung of one call writes its complete row (passed, red_assertion); test.support.stack.exit11-run.test.ts::C-cee7bbed R2 a rung of four calls writes four complete rows (passed, red_assertion); test.support.stack.exit11-run.test.ts::C-cee7bbed R3 a... | - | - |
| C-7df7325c | test-fake-llm › The verdict names the highest rung with no problem, no restart and no OOM kill › The verdict over rows, restarts and missing files | covered | test.support.stack.exit11-run.test.ts::C-7df7325c W1 the verdict reads the rung files and stops when one is missing (passed, red_assertion); test.support.stack.exit11-run.test.ts::C-7df7325c W2 a restart in rung four stops the ladder at rung two (passed, red_assertion); test.support.stack.exit11-run... | - | 0.93 |
| C-8053bc93 | test-fake-llm › The entry follows the entry rules and its step is a clean stack step › The entry answers a bad mode, the step is clean and the tests assert the line | covered | test.support.stack.exit11-entry.test.ts::C-8053bc93 each altered step copy names its row (passed, red_assertion); test.support.stack.exit11-entry.test.ts::C-8053bc93 the Python file holds the ladder test that asserts the verdict line (passed, red_assertion); test.support.stack.exit11-entry.test.ts::... | - | 0.92 |
| C-40e8b728 | test-fake-llm › The documents name the exit-11 step › The documents name the exit-11 step | covered | test.support.stack.exit11-docs.test.ts::C-40e8b728 The documents name the exit-11 step (passed, red_assertion) | - | 0.91 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/testing.md` |  | none | exempt: harness, spec or documentation path |
| `e2e/test_stack_conformance.py` |  | relevant | named in the spec |
| `openspec/changes/add-exit11-ladder/.l4/ledger/r-20261206T0547Z-c53a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-exit11-ladder/.l4/ledger/r-20261206T0828Z-7a86.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-exit11-ladder/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/45-exit11.sh` | scripts | relevant | named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/stack/entry-points.test.ts` |  | relevant | named in the spec |
| `test/support/stack/exit11-docs.test.ts` |  | relevant | new test file |
| `test/support/stack/exit11-entry.test.ts` |  | relevant | new test file |
| `test/support/stack/exit11-run.test.ts` |  | relevant | new test file |
| `test/support/stack/exit11.test.ts` |  | relevant | new test file |
| `test/support/stack/exit11.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/45-exit11.sh, test/support/stack/exit11.ts

### Tests

3796 of 3796 passed, 0 failed, 0 errored, 0 skipped.
23 of 23 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-90aa448b | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cee7bbed | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-7df7325c | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8053bc93 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-40e8b728 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-90aa448b | test-fake-llm › A call is complete only when it streamed through the brokered path › A call and a rung are judged by the rows | pass | pass | the judge passed it and a discriminating test passes |
| C-cee7bbed | test-fake-llm › A rung makes its calls through the broker, the vault and the proxy and records one row › A rung through the fake egress and each way it fails | pass | pass | the judge passed it and a discriminating test passes |
| C-7df7325c | test-fake-llm › The verdict names the highest rung with no problem, no restart and no OOM kill › The verdict over rows, restarts and missing files | pass | pass | the judge passed it and a discriminating test passes |
| C-8053bc93 | test-fake-llm › The entry follows the entry rules and its step is a clean stack step › The entry answers a bad mode, the step is clean and the tests assert the line | pass | pass | the judge passed it and a discriminating test passes |
| C-40e8b728 | test-fake-llm › The documents name the exit-11 step › The documents name the exit-11 step | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.stack.exit11-docs.test.ts::C-40e8b728 The documents name the exit-11 step` (task 3.2): passed
- `test.support.stack.exit11-entry.test.ts::C-8053bc93 each altered step copy names its row` (task 3.1): passed
- `test.support.stack.exit11-entry.test.ts::C-8053bc93 the Python file holds the ladder test that asserts the verdict line` (task 3.1): passed
- `test.support.stack.exit11-entry.test.ts::C-8053bc93 the entry answers a bad mode and its step is clean` (task 3.1): passed
- `test.support.stack.exit11-entry.test.ts::C-8053bc93 the step loops over the rungs between its snapshots` (task 3.1): passed
- `test.support.stack.exit11-run.test.ts::C-7df7325c W1 the verdict reads the rung files and stops when one is missing` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-7df7325c W2 a restart in rung four stops the ladder at rung two` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-7df7325c W3 a missing snapshot names the file and stops at rung one` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-7df7325c W4 an unreadable rung file is a problem at rung one` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-7df7325c W5 a verdict without its directories fails instead of passing` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R1 a rung of one call writes its complete row` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R2 a rung of four calls writes four complete rows` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R3 a refused vault put fails before any call` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R4 a 503 answer fails the rung` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R5 an instant stream fails on its span` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R6 a closed target answers 502 without a credential` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R7 a bad mode answers the usage and writes no file` (task 2.1): passed
- `test.support.stack.exit11-run.test.ts::C-cee7bbed R8 a run without its directories fails with its line` (task 2.1): passed
- `test.support.stack.exit11.test.ts::C-7df7325c verdict rows V1 to V3: clean restart and failing rung` (task 1.1): passed
- `test.support.stack.exit11.test.ts::C-7df7325c verdict rows V4 to V7: missing rungs restarts and incomplete` (task 1.1): passed
- `test.support.stack.exit11.test.ts::C-90aa448b call rows K1 to K5: clean status and headers` (task 1.1): passed
- `test.support.stack.exit11.test.ts::C-90aa448b call rows K6 to K12: span stops error and ordering` (task 1.1): passed
- `test.support.stack.exit11.test.ts::C-90aa448b rung rows Q1 to Q4: row shape and rungOk` (task 1.1): passed
