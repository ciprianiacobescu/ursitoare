# Verification: openspec:add-web-llm-runs-followup-1: PASS (round 3)

traceability: 18/19 criteria covered by a discriminating test

- Base: `ebdedeb9129da618e030df5497aa36166bd47dbb`
- Head: `ac5a1b89ac5d42627f31d681c7ad24fc0fd6c10e`
- Implementer profiles: deepseek-free, hy4
- Judge: nemotron-judge-oc2, 4 call(s), prompt sha256 `a594723cc0a3b71478064b5cd9f3bcf7ca447ef34780f16d0630b6d52e25ec3a`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 3, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), hy4 tencent (declared)
- Cost: $0.0850

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 2) |
| 1 | integrity | reused | 0.0 | reused (round 2) |
| 2 | build | reused | 0.0 | reused (round 2) |
| 3 | tests | reused | 0.0 | reused (round 2) |
| 4 | traceability | reused | 0.0 | reused (round 2) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_l4_c_3f2b3a3e.py, e2e/test_l4_c_a4af8939.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 2) |
| 6 | quality | reused | 0.0 | reused (round 2) |
| 8 | s1 judge | reused | 0.0 | reused (round 2) |
| 9 | judge | reused | 0.0 | reused (round 2) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261223T1301Z-9a54/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261223T1301Z-9a54/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261223T1301Z-9a54/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261223T1301Z-9a54/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261223T1301Z-9a54/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261223T1301Z-9a54/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261223T1301Z-9a54/010-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 2 test file(s) compared with the base |
| red-green freeze | ok | 2 task(s): red and green compared |
| test path freeze | ok | 2 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/kit/section-top.test.ts, web/src/runs/RunPage.tsx, web/src/runs/llm-call-duration.test.ts, web/src/runs/llm-call-duration.ts |
| tdd history | ok | 2 task(s); red tests passing at head: step 3 |
| python encoding | ok | 2 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4393 of 4393 base tests pass on the unit's code with its 4 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-a4af8939 | web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top | covered | web.src.kit.section-top.test.ts::C-a4af8939 a section packs its rows at the top (passed, red_assertion, inadequate) | test_l4_c_a4af8939::test_section_cards_keep_their_content_at_the_top[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.90 | - |
| C-3f2b3a3e | web-llm › An LLM call shows how long it took — feedback FB-002 › An LLM call shows how long it took | covered | web.src.runs.llm-call-duration.test.ts::C-3f2b3a3e an LLM call shows Duration only once it has ended (passed, red_assertion) | test_l4_c_3f2b3a3e::test_llm_call_shows_duration_once_ended[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.92 | - |
| C-c5681a4b | web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item | covered | web.src.runs.llm-calls.test.ts::C-c5681a4b: parsing, reading pages and refusing a bad item (passed, pass_to_pass) | - | 0.92 | - |
| C-7f7c6fa2 | web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step | covered | web.src.runs.llm-calls.test.ts::C-7f7c6fa2: texts, badges and the calls of a step (passed, pass_to_pass) | - | 0.90 | - |
| C-0e8c260b | web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows | covered | web.src.runs.llm-calls.test.ts::C-0e8c260b: Section states and call rows (passed, pass_to_pass) | - | 0.94 | - |
| C-6fd6c518 | web-llm › The run page lists the LLM calls and confines a failed read › A mocked run page shows the calls, and a failed read is confined | covered | web.src.runs.llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined (passed, pass_to_pass); test_l4_c_6fd6c518::test_run_page_lists_llm_calls_and_confines_a_failed_read[chromium] (passed, pass_to_pass); test_m9_llm_calls::test_a_run_of_blocks_never_asks_fo... | - | 0.95 | - |
| C-a60d3fb6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow | covered | test.support.m9-journey-text.test.ts::C-a60d3fb6: The journey text is the shipped flow (passed, pass_to_pass) | - | 0.88 | - |
| C-06cd74c6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile | covered | test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium] (passed, pass_to_pass) | - | 0.83 | - |
| C-46697efe | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy | uncovered | - | - | 0.08 | - |
| C-44473e25 | web-runs › Step renderers are registered by node kind › Built-ins, a default, registration and refusals | covered | web.src.runs.step-renderers.test.ts::C-44473e25: a repeat and seven bad renderers are refused and the list is unchanged (passed, pass_to_pass); web.src.runs.step-renderers.test.ts::C-44473e25: an unknown kind and __proto__ give one default renderer (passed, pass_to_pass); web.src.runs.step-renderers... | - | 0.92 | - |
| C-0f83c3d0 | web-runs › Step renderers are registered by node kind › The LLM kinds are built in, labelled by outcome and cannot be registered again | covered | web.src.runs.llm-calls.test.ts::C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered again (passed, pass_to_pass) | - | 0.91 | - |
| C-95befb77 | web-runs › The timeline shows every step with its state, details and payload › Items, states, details and payloads | covered | web.src.runs.timeline.test.ts::C-95befb77: a mocked wait shows its skipped outcome (passed, pass_to_pass); web.src.runs.timeline.test.ts::C-95befb77: a started step of a terminal run is Interrupted, else the state (passed, pass_to_pass); web.src.runs.timeline.test.ts::C-95befb77: a started step read... | - | - | - |
| C-6ccdbb20 | web-runs › The timeline shows every step with its state, details and payload › LLM steps show their taint, model, snapshot, calls, tokens and cost | covered | web.src.runs.llm-calls.test.ts::C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens and cost (passed, pass_to_pass) | - | - | - |
| C-d630941c | web-runs › Code steps have a renderer that the run page registers once › Registering and rendering a code step | covered | web.src.runs.code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render (passed, pass_to_pass) | - | 0.82 | - |
| C-370919e2 | web-runs › Code steps have a renderer that the run page registers once › The code renderer is appended after the three LLM built-ins | covered | web.src.runs.llm-calls.test.ts::C-370919e2: the code renderer is appended after the three LLM built-ins (passed, pass_to_pass) | - | 0.61 | - |
| C-0930141b | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › Deny, read, stubbed effect, hooks, a node with no step and an odd resource | covered | web.src.runs.decisions.test.ts::C-0930141b each decision is one row with its node, outcome, permit and stub label (passed, pass_to_pass); web.src.runs.decisions.test.ts::C-0930141b the details name the decision, resource, reasons, service and lifetime (passed, pass_to_pass); web.src.runs.decisions.t... | - | 0.91 | - |
| C-1746e48c | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › A platform denial shows its reason as a sentence | covered | web.src.runs.llm-calls.test.ts::C-1746e48c: a platform denial shows its reason as a sentence (passed, pass_to_pass) | - | 0.78 | - |
| C-acb416e2 | web-runs › Every step's details carry a Taint row › Switch, wait, end and an unknown kind gain the row; block rows are unchanged | covered | web.src.runs.timeline-taint.test.ts::C-acb416e2: Taint comes before Error and Decision of a failed switch (passed, pass_to_pass); web.src.runs.timeline-taint.test.ts::C-acb416e2: a block step keeps its ten rows with one Taint (passed, pass_to_pass); web.src.runs.timeline-taint.test.ts::C-acb416e2: a... | - | 0.89 | - |
| C-62ed5da9 | web-runs › Every step's details carry a Taint row › An LLM step has Input taint and Output taint rows, before its error and decision | covered | web.src.runs.llm-calls.test.ts::C-62ed5da9: an LLM step has Input taint and Output taint rows, before its error and decision (passed, pass_to_pass) | - | 0.88 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/runs/RunPage.tsx, web/src/runs/llm-call-duration.ts

### Tests

4601 of 4601 passed, 0 failed, 0 errored, 0 skipped.
4 of 4 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-c5681a4b | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-c5681a4b: parsing, reading pages and refusing a bad item (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-7f7c6fa2 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-7f7c6fa2: texts, badges and the calls of a step (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-0e8c260b | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-0e8c260b: Section states and call rows (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-a60d3fb6 | carried | - | - | - | 0 | carried from the base: test.support.m9-journey-text.test.ts::C-a60d3fb6: The journey text is the shipped flow (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-46697efe | waived | - | - | - | 0 | waived by Q-002 | - |
| C-44473e25 | carried | - | - | - | 0 | carried from the base: web.src.runs.step-renderers.test.ts::C-44473e25: a repeat and seven bad renderers are refused and the list is unchanged, web.src.runs.step-renderers.test.ts::C-44473e25: an unknown kind and __proto__ give one default renderer, web.src.runs.step-renderers.test.ts::C-44473e25: t... | - |
| C-0f83c3d0 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered again (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-95befb77 | carried | - | - | - | 0 | carried from the base: web.src.runs.timeline.test.ts::C-95befb77: a mocked wait shows its skipped outcome, web.src.runs.timeline.test.ts::C-95befb77: a started step of a terminal run is Interrupted, else the state, web.src.runs.timeline.test.ts::C-95befb77: a started step reads running only in a liv... | - |
| C-6ccdbb20 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens and cost (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-d630941c | carried | - | - | - | 0 | carried from the base: web.src.runs.code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-370919e2 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-370919e2: the code renderer is appended after the three LLM built-ins (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-0930141b | carried | - | - | - | 0 | carried from the base: web.src.runs.decisions.test.ts::C-0930141b each decision is one row with its node, outcome, permit and stub label, web.src.runs.decisions.test.ts::C-0930141b the details name the decision, resource, reasons, service and lifetime, web.src.runs.decisions.test.ts::C-0930141b the ... | - |
| C-1746e48c | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-1746e48c: a platform denial shows its reason as a sentence (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-acb416e2 | carried | - | - | - | 0 | carried from the base: web.src.runs.timeline-taint.test.ts::C-acb416e2: Taint comes before Error and Decision of a failed switch, web.src.runs.timeline-taint.test.ts::C-acb416e2: a block step keeps its ten rows with one Taint, web.src.runs.timeline-taint.test.ts::C-acb416e2: a switch step gains Tain... | - |
| C-62ed5da9 | carried | - | - | - | 0 | carried from the base: web.src.runs.llm-calls.test.ts::C-62ed5da9: an LLM step has Input taint and Output taint rows, before its error and decision (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-a4af8939 | not_testable | - | - | - | 1 | The shown e2e support files give no way to seed or open a completed run with one LLM call, and no run route or step-selection UI is known, so the layout check can't be written without guessing.; covered by step 4: web.src.kit.section-top.test.ts::C-a4af8939 a section packs its rows at the top; a not... | - |
| C-3f2b3a3e | not_testable | - | - | - | 1 | The test needs a run with two LLM calls, one 7.3 s long and one unfinished. The shown e2e support files have no way to seed that data, and the LLM-calls API shape isn't visible, so a browser test would have to guess both.; covered by step 4: web.src.runs.llm-call-duration.test.ts::C-3f2b3a3e an LLM ... | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-a4af8939 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3f2b3a3e | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c5681a4b | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7f7c6fa2 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0e8c260b | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6fd6c518 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a60d3fb6 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-06cd74c6 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-46697efe | ok | 0.080 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-44473e25 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0f83c3d0 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-95befb77 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-6ccdbb20 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-d630941c | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-370919e2 | ok | 0.610 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0930141b | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1746e48c | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-acb416e2 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-62ed5da9 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-003 accept C-a4af8939 by agent (CLAUDECODE): the judge passes the criterion and calls the browser test adequate; only the record that this browser test fails without the change is missing. That was measured by hand on 2026-12-23: test_l4_c_a4af8939, the same file as on this branch, failed 4 of 4 runs without align-content: start (gap 320 px in...
- Q-001 accept C-46697efe by agent (CLAUDECODE): stack run 21 on this unit's head c59ece5a9, 2026-12-23 12:47 to 12:58 UTC, ran e2e/test_m9_llm.py on the stack profile through the real broker, vault and proxy: it passed and printed m9-llm: ok. The whole browser suite passed (195 passed, 0 failed), exit 11 rungs 1 to 16 are ok in the same run, cont...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-a4af8939 | web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top | pass | pass | accepted by agent (CLAUDECODE): the judge passes the criterion and calls the browser test adequate; only the record that this browser test fails without the change is missing. That was measured by hand on 2026-12-23: test_l4_c_a4af8939, the same file as on this branch, failed 4 of 4 runs without ali... |
| C-3f2b3a3e | web-llm › An LLM call shows how long it took — feedback FB-002 › An LLM call shows how long it took | pass | pass | the judge passed it and a discriminating test passes |
| C-c5681a4b | web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item | pass | pass | the judge passed it and a discriminating test passes |
| C-7f7c6fa2 | web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step | pass | pass | the judge passed it and a discriminating test passes |
| C-0e8c260b | web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows | pass | pass | the judge passed it and a discriminating test passes |
| C-6fd6c518 | web-llm › The run page lists the LLM calls and confines a failed read › A mocked run page shows the calls, and a failed read is confined | pass | pass | the judge passed it and a discriminating test passes |
| C-a60d3fb6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow | pass | pass | the judge passed it and a discriminating test passes |
| C-06cd74c6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile | pass | pass | the judge passed it and a discriminating test passes |
| C-46697efe | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy | insufficient_evidence | pass | accepted by agent (CLAUDECODE): stack run 21 on this unit's head c59ece5a9, 2026-12-23 12:47 to 12:58 UTC, ran e2e/test_m9_llm.py on the stack profile through the real broker, vault and proxy: it passed and printed m9-llm: ok. The whole browser suite passed (195 passed, 0 failed), exit 11 rungs 1 to... |
| C-44473e25 | web-runs › Step renderers are registered by node kind › Built-ins, a default, registration and refusals | pass | pass | the judge passed it and a discriminating test passes |
| C-0f83c3d0 | web-runs › Step renderers are registered by node kind › The LLM kinds are built in, labelled by outcome and cannot be registered again | pass | pass | the judge passed it and a discriminating test passes |
| C-95befb77 | web-runs › The timeline shows every step with its state, details and payload › Items, states, details and payloads | pass | pass | the judge passed it and a discriminating test passes |
| C-6ccdbb20 | web-runs › The timeline shows every step with its state, details and payload › LLM steps show their taint, model, snapshot, calls, tokens and cost | pass | pass | the judge passed it and a discriminating test passes |
| C-d630941c | web-runs › Code steps have a renderer that the run page registers once › Registering and rendering a code step | pass | pass | the judge passed it and a discriminating test passes |
| C-370919e2 | web-runs › Code steps have a renderer that the run page registers once › The code renderer is appended after the three LLM built-ins | pass | pass | the judge passed it and a discriminating test passes |
| C-0930141b | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › Deny, read, stubbed effect, hooks, a node with no step and an odd resource | pass | pass | the judge passed it and a discriminating test passes |
| C-1746e48c | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › A platform denial shows its reason as a sentence | pass | pass | the judge passed it and a discriminating test passes |
| C-acb416e2 | web-runs › Every step's details carry a Taint row › Switch, wait, end and an unknown kind gain the row; block rows are unchanged | pass | pass | the judge passed it and a discriminating test passes |
| C-62ed5da9 | web-runs › Every step's details carry a Taint row › An LLM step has Input taint and Output taint rows, before its error and decision | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-a4af8939): test_l4_c_a4af8939::test_section_cards_keep_their_content_at_the_top[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-3f2b3a3e): test_l4_c_3f2b3a3e::test_llm_call_shows_duration_once_ended[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a4af8939): The end-to-end test test_l4_c_a4af8939::test_section_cards_keep_their_content_at_the_top[chromium] traces criterion C-a4af8939 (web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3f2b3a3e): The end-to-end test test_l4_c_3f2b3a3e::test_llm_call_shows_duration_once_ended[chromium] traces criterion C-3f2b3a3e (web-llm › An LLM call shows how long it took — feedback FB-002 › An LLM call shows how long it took), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c5681a4b): No end-to-end test traces criterion C-c5681a4b (web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7f7c6fa2): No end-to-end test traces criterion C-7f7c6fa2 (web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0e8c260b): No end-to-end test traces criterion C-0e8c260b (web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a60d3fb6): No end-to-end test traces criterion C-a60d3fb6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-46697efe): No end-to-end test traces criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy); waived by Q-002, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-44473e25): No end-to-end test traces criterion C-44473e25 (web-runs › Step renderers are registered by node kind › Built-ins, a default, registration and refusals); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0f83c3d0): No end-to-end test traces criterion C-0f83c3d0 (web-runs › Step renderers are registered by node kind › The LLM kinds are built in, labelled by outcome and cannot be registered again); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-95befb77): No end-to-end test traces criterion C-95befb77 (web-runs › The timeline shows every step with its state, details and payload › Items, states, details and payloads); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6ccdbb20): No end-to-end test traces criterion C-6ccdbb20 (web-runs › The timeline shows every step with its state, details and payload › LLM steps show their taint, model, snapshot, calls, tokens and cost); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-d630941c): No end-to-end test traces criterion C-d630941c (web-runs › Code steps have a renderer that the run page registers once › Registering and rendering a code step); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-370919e2): No end-to-end test traces criterion C-370919e2 (web-runs › Code steps have a renderer that the run page registers once › The code renderer is appended after the three LLM built-ins); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0930141b): No end-to-end test traces criterion C-0930141b (web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › Deny, read, stubbed effect, hooks, a node with no step and an odd resource); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1746e48c): No end-to-end test traces criterion C-1746e48c (web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › A platform denial shows its reason as a sentence); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-acb416e2): No end-to-end test traces criterion C-acb416e2 (web-runs › Every step's details carry a Taint row › Switch, wait, end and an unknown kind gain the row; block rows are unchanged); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-62ed5da9): No end-to-end test traces criterion C-62ed5da9 (web-runs › Every step's details carry a Taint row › An LLM step has Input taint and Output taint rows, before its error and decision); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, judge] the judge called a test inadequate (criterion C-a4af8939): web.src.kit.section-top.test.ts::C-a4af8939 a section packs its rows at the top

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.kit.section-top.test.ts::C-a4af8939 a section packs its rows at the top` (task 1.1): passed
- `web.src.runs.llm-call-duration.test.ts::C-3f2b3a3e an LLM call shows Duration only once it has ended` (task 1.2): passed

## Guard events

- guard.violation: web/src/runs/llm-call-duration.ts

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.author-routes.db.test.ts::C-417455d1: a late finish writes nothing and a fifth abandoned round exhausts the request (task 1.1 red attempt 1)
