# Questions — add-web-llm-runs-followup-1

<!-- l4:questions v1
How to answer: write under "### Answer" and set **Status** to `answered`.
To accept the clarifier's suggestion as-is, set **Status** to `accepted`.
Status values: open · answered · accepted · answered-by-clarifier · dismissed · superseded
Kind values: technical · product · ambiguous · verdict · harness. For a `verdict` question, start the answer with `accept` or
`reject`, then give your reason; for a `harness` question, with `accept` or `retry`.
Do not change question IDs. Commit and push to the l4/… branch to resume the run. -->

<!-- l4:index:start -->
| ID | Status | Blocking | Kind | Question |
|----|--------|----------|------|----------|
| Q-001 | answered | none | verdict | Criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accep |
| Q-002 | answered | none | verdict | Hold H-e3d2b897: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table |
| Q-003 | answered | none | verdict | Criterion C-a4af8939 (web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top): accept as satisfied? |
<!-- l4:index:end -->

---

## Q-001: Criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accep

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy)

### Context
Criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy) is needs human after round 1.

Scenario:
\- **WHEN** the delegate's stack run runs the Python test `e2e/test_m9_llm.py::test_a_clean_and_an_injected_invoice_are_refused_at_pay` on the stack profile, where `ensure_models` registers provider `fake_llm` (Anthropic, `https://llm.fake.test`, region `eu`), stores a key, adds alias `haiku-fast` (model `fake-haiku`, snapshot `fake-haiku-2026-12-01`), creates `default` version 1 with `default@production` and the alias grant for role `author`, through the pages with the values of test-plan-browser.md § Journey step 1
\- **THEN** steps 2 to 7 pass as on the fake profile, the provider key reaches the fake only through the proxy (the fake reads it from `x-api-key`) and appears on no page, no screenshot name and no printed line, and the test's last statement prints `m9-llm: ok` inside `with capsys.disabled():`, and exit 11 of the ladder is recorded in the same run; **STACK-ONLY:** the proof is the delegate's run (test-plan.md § STACK-ONLY)

Why: uncovered: no adequate discriminating test traces it
Judge: not_verifiable
Tracing tests: none
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept: stack run 21 on this unit's head c59ece5a9, 2026-12-23 12:47 to 12:58 UTC, ran e2e/test_m9_llm.py on the stack profile through the real broker, vault and proxy: it passed and printed m9-llm: ok. The whole browser suite passed (195 passed, 0 failed), exit 11 rungs 1 to 16 are ok in the same run, contracts 24 rows with 0 not ok, no restart and no OOM kill.
---

## Q-002: Hold H-e3d2b897: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table

Step 5 for C-46697efe: not_testable after 1 attempt(s); STACK-ONLY: the proof is the delegate's run of e2e/test_m9_llm.py on the real stack (broker, vault, proxy, fake provider key via x-api-key, exit 11 of the ladder); a single browser test on the served origin cannot check it..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept: this journey is stack-only, and stack run 21 on this unit's head proves it (m9-llm: ok, exit 11 ok, see Q-001).

---

## Q-003: Criterion C-a4af8939 (web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top): accept as satisfied?

- **Status:** answered
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-a4af8939 (web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top)

### Context
Criterion C-a4af8939 (web-llm › Cards on the run page keep their content at the top — feedback FB-001 › Cards on the run page keep their content at the top) is needs human after round 2.

Scenario:
\- **WHEN** a completed run with one LLM call is open at 1366 px, its LLM step is selected and the Step details card holds more content than the Timeline card, which the page stretches to the same height
\- **THEN** in each card the first content element starts directly under the text of the title, with the same gap in the card with little content as in the full one

Why: uncovered: the tests that trace it are inadequate or did not pass
Judge: pass
Tracing tests: web.src.kit.section-top.test.ts::C-a4af8939 a section packs its rows at the top (passed, red_assertion, inadequate)
Ignored tests: test_l4_c_a4af8939::test_section_cards_keep_their_content_at_the_top[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept: the judge passes the criterion and calls the browser test adequate; only the record that this browser test fails without the change is missing. That was measured by hand on 2026-12-23: test_l4_c_a4af8939, the same file as on this branch, failed 4 of 4 runs without align-content: start (gap 320 px in Timeline against 20 px in Step details) and passed 5 of 5 with it (20 px in both). It passed in the e2e gate and in stack run 21, and the 1366 px screenshot of the run page shows each card's content directly under its title.
