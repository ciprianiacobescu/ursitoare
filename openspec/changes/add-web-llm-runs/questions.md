# Questions — add-web-llm-runs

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
| Q-001 | accepted | 5.1 | technical | e2e/test_m9_llm.py:344-345 |
| Q-002 | accepted | 5.1 | technical | e2e/test_m9_llm_calls.py:200 the block-only run cannot find a hits key that is only set on a request |
| Q-003 | answered | none | verdict | Criterion C-06cd74c6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accep |
| Q-005 | answered | none | verdict | Hold H-5f1aeeb7: UI criterion C-06cd74c6 has no end-to-end test; see the generated UI tests table |
| Q-006 | answered | none | verdict | Hold H-e3d2b897: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m9_llm.py:344-345

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-11T16:54Z by hy4, run r-20261211T1404Z-ff16, task 5.1

### Context
The frozen journey test asserts a single `[data-slot="badge"][data-tone="warning"]` with text `extracted` and exactly one listitem in the region "LLM calls". In this stub dry run both `extract` (`llm.extract`, src/interpreter/runtimes/llm.ts:258) and `classify` (`llm.decide`, :260) run through the journaling port (src/runtimes/llm/port.ts:173-230) and both receive the `extracted` output label (port.ts:101-106), so the region renders two items and two warning badges (a strict-mode violation at line 344 and a count failure at 345). The web-llm spec requires one LlmCallRow per call, the sibling mocked browser test e2e/test_m9_llm_calls.py:171-172 expects two items for these same two calls, and criterion C-06cd74c6 states no count for the region.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m9_llm.py`, `e2e/test_m9_llm_calls.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-runs`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m9_llm.py`: at line 344 change `.to_have_text("extracted")` to `.to_have_text(["extracted", "extracted"])`, and at line 345 change `to_have_count(1)` to `to_have_count(2)`.
2. Keep the test and change the product to filter or deduplicate LLM call rows by node, which contradicts the spec's 'one LlmCallRow per call' and the mocked browser test.

### Clarifier suggestion
Edit `e2e/test_m9_llm.py`: at line 344 change `.to_have_text("extracted")` to `.to_have_text(["extracted", "extracted"])`, and at line 345 change `to_have_count(1)` to `to_have_count(2)`.

### Answer
<!-- write below this line -->

---

## Q-002: e2e/test_m9_llm_calls.py:200 the block-only run cannot find a hits key that is only set on a request

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-11T17:53Z by deepseek-free, run r-20261211T1658Z-c41c, task 5.1

### Context
The criterion C-6fd6c518 requires that a run of block steps only never requests GET /runs/run_1/llm-calls, and the app now does exactly that. In install_answers, hits[path] is created only inside the route handler (hits.setdefault), so when no request is made the key does not exist. Line 200 `assert hits["runs/run_1/llm-calls"] == []` therefore raises KeyError; it could only pass if the app wrongly requested the route, which contradicts the same test's `to_have_count(0)` for the region and the criterion. The file is frozen and I cannot change it.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m9_llm_calls.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-runs`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m9_llm_calls.py`: change `assert hits["runs/run_1/llm-calls"] == []` to `assert hits.get("runs/run_1/llm-calls", []) == []`.

### Harness notes
Harness note: the previous attempt of this task was rejected: the task's browser tests do not pass: test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium], test_m9_llm_calls::test_a_run_of_blocks_never_asks_for_calls[chromium]
E               AssertionError: Locator expected to be visible
E               Actual value: None
E               Error: element(s) not found
E               Call log:
E                 - Expect "to_be_visible" get_by_role("link", name="invoices", exact=True) with timeout 5000ms
E                 - waiting for get_by_role("link", name="invoices", exact=True)
E       KeyError: 'runs/run_1/llm-calls'
e2e/test_m9_llm_calls.py:200

### Clarifier suggestion
Edit `e2e/test_m9_llm_calls.py`: change `assert hits["runs/run_1/llm-calls"] == []` to `assert hits.get("runs/run_1/llm-calls", []) == []`.

### Answer
<!-- write below this line -->

---

## Q-003: Criterion C-06cd74c6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-06cd74c6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile)

### Context
Criterion C-06cd74c6 (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the fake profile) is needs human after round 1.

Scenario:
\- **WHEN** the journey runs on the fake profile through steps 1 to 7 of test-plan-browser.md § Journey (models and profiles are read, the servers `invoices` and `erp` are approved, alice saves and validates `rf-1-core`, the tool grants are made and deployed, and alice dry-runs `INV-1001` and then `INV-1005`)
\- **THEN** each run page shows `State: failed`, the steps `fetch_invoice`, `extract` (`Output taint` `extracted`, `Model alias` `haiku-fast`, `Snapshot` matching `^fake-haiku-2026-12-01( \(reported [A-Za-z0-9._-]+\))?$`, `Calls` `1 call`), `lookup_vendor`, `normalize`, `classify` (outcome `auto_approve`) and `pay` failed with `INTERPRETER_TOOL_DENIED`; the list "Policy decisions" holds `pay · deny` with the `Reason` row `A payment built from model-extracted data needs an approval on the path, and none is.` and no `pay` item says `stubbed`; the output of `extract` shows `2450` for the first run and `99999` for the second, with the same reason sentence; `assert_accessible` and `assert_layout` pass on every page at 1366x860, `watch_csp` sees no violation, and four screenshots exist (run page and LLM calls, each at 1366x860 and 390x844)

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm::test_a_clean_and_an_injected_invoice_are_refused_at_pay[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied as it stands. The journey test in e2e/test_m9_llm.py carries the marker for this criterion and asserts every item of the scenario: State: failed on each run page, the six step buttons in order, the extract details (Output taint extracted, Model alias haiku-fast, Snapshot by the given pattern, Calls 1 call), the classify Outcome auto_approve, the INTERPRETER_TOOL_DENIED text, the pay · deny item with the Reason sentence and no stubbed, the extract Output 2450 then 99999, assert_accessible and assert_layout on every page, an empty CSP violation list, and the four screenshots per run at 1366 and 390 wide. The browser gate runs on the fake profile in every unit's verification and the latest report lists this test as passed; the only reason it was ignored as evidence is the missing red proof, which the project's rules expect for browser-only criteria, since a red step runs only the Node gate.
---

## Q-004: Criterion C-46697efe (web-llm › The M9 journey proves LLM runs, their calls and the refusal at pay in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accep

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The criterion is STACK-ONLY: its proof is a run of the journey on the stack profile against the real broker, vault and proxy with exit 11 of the ladder recorded, performed outside L4 (docs/testing.md says once per milestone, outside L4). Nothing in the repository records such a run, its m9-llm: ok line, or the ladder result, and I cannot run anything, so I cannot check whether it happened or passed. The judge also noted no stack-profile run was confirmed. A person who ran or can run the stack profile must decide this.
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
Judge: insufficient_evidence
Tracing tests: none
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The delegate's stack run happened and passed on this unit's code. Stack run 20261211T193025Z (scripts/stack-e2e.sh, project ursitoare-e2e, the six real containers with the real Mintkey broker, vault and proxy) ran on 8132fa64, whose product code is that of the verified head 6a8f31d7. Step 50 ran e2e/test_m9_llm.py::test_a_clean_and_an_injected_invoice_are_refused_at_pay on the stack profile: it passed (6.9 s in e2e-junit.xml) and printed "m9-llm: ok" and its screenshots line. It could not pass hollow: the stack starts with no provider ("No providers" on the Models page), so ensure_models created provider fake_llm, the key, alias haiku-fast, profile default bound to production and the author grant through the pages. The key is a random value made in the test; the test asserts it is on neither page, and it is never printed or used in a file name. Exit 11 of the ladder is recorded in the same run: rungs 1, 2, 4, 8 and 16 ok, rung 16 with 16 of 16 calls complete, no 5xx, and the fake saw the key only in x-api-key, injected by the proxy. Contracts were 24 rows with 0 not ok. Two other journeys failed in that run, both outside this unit: a generated Models test that expects a seeded provider (to be marked fake-only on main), and the known ERR_ABORTED flake of C-133bb26a.
---

## Q-005: Hold H-5f1aeeb7: UI criterion C-06cd74c6 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-06cd74c6 has no end-to-end test; see the generated UI tests table

Step 5 for C-06cd74c6: not_testable after 1 attempt(s); Needs the multi-page journey in test-plan-browser.md (server approval, flow save, grants, deploy) and the helpers watch_csp and assert_layout. None of these were shown, so a reliable browser test can't be written..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The hold can be waived. The criterion does have an end-to-end test: the specification names e2e/test_m9_llm.py as the journey that proves it, the file carries the criterion's marker, and it asserts every item of the fake-profile scenario, as checked for Q-003. The verifier's generated test could not be written because it lacked the multi-page journey context, but a second generated test would only duplicate the shipped journey, which ran and passed in this round's browser gate. The unit's tasks say browser criteria are written in a red step, stay out of criteria_ids and are checked by the verifier, which is what happened.
---

## Q-006: Hold H-e3d2b897: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-46697efe has no end-to-end test; see the generated UI tests table

Step 5 for C-46697efe: not_testable after 1 attempt(s); STACK-ONLY: the proof is the delegate's own stack run of e2e/test_m9_llm.py (real broker, vault, proxy, exit 11 of the ladder); a generated browser test cannot check it..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The hold on a missing generated end-to-end test can be waived for this criterion, because by the unit's own specification no browser test inside the L4 gate can prove it. The scenario is marked STACK-ONLY and test-plan.md says its proof is the delegate's stack run of the journey on the stack profile against the real broker, vault and proxy, and docs/testing.md says the stack profile runs once per milestone outside L4. A generated test in the fake-profile gate would therefore prove nothing about this criterion, and the verifier's not_testable result is the expected outcome. Waiving this hold does not settle the criterion itself: whether the stack run happened and passed is escalated separately in Q-004 for a person to confirm.
