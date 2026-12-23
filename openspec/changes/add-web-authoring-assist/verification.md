# Verification: openspec:add-web-authoring-assist: PASS (round 2)

traceability: 20/25 criteria covered by a discriminating test

- Base: `1f13f0364cb84cf53ff6f63e4c09bc38dce1762a`
- Head: `d921885bb0acabe7281d6ad304f3373e3570d2fa`
- Implementer profiles: hy4, deepseek-free, claude-sonnet
- Judge: mimo-go-judge-oc2, 7 call(s), prompt sha256 `5a825b13df98a6e49c4b2a8a7b5a3f214229dbf66a4c1115896e01e486db245c`
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 2, discarded 0; this round: retried
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), hy4 tencent (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0561

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m10_assist.py, e2e/test_m10_assist_panel.py, e2e/test_m6b_ui.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261222T1914Z-6348/062-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261222T1914Z-6348/063-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261222T1914Z-6348/064-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261222T1914Z-6348/065-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261222T1914Z-6348/066-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261222T1914Z-6348/067-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261222T1914Z-6348/068-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 3 test file(s) compared with the base; 2 other test file(s) are checked by the run of pre-existing tests; changed in place, named by the task text: e2e.test_m6b_ui::test_alice_builds_tests_and_reads_a_flow (named by the task text, plan:m10@0da4a3206b21631c) |
| red-green freeze | ok | 4 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/support/e2e-stack/author-part.test.ts, test/support/e2e-stack/author-part.ts, test/support/e2e-stack/parts/67-author.ts, test/support/fake-llm/injected-rule.test.ts, test/support/fake-llm/m10-drafts.test.ts (+13 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 3 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4373 of 4373 base tests pass on the unit's code with its 12 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- e2e/test_m10_assist_panel.py kept at head for the run (task 3.1: unfrozen by Q-001)
- test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount (named by the task text, plan:m10@0da4a3206b21631c)
- test.support.fake-llm.stack-rules.test.ts::C-572bcbdd the five rules and the six chunk fallback are built in (named by the task text, plan:m10@0da4a3206b21631c)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- e2e/test_m10_assist_panel.py (task 3.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | uncovered | - | test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (no proof that it discriminates (no red, audit or generated record)) | 0.12 | - |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | uncovered | - | test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (no proof that it discriminates (no red, audit or generated record)) | 0.07 | - |
| C-9936ce11 | stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named | covered | test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18 (passed, pass_to_pass); test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17 (passed, pass_to_pass); test.support.stack.overlay-llm.test.ts::C-9936ce11 the fak... | - | 0.92 | - |
| C-35d4ae7f | stack-overlay › The e2e overlay changes only what the stack run needs › The ursitoare service names the author alias | covered | test.support.stack.overlay-author.test.ts::C-35d4ae7f The ursitoare service names the author alias (passed, red_assertion) | - | 0.89 | - |
| C-572bcbdd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake | covered | test.support.fake-llm.stack-rules.test.ts::C-572bcbdd row L8 streams twelve events and six cadenced deltas (passed, pass_to_pass); test.support.fake-llm.stack-rules.test.ts::C-572bcbdd rows L1 to L7 answer each text and ruleId (passed, pass_to_pass); test.support.fake-llm.stack-rules.test.ts::C-572b... | - | 0.92 | - |
| C-3d7733cd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The nine rules keep the invoices and the decision where they answer | covered | test.support.fake-llm.m10-order.test.ts::C-3d7733cd The nine rules keep the invoices and the decision where they answer (passed, red_assertion) | - | 0.93 | - |
| C-00f1743f | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › Each call is answered by its own rule | covered | test.support.fake-llm.m10-drafts.test.ts::C-00f1743f Each call is answered by its own rule (passed, red_assertion) | - | 0.92 | - |
| C-0fdc091c | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › The drafts are what the journey needs | covered | test.support.fake-llm.m10-drafts.test.ts::C-0fdc091c The drafts are what the journey needs (passed, red_assertion) | - | 0.87 | - |
| C-64a4023f | test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not | covered | test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not (passed, pass_to_pass) | - | 0.92 | - |
| C-52b832cf | test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount | covered | test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount (passed, red_assertion); test.support.fake-llm.m10-order.test.ts::C-52b832cf the nine ids are in order and INV-1005 keeps its injected answer (passed, red_assertion) | - | - | - |
| C-b7db122b | web-authoring › A round view is parsed strictly and posted with its own key › Strict parsing | covered | web.src.assist.rounds.test.ts::C-b7db122b Strict parsing (passed, red_assertion) | - | 0.84 | - |
| C-a13e43fe | web-authoring › A round view is parsed strictly and posted with its own key › The posts use their routes, bodies and keys | covered | web.src.assist.rounds.test.ts::C-a13e43fe The posts use their routes, bodies and keys (passed, red_assertion) | - | 0.90 | - |
| C-3d3f296a | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Rounds follow while errors remain | covered | web.src.assist.rounds.test.ts::C-3d3f296a Rounds follow while errors remain (passed, red_assertion) | - | 0.93 | - |
| C-c8cf16f4 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › A network failure repeats the same key once | covered | web.src.assist.rounds.test.ts::C-c8cf16f4 A network failure repeats the same key once (passed, red_assertion) | - | 0.55 | `e2e/test_l4_c_c8cf16f4.py`, `.l4-out/e2e/page.html` |
| C-8d7b98b1 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Each ending has its sentence | covered | web.src.assist.rounds.test.ts::C-8d7b98b1 Each ending has its sentence (passed, red_assertion) | - | 0.94 | - |
| C-11df8073 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › A round reads as lines | covered | web.src.assist.rounds.test.ts::C-11df8073 A round reads as lines (passed, red_assertion) | - | 0.84 | `e2e/test_l4_c_11df8073.py`, `.l4-out/e2e/page.html` |
| C-28e67eb5 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › Errors are fixed texts | covered | web.src.assist.messages.test.ts::C-28e67eb5 Errors are fixed texts (passed, red_assertion) | - | 0.91 | - |
| C-6a5508e0 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › The description is checked first | covered | web.src.assist.rounds.test.ts::C-6a5508e0 The description is checked first (passed, red_assertion) | - | 0.89 | `e2e/test_l4_c_6a5508e0.py`, `.l4-out/e2e/page.html` |
| C-974ed53b | web-authoring › The panel loads only text the server saved and never over unsaved edits › The placement follows the draft and the editor | covered | web.src.assist.rounds.test.ts::C-974ed53b The placement follows the draft and the editor (passed, red_assertion) | - | 0.90 | - |
| C-b61f6e36 | web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits | uncovered | - | test_m10_assist_panel::test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m10_assist_panel::test_stop_ends_after_the_round_in_flight[chromium] (no proof that it discriminates (no red, audit or generat... | 0.28 | - |
| C-8f9b59b0 | web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules | covered | web.src.assist.assist-sources.test.ts::C-8f9b59b0 The sources hold the registration and the rules (passed, red_assertion) | - | 0.93 | - |
| C-dfc8484f | web-authoring › The author alias is set on both stack profiles › The author part names the alias | covered | test.support.e2e-stack.author-part.test.ts::C-dfc8484f The author part names the alias (passed, red_assertion) | - | 0.91 | - |
| C-1392ec3e | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data | covered | test.support.m10-journey-text.test.ts::C-1392ec3e The journey text is the shipped data (passed, red_assertion) | - | 0.92 | - |
| C-feb3e623 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile | uncovered | - | test_m10_assist::test_an_author_describes_a_flow_and_the_fact_reaches_the_node[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.22 | - |
| C-e7dfdd48 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy | uncovered | - | - | 0.04 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `deploy/compose.e2e.yaml` | deploy | relevant | named in the spec |
| `e2e/test_m10_assist.py` |  | relevant | new test file |
| `e2e/test_m10_assist_panel.py` |  | relevant | new test file |
| `e2e/test_m6b_ui.py` |  | relevant | named in the spec |
| `openspec/changes/add-web-authoring-assist/.l4/ledger/r-20261222T1419Z-fbac.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/.l4/ledger/r-20261222T1518Z-89d8.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/.l4/ledger/r-20261222T1634Z-f35a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/.l4/ledger/r-20261222T1911Z-4f96.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/.l4/ledger/r-20261222T1914Z-6348.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-authoring-assist/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/e2e-stack/author-part.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/author-part.ts` | test | relevant | named in the spec |
| `test/support/e2e-stack/parts/67-author.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/injected-rule.test.ts` |  | relevant | named in the spec |
| `test/support/fake-llm/m10-drafts.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/m10-drafts.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/m10-order.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/stack-rules.test.ts` |  | relevant | named in the spec |
| `test/support/fake-llm/stack-rules.ts` | test | relevant | named in the spec |
| `test/support/m10-journey-text.test.ts` |  | relevant | new test file |
| `test/support/stack/overlay-author.test.ts` |  | relevant | new test file |
| `web/src/assist/DescribePanel.tsx` | web | relevant | named in the spec |
| `web/src/assist/assist-sources.test.ts` |  | relevant | new test file |
| `web/src/assist/messages.test.ts` |  | relevant | new test file |
| `web/src/assist/messages.ts` | web | relevant | named in the spec |
| `web/src/assist/rounds.test.ts` |  | relevant | new test file |
| `web/src/assist/rounds.ts` | web | relevant | named in the spec |
| `web/src/features/71-flow-editor.tsx` | web | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/e2e-stack/author-part.ts, test/support/e2e-stack/parts/67-author.ts, test/support/fake-llm/m10-drafts.ts, test/support/fake-llm/stack-rules.ts, web/src/assist/DescribePanel.tsx and 3 more

### Tests

4590 of 4590 passed, 0 failed, 0 errored, 0 skipped.
22 of 22 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-9936ce11 | carried | - | - | - | 0 | carried from the base: test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18, test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17, test.support.stack.overlay-llm.test.ts::C-9936ce11 the fakes service carries the ... | - |
| C-64a4023f | carried | - | - | - | 0 | carried from the base: test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-5e7430ac | not_testable | - | - | - | 1 | The criterion checks merged compose file contents (name, services, ports, secrets), which has no browser-visible outcome at the served origin. | - |
| C-f6f4f3ca | not_testable | - | - | - | 1 | overlayProblems is an offline overlay function with no browser-visible outcome; the served page exposes nothing that a Playwright test can drive to observe it | - |
| C-35d4ae7f | not_testable | - | - | - | 1 | The criterion checks committed compose/overlay files via readOverlay/readCompose/mergeCompose, which are not observable through the browser UI.; covered by step 4: test.support.stack.overlay-author.test.ts::C-35d4ae7f The ursitoare service names the author alias; a note, not a hold (L4-VER-067) | - |
| C-572bcbdd | not_testable | - | - | - | 1 | The criterion exercises startFakeLlm programmatically (ruleId, chunk deltas, 625 ms timing); no user-visible page surface exposes those outcomes.; covered by step 4: test.support.fake-llm.stack-rules.test.ts::C-572bcbdd the five rules and the six chunk fallback are built in; a note, not a hold (L4-V... | - |
| C-3d7733cd | not_testable | - | - | - | 1 | The criterion inspects internal module constants (STACK_LLM_RULES ids) and fake-LLM call wiring in a Node unit test, with no browser-observable outcome to assert through the page interface.; covered by step 4: test.support.fake-llm.m10-order.test.ts::C-3d7733cd The nine rules keep the invoices and t... | - |
| C-00f1743f | not_testable | - | - | - | 1 | the fake LLM per-call rule matching (ruleId, rule constants, AUTHOR_PREAMBLE source equality) runs server-side in the test stack and is not observable through the browser; covered by step 4: test.support.fake-llm.m10-drafts.test.ts::C-00f1743f Each call is answered by its own rule; a note, not a hol... | - |
| C-0fdc091c | not_testable | - | - | - | 1 | The criterion only names internal functions (validateFlowText, loadTestCatalogue, flowCapabilities) on fixture drafts with no browser-observable surface, so no playwright e2e test can exercise it.; covered by step 4: test.support.fake-llm.m10-drafts.test.ts::C-0fdc091c The drafts are what the journe... | - |
| C-52b832cf | not_testable | - | - | - | 1 | the criterion checks the fake LLM's internal rule table and canned replies, which are not observable through the browser's public interface; covered by step 4: test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount, test.support.fa... | - |
| C-b7db122b | not_testable | - | - | - | 1 | parseRound is an internal pure function with no public UI surface; its strict-parsing results cannot be observed through the served page.; covered by step 4: web.src.assist.rounds.test.ts::C-b7db122b Strict parsing; a note, not a hold (L4-VER-067) | - |
| C-a13e43fe | not_testable | - | - | - | 1 | the criterion drives postRequest/postRound directly against a recording api double (RangeError/ApiRequestError contracts), which is not reachable through the browser UI an e2e page test can observe; covered by step 4: web.src.assist.rounds.test.ts::C-a13e43fe The posts use their routes, bodies and k... | - |
| C-3d3f296a | not_testable | - | - | - | 1 | the criterion asserts internal nextStep/runRounds outputs (step list, k1/k2 keys, injected answer sequences) that the browser UI never exposes and an e2e cannot inject; covered by step 4: web.src.assist.rounds.test.ts::C-3d3f296a Rounds follow while errors remain; a note, not a hold (L4-VER-067) | - |
| C-c8cf16f4 | writer_failed | e2e/test_l4_c_c8cf16f4.py | - | - | 2 | no answer within 600s | - |
| C-8d7b98b1 | not_testable | - | - | - | 1 | the criterion fixes nine exact outputs of the internal helpers endText/finalRound over synthetic round states (denied decision, provider error code, abandoned, stopped) that no user-visible e2e flow can deterministically reach; covered by step 4: web.src.assist.rounds.test.ts::C-8d7b98b1 Each ending... | - |
| C-11df8073 | not_testable | e2e/test_l4_c_11df8073.py | - | - | 2 | The expected lines are the return value of the pure roundLines helper; showing them in the browser requires the backend to emit exactly ROW1, ROW2 and the denied row, which the e2e stack cannot be driven to produce.; covered by step 4: web.src.assist.rounds.test.ts::C-11df8073 A round reads as lines... | - |
| C-28e67eb5 | not_testable | - | - | - | 1 | assistErrorMessage is a client-side function not exposed by the page; an e2e test would need the API error wire format and the kit texts (404/400/AUTHZ/fallback), none of which the sources provide.; covered by step 4: web.src.assist.messages.test.ts::C-28e67eb5 Errors are fixed texts; a note, not a ... | - |
| C-6a5508e0 | writer_failed | e2e/test_l4_c_6a5508e0.py | - | - | 2 | no answer within 600s | - |
| C-974ed53b | not_testable | - | - | - | 1 | the criterion pins the return values of the pure helper draftPlacement (load/hold/none/none), which are not observable through the browser UI an e2e test can drive; covered by step 4: web.src.assist.rounds.test.ts::C-974ed53b The placement follows the draft and the editor; a note, not a hold (L4-VER... | - |
| C-b61f6e36 | writer_failed | - | - | - | 1 | no answer within 600s | - |
| C-8f9b59b0 | not_testable | - | - | - | 1 | The criterion only inspects source file contents (registration order, banned tokens, scanners), which no browser-visible behavior exposes.; covered by step 4: web.src.assist.assist-sources.test.ts::C-8f9b59b0 The sources hold the registration and the rules; a note, not a hold (L4-VER-067) | - |
| C-dfc8484f | not_testable | - | - | - | 1 | The criterion checks internal module state (handle.env, loadAuthorConfig, discoverParts ordering, and the contents of parts/67-author.ts), which is not observable through the browser UI.; covered by step 4: test.support.e2e-stack.author-part.test.ts::C-dfc8484f The author part names the alias; a not... | - |
| C-1392ec3e | not_testable | - | - | - | 1 | the criterion inspects repository test sources (e2e/test_m10_assist.py), which no served page exposes to a browser; covered by step 4: test.support.m10-journey-text.test.ts::C-1392ec3e The journey text is the shipped data; a note, not a hold (L4-VER-067) | - |
| C-feb3e623 | writer_failed | - | - | - | 1 | no answer within 600s | - |
| C-e7dfdd48 | not_testable | - | - | - | 1 | STACK-ONLY criterion: its proof is the delegate's run of e2e/test_m10_assist.py on the stack profile (test-plan.md), an external run artifact not observable through a browser test. | - |

## Generated UI tests that were not accepted

- C-c8cf16f4 (writer_failed after 2 attempt(s)): `e2e/test_l4_c_c8cf16f4.py`

      Failure at the head:
        test_l4_c_c8cf16f4::test_c_c8cf16f4_network_failure_repeats_the_same_key[chromium]:
          >       _open_describe(page)
          E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_role("main").get_by_role("link").first
          e2e/test_l4_c_c8cf16f4.py:121:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
         1  import json
         2  import os
         3  import re
         4
         5  import pytest
         6  from playwright.sync_api import Page, expect
         7
         8  from conftest import login
         9
        10  BASE_URL = os.environ["L4_E2E_BASE_URL"]
        11
        12  ROW2 = {
        13      "requestId": "author_00000000-0000-7000-8000-000000000000",
        14      "flowId": "ap-limit-check",
        15      "round": 2,
        16      "maxRounds": 5,
        17      "state": "converged",
        18      "endReason": "clean",
        19      "outcome": "clean",
        20      "draft": {
        21          "hash": "sha256:" + "b" * 64,
        22          "number": 2,
        23          "state": "validated",
        24          "created": True,
        25          "requestedBy": "u_alice",
        26      },
        27      "errors": [],
        28      "warnings": [],
        29      "lint": [],
        30      "truncated": False,
        31      "capabilities": {
        32          "reads_untrusted": False,
        33          "reads_private": True,
        34          "has_send_or_pay": False,
        35          "evidence": {
        36              "reads_untrusted": [],
        37              "reads_private": [
        38                  {"at": "/nodes/check/context/0", "tool": "resource://policies/ap-limits"}
        39              ],
        40              "has_send_or_pay": [],
        41          },
        42      },
        43      "decisionId": "dec_1",
        44      "errorCode": None,
        45  }
        46
        47  DESCRIPTION = "Check an amount against the approved limit for the journey"
        48
        49
        50  class Posts:
        51      def __init__(self, page: Page) -> None:
        52          self.keys: list[str] = []
        53          self.count = 0
        54          self._script: list[str] = []
        55          self._last = "network"
        56          page.route("**/author-requests*", self._handle)
        57
        58      def script(self, *actions: str) -> None:
        59          self.keys = []
        60          self.count = 0
        61          self._script = list(actions)
        62          self._last = actions[0]
        63
        64      def _handle(self, route, request) -> None:
        65          self.keys.append(request.headers.get("idempotency-key", ""))
        66          self.count += 1
        67          action = self._script.pop(0) if self._script else self._last
        68          self._last = action
        69          if action == "network":
        70              route.abort()
        71          elif action == "row2":
        72              route.fulfill(status=200, content_type="application/json", body=json.dumps(ROW2))
        73          else:
        74              route.fulfill(
        75                  status=500,
        76                  content_type="application/json",
        77                  body=json.dumps({"error": {"code": "INTERNAL", "message": "m"}}),
        78              )
        79
        80
        81  def _author(users: dict) -> dict:
        82      for user in users.values():
        83          if "author_flow" in user.get("capabilities", []):
        84              return user
        85      for name, user in users.items():
        86          if "alice" in name:
        87              return user
        88      return next(iter(users.values()))
        89
        90
        91  def _open_describe(page: Page) -> None:
        92      page.goto(f"{BASE_URL}/flows")
        93      new_flow = page.get_by_role("button", name=re.compile("new flow|create flow", re.I))
        94      if new_flow.count() > 0:
        95          new_flow.first.click()
        96          page.get_by_role("textbox").last.fill("retry flow")
        97          page.get_by_role("button", name=re.compile("create|save", re.I)).last.click()
        98      form = page.get_by_label("Describe the flow")
        99      if form.count() == 0:
       100          flow_link = page.get_by_role("link", name=re.compile("retry flow", re.I))
       101          if flow_link.count() == 0:
       102              flow_link = page.get_by_role("main").get_by_role("link")
       103          flow_link.first.click()
       104          panel_button = page.get_by_role("button", name="Describe a flow")
       105          if panel_button.count() > 0:
       106              panel_button.first.click()
       107      expect(form).to_be_visible()
       108
       109
       110  def _draft(page: Page) -> None:
       111      page.get_by_label("Describe the flow").fill(DESCRIPTION)
       112      page.get_by_role("button", name="Draft the flow").click()
       113
       114
       115  @pytest.mark.l4("C-c8cf16f4")
       116  def test_c_c8cf16f4_network_failure_repeats_the_same_key(
       117      page: Page, fresh_state, users
       118  ) -> None:
       119      login(page, _author(users))
       120      _open_describe(page)
       121      posts = Posts(page)
       122
       123      posts.script("network", "row2")
       124      _draft(page)
       125      expect(page.get_by_label("Rounds").locator("li")).to_have_count(1)
       126      expect(page.get_by_role("status").first).to_be_visible()
       127      assert posts.count == 2, "the failed first post is retried once"
       128      assert posts.keys[0], "the post carries an idempotency key"
      … (cut: 14 more lines)

- C-11df8073 (not_testable after 2 attempt(s)): `e2e/test_l4_c_11df8073.py`

      Failure at the head:
        test_l4_c_11df8073::test_rounds_read_as_lines[chromium]:
          >               expect(describe.first).to_be_visible(timeout=15000)
          E               AssertionError: Locator expected to be visible
          E               Actual value: None
          E               Error: element(s) not found
          E               Call log:
          E                 - Expect "to_be_visible" get_by_role("button", name="Describe a flow").or_(get_by_role("tab", name="Describe a flow")).or_(get_by_role("link", name="Describe a flow")).first with timeout 15000ms
          E                 - waiting for get_by_role("button", name="Describe a flow").or_(get_by_role("tab", name="Describe a flow")).or_(get_by_role("link", name="Describe a flow")).first
          e2e/test_l4_c_11df8073.py:124: AssertionError
      The test (at most 200 lines and 6,000 characters):
         1  import json
         2  import os
         3  import re
         4
         5  import pytest
         6  from playwright.sync_api import Page, expect
         7
         8  from conftest import login
         9
        10  RID = "author_00000000-0000-7000-8000-000000000000"
        11  H1 = "sha256:" + "a" * 64
        12  H2 = "sha256:" + "b" * 64
        13
        14  E1 = {
        15      "layer": "L2",
        16      "code": "L2_UNKNOWN_BLOCK",
        17      "node": "lookup",
        18      "path": "/nodes/lookup/uses",
        19      "message": 'block "crm.lookup_account@1" is not in the catalogue',
        20  }
        21  LINT1 = {
        22      "layer": "LINT",
        23      "code": "LINT_NO_GRANT",
        24      "node": "lookup",
        25      "path": "/nodes/lookup/uses",
        26      "message": (
        27          'block "crm.lookup_account@1" has no grant for your roles or your user; '
        28          "ask an administrator for a grant"
        29      ),
        30  }
        31  W1 = {"layer": "L3", "code": "W_LETHAL_TRIFECTA", "node": None, "path": "/nodes", "message": "w"}
        32  CAP1 = {
        33      "reads_untrusted": True,
        34      "reads_private": True,
        35      "has_send_or_pay": True,
        36      "evidence": {
        37          "reads_untrusted": [{"at": "/nodes/lookup/uses", "tool": "crm.lookup_account@1"}],
        38          "reads_private": [
        39              {"at": "/nodes/lookup/uses", "tool": "crm.lookup_account@1"},
        40              {"at": "/nodes/check/context/0", "tool": "resource://policies/ap-limits"},
        41          ],
        42          "has_send_or_pay": [{"at": "/nodes/lookup/uses", "tool": "crm.lookup_account@1"}],
        43      },
        44  }
        45  CAP2 = {
        46      "reads_untrusted": False,
        47      "reads_private": True,
        48      "has_send_or_pay": False,
        49      "evidence": {
        50          "reads_untrusted": [],
        51          "reads_private": [{"at": "/nodes/check/context/0", "tool": "resource://policies/ap-limits"}],
        52          "has_send_or_pay": [],
        53      },
        54  }
        55  ROW1 = {
        56      "requestId": RID,
        57      "flowId": "ap-limit-check",
        58      "round": 1,
        59      "maxRounds": 5,
        60      "state": "open",
        61      "endReason": None,
        62      "outcome": "errors",
        63      "draft": {"hash": H1, "number": 1, "state": "draft", "created": True, "requestedBy": "u_alice"},
        64      "errors": [E1],
        65      "warnings": [],
        66      "lint": [LINT1],
        67      "truncated": False,
        68      "capabilities": CAP1,
        69      "decisionId": "dec_1",
        70      "errorCode": None,
        71  }
        72  ROW2 = {
        73      **ROW1,
        74      "round": 2,
        75      "state": "converged",
        76      "endReason": "clean",
        77      "outcome": "clean",
        78      "draft": {"hash": H2, "number": 2, "state": "validated", "created": True, "requestedBy": "u_alice"},
        79      "errors": [],
        80      "lint": [],
        81      "capabilities": CAP2,
        82  }
        83  DENIED = {
        84      **ROW1,
        85      "outcome": "denied",
        86      "errors": [],
        87      "lint": [],
        88      "capabilities": None,
        89      "warnings": [W1],
        90      "truncated": True,
        91  }
        92  CREATE_FLOW = re.compile(r"^(New|Create)( a)? flow$", re.I)
        93
        94
        95  def _create_control(page: Page):
        96      return page.get_by_role("button", name=CREATE_FLOW).or_(
        97          page.get_by_role("link", name=CREATE_FLOW)
        98      )
        99
       100
       101  def _describe_control(page: Page):
       102      return (
       103          page.get_by_role("button", name="Describe a flow")
       104          .or_(page.get_by_role("tab", name="Describe a flow"))
       105          .or_(page.get_by_role("link", name="Describe a flow"))
       106      )
       107
       108
       109  def _open_describe(page: Page) -> None:
       110      field = page.get_by_label("Describe the flow")
       111      if not field.first.is_visible():
       112          create = _create_control(page)
       113          if not create.first.is_visible():
       114              nav = page.get_by_role("link", name="Flows", exact=True)
       115              if nav.count() > 0:
       116                  nav.first.click()
       117              expect(create.first).to_be_visible(timeout=15000)
       118          create.first.click()
       119          for _ in range(4):
       120              if field.first.is_visible():
       121                  break
       122              describe = _describe_control(page)
       123              expect(describe.first).to_be_visible(timeout=15000)
       124              describe.first.click()
       125              try:
       126                  expect(field.first).to_be_visible(timeout=3000)
       127              except AssertionError:
       128                  continue
       129      expect(field.first).to_be_visible(timeout=15000)
       130
       131
       132  @pytest.mark.l4("C-11df8073")
       133  def test_rounds_read_as_lines(page: Page, users) -> None:
       134      base = os.environ["L4_E2E_BASE_URL"]
       135      user = next(
       136          (u for u in users.values() if "author_flow" in u.get("capabilities", [])),
      … (cut: 62 more lines)

- C-6a5508e0 (writer_failed after 2 attempt(s)): `e2e/test_l4_c_6a5508e0.py`

      Failure at the head:
        test_l4_c_6a5508e0::test_the_description_is_checked_first[chromium]:
          >       assert authors, "a seeded author with author_flow is required"
          E       AssertionError: a seeded author with author_flow is required
          E       assert []
          e2e/test_l4_c_6a5508e0.py:53: AssertionError
      The test (at most 200 lines and 6,000 characters):
         1  import os
         2  import re
         3
         4  import pytest
         5  from playwright.sync_api import Page, expect
         6
         7  from conftest import login
         8
         9  D1 = "M10-JOURNEY-ASSIST: check an amount against the approved limit"
        10
        11
        12  def _field(page: Page):
        13      return page.get_by_label("Describe the flow").first
        14
        15
        16  def _open_describe(page: Page, origin: str) -> None:
        17      if page.get_by_label("Describe the flow").count() > 0:
        18          return
        19      for path in ("/flows", "/assist", "/describe", "/authoring", "/"):
        20          page.goto(origin + path)
        21          if page.get_by_label("Describe the flow").count() > 0:
        22              return
        23          entry = (
        24              page.get_by_role("link", name=re.compile("describe", re.I))
        25              .or_(page.get_by_role("button", name=re.compile("describe", re.I)))
        26              .first
        27          )
        28          if entry.count() > 0:
        29              entry.click()
        30              page.wait_for_timeout(400)
        31              if page.get_by_label("Describe the flow").count() > 0:
        32                  return
        33          flow = page.get_by_role("link", name=re.compile("flow", re.I)).first
        34          if flow.count() > 0:
        35              flow.click()
        36              page.wait_for_timeout(400)
        37              if page.get_by_label("Describe the flow").count() > 0:
        38                  return
        39      expect(_field(page)).to_be_visible(timeout=15000)
        40
        41
        42  @pytest.mark.l4("C-6a5508e0")
        43  def test_the_description_is_checked_first(
        44      page: Page, users: dict, fresh_state: None
        45  ) -> None:
        46      origin = os.environ["L4_E2E_BASE_URL"]
        47      authors = [
        48          user
        49          for user in users.values()
        50          if "author_flow" in user.get("capabilities", [])
        51      ]
        52      assert authors, "a seeded author with author_flow is required"
        53      login(page, authors[0])
        54
        55      posted = []
        56      page.on("request", lambda request: posted.append(request.url))
        57
        58      _open_describe(page, origin)
        59      field = _field(page)
        60      submit = page.get_by_role("button", name="Draft the flow")
        61
        62      for text, message in (
        63          ("", "Describe the flow first."),
        64          ("   ", "Describe the flow first."),
        65          ("a" * 8001, "The description is over 8,000 characters. Shorten it."),
        66          ("a\u0000b", "The description cannot hold a null character."),
        67      ):
        68          field.fill(text)
        69          expect(page.get_by_text("Describe the flow first.")).to_have_count(0)
        70          expect(
        71              page.get_by_text("The description is over 8,000 characters. Shorten it.")
        72          ).to_have_count(0)
        73          expect(
        74              page.get_by_text("The description cannot hold a null character.")
        75          ).to_have_count(0)
        76          submit.click()
        77          expect(page.get_by_text(message).first).to_be_visible()
        78          expect(page.get_by_role("list", name="Rounds")).to_have_count(0)
        79
        80      assert not any(
        81          "/author-requests" in url for url in posted
        82      ), "the description is checked before any request"
        83
        84      for text in ("a" * 8000, D1):
        85          page.reload()
        86          _open_describe(page, origin)
        87          field = _field(page)
        88          submit = page.get_by_role("button", name="Draft the flow")
        89          field.fill(text)
        90          expect(page.get_by_text("Describe the flow first.")).to_have_count(0)
        91          expect(
        92              page.get_by_text("The description is over 8,000 characters. Shorten it.")
        93          ).to_have_count(0)
        94          expect(
        95              page.get_by_text("The description cannot hold a null character.")
        96          ).to_have_count(0)
        97          submit.click()
        98          expect(page.get_by_role("list", name="Rounds")).to_be_visible()

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-5e7430ac | ok | 0.120 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6f4f3ca | ok | 0.070 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9936ce11 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-35d4ae7f | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-572bcbdd | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3d7733cd | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-00f1743f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0fdc091c | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-64a4023f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-52b832cf | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-b7db122b | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a13e43fe | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3d3f296a | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c8cf16f4 | ok | 0.550 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8d7b98b1 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-11df8073 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-28e67eb5 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6a5508e0 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-974ed53b | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b61f6e36 | ok | 0.280 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8f9b59b0 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dfc8484f | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1392ec3e | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-feb3e623 | ok | 0.220 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e7dfdd48 | ok | 0.040 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-002 accept C-5e7430ac by the delegate (claude-fable-5-1 via claude-code): The held test's assertions check every clause of the scenario: overlayProblems on the merged committed files answers [], the name is ursitoare-e2e, the nine services are listed in order, no service has ports and the 15 secrets equal SECRET_FILES names in order with file ../.stack-e2e/secrets/<name>....
- Q-003 accept C-f6f4f3ca by the delegate (claude-fable-5-1 via claude-code): The held test's assertions check the scenario row by row: twelve edited copies O1 to O12 each answer exactly one text, O5 removing the last alias answers fakes: alias llm.fake.test is missing on egress, the config-shaped fixture answers [] and its kek edit answers the O13 text, the planted copy answ...
- Q-004 accept C-b61f6e36 by the delegate (claude-fable-5-1 via claude-code): The four mocked panel tests assert exactly the scenario. The first expects round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT, then round 2 with no click, the status Draft ready: version 2 (validated). It is in the editor., the editor status Version 2 saved and validated., one post to author-requests a...
- Q-005 accept C-feb3e623 by the delegate (claude-fable-5-1 via claude-code): The journey test asserts every clause of the scenario on the fake profile. It expects 1 grant change is not deployed. then All grant changes are deployed. on Policies, the source panel's Tokens 15, round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT at /nodes/lookup/uses, round 2 with no L2_ or LINT_ te...
- Q-006 accept C-e7dfdd48 by agent (CLAUDECODE): The delegate ran the stack profile on this unit's head c5d4d12ff on 2026-12-23, 00:17 to 00:20 UTC, against the real broker, vault and proxy. The M10 journey passed and printed m10-assist: ok. The whole journey took 5.1 s, so every author round ended far inside the 45 s header and 150 s stream budge...
- Q-007 accept H-e13bdefe by the delegate (claude-fable-5-1 via claude-code): C-5e7430ac is not a UI criterion: it checks the merged compose document produced offline by mergeCompose and overlayProblems, which has no browser-visible outcome, so no Playwright test can or should trace it. It is traced by the Node test in test/support/stack/overlay.test.ts, which asserts every c...
- Q-008 accept H-a4dfaf20 by the delegate (claude-fable-5-1 via claude-code): C-f6f4f3ca checks overlayProblems, an offline function over edited copies of the merged compose document; nothing of it is served to a browser, so no end-to-end test can observe it. The Node test in test/support/stack/overlay.test.ts traces it row by row: the twelve edited copies O1 to O12 each answ...
- Q-009 accept H-877e8e7e by the delegate (claude-fable-5-1 via claude-code): C-c8cf16f4 is traced by the Node test in web/src/assist/rounds.test.ts, which asserts the three runs of the scenario: a network failure then ROW2 makes two posts with the same key k1 and returns [ROW2]; two network failures make two posts with k1 and return no rounds and the second error; a 500 make...
- Q-010 accept H-6ab7c7be by the delegate (claude-fable-5-1 via claude-code): C-6a5508e0 is traced by the Node test in web/src/assist/rounds.test.ts, which asserts each of the six inputs of the scenario against checkDescription: the empty and blank texts give Describe the flow first., 8,000 code points give ok, 8,001 give the shorten text, a null character gives its text and ...
- Q-011 accept H-155fc760 by the delegate (claude-fable-5-1 via claude-code): C-b61f6e36 already has end-to-end tests: the four tests of e2e/test_m10_assist_panel.py are each tagged with this criterion and cover its scenario with mocked answers. The first runs two rounds into a clean editor and asserts round 1, round 2 with no click, the closing sentence, the editor status Ve...
- Q-012 accept H-b6c8bd25 by the delegate (claude-fable-5-1 via claude-code): The criterion already has an end-to-end test: e2e/test_m10_assist.py is tagged with C-feb3e623 and its single journey test asserts every clause of the scenario on the fake profile. It expects the Policies page to read 1 grant change is not deployed. and then All grant changes are deployed., the sour...
- Q-013 accept H-578a33e5 by the delegate (claude-fable-5-1 via claude-code): C-e7dfdd48 is marked STACK-ONLY in the specification: its proof is the delegate's run of e2e/test_m10_assist.py on the stack profile, not a browser test the verifier could generate or run in its gates. The proposal states that the stack run happens after the merge, is done by the delegate, blocks no...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The held test's assertions check every clause of the scenario: overlayProblems on the merged committed files answers [], the name is ursitoare-e2e, the nine services are listed in order, no service has ports and the 15 secrets equal SECRET... |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The held test's assertions check the scenario row by row: twelve edited copies O1 to O12 each answer exactly one text, O5 removing the last alias answers fakes: alias llm.fake.test is missing on egress, the config-shaped fixture answers []... |
| C-9936ce11 | stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named | pass | pass | the judge passed it and a discriminating test passes |
| C-35d4ae7f | stack-overlay › The e2e overlay changes only what the stack run needs › The ursitoare service names the author alias | pass | pass | the judge passed it and a discriminating test passes |
| C-572bcbdd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake | pass | pass | the judge passed it and a discriminating test passes |
| C-3d7733cd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The nine rules keep the invoices and the decision where they answer | pass | pass | the judge passed it and a discriminating test passes |
| C-00f1743f | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › Each call is answered by its own rule | pass | pass | the judge passed it and a discriminating test passes |
| C-0fdc091c | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › The drafts are what the journey needs | pass | pass | the judge passed it and a discriminating test passes |
| C-64a4023f | test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not | pass | pass | the judge passed it and a discriminating test passes |
| C-52b832cf | test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount | pass | pass | the judge passed it and a discriminating test passes |
| C-b7db122b | web-authoring › A round view is parsed strictly and posted with its own key › Strict parsing | pass | pass | the judge passed it and a discriminating test passes |
| C-a13e43fe | web-authoring › A round view is parsed strictly and posted with its own key › The posts use their routes, bodies and keys | pass | pass | the judge passed it and a discriminating test passes |
| C-3d3f296a | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Rounds follow while errors remain | pass | pass | the judge passed it and a discriminating test passes |
| C-c8cf16f4 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › A network failure repeats the same key once | pass | pass | the judge passed it and a discriminating test passes |
| C-8d7b98b1 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Each ending has its sentence | pass | pass | the judge passed it and a discriminating test passes |
| C-11df8073 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › A round reads as lines | pass | pass | the judge passed it and a discriminating test passes |
| C-28e67eb5 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › Errors are fixed texts | pass | pass | the judge passed it and a discriminating test passes |
| C-6a5508e0 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › The description is checked first | pass | pass | the judge passed it and a discriminating test passes |
| C-974ed53b | web-authoring › The panel loads only text the server saved and never over unsaved edits › The placement follows the draft and the editor | pass | pass | the judge passed it and a discriminating test passes |
| C-b61f6e36 | web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The four mocked panel tests assert exactly the scenario. The first expects round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT, then round 2 with no click, the status Draft ready: version 2 (validated). It is in the editor., the editor status ... |
| C-8f9b59b0 | web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules | pass | pass | the judge passed it and a discriminating test passes |
| C-dfc8484f | web-authoring › The author alias is set on both stack profiles › The author part names the alias | pass | pass | the judge passed it and a discriminating test passes |
| C-1392ec3e | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data | pass | pass | the judge passed it and a discriminating test passes |
| C-feb3e623 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The journey test asserts every clause of the scenario on the fake profile. It expects 1 grant change is not deployed. then All grant changes are deployed. on Policies, the source panel's Tokens 15, round 1 with L2_UNKNOWN_BLOCK and LINT_NO... |
| C-e7dfdd48 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy | not_verifiable | pass | accepted by agent (CLAUDECODE): The delegate ran the stack profile on this unit's head c5d4d12ff on 2026-12-23, 00:17 to 00:20 UTC, against the real broker, vault and proxy. The M10 journey passed and printed m10-assist: ok. The whole journey took 5.1 s, so every author round ended far inside the 45... |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-5e7430ac): test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-f6f4f3ca): test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b61f6e36): test_m10_assist_panel::test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b61f6e36): test_m10_assist_panel::test_stop_ends_after_the_round_in_flight[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b61f6e36): test_m10_assist_panel::test_two_rounds_then_the_saved_draft_is_loaded[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b61f6e36): test_m10_assist_panel::test_unsaved_edits_are_kept_until_the_draft_is_loaded[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-feb3e623): test_m10_assist::test_an_author_describes_a_flow_and_the_fact_reaches_the_node[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-5e7430ac): No end-to-end test traces criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-f6f4f3ca): No end-to-end test traces criterion C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9936ce11): No end-to-end test traces criterion C-9936ce11 (stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-35d4ae7f): No end-to-end test traces criterion C-35d4ae7f (stack-overlay › The e2e overlay changes only what the stack run needs › The ursitoare service names the author alias); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-572bcbdd): No end-to-end test traces criterion C-572bcbdd (test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3d7733cd): No end-to-end test traces criterion C-3d7733cd (test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The nine rules keep the invoices and the decision where they answer); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-00f1743f): No end-to-end test traces criterion C-00f1743f (test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › Each call is answered by its own rule); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0fdc091c): No end-to-end test traces criterion C-0fdc091c (test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › The drafts are what the journey needs); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-64a4023f): No end-to-end test traces criterion C-64a4023f (test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-52b832cf): No end-to-end test traces criterion C-52b832cf (test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b7db122b): No end-to-end test traces criterion C-b7db122b (web-authoring › A round view is parsed strictly and posted with its own key › Strict parsing); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a13e43fe): No end-to-end test traces criterion C-a13e43fe (web-authoring › A round view is parsed strictly and posted with its own key › The posts use their routes, bodies and keys); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3d3f296a): No end-to-end test traces criterion C-3d3f296a (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Rounds follow while errors remain); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c8cf16f4): No end-to-end test traces criterion C-c8cf16f4 (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › A network failure repeats the same key once); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-8d7b98b1): No end-to-end test traces criterion C-8d7b98b1 (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Each ending has its sentence); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-11df8073): No end-to-end test traces criterion C-11df8073 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › A round reads as lines); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-28e67eb5): No end-to-end test traces criterion C-28e67eb5 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › Errors are fixed texts); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6a5508e0): No end-to-end test traces criterion C-6a5508e0 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › The description is checked first); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-974ed53b): No end-to-end test traces criterion C-974ed53b (web-authoring › The panel loads only text the server saved and never over unsaved edits › The placement follows the draft and the editor); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b61f6e36): The end-to-end test test_m10_assist_panel::test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text[chromium], test_m10_assist_panel::test_stop_ends_after_the_round_in_flight[chromium], test_m10_assist_panel::test_two_rounds_then_the_saved_draft_is_loaded[chromium] (+1 more) traces criterion C-b61f6e36 (web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-8f9b59b0): No end-to-end test traces criterion C-8f9b59b0 (web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-dfc8484f): No end-to-end test traces criterion C-dfc8484f (web-authoring › The author alias is set on both stack profiles › The author part names the alias); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1392ec3e): No end-to-end test traces criterion C-1392ec3e (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-feb3e623): The end-to-end test test_m10_assist::test_an_author_describes_a_flow_and_the_fact_reaches_the_node[chromium] traces criterion C-feb3e623 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e7dfdd48): No end-to-end test traces criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy); step 5 generates one.
- [minor, judge] checkDescription checks length before the null character (spec gap) (criterion C-6a5508e0): The spec pins the message for an over-long text and for a text holding U+0000 separately but never for a text that is both over 8,000 code points and holds U+0000; the committed order (blank, length, NUL) answers the length message.
- [minor, judge] heldText of a row without a draft says version 0 (spec gap) (criterion C-974ed53b): heldText is only scenario-pinned for a row with a draft; for a null draft the committed code answers a sentence naming version 0, which no scenario states and another implementation could word differently or refuse.
- [minor, judge] endText of a clean round ignores stopped (spec gap) (criterion C-8d7b98b1): The clean branch runs before the stopped branch, so a Stop pressed while the final round is in flight and that round coming back clean ends with the Draft ready sentence rather than a Stopped sentence; the scenarios pin stopped only for an errors round.
- [minor, judge] A 64-character alias falls back to 'author' although it matches the stated pattern (spec gap) (criterion C-28e67eb5): The criterion defines the alias as valid when it matches ^[a-z][a-z0-9_-]{0,63}$, which admits 64-character strings (one leading letter plus up to 63 more). aliasText adds an extra candidate.length <= 63 check, so a 64-character alias that matches the pattern is replaced by 'author'; the new messages.test.ts asserts that fallback, and no visible scenario pins the 64-character input, so the test encodes an interpretation the criterion's regex does not state.
- [minor, judge] endText ignores Stop when the final round is clean (spec gap) (criterion C-8d7b98b1): endText checks outcome === "clean" before reading the stopped flag, so a clean final round that ended because Stop was pressed reports 'Draft ready: ...' rather than a stopped sentence. The visible scenario pins Stop only for a round 1 with outcome 'errors', so this combination is not pinned down and two reasonable orderings differ.
- [minor, judge] the banned-token scan skips the test files of web/src/assist (spec gap) (criterion C-8f9b59b0): The criterion says assist-sources.test.ts reads the .ts files of web/src/assist/, but the committed test filters out .test.ts, so rounds.test.ts, messages.test.ts and assist-sources.test.ts are never checked for style=, console., localStorage, sessionStorage, innerHTML or dangerouslySetInnerHTML. The panel sources themselves (rounds.ts, messages.ts, pages.ts, DescribePanel.tsx, 71-flow-editor.tsx) are covered, so no panel file hides a violation; the divergence is only in which files the scan covers, and no scenario pins down whether test files count.
- [minor, judge] traceability matrix reports no discriminating test for browser criteria the e2e gate ran (criterion C-b61f6e36): The traceability section lists C-b61f6e36 and C-feb3e623 as uncovered with no discriminating test, while the same gate report's e2e outcomes list the four test_m10_assist_panel tests (each carrying @pytest.mark.l4("C-b61f6e36") in the diff) and test_m10_assist (carrying @pytest.mark.l4("C-feb3e623")) as passed. The matrix appears to cover only the node test gate, which under-reports coverage of these two criteria.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.e2e-stack.author-part.test.ts::C-dfc8484f The author part names the alias` (task 4.1): passed
- `test.support.fake-llm.m10-drafts.test.ts::C-00f1743f Each call is answered by its own rule` (task 1.1): passed
- `test.support.fake-llm.m10-drafts.test.ts::C-0fdc091c The drafts are what the journey needs` (task 1.1): passed
- `test.support.fake-llm.m10-order.test.ts::C-3d7733cd The nine rules keep the invoices and the decision where they answer` (task 1.1): passed
- `test.support.fake-llm.m10-order.test.ts::C-52b832cf the nine ids are in order and INV-1005 keeps its injected answer` (task 1.1): passed
- `test.support.m10-journey-text.test.ts::C-1392ec3e The journey text is the shipped data` (task 4.1): passed
- `test.support.stack.overlay-author.test.ts::C-35d4ae7f The ursitoare service names the author alias` (task 4.1): passed
- `web.src.assist.assist-sources.test.ts::C-8f9b59b0 The sources hold the registration and the rules` (task 3.1): passed
- `web.src.assist.messages.test.ts::C-28e67eb5 Errors are fixed texts` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-11df8073 A round reads as lines` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-3d3f296a Rounds follow while errors remain` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-6a5508e0 The description is checked first` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-8d7b98b1 Each ending has its sentence` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-974ed53b The placement follows the draft and the editor` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-a13e43fe The posts use their routes, bodies and keys` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-b7db122b Strict parsing` (task 2.1): passed
- `web.src.assist.rounds.test.ts::C-c8cf16f4 A network failure repeats the same key once` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.author-routes.db.test.ts::C-9632cbf1: a round past the lease is closed abandoned by a replay (task 3.1 green attempt 1)
