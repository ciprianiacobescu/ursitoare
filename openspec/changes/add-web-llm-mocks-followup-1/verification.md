# Verification: openspec:add-web-llm-mocks-followup-1: PASS (round 1)

traceability: 16/16 criteria covered by a discriminating test

- Base: `91bf82fb40a6227ae5da47acb014f52b5defde14`
- Head: `2bf79f8ee129df5ce7a7f4d99aba921abe4e6f63`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `214d5fa8ec1aa33dca0f1efa9f585ffdf56c46e863706a7c5dfdfbea51d19062`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0379

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@91bf82fb40 as 2bf79f8ee1 (1 commit) |
| 1 | integrity | ok | 409.6 | 11 sub-checks; scope: 12 changed file(s) |
| 2 | build | ok | 42.5 |  |
| 3 | tests | ok | 668.0 |  |
| 4 | traceability | ok | 0.3 | 16/16 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | ok | 14.4 | 1 not_testable; 1 not_testable covered by step 4: notes, no hold (L4-VER-067); 6 carried from the base (L4-VER-086); e2e support files shown to the writer: 1 |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: web/src/runs/TestRunPanel.tsx, web/src/runs/messages.ts, web/src/runs/test-run.ts |
| 8 | s1 judge | ok | 0.6 | 13/16 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 212.1 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261215T0955Z-2f41/079-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261215T0955Z-2f41/080-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261215T0955Z-2f41/081-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261215T0955Z-2f41/082-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261215T0955Z-2f41/083-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261215T0955Z-2f41/084-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261215T0955Z-2f41/085-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 1 task(s): red and green compared |
| test path freeze | ok | 1 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/runs/TestRunPanel.tsx, web/src/runs/invalid-mock-text.test.ts, web/src/runs/messages.ts, web/src/runs/test-run.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4183 of 4183 base tests pass on the unit's code with its 1 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-e48e825e | web-runs › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite — feedback FB-001 › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite | covered | web.src.runs.invalid-mock-text.test.ts::C-e48e825e the invalid-mock text is the node text in the catalogue on an empty node id (passed, red_assertion); web.src.runs.invalid-mock-text.test.ts::C-e48e825e the test run panel shows testRunFormErrors without rewriting its text (passed, red_assertion) | - | 0.92 | - |
| C-c8c4677c | web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers | covered | web.src.runs.mock-rows.test.ts::C-c8c4677c 201 nodes come back sorted (passed, pass_to_pass); web.src.runs.mock-rows.test.ts::C-c8c4677c an empty map gives an empty row per node (passed, pass_to_pass); web.src.runs.mock-rows.test.ts::C-c8c4677c an unreachable block comes last (passed, pass_to_pass);... | - | - | - |
| C-7ee42a00 | web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks | covered | web.src.runs.mock-rows-llm.test.ts::C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks (passed, pass_to_pass) | - | - | - |
| C-94b40ff0 | web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text | covered | web.src.runs.mock-rows-llm.test.ts::C-94b40ff0 A starting answer is seeded once into an untouched text (passed, pass_to_pass) | - | 0.86 | - |
| C-9d92e3e9 | web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers | covered | web.src.runs.mock-rows-llm.test.ts::C-9d92e3e9 LLM answers write and read the same text as block answers (passed, pass_to_pass) | - | 0.83 | - |
| C-6d1d5895 | web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names | covered | web.src.runs.mock-rows-llm.test.ts::C-6d1d5895 A refusal of the engine is noted on the rows it names (passed, pass_to_pass) | - | 0.69 | - |
| C-03355f62 | web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not | covered | web.src.runs.llm-mock-panels.test.ts::C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not (passed, pass_to_pass) | - | 0.93 | - |
| C-92bb8bdc | web-runs › The panels show the form and the rows in a browser › Form and JSON stay in step and the text is used as written | covered | test_m6b_run_inputs::test_the_form_and_the_input_json_stay_in_step[chromium] (passed, pass_to_pass) | - | 0.90 | - |
| C-e9b281b6 | web-runs › The panels show the form and the rows in a browser › A missing required field holds the start and names the field | covered | test_m6b_run_inputs::test_a_missing_required_field_blocks_the_start[chromium] (passed, pass_to_pass) | - | 0.85 | - |
| C-6bc1b603 | web-runs › The panels show the form and the rows in a browser › Answer rows write the mocks and the fakes | covered | test_m6b_run_inputs::test_answer_rows_write_the_mocks_and_the_fakes[chromium] (passed, pass_to_pass) | - | 0.84 | - |
| C-eba3df1e | web-runs › The panels show the form and the rows in a browser › Validate reads the document, and an unsupported schema shows only the JSON | covered | test_m6b_run_inputs::test_validate_makes_the_panels_read_the_document[chromium] (passed, pass_to_pass) | - | 0.76 | - |
| C-41245171 | web-runs › The panels show the form and the rows in a browser › The panels fit the screen and the journeys fill the JSON as before | covered | test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-1024-860] (passed, pass_to_pass); test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-1366-860] (passed, pass_to_pass); test_m6b_run_inputs::test_the_panels_fit_the_screen[chromium-390-800] (passed, pass_to_pass) | - | 0.89 | - |
| C-80295288 | web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks | covered | test_m9_llm_mocks::test_llm_nodes_get_answer_rows_in_the_test_run_panel_only[chromium] (passed, pass_to_pass) | - | 0.91 | - |
| C-05503a05 | web-runs › The panels show the form and the rows in a browser › Refusals of LLM answers are noted on their rows and the run starts when they fit | covered | web.src.runs.mock-missing-text.test.ts::C-05503a05 the missing-mock text names every node (passed, pass_to_pass); test_m9_llm_mocks::test_refusals_of_llm_answers_are_noted_on_their_rows[chromium] (passed, pass_to_pass) | - | - | - |
| C-18241dca | web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible | covered | test_m9_llm_mocks::test_the_panel_with_llm_rows_fits_the_screen[chromium] (passed, pass_to_pass) | - | 0.88 | - |
| C-4bbb1b4a | web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once | covered | test_m9_llm_mocks::test_a_document_read_after_the_panel_opens_is_seeded_once[chromium] (passed, pass_to_pass) | - | 0.90 | - |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/runs/TestRunPanel.tsx, web/src/runs/messages.ts, web/src/runs/test-run.ts

### Tests

4371 of 4372 passed, 1 failed, 0 errored, 0 skipped.
2 of 2 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-c8c4677c | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows.test.ts::C-c8c4677c 201 nodes come back sorted, web.src.runs.mock-rows.test.ts::C-c8c4677c an empty map gives an empty row per node, web.src.runs.mock-rows.test.ts::C-c8c4677c an unreachable block comes last (+10 more) (the scenario and these tests are t... | - |
| C-7ee42a00 | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows-llm.test.ts::C-7ee42a00 LLM nodes are listed only on request and in the order of the blocks (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-94b40ff0 | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows-llm.test.ts::C-94b40ff0 A starting answer is seeded once into an untouched text (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-9d92e3e9 | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows-llm.test.ts::C-9d92e3e9 LLM answers write and read the same text as block answers (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-6d1d5895 | carried | - | - | - | 0 | carried from the base: web.src.runs.mock-rows-llm.test.ts::C-6d1d5895 A refusal of the engine is noted on the rows it names (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-03355f62 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-mock-panels.test.ts::C-03355f62 The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-e48e825e | not_testable | - | - | - | 1 | Criterion concerns unit-level strings and source structure (catalogue text, testRunFormErrors output, no rewrite code in TestRunPanel); e2e support files show no way to reach the test-run panel or force a 422 TEST_MOCK_INVALID with empty node id.; covered by step 4: web.src.runs.invalid-mock-text.te... | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-e48e825e | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c8c4677c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-7ee42a00 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-94b40ff0 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9d92e3e9 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6d1d5895 | ok | 0.690 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-03355f62 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-92bb8bdc | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e9b281b6 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6bc1b603 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eba3df1e | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-41245171 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-80295288 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05503a05 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-18241dca | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4bbb1b4a | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-e48e825e | web-runs › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite — feedback FB-001 › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite | pass | pass | the judge passed it and a discriminating test passes |
| C-c8c4677c | web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers | pass | pass | the judge passed it and a discriminating test passes |
| C-7ee42a00 | web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks | pass | pass | the judge passed it and a discriminating test passes |
| C-94b40ff0 | web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text | pass | pass | the judge passed it and a discriminating test passes |
| C-9d92e3e9 | web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers | pass | pass | the judge passed it and a discriminating test passes |
| C-6d1d5895 | web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names | pass | pass | the judge passed it and a discriminating test passes |
| C-03355f62 | web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not | pass | pass | the judge passed it and a discriminating test passes |
| C-92bb8bdc | web-runs › The panels show the form and the rows in a browser › Form and JSON stay in step and the text is used as written | pass | pass | the judge passed it and a discriminating test passes |
| C-e9b281b6 | web-runs › The panels show the form and the rows in a browser › A missing required field holds the start and names the field | pass | pass | the judge passed it and a discriminating test passes |
| C-6bc1b603 | web-runs › The panels show the form and the rows in a browser › Answer rows write the mocks and the fakes | pass | pass | the judge passed it and a discriminating test passes |
| C-eba3df1e | web-runs › The panels show the form and the rows in a browser › Validate reads the document, and an unsupported schema shows only the JSON | pass | pass | the judge passed it and a discriminating test passes |
| C-41245171 | web-runs › The panels show the form and the rows in a browser › The panels fit the screen and the journeys fill the JSON as before | pass | pass | the judge passed it and a discriminating test passes |
| C-80295288 | web-runs › The panels show the form and the rows in a browser › The Test run panel shows LLM answer rows, their starting answers and the posted mocks | pass | pass | the judge passed it and a discriminating test passes |
| C-05503a05 | web-runs › The panels show the form and the rows in a browser › Refusals of LLM answers are noted on their rows and the run starts when they fit | pass | pass | the judge passed it and a discriminating test passes |
| C-18241dca | web-runs › The panels show the form and the rows in a browser › The panel with LLM rows fits the screen and is accessible | pass | pass | the judge passed it and a discriminating test passes |
| C-4bbb1b4a | web-runs › The panels show the form and the rows in a browser › A document read after the panel opens is seeded once | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e48e825e): No end-to-end test traces criterion C-e48e825e (web-runs › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite — feedback FB-001 › The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c8c4677c): No end-to-end test traces criterion C-c8c4677c (web-runs › Answer rows list the block nodes and read and write the answers › Block nodes, labels and the text of the answers); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7ee42a00): No end-to-end test traces criterion C-7ee42a00 (web-runs › Answer rows list the block nodes and read and write the answers › LLM nodes are listed only on request and in the order of the blocks); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-94b40ff0): No end-to-end test traces criterion C-94b40ff0 (web-runs › Answer rows list the block nodes and read and write the answers › A starting answer is seeded once into an untouched text); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9d92e3e9): No end-to-end test traces criterion C-9d92e3e9 (web-runs › Answer rows list the block nodes and read and write the answers › LLM answers write and read the same text as block answers); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6d1d5895): No end-to-end test traces criterion C-6d1d5895 (web-runs › Answer rows list the block nodes and read and write the answers › A refusal of the engine is noted on the rows it names); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-03355f62): No end-to-end test traces criterion C-03355f62 (web-runs › Answer rows list the block nodes and read and write the answers › The Test run panel asks for LLM rows, a seed and notes and the Dry run panel does not); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).

## Feedback

- FB-001: addressed at 2bf79f8ee1: web/src/runs/messages.ts:8 sets TEST_MOCK_INVALID to the node text; web/src/runs/test-run.ts deletes INVALID_NODE_TEXT (lines 32-33) and invalidMocks (line ~153) uses the catalogue text for both named and empty node ids; web/src/runs/TestRunPanel.tsx deletes MOCK_TEXT_REWRITES and llmMockErrors (...

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.runs.invalid-mock-text.test.ts::C-e48e825e the invalid-mock text is the node text in the catalogue on an empty node id` (task 1.1): passed
- `web.src.runs.invalid-mock-text.test.ts::C-e48e825e the test run panel shows testRunFormErrors without rewriting its text` (task 1.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (task 1.1 green attempt 1)
- test.support.stack.seed-stack.test.ts::C-d8fca0bb The seed leaves invoices and erp with their credentials in the E2E tenant only (task 1.1 green attempt 1)
- test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (task 1.1 green attempt 1)
