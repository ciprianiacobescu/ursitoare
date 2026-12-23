# Verification: openspec:add-web-authoring-assist-followup-1: PASS (round 2)

traceability: 27/28 criteria covered by a discriminating test

- Base: `45ad8677e19bb0f0b067a7adc95dc5a50e78bdc3`
- Head: `8e8226e9e2e1fc7316ed89d1f094379a2b991878`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 3 call(s), prompt sha256 `6464c4a6d758dd615b39b6c3fc380a0016baa2e226a3e5f4f4a9f3c392c41a6f`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 2, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.2659

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m10_assist_description.py, e2e/test_m10_assist_failed_read.py, e2e/test_m10_assist_followup.py, e2e/test_m10_assist_stop_draft.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261223T0741Z-6e29/085-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261223T0741Z-6e29/086-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261223T0741Z-6e29/087-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261223T0741Z-6e29/088-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261223T0741Z-6e29/089-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261223T0741Z-6e29/090-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261223T0741Z-6e29/091-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 4 test file(s) compared with the base |
| red-green freeze | ok | 3 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/assist/DescribePanel.tsx, web/src/assist/description-box.test.ts, web/src/assist/failed-read.test.ts, web/src/assist/keeps-typing.test.ts, web/src/assist/rounds.ts |
| tdd history | ok | 3 task(s); red tests passing at head: step 3 |
| python encoding | ok | 4 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4390 of 4390 base tests pass on the unit's code with its 7 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-86284d49 | stack-overlay › Text typed while the saved draft is read is kept — feedback FB-001 › Text typed while the saved draft is read is kept | covered | web.src.assist.keeps-typing.test.ts::C-86284d49 Text typed while the saved draft is read is kept (passed, red_assertion) | test_m10_assist_followup::test_text_typed_while_the_saved_draft_is_read_is_kept[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.95 | - |
| C-68df1786 | stack-overlay › A failed read of the draft never says it is in the editor — feedback FB-002 › A failed read of the draft never says it is in the editor | covered | web.src.assist.failed-read.test.ts::C-68df1786 A failed read of the draft never says it is in the editor (passed, red_assertion) | test_m10_assist_failed_read::test_a_failed_read_of_the_draft_never_says_it_is_in_the_editor[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.84 | - |
| C-49bdf4a3 | stack-overlay › The description box shows the whole of a short description — feedback FB-003 › The description box shows the whole of a short description | covered | web.src.assist.description-box.test.ts::C-49bdf4a3 The description box shows the whole of a short description (passed, red_assertion) | test_m10_assist_description::test_the_description_box_shows_the_whole_of_a_short_description[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.65 | `e2e/test_l4_c_49bdf4a3.py`, `test-results/test-l4-c-49bdf4a3-py-test-short-description-is-fully-shown-chromium-size0/test-failed-1.png`, `test-results/test-l4-c-49bdf4a3-py-test-short-description-is-fully-shown-chromium-size0/trace.zip`, `test-results/test-l4-c-49bdf4a3-py-test-short-description-is... |
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | covered | test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (passed, pass_to_pass) | - | 0.92 | - |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | covered | test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (passed, pass_to_pass) | - | 0.89 | - |
| C-9936ce11 | stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named | covered | test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18 (passed, pass_to_pass); test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17 (passed, pass_to_pass); test.support.stack.overlay-llm.test.ts::C-9936ce11 the fak... | - | 0.92 | - |
| C-35d4ae7f | stack-overlay › The e2e overlay changes only what the stack run needs › The ursitoare service names the author alias | covered | test.support.stack.overlay-author.test.ts::C-35d4ae7f The ursitoare service names the author alias (passed, pass_to_pass) | - | 0.88 | - |
| C-572bcbdd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake | covered | test.support.fake-llm.stack-rules.test.ts::C-572bcbdd row L8 streams twelve events and six cadenced deltas (passed, pass_to_pass); test.support.fake-llm.stack-rules.test.ts::C-572bcbdd rows L1 to L7 answer each text and ruleId (passed, pass_to_pass); test.support.fake-llm.stack-rules.test.ts::C-572b... | - | 0.92 | - |
| C-3d7733cd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The nine rules keep the invoices and the decision where they answer | covered | test.support.fake-llm.m10-order.test.ts::C-3d7733cd The nine rules keep the invoices and the decision where they answer (passed, pass_to_pass) | - | 0.92 | - |
| C-00f1743f | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › Each call is answered by its own rule | covered | test.support.fake-llm.m10-drafts.test.ts::C-00f1743f Each call is answered by its own rule (passed, pass_to_pass) | - | 0.91 | - |
| C-0fdc091c | test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › The drafts are what the journey needs | covered | test.support.fake-llm.m10-drafts.test.ts::C-0fdc091c The drafts are what the journey needs (passed, pass_to_pass) | - | 0.83 | - |
| C-64a4023f | test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not | covered | test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not (passed, pass_to_pass) | - | 0.95 | - |
| C-52b832cf | test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount | covered | test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount (passed, pass_to_pass); test.support.fake-llm.m10-order.test.ts::C-52b832cf the nine ids are in order and INV-1005 keeps its injected answer (passed, pass_to_pass) | - | - | - |
| C-b7db122b | web-authoring › A round view is parsed strictly and posted with its own key › Strict parsing | covered | web.src.assist.rounds.test.ts::C-b7db122b Strict parsing (passed, pass_to_pass) | - | 0.84 | - |
| C-a13e43fe | web-authoring › A round view is parsed strictly and posted with its own key › The posts use their routes, bodies and keys | covered | web.src.assist.rounds.test.ts::C-a13e43fe The posts use their routes, bodies and keys (passed, pass_to_pass) | - | 0.87 | - |
| C-3d3f296a | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Rounds follow while errors remain | covered | web.src.assist.rounds.test.ts::C-3d3f296a Rounds follow while errors remain (passed, pass_to_pass) | - | 0.91 | - |
| C-c8cf16f4 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › A network failure repeats the same key once | covered | web.src.assist.rounds.test.ts::C-c8cf16f4 A network failure repeats the same key once (passed, pass_to_pass) | - | 0.58 | - |
| C-8d7b98b1 | web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Each ending has its sentence | covered | web.src.assist.rounds.test.ts::C-8d7b98b1 Each ending has its sentence (passed, pass_to_pass) | - | 0.92 | - |
| C-11df8073 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › A round reads as lines | covered | web.src.assist.rounds.test.ts::C-11df8073 A round reads as lines (passed, pass_to_pass) | - | 0.80 | - |
| C-28e67eb5 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › Errors are fixed texts | covered | web.src.assist.messages.test.ts::C-28e67eb5 Errors are fixed texts (passed, pass_to_pass) | - | 0.89 | - |
| C-6a5508e0 | web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › The description is checked first | covered | web.src.assist.rounds.test.ts::C-6a5508e0 The description is checked first (passed, pass_to_pass) | - | 0.87 | - |
| C-974ed53b | web-authoring › The panel loads only text the server saved and never over unsaved edits › The placement follows the draft and the editor | covered | web.src.assist.rounds.test.ts::C-974ed53b The placement follows the draft and the editor (passed, pass_to_pass) | - | 0.90 | - |
| C-b61f6e36 | web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits | covered | test_m10_assist_panel::test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text[chromium] (passed, pass_to_pass); test_m10_assist_panel::test_stop_ends_after_the_round_in_flight[chromium] (passed, pass_to_pass); test_m10_assist_panel::test_two_rounds_then_the_saved_draft_is_loaded[chromium]... | - | 0.92 | - |
| C-8f9b59b0 | web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules | covered | web.src.assist.assist-sources.test.ts::C-8f9b59b0 The sources hold the registration and the rules (passed, pass_to_pass) | - | 0.89 | - |
| C-dfc8484f | web-authoring › The author alias is set on both stack profiles › The author part names the alias | covered | test.support.e2e-stack.author-part.test.ts::C-dfc8484f The author part names the alias (passed, pass_to_pass) | - | 0.87 | - |
| C-1392ec3e | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data | covered | test.support.m10-journey-text.test.ts::C-1392ec3e The journey text is the shipped data (passed, pass_to_pass) | - | 0.84 | - |
| C-feb3e623 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile | covered | test_m10_assist::test_an_author_describes_a_flow_and_the_fact_reaches_the_node[chromium] (passed, pass_to_pass) | - | 0.66 | - |
| C-e7dfdd48 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy | uncovered | - | - | 0.05 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/assist/DescribePanel.tsx, web/src/assist/rounds.ts

### Tests

4597 of 4597 passed, 0 failed, 0 errored, 0 skipped.
7 of 7 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-5e7430ac | carried | - | - | - | 0 | carried from the base: test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-f6f4f3ca | carried | - | - | - | 0 | carried from the base: test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-9936ce11 | carried | - | - | - | 0 | carried from the base: test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18, test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17, test.support.stack.overlay-llm.test.ts::C-9936ce11 the fakes service carries the ... | - |
| C-35d4ae7f | carried | - | - | - | 0 | carried from the base: test.support.stack.overlay-author.test.ts::C-35d4ae7f The ursitoare service names the author alias (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-572bcbdd | carried | - | - | - | 0 | carried from the base: test.support.fake-llm.stack-rules.test.ts::C-572bcbdd row L8 streams twelve events and six cadenced deltas, test.support.fake-llm.stack-rules.test.ts::C-572bcbdd rows L1 to L7 answer each text and ruleId, test.support.fake-llm.stack-rules.test.ts::C-572bcbdd the five rules and... | - |
| C-3d7733cd | carried | - | - | - | 0 | carried from the base: test.support.fake-llm.m10-order.test.ts::C-3d7733cd The nine rules keep the invoices and the decision where they answer (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-00f1743f | carried | - | - | - | 0 | carried from the base: test.support.fake-llm.m10-drafts.test.ts::C-00f1743f Each call is answered by its own rule (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-0fdc091c | carried | - | - | - | 0 | carried from the base: test.support.fake-llm.m10-drafts.test.ts::C-0fdc091c The drafts are what the journey needs (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-64a4023f | carried | - | - | - | 0 | carried from the base: test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-52b832cf | carried | - | - | - | 0 | carried from the base: test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount, test.support.fake-llm.m10-order.test.ts::C-52b832cf the nine ids are in order and INV-1005 keeps its injected answer (the scenario and these tests are t... | - |
| C-b7db122b | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-b7db122b Strict parsing (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-a13e43fe | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-a13e43fe The posts use their routes, bodies and keys (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-3d3f296a | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-3d3f296a Rounds follow while errors remain (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-c8cf16f4 | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-c8cf16f4 A network failure repeats the same key once (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-8d7b98b1 | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-8d7b98b1 Each ending has its sentence (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-11df8073 | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-11df8073 A round reads as lines (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-28e67eb5 | carried | - | - | - | 0 | carried from the base: web.src.assist.messages.test.ts::C-28e67eb5 Errors are fixed texts (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-6a5508e0 | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-6a5508e0 The description is checked first (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-974ed53b | carried | - | - | - | 0 | carried from the base: web.src.assist.rounds.test.ts::C-974ed53b The placement follows the draft and the editor (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-8f9b59b0 | carried | - | - | - | 0 | carried from the base: web.src.assist.assist-sources.test.ts::C-8f9b59b0 The sources hold the registration and the rules (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-dfc8484f | carried | - | - | - | 0 | carried from the base: test.support.e2e-stack.author-part.test.ts::C-dfc8484f The author part names the alias (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-1392ec3e | carried | - | - | - | 0 | carried from the base: test.support.m10-journey-text.test.ts::C-1392ec3e The journey text is the shipped data (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-86284d49 | not_testable | - | - | - | 1 | The page snapshot and support files don't show how to reach the Flow editor's describe panel or how to hold the version read in flight. A test would rely on guessed routes and selectors.; covered by step 4: web.src.assist.keeps-typing.test.ts::C-86284d49 Text typed while the saved draft is read is k... | - |
| C-68df1786 | not_testable | - | - | - | 1 | The test needs the flow editor route, the author-rounds API contract and a way to make the fake stack answer 503 on the version read. None of these appear in the supplied files, so a test would be guesswork.; covered by step 4: web.src.assist.failed-read.test.ts::C-68df1786 A failed read of the draf... | - |
| C-49bdf4a3 | fails_at_head | e2e/test_l4_c_49bdf4a3.py | fail | fail | 2 | the test fails at the head: test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size0], test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size1] | test-results/test-l4-c-49bdf4a3-py-test-short-description-is-fully-shown-chromium-size0/test-failed-1.png, test-results/test-l4-c-49bdf4a3-py-test-short-description-is-fully-shown-chromium-size0/trace.zip, test-results/test-l4-c-49bdf4a3-py-test-short-description-is-fully-shown-chromium-size1/test-f... |
| C-e7dfdd48 | not_testable | - | - | - | 1 | STACK-ONLY: proof is the delegate's run of e2e/test_m10_assist.py against the real broker, vault and proxy; it can't be checked by a standalone browser test. | - |

## Generated UI tests that were not accepted

- C-49bdf4a3 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_49bdf4a3.py`

      Failure at the head:
        test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size0]:
          >       expect(box).to_be_visible() (same for 2 tests)
          E       AssertionError: Locator expected to be visible (same for 2 tests)
          E       Actual value: None (same for 2 tests)
          E       Error: element(s) not found (same for 2 tests)
          E       Call log: (same for 2 tests)
          E         - Expect "to_be_visible" get_by_label("Flow description").first with timeout 5000ms (same for 2 tests)
          E         - waiting for get_by_label("Flow description").first (same for 2 tests)
          e2e/test_l4_c_49bdf4a3.py:46: AssertionError (same for 2 tests)
        test_l4_c_49bdf4a3::test_short_description_is_fully_shown[chromium-size1]:
      The test (at most 200 lines and 6,000 characters):
         1  import os
         2  import re
         3
         4  import pytest
         5  from playwright.sync_api import Page, expect
         6
         7  from conftest import login
         8
         9  BASE = os.environ["L4_E2E_BASE_URL"]
        10  TEXT = (
        11      "Check each accounts payable invoice against the vendor limit, ask a manager to approve "
        12      "anything above it, and record the decision in the ledger before paying the vendor today."
        13  )[:200]
        14
        15
        16  def open_description_box(page: Page):
        17      box = page.get_by_label("Flow description").first
        18      if box.count() == 0:
        19          page.goto(BASE + "/flows")
        20          links = page.get_by_role("link")
        21          for name in ("ap-limit-check",):
        22              target = page.get_by_role("link", name=re.compile(name))
        23              if target.count():
        24                  target.first.click()
        25                  break
        26          box = page.get_by_label("Flow description").first
        27      if box.count() == 0:
        28          for pattern in (r"describe", r"assist", r"draft"):
        29              trigger = page.get_by_role("button", name=re.compile(pattern, re.I))
        30              if trigger.count():
        31                  trigger.first.click()
        32                  if page.get_by_label("Flow description").count():
        33                      break
        34          box = page.get_by_label("Flow description").first
        35      return box
        36
        37
        38  @pytest.mark.l4("C-49bdf4a3")
        39  @pytest.mark.parametrize("size", [(1366, 800), (390, 800)])
        40  def test_short_description_is_fully_shown(page: Page, users, size):
        41      page.set_viewport_size({"width": size[0], "height": size[1]})
        42      user = users.get("alice") or next(iter(users.values()))
        43      login(page, user)
        44      box = open_description_box(page)
        45      expect(box).to_be_visible()
        46      empty_height = box.evaluate("e => e.clientHeight")
        47      box.fill(TEXT)
        48      metrics = box.evaluate("e => ({s: e.scrollHeight, c: e.clientHeight})")
        49      assert metrics["s"] <= metrics["c"], metrics
        50      assert metrics["c"] >= empty_height
        51      box.fill("")
        52      assert box.evaluate("e => e.clientHeight") <= empty_height + 2

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-86284d49 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-68df1786 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-49bdf4a3 | ok | 0.650 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5e7430ac | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6f4f3ca | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9936ce11 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-35d4ae7f | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-572bcbdd | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3d7733cd | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-00f1743f | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0fdc091c | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-64a4023f | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-52b832cf | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-b7db122b | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a13e43fe | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3d3f296a | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c8cf16f4 | ok | 0.580 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8d7b98b1 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-11df8073 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-28e67eb5 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6a5508e0 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-974ed53b | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b61f6e36 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8f9b59b0 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dfc8484f | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1392ec3e | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-feb3e623 | ok | 0.660 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e7dfdd48 | ok | 0.050 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-001 accept C-e7dfdd48 by agent (CLAUDECODE): stack run 20 on this unit's head 8e8226e9e, 2026-12-23 10:37 to 10:42 UTC, ran e2e/test_m10_assist.py on the stack profile through the real broker, vault and proxy: it passed and printed m10-assist: ok. The whole browser suite passed (197 passed, 0 failed), contracts 24 rows with 0 not ok, no restar...
- Q-002 accept H-df5d62b3 by agent (CLAUDECODE): the generated test is wrong, not the code. It looked for a box labelled Flow description, which is the form's label; the text box is named Describe the flow, so it never reached the box. The unit's own browser test for C-49bdf4a3 measures the box empty, filled and cleared at 1366 px and 390 px and p...
- Q-003 accept H-578a33e5 by agent (CLAUDECODE): this journey is stack-only, and stack run 20 on this unit's head proves it (m10-assist: ok, see Q-001).

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-86284d49 | stack-overlay › Text typed while the saved draft is read is kept — feedback FB-001 › Text typed while the saved draft is read is kept | pass | pass | the judge passed it and a discriminating test passes |
| C-68df1786 | stack-overlay › A failed read of the draft never says it is in the editor — feedback FB-002 › A failed read of the draft never says it is in the editor | pass | pass | the judge passed it and a discriminating test passes |
| C-49bdf4a3 | stack-overlay › The description box shows the whole of a short description — feedback FB-003 › The description box shows the whole of a short description | pass | pass | the judge passed it and a discriminating test passes |
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | pass | pass | the judge passed it and a discriminating test passes |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | pass | pass | the judge passed it and a discriminating test passes |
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
| C-b61f6e36 | web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits | pass | pass | the judge passed it and a discriminating test passes |
| C-8f9b59b0 | web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules | pass | pass | the judge passed it and a discriminating test passes |
| C-dfc8484f | web-authoring › The author alias is set on both stack profiles › The author part names the alias | pass | pass | the judge passed it and a discriminating test passes |
| C-1392ec3e | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data | pass | pass | the judge passed it and a discriminating test passes |
| C-feb3e623 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile | pass | pass | the judge passed it and a discriminating test passes |
| C-e7dfdd48 | web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy | insufficient_evidence | pass | accepted by agent (CLAUDECODE): stack run 20 on this unit's head 8e8226e9e, 2026-12-23 10:37 to 10:42 UTC, ran e2e/test_m10_assist.py on the stack profile through the real broker, vault and proxy: it passed and printed m10-assist: ok. The whole browser suite passed (197 passed, 0 failed), contracts ... |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-86284d49): test_m10_assist_followup::test_text_typed_while_the_saved_draft_is_read_is_kept[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-68df1786): test_m10_assist_failed_read::test_a_failed_read_of_the_draft_never_says_it_is_in_the_editor[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-49bdf4a3): test_m10_assist_description::test_the_description_box_shows_the_whole_of_a_short_description[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-86284d49): The end-to-end test test_m10_assist_followup::test_text_typed_while_the_saved_draft_is_read_is_kept[chromium] traces criterion C-86284d49 (stack-overlay › Text typed while the saved draft is read is kept — feedback FB-001 › Text typed while the saved draft is read is kept), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-68df1786): The end-to-end test test_m10_assist_failed_read::test_a_failed_read_of_the_draft_never_says_it_is_in_the_editor[chromium] traces criterion C-68df1786 (stack-overlay › A failed read of the draft never says it is in the editor — feedback FB-002 › A failed read of the draft never says it is in the editor), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-49bdf4a3): The end-to-end test test_m10_assist_description::test_the_description_box_shows_the_whole_of_a_short_description[chromium] traces criterion C-49bdf4a3 (stack-overlay › The description box shows the whole of a short description — feedback FB-003 › The description box shows the whole of a short description), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-5e7430ac): No end-to-end test traces criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-f6f4f3ca): No end-to-end test traces criterion C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9936ce11): No end-to-end test traces criterion C-9936ce11 (stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-35d4ae7f): No end-to-end test traces criterion C-35d4ae7f (stack-overlay › The e2e overlay changes only what the stack run needs › The ursitoare service names the author alias); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-572bcbdd): No end-to-end test traces criterion C-572bcbdd (test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3d7733cd): No end-to-end test traces criterion C-3d7733cd (test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The nine rules keep the invoices and the decision where they answer); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-00f1743f): No end-to-end test traces criterion C-00f1743f (test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › Each call is answered by its own rule); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-0fdc091c): No end-to-end test traces criterion C-0fdc091c (test-fake-llm › The author and fact rules answer by the author preamble, the finding code and the fact text › The drafts are what the journey needs); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-64a4023f): No end-to-end test traces criterion C-64a4023f (test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-52b832cf): No end-to-end test traces criterion C-52b832cf (test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b7db122b): No end-to-end test traces criterion C-b7db122b (web-authoring › A round view is parsed strictly and posted with its own key › Strict parsing); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a13e43fe): No end-to-end test traces criterion C-a13e43fe (web-authoring › A round view is parsed strictly and posted with its own key › The posts use their routes, bodies and keys); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3d3f296a): No end-to-end test traces criterion C-3d3f296a (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Rounds follow while errors remain); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c8cf16f4): No end-to-end test traces criterion C-c8cf16f4 (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › A network failure repeats the same key once); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-8d7b98b1): No end-to-end test traces criterion C-8d7b98b1 (web-authoring › The loop posts the next round while errors remain, at most five, and Stop ends it › Each ending has its sentence); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-11df8073): No end-to-end test traces criterion C-11df8073 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › A round reads as lines); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-28e67eb5): No end-to-end test traces criterion C-28e67eb5 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › Errors are fixed texts); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6a5508e0): No end-to-end test traces criterion C-6a5508e0 (web-authoring › Rounds read as lines, errors as fixed texts and the description is checked first › The description is checked first); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-974ed53b): No end-to-end test traces criterion C-974ed53b (web-authoring › The panel loads only text the server saved and never over unsaved edits › The placement follows the draft and the editor); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-8f9b59b0): No end-to-end test traces criterion C-8f9b59b0 (web-authoring › The Describe panel is a side panel for readers who hold author_flow › The sources hold the registration and the rules); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-dfc8484f): No end-to-end test traces criterion C-dfc8484f (web-authoring › The author alias is set on both stack profiles › The author part names the alias); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1392ec3e): No end-to-end test traces criterion C-1392ec3e (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey text is the shipped data); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e7dfdd48): No end-to-end test traces criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy); step 5 generates one.

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.assist.description-box.test.ts::C-49bdf4a3 The description box shows the whole of a short description` (task 1.3): passed
- `web.src.assist.failed-read.test.ts::C-68df1786 A failed read of the draft never says it is in the editor` (task 1.2): passed
- `web.src.assist.keeps-typing.test.ts::C-86284d49 Text typed while the saved draft is read is kept` (task 1.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 1.2 green attempt 1)
- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 1.4 single attempt 2)
