# Questions — add-web-authoring-assist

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
| Q-001 | accepted | 3.1 | technical | e2e/test_m10_assist_panel.py:242-243 version detail routes use an unencoded hash |
| Q-002 | answered | none | verdict | Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean): accept as satisfied? |
| Q-003 | answered | none | verdict | Criterion C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-b61f6e36 (web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits): accept as satisfied? |
| Q-005 | answered | none | verdict | Criterion C-feb3e623 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile): accept as satisfied? |
| Q-006 | answered | none | verdict | Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accept as |
| Q-007 | answered | none | verdict | Hold H-e13bdefe: UI criterion C-5e7430ac has no end-to-end test; see the generated UI tests table |
| Q-008 | answered | none | verdict | Hold H-a4dfaf20: UI criterion C-f6f4f3ca has no end-to-end test; see the generated UI tests table |
| Q-009 | answered | none | verdict | Hold H-877e8e7e: UI criterion C-c8cf16f4 has no end-to-end test; see the generated UI tests table |
| Q-010 | answered | none | verdict | Hold H-6ab7c7be: UI criterion C-6a5508e0 has no end-to-end test; see the generated UI tests table |
| Q-011 | answered | none | verdict | Hold H-155fc760: UI criterion C-b61f6e36 has no end-to-end test; see the generated UI tests table |
| Q-012 | answered | none | verdict | Hold H-b6c8bd25: UI criterion C-feb3e623 has no end-to-end test; see the generated UI tests table |
| Q-013 | answered | none | verdict | Hold H-578a33e5: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m10_assist_panel.py:242-243 version detail routes use an unencoded hash

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-22T16:31Z by hy4, run r-20261222T1518Z-89d8, task 3.1

### Context
loadVersion (web/src/flows/versions.ts:187) requests `/flows/${flowId}/versions/${encodeURIComponent(hash)}`, so the URL carries `sha256%3A...`. Playwright's urlMatches tests route regexes against the raw request.url(), which is why the other e2e tests encode the colon (e.g. test_m6b_workspace.py:12 `HASH_PATH = HASH.replace(":", "%3A")`). The frozen test's `answer(page, f"flows/{FLOW_ID}/versions/{H1}", ...)` and `{H2}` use literal `sha256:`, so those routes never intercept the detail reads; all four mocked panel tests fail on `hits["v1"]`/`hits["v2"]` and the editor status. The spec requires reading the saved draft through loadVersion, and web/src/flows/versions.test.ts::C-94bf935b requires the encoded hash path.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m10_assist_panel.py`, `web/src/flows/versions.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-authoring-assist`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m10_assist_panel.py`: on lines 242 and 243 replace `{H1}` with `{H1.replace(':', '%3A')}` and `{H2}` with `{H2.replace(':', '%3A')}` in the two `answer(page, f"flows/{FLOW_ID}/versions/...", ...)` calls, unfreezing only that file for this task.
2. Change production code to request version details with an unencoded colon (contradicts C-94bf935b and the loadVersion interface, so not recommended).

### Clarifier suggestion
Edit `e2e/test_m10_assist_panel.py`: on lines 242 and 243 replace `{H1}` with `{H1.replace(':', '%3A')}` and `{H2}` with `{H2.replace(':', '%3A')}` in the two `answer(page, f"flows/{FLOW_ID}/versions/...", ...)` calls, unfreezing only that file for this task.

### Answer
<!-- write below this line -->

---

## Q-002: Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean)

### Context
Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean) is needs human after round 1.

Scenario:
\- **WHEN** `mergeCompose(readCompose(), readOverlay())` runs on the committed files (test-plan.md § O1 to O17)
\- **THEN** `overlayProblems` answers `[]`; `name` is `ursitoare-e2e`; the services are `ursitoare`, `owner-job`, `postgres`, `keycloak`, `mintkey-broker`, `mintkey-proxy`, `mintkey-vault`, `fakes`, `runner`; no service has `ports`; the 15 `secrets` equal `SECRET_FILES.map((f) => f.name)` in order, each `file` `../.stack-e2e/secrets/<name>`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The held test's assertions check every clause of the scenario: overlayProblems on the merged committed files answers [], the name is ursitoare-e2e, the nine services are listed in order, no service has ports and the 15 secrets equal SECRET_FILES names in order with file ../.stack-e2e/secrets/<name>. Reading the committed overlay, the base compose and overlayProblems confirms the merged document satisfies each rule: ports are reset on ursitoare and keycloak, both engine images are the e2e tag, the owner job has E2E tenant and org-a, the proxy has SSL_CERT_DIR, the canary host and the read-only CA mount, fakes carries the four aliases and runner the runner profile, and every secret file ends with /.stack-e2e/secrets/<name>. The only change of this unit to the overlay, URSITOARE_AUTHOR_MODEL_ALIAS on ursitoare, touches no rule, and this unit's new overlay-author test also asserts overlayProblems(merged) is []. The test was held as unchanged from M9 and lacks a red record only for that reason.
---

## Q-003: Criterion C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value)

### Context
Criterion C-f6f4f3ca (stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value) is needs human after round 1.

Scenario:
\- **WHEN** `overlayProblems` runs on 12 edited copies of the merged document (rows O1 to O12 of test-plan.md § O1 to O17; row O5, the last alias removed, now answers `fakes: alias llm.fake.test is missing on egress`), on the config-shaped fixture (O13 too), and on a copy whose `KC_URSITOARE_CLIENT_SECRET`, `SSL_CERT_DIR` and `OWNER_JOB_TENANT_NAME` hold `planted-9f2c` and whose `name` is `ursitoare`
\- **THEN** each row answers exactly its problem (for example `ursitoare: publishes a port`); the fixture answers `[]`; the planted copy answers `name: project is not ursitoare-e2e`, `mintkey-proxy: SSL_CERT_DIR is not /etc/ursitoare-test-ca` and `owner-job: OWNER_JOB_TENANT_NAME is not E2E tenant`, none containing `planted-9f2c`; `null`, `[]` and `"x"` answer 22 texts (the same rows) and never throw

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The held test's assertions check the scenario row by row: twelve edited copies O1 to O12 each answer exactly one text, O5 removing the last alias answers fakes: alias llm.fake.test is missing on egress, the config-shaped fixture answers [] and its kek edit answers the O13 text, the planted copy answers the three texts for name, SSL_CERT_DIR and OWNER_JOB_TENANT_NAME in that order with no planted-9f2c in them, and null, [] and "x" each answer the same 22 texts without throwing. Tracing overlayProblems confirms each outcome: the texts are built from service names and keys only, never from environment values, the problem order is name, missing services, ports, runner, fakes, proxy, images, owner job, secrets, and a non-record input yields the name text, six missing services and fifteen secret texts, which is 22. The test is a held, unchanged M9 test and lacks a red record only for that reason.
---

## Q-004: Criterion C-b61f6e36 (web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-b61f6e36 (web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits)

### Context
Criterion C-b61f6e36 (web-authoring › The panel loads only text the server saved and never over unsaved edits › The mocked panel loops, stops and keeps unsaved edits) is needs human after round 1.

Scenario:
\- **WHEN** `e2e/test_m10_assist_panel.py` runs its four tests with mocked answers (test-plan-browser.md § Panel): two rounds into a clean editor; Stop pressed while round 1 is in flight; an editor with unsaved edits; a refused round after a network failure
\- **THEN** the first shows round 1, then with no click round 2, `Draft ready: version 2 (validated). It is in the editor.` and the editor status `Version 2 saved and validated.` after exactly two posts with different keys; the second makes one post and shows `Stopped after round 1. The latest draft is saved as version 1.`; the third shows the held text and the button, and pressing it gives that editor status; the fourth sends the first post twice with the same key, then shows the fixed text of the refusal and no `sk-secret`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_assist_panel::test_a_network_failure_repeats_the_key_and_a_refusal_has_its_text[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m10_assist_panel::test_stop_ends_after_the_round_in_flight[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m10_assist_panel::test_two_rounds_then_the_saved_draft_is_loaded[chromium] (no proof that it discriminates (no red, audit or generated record)); test_m10_assist_panel::test_unsaved_edits_are_kept_until_the_draft_is_loaded[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The four mocked panel tests assert exactly the scenario. The first expects round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT, then round 2 with no click, the status Draft ready: version 2 (validated). It is in the editor., the editor status Version 2 saved and validated., one post to author-requests and one to its rounds with non-empty differing Idempotency-Key values. The second holds the first post, presses Stop, fulfils it with round 1 and expects Stopped after round 1. The latest draft is saved as version 1. with zero round posts. The third edits the flow text first and expects the held text, the Load the draft button, no version load until it is pressed and the editor status after. The fourth aborts the first post, answers the retry 409 IDEMPOTENCY_IN_PROGRESS with an sk-secret message, and expects two posts with the same key, the fixed text and no sk-secret in the page. The production code matches: runRounds repeats a NETWORK_ERROR post once with the same key, the fixed texts come from the messages table and the panel renders the status, alert, Stop and Load the draft controls. The tests were only ignored for lacking a red record, which a browser test cannot have under this repository's rules.
---

## Q-005: Criterion C-feb3e623 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-feb3e623 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile)

### Context
Criterion C-feb3e623 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey passes on the fake profile) is needs human after round 1.

Scenario:
\- **WHEN** steps 1 to 8 of test-plan-browser.md § Journey run on the fake profile (parts `65`, `66` and `67`)
\- **THEN** the Policies page reads `1 grant change is not deployed.`, then `All grant changes are deployed.`; the source panel shows `Tokens` `15`; the panel shows round 1 (`L2_UNKNOWN_BLOCK` and `LINT_NO_GRANT` at `/nodes/lookup/uses`), then round 2 (no finding, `Reads private data: /nodes/check/context/0`) and `Draft ready: version 2 (validated). It is in the editor.`; versions 1 (`draft`) and 2 (`validated`) both have `requestedBy` alice and none is `published`; the dry run ends `completed` with `"limit": 7500` in the Output of `check`, which only rule `extract-fact-ap-limit` answers; bob has no section "Describe a flow"; every page passes `assert_accessible` and `assert_layout` at both widths, `watch_csp` finds nothing and ten screenshots exist

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_assist::test_an_author_describes_a_flow_and_the_fact_reaches_the_node[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The journey test asserts every clause of the scenario on the fake profile. It expects 1 grant change is not deployed. then All grant changes are deployed. on Policies, the source panel's Tokens 15, round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT at /nodes/lookup/uses, round 2 with no L2_ or LINT_ text and Reads private data: /nodes/check/context/0, the closing sentence Draft ready: version 2 (validated). It is in the editor., versions 1 draft and 2 validated both with requestedBy equal to alice's user id and none published, the dry run completed with "limit": 7500 in the Output of check, bob with no Describe a flow region or link, assert_accessible and assert_layout at 1366x860 and 390x844 on every page, empty watch_csp lists for all three pages, and exactly ten screenshot files before printing m10-assist: ok. The source holds no sleep or skip. The test was only ignored for lacking a red record, which a browser test cannot have under this repository's rules.
---

## Q-006: Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy): accept as

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The criterion is STACK-ONLY: its proof is the delegate's run of e2e/test_m10_assist.py on the stack profile against the real broker, vault and proxy, with timing within the gateway budgets and no key in any page, screenshot name or printed line. I cannot run anything, and the repository holds no artifact of that run (the rulings are in a private run directory outside the repository), so I cannot check whether the run happened or passed. Only a person who ran or can run the stack profile can decide this.
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy)

### Context
Criterion C-e7dfdd48 (web-authoring › The M10 journey proves describe, draft, fact and refusal in a browser › The journey runs on the stack profile against the real broker, vault and proxy) is needs human after round 1.

Scenario:
\- **WHEN** the delegate's stack run runs `e2e/test_m10_assist.py` on the stack profile, where `ensure_models(page, e2e_profile, key)` creates the provider, key, alias, `default@production` and the alias grant through the pages and the author's and the dry run's calls travel through the real broker, vault and proxy to `llm.fake.test`
\- **THEN** steps 1 to 8 pass as on the fake profile, each author round finishes within the gateway's 45 s header and 150 s stream budgets, no page, screenshot name or printed line holds a provider key, and the last statement prints `m10-assist: ok`; **STACK-ONLY:** the proof is the delegate's run (test-plan.md § STACK-ONLY)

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
accept The delegate ran the stack profile on this unit's head c5d4d12ff on 2026-12-23, 00:17 to 00:20 UTC, against the real broker, vault and proxy. The M10 journey passed and printed m10-assist: ok. The whole journey took 5.1 s, so every author round ended far inside the 45 s header and 150 s stream budgets. The journey's own checks that no page and no output directory name holds the provider key passed, and no provider-style key is in the run log. All ten screenshots were looked at and show the described state, with limit 7500 on the run page and no Describe panel for bob. The same run gave 24 of 24 contract rows, all conformance checks and no restart. One older browser test of the tool trust page failed there; this unit changes neither that test nor that page, and it checks a request count without waiting for it.
---

## Q-007: Hold H-e13bdefe: UI criterion C-5e7430ac has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-5e7430ac has no end-to-end test; see the generated UI tests table

Step 5 for C-5e7430ac: not_testable after 1 attempt(s); The criterion checks merged compose file contents (name, services, ports, secrets), which has no browser-visible outcome at the served origin..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept C-5e7430ac is not a UI criterion: it checks the merged compose document produced offline by mergeCompose and overlayProblems, which has no browser-visible outcome, so no Playwright test can or should trace it. It is traced by the Node test in test/support/stack/overlay.test.ts, which asserts every clause of the scenario: overlayProblems on the merged committed files answers [], the name is ursitoare-e2e, the nine services are listed in order, no service has ports, and the secrets equal SECRET_FILES names in order with file ../.stack-e2e/secrets/<name>. The test plan lists this test as held and run unedited in task 4.1. The hold can be waived.
---

## Q-008: Hold H-a4dfaf20: UI criterion C-f6f4f3ca has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-f6f4f3ca has no end-to-end test; see the generated UI tests table

Step 5 for C-f6f4f3ca: not_testable after 1 attempt(s); overlayProblems is an offline overlay function with no browser-visible outcome; the served page exposes nothing that a Playwright test can drive to observe it.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept C-f6f4f3ca checks overlayProblems, an offline function over edited copies of the merged compose document; nothing of it is served to a browser, so no end-to-end test can observe it. The Node test in test/support/stack/overlay.test.ts traces it row by row: the twelve edited copies O1 to O12 each answer exactly one text, O5 answers the llm.fake.test alias text, the config-shaped fixture answers [] and its kek edit answers the O13 text, the planted copy answers the three texts without planted-9f2c, and null, [] and "x" each answer the same 22 texts. The hold can be waived.
---

## Q-009: Hold H-877e8e7e: UI criterion C-c8cf16f4 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-c8cf16f4 has no end-to-end test; see the generated UI tests table

Step 5 for C-c8cf16f4: writer_failed after 2 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_c8cf16f4::test_c_c8cf16f4_network_failure_repeats_the_same_key[chromium]:
      >       _open_describe(page)
      E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_role("main").get_by_role("link").first
      e2e/test_l4_c_c8cf16f4.py:121:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_c8cf16f4.py (step 5 ended writer_failed; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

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

### Answer
<!-- write below this line -->
accept C-c8cf16f4 is traced by the Node test in web/src/assist/rounds.test.ts, which asserts the three runs of the scenario: a network failure then ROW2 makes two posts with the same key k1 and returns [ROW2]; two network failures make two posts with k1 and return no rounds and the second error; a 500 makes one post and returns that error. The production code matches: postWithRetry repeats a post once only for an ApiRequestError with status 0 and code NETWORK_ERROR. The behaviour is also driven in a browser by the fourth test of e2e/test_m10_assist_panel.py, which aborts the first post and asserts two posts with the same key. The generated test failed on its own navigation, waiting for a flow link in main after no flow was created, not on the panel's behaviour. The hold can be waived.
---

## Q-010: Hold H-6ab7c7be: UI criterion C-6a5508e0 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-6a5508e0 has no end-to-end test; see the generated UI tests table

Step 5 for C-6a5508e0: writer_failed after 2 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_6a5508e0::test_the_description_is_checked_first[chromium]:
      >       assert authors, "a seeded author with author_flow is required"
      E       AssertionError: a seeded author with author_flow is required
      E       assert []
      e2e/test_l4_c_6a5508e0.py:53: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_6a5508e0.py (step 5 ended writer_failed; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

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

### Answer
<!-- write below this line -->
accept C-6a5508e0 is traced by the Node test in web/src/assist/rounds.test.ts, which asserts each of the six inputs of the scenario against checkDescription: the empty and blank texts give Describe the flow first., 8,000 code points give ok, 8,001 give the shorten text, a null character gives its text and D1 gives ok. The panel calls checkDescription in its submit handler before any post and shows the message as the field error. The generated browser test failed on its own precondition: it filtered the seed users by a capabilities key that the seed rows do not carry, so it never logged in. The journey e2e/test_m10_assist.py logs alice in and drives the panel. The hold can be waived.
---

## Q-011: Hold H-155fc760: UI criterion C-b61f6e36 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-b61f6e36 has no end-to-end test; see the generated UI tests table

Step 5 for C-b61f6e36: writer_failed after 1 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept C-b61f6e36 already has end-to-end tests: the four tests of e2e/test_m10_assist_panel.py are each tagged with this criterion and cover its scenario with mocked answers. The first runs two rounds into a clean editor and asserts round 1, round 2 with no click, the closing sentence, the editor status Version 2 saved and validated. and two posts with different keys; the second presses Stop while round 1 is held and asserts Stopped after round 1 with zero round posts; the third edits the flow text first and asserts the held text, the Load the draft button and the editor status after pressing it; the fourth aborts the first post, asserts two posts with the same key, then the fixed refusal text and no sk-secret. The task plan puts these tests in a red step that cannot run e2e, so the criterion is left out of criteria_ids for the verifier to check. The hold can be waived.
---

## Q-012: Hold H-b6c8bd25: UI criterion C-feb3e623 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-feb3e623 has no end-to-end test; see the generated UI tests table

Step 5 for C-feb3e623: writer_failed after 1 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The criterion already has an end-to-end test: e2e/test_m10_assist.py is tagged with C-feb3e623 and its single journey test asserts every clause of the scenario on the fake profile. It expects the Policies page to read 1 grant change is not deployed. and then All grant changes are deployed., the source panel's Tokens 15, round 1 with L2_UNKNOWN_BLOCK and LINT_NO_GRANT at /nodes/lookup/uses, round 2 with no problems and Reads private data: /nodes/check/context/0 and no L2_ or LINT_ text, the closing sentence Draft ready: version 2 (validated). It is in the editor., versions 1 draft and 2 validated both with requestedBy alice and none published, the dry run completed with "limit": 7500 in the Output of check, bob with no Describe a flow region or link, assert_layout and assert_accessible at both widths on every page, empty CSP watch lists and exactly ten screenshot files before printing m10-assist: ok. The hold arose only because the verifier's own test writer timed out and the shipped browser test has no red record, which this repository's rules make impossible: a red step runs only the Node gate and a browser-only criterion is left for the verifier. The criterion itself was already accepted as satisfied on this same test. The hold can be waived.
---

## Q-013: Hold H-578a33e5: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-e7dfdd48 has no end-to-end test; see the generated UI tests table

Step 5 for C-e7dfdd48: not_testable after 1 attempt(s); STACK-ONLY criterion: its proof is the delegate's run of e2e/test_m10_assist.py on the stack profile (test-plan.md), an external run artifact not observable through a browser test..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept C-e7dfdd48 is marked STACK-ONLY in the specification: its proof is the delegate's run of e2e/test_m10_assist.py on the stack profile, not a browser test the verifier could generate or run in its gates. The proposal states that the stack run happens after the merge, is done by the delegate, blocks no task and no gate, and needs nothing from the implementer beyond the same test file. That test file exists and is the one the stack run executes: it calls ensure_models with the profile and key, writes its screenshots under STACK_OUT when set so they outlive the runner container, asserts the key appears on no page or path and ends by printing m10-assist: ok, which is the ok line the test plan's STACK-ONLY row names. The hold asks for an end-to-end test the project's own documents say cannot stand in for the proof, so the missing generated test is not a defect of this unit. Whether the criterion itself is satisfied remains a separate open question that only the stack run can answer and that this accept does not decide.
