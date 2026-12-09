# Verification: openspec:add-llm-node-runtimes: PASS (round 1)

traceability: 17/17 criteria covered by a discriminating test

- Base: `8ce36c8f4fcaa343283bbc0e415df305b86850ed`
- Head: `9c0175f9c1ec0decf2a3e1f807379331bd5187f0`
- Implementer profiles: deepseek-free, claude-sonnet, hy4
- Judge: mimo-go-judge-oc2, 7 call(s), prompt sha256 `4cd397479ff6a674d2aa5e7cf3afe4b135efc6060a6bc45dbe38e52ae4b71529`
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 2, repaired 2, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@8ce36c8f4f as 9c0175f9c1 (1 commit) |
| 1 | integrity | ok | 1234.4 | 11 sub-checks; scope: 34 changed file(s) |
| 2 | build | ok | 41.1 |  |
| 3 | tests | ok | 661.8 |  |
| 4 | traceability | ok | 0.3 | 17/17 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/authoring/format/doc-terms.ts, src/authoring/format/types.ts, src/authoring/validate/schema.ts, src/interpreter/errors.ts, src/interpreter/execute.ts and 11 more |
| 8 | s1 judge | ok | 1.5 | 14/17 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 2747.2 | 7 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261209T1234Z-a98d/081-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261209T1234Z-a98d/082-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261209T1234Z-a98d/083-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261209T1234Z-a98d/084-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261209T1234Z-a98d/085-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261209T1234Z-a98d/086-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261209T1234Z-a98d/087-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 7 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/test-run-refusals.test.ts, src/authoring/format/doc-terms.test.ts, src/authoring/format/doc-terms.ts, src/authoring/format/types.ts, src/authoring/validate/l1-llm-tuning.test.ts (+23 more) |
| tdd history | ok | 8 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3978 of 3978 base tests pass on the unit's code with its 12 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.api.test-run-refusals.test.ts::C-7d9b0050 kind_unsupported no longer lists code (named by the task text, plan:m9@f849315e52608894)
- src.api.test-run-refusals.test.ts::C-7d9b0050 versions, bodies and mocks are refused before a run exists (named by the task text, plan:m9@f849315e52608894)
- src.interpreter.registry.test.ts::C-f3de9ac6 built-in kinds are registered and the rest are not (named by the task text, plan:m9@f849315e52608894)
- src.interpreter.start.test.ts::C-d807f118 startRun refuses missing draft unsupported and unknown block versions (named by the task text, plan:m9@f849315e52608894)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@f849315e52608894)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@f849315e52608894)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@f849315e52608894)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-0ec8f597 | flow-format › The format is documented and the documentation is checked › The documentation names every term | covered | src.authoring.format.doc-terms.test.ts::C-0ec8f597 a document without the hooks term misses only hooks (passed, pass_to_pass); src.authoring.format.doc-terms.test.ts::C-0ec8f597 an empty document is missing every term (passed, pass_to_pass); src.authoring.format.doc-terms.test.ts::C-0ec8f597 documen... | - | 0.94 |
| C-03d54007 | flow-format › The format is documented and the documentation is checked › The documentation names the budget and abstain terms | covered | src.authoring.format.doc-terms.test.ts::C-03d54007 the documentation names the budget and abstain terms (passed, red_assertion) | - | 0.80 |
| C-de412456 | flow-testing › The test endpoint refuses what it cannot run › Who may test which flow | covered | src.api.test-run-refusals.test.ts::C-de412456 who may test which flow and what is refused before a run (passed, pass_to_pass); src.api.test-run-routes.test.ts::C-de412456 who may test which flow, and what is refused before a run (passed, pass_to_pass) | - | 0.88 |
| C-7d9b0050 | flow-testing › The test endpoint refuses what it cannot run › Versions, bodies, mocks and a runtime that is down | covered | src.api.test-run-refusals.test.ts::C-7d9b0050 an unsupported kind is refused and an LLM flow is not refused for its kinds (passed, red_assertion); src.api.test-run-refusals.test.ts::C-7d9b0050 kind_unsupported no longer lists code (passed, red_assertion); src.api.test-run-refusals.test.ts::C-7d9b005... | src.api.test-run-refusals.test.ts::C-7d9b0050 a failing enqueue and a missing runtime answer 503 (no proof that it discriminates (no red, audit or generated record)) | - |
| C-f3de9ac6 | interpreter › Node runtimes are registered once per kind › Built-in kinds and registration rules | covered | src.interpreter.registry.test.ts::C-f3de9ac6 built-in kinds are registered and the rest are not (passed, red_assertion); src.interpreter.registry.test.ts::C-f3de9ac6 the eight built-in kinds and their runtimes (passed, red_assertion) | src.interpreter.registry.test.ts::C-f3de9ac6 code is built in and runs codeRuntime (no proof that it discriminates (no red, audit or generated record)); src.interpreter.registry.test.ts::C-f3de9ac6 registration refuses duplicates and invalid runtimes (no proof that it discriminates (no red, audit or... | 0.92 |
| C-93074340 | interpreter › Node runtimes are registered once per kind › The three LLM kinds have their own runtimes | covered | src.interpreter.registry.test.ts::C-93074340 The three LLM kinds have their own runtimes (passed, red_assertion) | - | 0.76 |
| C-d807f118 | interpreter › A run starts only by registry id and hash › Refusals, enqueue and idempotence | covered | src.interpreter.start.test.ts::C-d807f118 an approval flow is refused for its kinds and an LLM flow starts in mock mode (passed, red_assertion); src.interpreter.start.test.ts::C-d807f118 startRun refuses missing draft unsupported and unknown block versions (passed, red_assertion) | src.interpreter.start.test.ts::C-d807f118 a rejected enqueue fails the run and reports it as unbound (no proof that it discriminates (no red, audit or generated record)); src.interpreter.start.test.ts::C-d807f118 startRun admits a validated flow with code nodes (no proof that it discriminates (no re... | - |
| C-4bb46ff2 | interpreter › A run starts only by registry id and hash › A flow with LLM nodes starts with pins outside mock mode | covered | src.interpreter.start.test.ts::C-4bb46ff2 A flow with LLM nodes starts with pins outside mock mode (passed, red_assertion) | - | 0.81 |
| C-b9630fa2 | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › Extract, generate and decide build their calls and answer | covered | src.interpreter.runtimes.llm.test.ts::C-b9630fa2 extract generate and decide build their calls and answer (passed, red_assertion) | - | 0.88 |
| C-1eb3fd5d | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › A fenced or invalid answer is retried with the error text and the retries are bounded | covered | src.interpreter.runtimes.llm.test.ts::C-1eb3fd5d a fenced or invalid answer is retried with the error text and the retries are bounded (passed, red_assertion) | - | 0.91 |
| C-f61fd05b | node-llm › A visit's calls are bounded by the node's budget › Call and cost budgets stop a visit | covered | src.interpreter.runtimes.llm.test.ts::C-f61fd05b call and cost budgets stop a visit (passed, pre_satisfied, accepted by the delegate (claude-fable-5-1 via claude-code) through Q-001: the check was inconclusive) | - | 0.94 |
| C-d72ff0bf | node-llm › A failing LLM node names a code and a reason and never provider or model text › Failures carry codes and reasons only | covered | src.interpreter.llm-errors.test.ts::C-d72ff0bf the five LLM error codes are interpreter codes (passed, red_assertion); src.interpreter.runtimes.llm.test.ts::C-d72ff0bf failures carry codes and reasons only (passed, pre_satisfied, accepted by the delegate (claude-fable-5-1 via claude-code) through Q-... | - | 0.86 |
| C-956c80f0 | node-llm › A run of LLM nodes reads its pins and writes the step's alias, snapshots and cost › A stub run keeps its pin, writes its cost and records the decision | covered | src.interpreter.llm-run.test.ts::C-956c80f0 a denied LLM call fails the run with a failed row and no cost (passed, red_assertion); src.interpreter.llm-run.test.ts::C-956c80f0 a mock LLM run completes without asking for an invoker (passed, red_assertion); src.interpreter.llm-run.test.ts::C-956c80f0 a... | - | 0.95 |
| C-40b66881 | node-llm › The L1 schema reads the node fields budget and abstain_outcome › Budget and abstain fields are checked in L1 | covered | src.authoring.validate.l1-llm-tuning.test.ts::C-40b66881 the L1 schema checks the node budget and abstain fields (passed, red_assertion) | - | 0.92 |
| C-f48b0c8c | run-data › A step is one row per attempt key › A step is recorded once per key, in its run's day | covered | src.runs.store.step-repository.test.ts::C-f48b0c8c step upsert records one row per attempt key (passed, pass_to_pass); src.runs.store.step-repository.test.ts::C-f48b0c8c step upsert refuses invalid steps and duplicate seq (passed, pass_to_pass) | - | - |
| C-101276df | run-data › A step is one row per attempt key › Steps page by seq and a payload belongs to the runs that reference it | covered | src.runs.store.step-repository.test.ts::C-101276df referencedBy reports only the run own payloads (passed, pass_to_pass); src.runs.store.step-repository.test.ts::C-101276df steps page by seq with an exclusive cursor (passed, pass_to_pass) | - | 0.90 |
| C-357a81a8 | run-data › A step is one row per attempt key › A step keeps its alias, snapshots and cost on both stores | covered | src.runs.store.step-llm.db.test.ts::C-357a81a8 a bad llm on a step is refused on both stores (passed, red_assertion); src.runs.store.step-llm.db.test.ts::C-357a81a8 a step keeps its alias snapshots and cost on both stores (passed, red_assertion) | - | 0.87 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/authoring/format.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-node-runtimes/.l4/ledger/r-20261209T1011Z-c8da.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-node-runtimes/.l4/ledger/r-20261209T1234Z-a98d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-node-runtimes/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-node-runtimes/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/test-run-refusals.test.ts` |  | relevant | named in the spec |
| `src/authoring/format/doc-terms.test.ts` |  | relevant | named in the spec |
| `src/authoring/format/doc-terms.ts` | authoring | relevant | named in the spec |
| `src/authoring/format/types.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/l1-llm-tuning.test.ts` |  | relevant | new test file |
| `src/authoring/validate/schema.ts` | authoring | relevant | named in the spec |
| `src/db/migrations/0680_step_llm.sql` | db | relevant | named in the spec |
| `src/interpreter/errors.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/execute.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/index.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/llm-errors.test.ts` |  | relevant | new test file |
| `src/interpreter/llm-run.test.ts` |  | relevant | new test file |
| `src/interpreter/registry.test.ts` |  | relevant | named in the spec |
| `src/interpreter/registry.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/runtimes/llm.test.ts` |  | relevant | new test file |
| `src/interpreter/runtimes/llm.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/start.test.ts` |  | relevant | named in the spec |
| `src/interpreter/start.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/types.ts` | interpreter | relevant | named in the spec |
| `src/interpreter/visit.ts` | interpreter | relevant | named in the spec |
| `src/runs/store/memory-store.ts` | runs | relevant | named in the spec |
| `src/runs/store/step-llm.db.test.ts` |  | relevant | new test file |
| `src/runs/store/step-repository.ts` | runs | relevant | named in the spec |
| `src/runs/store/types.ts` | runs | relevant | named in the spec |
| `src/runs/store/validate.ts` | runs | relevant | named in the spec |
| `test/support/llm-runtime/fixtures.ts` | test | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/authoring/format/doc-terms.ts, src/authoring/format/types.ts, src/authoring/validate/schema.ts, src/interpreter/errors.ts, src/interpreter/execute.ts and 11 more

### Tests

4155 of 4155 passed, 0 failed, 0 errored, 0 skipped.
18 of 18 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-0ec8f597 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-03d54007 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-de412456 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7d9b0050 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-f3de9ac6 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-93074340 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d807f118 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-4bb46ff2 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b9630fa2 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1eb3fd5d | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f61fd05b | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d72ff0bf | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-956c80f0 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-40b66881 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f48b0c8c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-101276df | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-357a81a8 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-0ec8f597 | flow-format › The format is documented and the documentation is checked › The documentation names every term | pass | pass | the judge passed it and a discriminating test passes |
| C-03d54007 | flow-format › The format is documented and the documentation is checked › The documentation names the budget and abstain terms | pass | pass | the judge passed it and a discriminating test passes |
| C-de412456 | flow-testing › The test endpoint refuses what it cannot run › Who may test which flow | pass | pass | the judge passed it and a discriminating test passes |
| C-7d9b0050 | flow-testing › The test endpoint refuses what it cannot run › Versions, bodies, mocks and a runtime that is down | pass | pass | the judge passed it and a discriminating test passes |
| C-f3de9ac6 | interpreter › Node runtimes are registered once per kind › Built-in kinds and registration rules | pass | pass | the judge passed it and a discriminating test passes |
| C-93074340 | interpreter › Node runtimes are registered once per kind › The three LLM kinds have their own runtimes | pass | pass | the judge passed it and a discriminating test passes |
| C-d807f118 | interpreter › A run starts only by registry id and hash › Refusals, enqueue and idempotence | pass | pass | the judge passed it and a discriminating test passes |
| C-4bb46ff2 | interpreter › A run starts only by registry id and hash › A flow with LLM nodes starts with pins outside mock mode | pass | pass | the judge passed it and a discriminating test passes |
| C-b9630fa2 | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › Extract, generate and decide build their calls and answer | pass | pass | the judge passed it and a discriminating test passes |
| C-1eb3fd5d | node-llm › The three runtimes build one fixed prompt and answer an object that matches the node's schema › A fenced or invalid answer is retried with the error text and the retries are bounded | pass | pass | the judge passed it and a discriminating test passes |
| C-f61fd05b | node-llm › A visit's calls are bounded by the node's budget › Call and cost budgets stop a visit | pass | pass | the judge passed it and a discriminating test passes |
| C-d72ff0bf | node-llm › A failing LLM node names a code and a reason and never provider or model text › Failures carry codes and reasons only | pass | pass | the judge passed it and a discriminating test passes |
| C-956c80f0 | node-llm › A run of LLM nodes reads its pins and writes the step's alias, snapshots and cost › A stub run keeps its pin, writes its cost and records the decision | pass | pass | the judge passed it and a discriminating test passes |
| C-40b66881 | node-llm › The L1 schema reads the node fields budget and abstain_outcome › Budget and abstain fields are checked in L1 | pass | pass | the judge passed it and a discriminating test passes |
| C-f48b0c8c | run-data › A step is one row per attempt key › A step is recorded once per key, in its run's day | pass | pass | the judge passed it and a discriminating test passes |
| C-101276df | run-data › A step is one row per attempt key › Steps page by seq and a payload belongs to the runs that reference it | pass | pass | the judge passed it and a discriminating test passes |
| C-357a81a8 | run-data › A step is one row per attempt key › A step keeps its alias, snapshots and cost on both stores | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-7d9b0050): src.api.test-run-refusals.test.ts::C-7d9b0050 a failing enqueue and a missing runtime answer 503: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-f3de9ac6): src.interpreter.registry.test.ts::C-f3de9ac6 code is built in and runs codeRuntime: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-f3de9ac6): src.interpreter.registry.test.ts::C-f3de9ac6 registration refuses duplicates and invalid runtimes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 a rejected enqueue fails the run and reports it as unbound: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun admits a validated flow with code nodes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun answers the stored run and keeps tenants apart: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun derives an id skips enqueue and names the workflow: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun propagates loader and catalogue rejections unchanged: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun refuses ill-typed input and an invalid run id: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d807f118): src.interpreter.start.test.ts::C-d807f118 startRun stores a queued run and enqueues its workflow: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] the pinsFor answer is passed to createRun without a shape check (spec gap) (criterion C-4bb46ff2): pinsForRun returns whatever JsonValue deps.pinsFor answers and startRun spreads it into NewRun as pins; nothing in start.ts checks that it is a plain object, so a malformed answer reaches createRun, where the run store refuses it with the store's own error rather than with an interpreter refusal no scenario pins down.
- [minor, judge] a repeat start of the same run asks pinsFor again (spec gap) (criterion C-4bb46ff2): pinsForRun runs before createRun on every startRun call, so a second call with the same runId outside mock mode calls pinsFor a second time even though the run already exists; no scenario says whether a repeat start re-asks for pins, and the two reasonable answers (re-ask, or skip once the run is stored) differ.
- [minor, judge] scenario input {"name":"Acme"} cannot produce the stated X1 completion (spec gap) (criterion C-956c80f0): The criterion's WHEN says the port answers {"name":"Acme"}, but the committed X1 test answers {"vendor":"Acme"} (the implementer's hint calls the literal answer inconsistent with EX.output_schema, which requires `vendor`). With the scenario's literal answer the run does not complete, so the scenario as written cannot hold; the diff substitutes a different input instead of pinning this case.
- [minor, judge] LLM_LIMITS.maxBudgetCalls is exported but never read (spec gap) (criterion C-f61fd05b): LLM_LIMITS declares maxBudgetCalls: 10, yet runLlm only reads the node's budget.max_calls and budget.max_cost_micros; no scenario pins whether a global call cap applies, so two reasonable implementations differ.
- [minor, judge] step llm member diverges between stores when a later write omits llm (spec gap) (criterion C-357a81a8): The database upsert sets model_alias = EXCLUDED.model_alias on every conflict, so a rewrite without an llm clears the stored llm; the memory store only assigns record.llm when step.llm !== undefined, so it keeps the previous llm. No scenario pins this input and the store-contract test does not exercise it.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.test-run-refusals.test.ts::C-7d9b0050 an unsupported kind is refused and an LLM flow is not refused for its kinds` (task 6.1): passed
- `src.authoring.format.doc-terms.test.ts::C-03d54007 the documentation names the budget and abstain terms` (task 2.1): passed
- `src.authoring.validate.l1-llm-tuning.test.ts::C-40b66881 the L1 schema checks the node budget and abstain fields` (task 2.1): passed
- `src.interpreter.llm-errors.test.ts::C-d72ff0bf the five LLM error codes are interpreter codes` (task 3.1): passed
- `src.interpreter.llm-run.test.ts::C-956c80f0 a denied LLM call fails the run with a failed row and no cost` (task 8.1): passed
- `src.interpreter.llm-run.test.ts::C-956c80f0 a mock LLM run completes without asking for an invoker` (task 8.1): passed
- `src.interpreter.llm-run.test.ts::C-956c80f0 a run without an LLM port fails before any step is recorded` (task 8.1): passed
- `src.interpreter.llm-run.test.ts::C-956c80f0 a stub run keeps its pin writes its cost and records the decision` (task 8.1): passed
- `src.interpreter.registry.test.ts::C-93074340 The three LLM kinds have their own runtimes` (task 6.1): passed
- `src.interpreter.registry.test.ts::C-f3de9ac6 the eight built-in kinds and their runtimes` (task 6.1): passed
- `src.interpreter.runtimes.llm.test.ts::C-1eb3fd5d a fenced or invalid answer is retried with the error text and the retries are bounded` (task 4.1): passed
- `src.interpreter.runtimes.llm.test.ts::C-b9630fa2 extract generate and decide build their calls and answer` (task 4.1): passed
- `src.interpreter.runtimes.llm.test.ts::C-d72ff0bf failures carry codes and reasons only` (task 5.1): passed
- `src.interpreter.runtimes.llm.test.ts::C-f61fd05b call and cost budgets stop a visit` (task 5.1): passed
- `src.interpreter.start.test.ts::C-4bb46ff2 A flow with LLM nodes starts with pins outside mock mode` (task 7.1): passed
- `src.interpreter.start.test.ts::C-d807f118 an approval flow is refused for its kinds and an LLM flow starts in mock mode` (task 6.1): passed
- `src.runs.store.step-llm.db.test.ts::C-357a81a8 a bad llm on a step is refused on both stores` (task 1.1): passed
- `src.runs.store.step-llm.db.test.ts::C-357a81a8 a step keeps its alias snapshots and cost on both stores` (task 1.1): passed

## Guard events

- guard.violation: test/support/llm-runtime/fixtures.ts

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 4.1 green attempt 1)
- test.support.e2e-stack.stack.db.test.ts::C-f55456d0 reset restores the seeded tenant, drops probe state and clears faults (task 5.1 red attempt 1)
