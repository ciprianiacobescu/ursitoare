# Verification: openspec:add-web-llm-runs: PASS (round 2)

traceability: 15/17 criteria covered by a discriminating test

- Base: `9670a38c87cebe934aed5c45dfdba1329c96993c`
- Head: `6a8f31d7a59e2c297e18a0bc240ebfec03a1b0ff`
- Implementer profiles: hy4, deepseek-free
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `7ff20a3dd4a17a7ce85d2b58fa3c48fb146a52835f29acc04d1c78fac05e4332`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared), deepseek-free deepseek (declared)
- Cost: $1.1781

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m9_llm.py, e2e/test_m9_llm_calls.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261211T1757Z-3362/027-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261211T1757Z-3362/028-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261211T1757Z-3362/029-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261211T1757Z-3362/030-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261211T1757Z-3362/031-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261211T1757Z-3362/032-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261211T1757Z-3362/033-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 2 test file(s) compared with the base; 2 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 5 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 5 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/support/m9-journey-text.test.ts, test/support/m9-journey-text.ts, web/src/runs/RunPage.tsx, web/src/runs/code-renderer.test.ts, web/src/runs/decisions.ts (+6 more) |
| tdd history | ok | 5 task(s); red tests passing at head: step 3 |
| python encoding | ok | 2 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4170 of 4170 base tests pass on the unit's code with its 5 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- e2e/test_m9_llm.py kept at head for the run (task 5.1: unfrozen by Q-001)
- e2e/test_m9_llm_calls.py kept at head for the run (task 5.1: unfrozen by Q-002)
- web.src.runs.code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render (named by the task text, plan:m9@d99b0134c361da73)
- web.src.runs.step-renderers.test.ts::C-44473e25: a repeat and seven bad renderers are refused and the list is unchanged (named by the task text, plan:m9@d99b0134c361da73)
- web.src.runs.step-renderers.test.ts::C-44473e25: an unknown kind and __proto__ give one default renderer (named by the task text, plan:m9@d99b0134c361da73)
- web.src.runs.step-renderers.test.ts::C-44473e25: the list starts with the four built-ins and lookups return them (named by the task text, plan:m9@d99b0134c361da73)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- e2e/test_m9_llm.py (task 5.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- e2e/test_m9_llm_calls.py (task 5.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-c5681a4b | web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item | covered | web.src.runs.llm-calls.test.ts::C-c5681a4b: parsing, reading pages and refusing a bad item (passed, red_assertion) | - | 0.95 | - |
| C-7f7c6fa2 | web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step | covered | web.src.runs.llm-calls.test.ts::C-7f7c6fa2: texts, badges and the calls of a step (passed, red_assertion) | - | 0.91 | - |
| C-0e8c260b | web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows | covered | web.src.runs.llm-calls.test.ts::C-0e8c260b: Section states and call rows (passed, red_assertion) | - | 0.94 | - |
| C-6fd6c518 | web-llm › The run page lists the LLM calls and confines a failed read › A mocked run page shows the calls, and a failed read is confined | covered | web.src.runs.llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined (passed, red_assertion); test_l4_c_6fd6c518::test_run_page_lists_llm_calls_and_confines_a_failed_read[chromium] (passed, generated, base fail, head pass) | test_m9_llm_calls::test_a_run_of_blocks_never_asks_for_calls[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_calls::test_calls_try_again_reads_the_calls[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.93 | `e2e/test_l4_c_6fd6c518.py`, `.l4-out/e2e/page.html` |
| C-a60d3fb6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow | covered | test.support.m9-journey-text.test.ts::C-a60d3fb6: The journey text is the shipped flow (passed, red_assertion) | - | 0.90 | - |
| C-06cd74c6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile | uncovered | - | test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.13 | - |
| C-46697efe | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy | uncovered | - | - | 0.11 | - |
| C-44473e25 | web-runs › Step renderers are registered by node kind › Built-ins, a default, registration and refusals | covered | web.src.runs.step-renderers.test.ts::C-44473e25: a repeat and seven bad renderers are refused and the list is unchanged (passed, red_assertion); web.src.runs.step-renderers.test.ts::C-44473e25: an unknown kind and __proto__ give one default renderer (passed, red_assertion); web.src.runs.step-rendere... | - | 0.89 | - |
| C-0f83c3d0 | web-runs › Step renderers are registered by node kind › The LLM kinds are built in, labelled by outcome and cannot be registered again | covered | web.src.runs.llm-calls.test.ts::C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered again (passed, red_assertion) | - | 0.92 | - |
| C-95befb77 | web-runs › The timeline shows every step with its state, details and payload › Items, states, details and payloads | covered | web.src.runs.timeline.test.ts::C-95befb77: a mocked wait shows its skipped outcome (passed, pass_to_pass); web.src.runs.timeline.test.ts::C-95befb77: a started step of a terminal run is Interrupted, else the state (passed, pass_to_pass); web.src.runs.timeline.test.ts::C-95befb77: a started step read... | - | - | - |
| C-6ccdbb20 | web-runs › The timeline shows every step with its state, details and payload › LLM steps show their taint, model, snapshot, calls, tokens and cost | covered | web.src.runs.llm-calls.test.ts::C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens and cost (passed, red_assertion) | - | - | - |
| C-d630941c | web-runs › Code steps have a renderer that the run page registers once › Registering and rendering a code step | covered | web.src.runs.code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render (passed, red_assertion) | - | 0.77 | - |
| C-370919e2 | web-runs › Code steps have a renderer that the run page registers once › The code renderer is appended after the three LLM built-ins | covered | web.src.runs.llm-calls.test.ts::C-370919e2: the code renderer is appended after the three LLM built-ins (passed, red_assertion) | - | 0.67 | - |
| C-0930141b | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › Deny, read, stubbed effect, hooks, a node with no step and an odd resource | covered | web.src.runs.decisions.test.ts::C-0930141b each decision is one row with its node, outcome, permit and stub label (passed, pass_to_pass); web.src.runs.decisions.test.ts::C-0930141b the details name the decision, resource, reasons, service and lifetime (passed, pass_to_pass); web.src.runs.decisions.t... | - | 0.81 | - |
| C-1746e48c | web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › A platform denial shows its reason as a sentence | covered | web.src.runs.llm-calls.test.ts::C-1746e48c: a platform denial shows its reason as a sentence (passed, red_assertion) | - | 0.81 | - |
| C-acb416e2 | web-runs › Every step's details carry a Taint row › Switch, wait, end and an unknown kind gain the row; block rows are unchanged | covered | web.src.runs.timeline-taint.test.ts::C-acb416e2: Taint comes before Error and Decision of a failed switch (passed, pass_to_pass); web.src.runs.timeline-taint.test.ts::C-acb416e2: a block step keeps its ten rows with one Taint (passed, pass_to_pass); web.src.runs.timeline-taint.test.ts::C-acb416e2: a... | - | 0.81 | - |
| C-62ed5da9 | web-runs › Every step's details carry a Taint row › An LLM step has Input taint and Output taint rows, before its error and decision | covered | web.src.runs.llm-calls.test.ts::C-62ed5da9: an LLM step has Input taint and Output taint rows, before its error and decision (passed, red_assertion) | - | 0.92 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm.py` |  | relevant | new test file |
| `e2e/test_m9_llm_calls.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-runs/.l4/ledger/r-20261211T1404Z-ff16.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-runs/.l4/ledger/r-20261211T1658Z-c41c.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-runs/.l4/ledger/r-20261211T1757Z-3362.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-runs/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-runs/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/m9-journey-text.test.ts` |  | relevant | new test file |
| `test/support/m9-journey-text.ts` | test | relevant | named in the spec |
| `web/src/runs/RunPage.tsx` | web | relevant | named in the spec |
| `web/src/runs/code-renderer.test.ts` |  | relevant | named in the spec |
| `web/src/runs/decisions.ts` | web | relevant | named in the spec |
| `web/src/runs/llm-calls.test.ts` |  | relevant | new test file |
| `web/src/runs/llm-calls.ts` | web | relevant | named in the spec |
| `web/src/runs/llm-run-page.test.ts` |  | relevant | new test file |
| `web/src/runs/step-renderers.test.ts` |  | relevant | named in the spec |
| `web/src/runs/step-renderers.ts` | web | relevant | named in the spec |
| `web/src/runs/timeline.ts` | web | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/m9-journey-text.ts, web/src/runs/RunPage.tsx, web/src/runs/decisions.ts, web/src/runs/llm-calls.ts, web/src/runs/step-renderers.ts and 1 more

### Tests

4366 of 4366 passed, 0 failed, 0 errored, 0 skipped.
13 of 13 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-95befb77 | carried | - | - | - | 0 | carried from the base: web.src.runs.timeline.test.ts::C-95befb77: a mocked wait shows its skipped outcome, web.src.runs.timeline.test.ts::C-95befb77: a started step of a terminal run is Interrupted, else the state, web.src.runs.timeline.test.ts::C-95befb77: a started step reads running only in a liv... | - |
| C-0930141b | carried | - | - | - | 0 | carried from the base: web.src.runs.decisions.test.ts::C-0930141b each decision is one row with its node, outcome, permit and stub label, web.src.runs.decisions.test.ts::C-0930141b the details name the decision, resource, reasons, service and lifetime, web.src.runs.decisions.test.ts::C-0930141b the ... | - |
| C-acb416e2 | carried | - | - | - | 0 | carried from the base: web.src.runs.timeline-taint.test.ts::C-acb416e2: Taint comes before Error and Decision of a failed switch, web.src.runs.timeline-taint.test.ts::C-acb416e2: a block step keeps its ten rows with one Taint, web.src.runs.timeline-taint.test.ts::C-acb416e2: a switch step gains Tain... | - |
| C-c5681a4b | not_testable | - | - | - | 1 | Criterion specifies unit-level behavior of parseLlmCall and loadLlmCalls (mock API call recordings, RangeError with no call made); not observable through the browser UI.; covered by step 4: web.src.runs.llm-calls.test.ts::C-c5681a4b: parsing, reading pages and refusing a bad item; a note, not a hold... | - |
| C-7f7c6fa2 | not_testable | - | - | - | 1 | Pure TypeScript text/ordering helpers with no direct browser entry point; the e2e stack has no seeded run with LLM calls covering each row.; covered by step 4: web.src.runs.llm-calls.test.ts::C-7f7c6fa2: texts, badges and the calls of a step; a note, not a hold (L4-VER-067) | - |
| C-0e8c260b | not_testable | - | - | - | 1 | Criterion is about pure functions (llmCallsSection, callRows) fed fixtures V1-V7 and CALL(), including a TypeError case; a browser test can't reach those inputs, and no e2e seeding of LLM calls is available.; covered by step 4: web.src.runs.llm-calls.test.ts::C-0e8c260b: Section states and call rows... | - |
| C-6fd6c518 | accepted | e2e/test_l4_c_6fd6c518.py | fail | pass | 1 | - | - |
| C-a60d3fb6 | not_testable | - | - | - | 1 | Concerns a Node test helper (pythonStringConstant) parsing source files and comparing with a flow YAML; no browser-visible behavior.; covered by step 4: test.support.m9-journey-text.test.ts::C-a60d3fb6: The journey text is the shipped flow; a note, not a hold (L4-VER-067) | - |
| C-06cd74c6 | not_testable | - | - | - | 1 | Needs the multi-page journey in test-plan-browser.md (server approval, flow save, grants, deploy) and the helpers watch_csp and assert_layout. None of these were shown, so a reliable browser test can't be written. | - |
| C-46697efe | not_testable | - | - | - | 1 | STACK-ONLY: the proof is the delegate's own stack run of e2e/test_m9_llm.py (real broker, vault, proxy, exit 11 of the ladder); a generated browser test cannot check it. | - |
| C-44473e25 | not_testable | - | - | - | 1 | Criterion is about in-module registry functions (stepRenderers, registerStepRenderer) with thrown errors; not reachable through the browser UI, so it is a unit test, not e2e.; covered by step 4: web.src.runs.step-renderers.test.ts::C-44473e25: a repeat and seven bad renderers are refused and the lis... | - |
| C-0f83c3d0 | not_testable | - | - | - | 1 | Criterion is about module-level exports (llmRenderers, stepRendererFor, registerStepRenderer) with no browser-visible behaviour; it is covered by a node unit test.; covered by step 4: web.src.runs.llm-calls.test.ts::C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered... | - |
| C-6ccdbb20 | not_testable | - | - | - | 1 | Criterion specifies pure unit functions (stepDetailRows, timelineItems) with fixture inputs; the e2e suite has no known seeded run with LLM steps or way to inject those inputs.; covered by step 4: web.src.runs.llm-calls.test.ts::C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens ... | - |
| C-d630941c | not_testable | - | - | - | 1 | Criterion concerns in-process module state (stepRenderers registry, registerCodeRenderer called in a fresh process); not observable through the browser UI.; covered by step 4: web.src.runs.code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render; a note, not a hold (... | - |
| C-370919e2 | not_testable | - | - | - | 1 | The criterion is about the in-process step renderer registry (stepRenderers.list() and timelineItems after registerCodeRenderer() runs twice in a fresh process). A browser user can't see that, so a Playwright test can't check it.; covered by step 4: web.src.runs.llm-calls.test.ts::C-370919e2: the co... | - |
| C-1746e48c | not_testable | - | - | - | 1 | The criterion is about the pure functions decisionReasonText and decisionRows. The browser e2e suite has no known way to seed a run with platform-deny decisions, so the exact sentences and row details can't be reached through the page.; covered by step 4: web.src.runs.llm-calls.test.ts::C-1746e48c: ... | - |
| C-62ed5da9 | not_testable | - | - | - | 1 | The criterion is about the output of the pure function stepDetailRows, with fabricated step and call inputs. The browser can't reach it, and the fake stack gives no way to seed failed LLM steps with these exact values. The unit test already covers it.; covered by step 4: web.src.runs.llm-calls.test.... | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-c5681a4b | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7f7c6fa2 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0e8c260b | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6fd6c518 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a60d3fb6 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-06cd74c6 | ok | 0.130 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-46697efe | ok | 0.110 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-44473e25 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0f83c3d0 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-95befb77 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-6ccdbb20 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-d630941c | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-370919e2 | ok | 0.670 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0930141b | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1746e48c | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-acb416e2 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-62ed5da9 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-003 accept C-06cd74c6 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The journey test in e2e/test_m9_llm.py carries the marker for this criterion and asserts every item of the scenario: State: failed on each run page, the six step buttons in order, the extract details (Output taint extracted, Model alias haiku-fast, Snapshot b...
- Q-004 accept C-46697efe by agent (CLAUDECODE): The delegate's stack run happened and passed on this unit's code. Stack run 20261211T193025Z (scripts/stack-e2e.sh, project ursitoare-e2e, the six real containers with the real Mintkey broker, vault and proxy) ran on 8132fa64, whose product code is that of the verified head 6a8f31d7. Step 50 ran e2e...
- Q-005 accept H-5f1aeeb7 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. The criterion does have an end-to-end test: the specification names e2e/test_m9_llm.py as the journey that proves it, the file carries the criterion's marker, and it asserts every item of the fake-profile scenario, as checked for Q-003. The verifier's generated test could not...
- Q-006 accept H-e3d2b897 by the delegate (claude-fable-5-1 via claude-code): The hold on a missing generated end-to-end test can be waived for this criterion, because by the unit's own specification no browser test inside the L4 gate can prove it. The scenario is marked STACK-ONLY and test-plan.md says its proof is the delegate's stack run of the journey on the stack profile...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-c5681a4b | web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item | pass | pass | the judge passed it and a discriminating test passes |
| C-7f7c6fa2 | web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step | pass | pass | the judge passed it and a discriminating test passes |
| C-0e8c260b | web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows | pass | pass | the judge passed it and a discriminating test passes |
| C-6fd6c518 | web-llm › The run page lists the LLM calls and confines a failed read › A mocked run page shows the calls, and a failed read is confined | pass | pass | the judge passed it and a discriminating test passes |
| C-a60d3fb6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow | pass | pass | the judge passed it and a discriminating test passes |
| C-06cd74c6 | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied as it stands. The journey test in e2e/test_m9_llm.py carries the marker for this criterion and asserts every item of the scenario: State: failed on each run page, the six step buttons in order, the extract detail... |
| C-46697efe | web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy | insufficient_evidence | pass | accepted by agent (CLAUDECODE): The delegate's stack run happened and passed on this unit's code. Stack run 20261211T193025Z (scripts/stack-e2e.sh, project ursitoare-e2e, the six real containers with the real Mintkey broker, vault and proxy) ran on 8132fa64, whose product code is that of the verifie... |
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

- [minor, deterministic] a test is ignored as evidence (criterion C-6fd6c518): test_m9_llm_calls::test_a_run_of_blocks_never_asks_for_calls[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-6fd6c518): test_m9_llm_calls::test_calls_try_again_reads_the_calls[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-06cd74c6): test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c5681a4b): No end-to-end test traces criterion C-c5681a4b (web-llm › LLM call views are parsed strictly and read page by page › Parsing, reading pages and refusing a bad item); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-7f7c6fa2): No end-to-end test traces criterion C-7f7c6fa2 (web-llm › LLM call views are parsed strictly and read page by page › Texts, badges and the calls of a step); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0e8c260b): No end-to-end test traces criterion C-0e8c260b (web-llm › The run page lists the LLM calls and confines a failed read › Section states and call rows); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6fd6c518): The end-to-end test test_m9_llm_calls::test_a_run_of_blocks_never_asks_for_calls[chromium], test_m9_llm_calls::test_calls_try_again_reads_the_calls[chromium] traces criterion C-6fd6c518 (web-llm › The run page lists the LLM calls and confines a failed read › A mocked run page shows the calls, and a failed read is confined), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a60d3fb6): No end-to-end test traces criterion C-a60d3fb6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey text is the shipped flow); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-06cd74c6): The end-to-end test test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium] traces criterion C-06cd74c6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-46697efe): No end-to-end test traces criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-44473e25): No end-to-end test traces criterion C-44473e25 (web-runs › Step renderers are registered by node kind › Built-ins, a default, registration and refusals); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0f83c3d0): No end-to-end test traces criterion C-0f83c3d0 (web-runs › Step renderers are registered by node kind › The LLM kinds are built in, labelled by outcome and cannot be registered again); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-95befb77): No end-to-end test traces criterion C-95befb77 (web-runs › The timeline shows every step with its state, details and payload › Items, states, details and payloads); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6ccdbb20): No end-to-end test traces criterion C-6ccdbb20 (web-runs › The timeline shows every step with its state, details and payload › LLM steps show their taint, model, snapshot, calls, tokens and cost); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-d630941c): No end-to-end test traces criterion C-d630941c (web-runs › Code steps have a renderer that the run page registers once › Registering and rendering a code step); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-370919e2): No end-to-end test traces criterion C-370919e2 (web-runs › Code steps have a renderer that the run page registers once › The code renderer is appended after the three LLM built-ins); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0930141b): No end-to-end test traces criterion C-0930141b (web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › Deny, read, stubbed effect, hooks, a node with no step and an odd resource); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1746e48c): No end-to-end test traces criterion C-1746e48c (web-runs › Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed › A platform denial shows its reason as a sentence); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-acb416e2): No end-to-end test traces criterion C-acb416e2 (web-runs › Every step's details carry a Taint row › Switch, wait, end and an unknown kind gain the row; block rows are unchanged); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-62ed5da9): No end-to-end test traces criterion C-62ed5da9 (web-runs › Every step's details carry a Taint row › An LLM step has Input taint and Output taint rows, before its error and decision); step 5 generates one.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.m9-journey-text.test.ts::C-a60d3fb6: The journey text is the shipped flow` (task 5.1): passed
- `web.src.runs.llm-calls.test.ts::C-0e8c260b: Section states and call rows` (task 4.1): passed
- `web.src.runs.llm-calls.test.ts::C-0f83c3d0: the LLM kinds are built in, labelled by outcome and cannot be registered again` (task 2.1): passed
- `web.src.runs.llm-calls.test.ts::C-1746e48c: a platform denial shows its reason as a sentence` (task 3.1): passed
- `web.src.runs.llm-calls.test.ts::C-370919e2: the code renderer is appended after the three LLM built-ins` (task 2.1): passed
- `web.src.runs.llm-calls.test.ts::C-62ed5da9: an LLM step has Input taint and Output taint rows, before its error and decision` (task 2.1): passed
- `web.src.runs.llm-calls.test.ts::C-6ccdbb20: LLM steps show their taint, model, snapshot, calls, tokens and cost` (task 2.1): passed
- `web.src.runs.llm-calls.test.ts::C-7f7c6fa2: texts, badges and the calls of a step` (task 1.1): passed
- `web.src.runs.llm-calls.test.ts::C-c5681a4b: parsing, reading pages and refusing a bad item` (task 1.1): passed
- `web.src.runs.llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined` (task 5.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.sandbox.deadline.test.ts::C-8bb9cb9b: the watchdog kills a stuck worker and a replacement answers (task 5.1 red attempt 1)
