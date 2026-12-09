# Verification: openspec:add-llm-mock-runs: PASS (round 1)

traceability: 12/12 criteria covered by a discriminating test

- Base: `f18fbcc594c40b7cbf93ce4d56664614af75db0e`
- Head: `a47c5da526829166f2c65e7489b0d45bed22d031`
- Implementer profiles: hy4
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `d696a9f470e9e0e724f5a929d1f56b12d134bd5a425a8f05eb6c8d3af01291d5`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.5 | base main@f18fbcc594 contained |
| 1 | integrity | ok | 620.1 | 11 sub-checks; scope: 13 changed file(s) |
| 2 | build | ok | 62.9 |  |
| 3 | tests | ok | 901.0 |  |
| 4 | traceability | ok | 0.4 | 12/12 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/interpreter/index.ts, src/interpreter/mocks.ts, src/interpreter/runtimes/llm.ts, src/interpreter/visit.ts, src/main.ts |
| 8 | s1 judge | ok | 0.7 | 9/12 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 253.8 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261209T1637Z-4d00/077-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261209T1637Z-4d00/078-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261209T1637Z-4d00/079-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261209T1637Z-4d00/080-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261209T1637Z-4d00/081-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261209T1637Z-4d00/082-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261209T1637Z-4d00/083-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 2 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/test-run-refusals.test.ts, src/interpreter/index.ts, src/interpreter/llm-hooks.test.ts, src/interpreter/llm-mock-run.test.ts, src/interpreter/mocks-llm.test.ts (+6 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3996 of 3996 base tests pass on the unit's code with its 6 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-3e0e5412 | flow-testing › Mocks are checked against the flow before a run exists › Valid mocks pass and are copied | covered | src.interpreter.mocks.test.ts::C-3e0e5412: a block the catalogue lacks is not schema checked (passed, pass_to_pass); src.interpreter.mocks.test.ts::C-3e0e5412: an error entry is a well formed mock (passed, pass_to_pass); src.interpreter.mocks.test.ts::C-3e0e5412: an unreachable block node needs no m... | - | 0.90 |
| C-3fb317e4 | flow-testing › Mocks are checked against the flow before a run exists › Each problem reason, ordering and the cap | covered | src.interpreter.mocks.test.ts::C-3fb317e4: a non object mocks value is one shape problem (passed, pass_to_pass); src.interpreter.mocks.test.ts::C-3fb317e4: absent and empty mock lists are missing problems (passed, pass_to_pass); src.interpreter.mocks.test.ts::C-3fb317e4: outputs that are not JSON ar... | - | - |
| C-81ab0867 | flow-testing › Mocks are checked against the flow before a run exists › Block hooks need mocks under their hook key | covered | src.interpreter.mocks-hooks.test.ts::C-81ab0867: a full set of hook mocks passes and is copied (passed, pass_to_pass); src.interpreter.mocks-hooks.test.ts::C-81ab0867: a hook mock is checked against the hook block (passed, pass_to_pass); src.interpreter.mocks-hooks.test.ts::C-81ab0867: a missing hoo... | - | - |
| C-e9735a31 | flow-testing › Mocks are checked against the flow before a run exists › LLM nodes need mocks that fit their output schema | covered | src.interpreter.mocks-llm.test.ts::C-e9735a31: LLM nodes need mocks that fit their output schema (passed, red_assertion) | - | 0.92 |
| C-e19890aa | flow-testing › The mock invoker answers from the mocks and nothing else › Entries by attempt, errors and no egress | covered | src.interpreter.mock-invoker.test.ts::C-e19890aa: error entries, missing nodes and exhausted lists fail (passed, pass_to_pass); src.interpreter.mock-invoker.test.ts::C-e19890aa: the mock invoker answers the entry at the attempt index (passed, pass_to_pass); src.interpreter.mock-invoker.test.ts::C-e1... | - | 0.87 |
| C-2e79b082 | flow-testing › The mock invoker answers from the mocks and nothing else › Mocks come from the stored run, in mock mode only | covered | src.interpreter.mock-invoker.test.ts::C-2e79b082: other modes and unavailable mocks are refused (passed, pass_to_pass); src.interpreter.mock-invoker.test.ts::C-2e79b082: the invoker answers from the mocks stored with the run (passed, pass_to_pass) | - | 0.90 |
| C-7d6b8ba9 | flow-testing › The mock invoker answers from the mocks and nothing else › A hook call is answered under its hook key | covered | src.interpreter.mocks-hooks.test.ts::C-7d6b8ba9: a hook call is answered under its hook key (passed, pass_to_pass) | - | 0.75 |
| C-5951fd35 | flow-testing › The mock invoker answers from the mocks and nothing else › The mock LLM port answers from the mocks and nothing else | covered | src.interpreter.mocks-llm.test.ts::C-5951fd35: The mock LLM port answers from the mocks and nothing else (passed, red_assertion) | - | 0.94 |
| C-2b34404c | hooks-runtime › Built-in runtimes hand their input and output to the hooks › The protocol of each runtime | covered | src.interpreter.hooks.runtimes.test.ts::C-2b34404c a block call carries generation attempt minus one above attempt 1 (passed, pass_to_pass); src.interpreter.hooks.runtimes.test.ts::C-2b34404c a code node runs the sandbox on the pre-hook input (passed, pass_to_pass); src.interpreter.hooks.runtimes.te... | - | - |
| C-d09d39e4 | hooks-runtime › Built-in runtimes hand their input and output to the hooks › A hook on an LLM node fails it closed before anything runs | covered | src.interpreter.llm-hooks.test.ts::C-d09d39e4 a hook on an LLM node fails it closed before anything runs (passed, red_assertion); src.interpreter.runtimes.llm.test.ts::C-d09d39e4 an LLM runtime refuses hooks before any hook, port call or step (passed, red_assertion) | - | 0.93 |
| C-ef3b47c1 | node-llm › The test route runs a flow with LLM nodes in mock mode only with LLM mocks that fit › A flow with LLM nodes runs in mock mode and needs its LLM mocks | covered | src.api.test-run-refusals.test.ts::C-ef3b47c1: A flow with LLM nodes runs in mock mode and needs its LLM mocks (passed, red_assertion) | - | 0.90 |
| C-67c24867 | node-llm › rf-1-core runs in mock mode and main wires the mock port › rf-1-core completes in mock mode through memory and through main | covered | src.interpreter.llm-mock-run.test.ts::C-67c24867 rf-1-core completes in mock mode on the memory store (passed, red_assertion); src.main.llmruns.test.ts::C-67c24867 rf-1-core completes in mock mode through main and wires the mock LLM port (passed, red_assertion) | - | 0.81 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-llm-mock-runs/.l4/ledger/r-20261209T1637Z-4d00.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-mock-runs/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/test-run-refusals.test.ts` |  | relevant | named in the spec |
| `src/interpreter/index.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/llm-hooks.test.ts` |  | relevant | new test file |
| `src/interpreter/llm-mock-run.test.ts` |  | relevant | new test file |
| `src/interpreter/mocks-llm.test.ts` |  | relevant | new test file |
| `src/interpreter/mocks.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/runtimes/llm.test.ts` |  | relevant | named in the spec |
| `src/interpreter/runtimes/llm.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/visit.ts` | interpreter | relevant | named in the spec |
| `src/main.llmruns.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/interpreter/index.ts, src/interpreter/mocks.ts, src/interpreter/runtimes/llm.ts, src/interpreter/visit.ts, src/main.ts

### Tests

4162 of 4162 passed, 0 failed, 0 errored, 0 skipped.
7 of 7 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-3e0e5412 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3fb317e4 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-81ab0867 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-e9735a31 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e19890aa | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2e79b082 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7d6b8ba9 | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5951fd35 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2b34404c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-d09d39e4 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ef3b47c1 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-67c24867 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-3e0e5412 | flow-testing › Mocks are checked against the flow before a run exists › Valid mocks pass and are copied | pass | pass | the judge passed it and a discriminating test passes |
| C-3fb317e4 | flow-testing › Mocks are checked against the flow before a run exists › Each problem reason, ordering and the cap | pass | pass | the judge passed it and a discriminating test passes |
| C-81ab0867 | flow-testing › Mocks are checked against the flow before a run exists › Block hooks need mocks under their hook key | pass | pass | the judge passed it and a discriminating test passes |
| C-e9735a31 | flow-testing › Mocks are checked against the flow before a run exists › LLM nodes need mocks that fit their output schema | pass | pass | the judge passed it and a discriminating test passes |
| C-e19890aa | flow-testing › The mock invoker answers from the mocks and nothing else › Entries by attempt, errors and no egress | pass | pass | the judge passed it and a discriminating test passes |
| C-2e79b082 | flow-testing › The mock invoker answers from the mocks and nothing else › Mocks come from the stored run, in mock mode only | pass | pass | the judge passed it and a discriminating test passes |
| C-7d6b8ba9 | flow-testing › The mock invoker answers from the mocks and nothing else › A hook call is answered under its hook key | pass | pass | the judge passed it and a discriminating test passes |
| C-5951fd35 | flow-testing › The mock invoker answers from the mocks and nothing else › The mock LLM port answers from the mocks and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-2b34404c | hooks-runtime › Built-in runtimes hand their input and output to the hooks › The protocol of each runtime | pass | pass | the judge passed it and a discriminating test passes |
| C-d09d39e4 | hooks-runtime › Built-in runtimes hand their input and output to the hooks › A hook on an LLM node fails it closed before anything runs | pass | pass | the judge passed it and a discriminating test passes |
| C-ef3b47c1 | node-llm › The test route runs a flow with LLM nodes in mock mode only with LLM mocks that fit › A flow with LLM nodes runs in mock mode and needs its LLM mocks | pass | pass | the judge passed it and a discriminating test passes |
| C-67c24867 | node-llm › rf-1-core runs in mock mode and main wires the mock port › rf-1-core completes in mock mode through memory and through main | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] testRunLlm port answers without consulting stored mocks when called with no tenant (spec gap) (criterion C-5951fd35): In src/interpreter/mocks.ts, testRunLlm's returned port resolves mock:{nodeId}:{stepAttempt} for any call with call.tenant === undefined (once run.mocksRef is non-null), without checking whether the node has a mock entry; a missing, exhausted or errored node therefore succeeds instead of failing mock_missing/mock_exhausted/mock_error. No scenario pins this tenant-less input.
- [minor, judge] checkMocks schema-checks hook mocks for llm.* nodes instead of reporting unknown_node (spec gap) (criterion C-81ab0867): A hook mock key naming an llm.* node (e.g. ex:pre:invoices.get@1) passes the not_a_block guard via isLlmNode and its entries are checked against llmOutputSchema, whereas code-hook and ghost hook keys are unknown_node. No scenario pins an llm.* hook mock key.
- [minor, judge] createMockLlmPort.text fails mock_missing on an error entry (spec gap) (criterion C-5951fd35): text throws mock_missing whenever the selected entry has no output, including error entries; the spec pins text only for output entries, so the behavior for error entries is unpinned.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.test-run-refusals.test.ts::C-ef3b47c1: A flow with LLM nodes runs in mock mode and needs its LLM mocks` (task 1.1): passed
- `src.interpreter.llm-hooks.test.ts::C-d09d39e4 a hook on an LLM node fails it closed before anything runs` (task 4.1): passed
- `src.interpreter.llm-mock-run.test.ts::C-67c24867 rf-1-core completes in mock mode on the memory store` (task 2.1): passed
- `src.interpreter.mocks-llm.test.ts::C-5951fd35: The mock LLM port answers from the mocks and nothing else` (task 2.1): passed
- `src.interpreter.mocks-llm.test.ts::C-e9735a31: LLM nodes need mocks that fit their output schema` (task 1.1): passed
- `src.interpreter.runtimes.llm.test.ts::C-d09d39e4 an LLM runtime refuses hooks before any hook, port call or step` (task 4.1): passed
- `src.main.llmruns.test.ts::C-67c24867 rf-1-core completes in mock mode through main and wires the mock LLM port` (task 3.1): passed
