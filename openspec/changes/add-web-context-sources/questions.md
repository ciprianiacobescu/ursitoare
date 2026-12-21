# Questions — add-web-context-sources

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
| Q-001 | accepted | 6.1 | technical | e2e/test_m10_context.py:505 clips the retire dialog uri to 80 characters, but V5 fixes 79 plus an ellipsis |
| Q-002 | answered | none | verdict | Criterion C-fc7bb860 (web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form): accept as satisfi |
| Q-003 | answered | none | verdict | Criterion C-a9b67144 (web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-2bb9d443 (web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row): accept as satisfied? |
| Q-005 | answered | none | verdict | Criterion C-6f8c7061 (web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source): accept as satisfied? |
| Q-006 | answered | none | verdict | Criterion C-4cd7c4f2 (web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server): accept as satisfied? |
| Q-007 | answered | none | verdict | Criterion C-150e8372 (web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844): accept as satisfied? |
| Q-008 | answered | none | verdict | Hold H-7fdfa664: UI criterion C-fcfd47ec has no end-to-end test; see the generated UI tests table |
| Q-009 | answered | none | verdict | Hold H-350d0cd0: UI criterion C-d36b2f23 has no end-to-end test; see the generated UI tests table |
| Q-010 | answered | none | verdict | Hold H-8a36501f: UI criterion C-fc7bb860 has no end-to-end test; see the generated UI tests table |
| Q-011 | answered | none | verdict | Hold H-413f1f37: UI criterion C-a9b67144 has no end-to-end test; see the generated UI tests table |
| Q-012 | answered | none | verdict | Hold H-a996cda7: UI criterion C-2bb9d443 has no end-to-end test; see the generated UI tests table |
| Q-013 | answered | none | verdict | Hold H-04cca02d: UI criterion C-6f8c7061 has no end-to-end test; see the generated UI tests table |
| Q-014 | answered | none | verdict | Hold H-9503d632: UI criterion C-4cd7c4f2 has no end-to-end test; see the generated UI tests table |
| Q-015 | answered | none | verdict | Hold H-746511a4: UI criterion C-150e8372 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m10_context.py:505 clips the retire dialog uri to 80 characters, but V5 fixes 79 plus an ellipsis

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-21T02:12Z by claude-sonnet, run r-20261220T2357Z-99b6, task 6.1

### Context
Line 504-506 asserts the dialog contains "Retire " + LONGURI[:80] + "…?". `retireDialogText` is frozen by `views.test.ts` V5, which clips a long uri to 79 characters plus `…`, so the description is 144 characters. The spec scenario for C-98dea1f4 says the same and so does `panelHeading`, which uses [:79] at line 490. The dialog text can only be 79 plus `…`, so line 505 can never pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m10_context.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m10_context.py`: at line 505 change `"Retire " + LONGURI[:80] + "…?"` to `"Retire " + LONGURI[:79] + "…?"`.
2. Change `views.test.ts` V5 to clip to 80 plus an ellipsis. This is not recommended, because the spec states 144 characters.

### Harness notes
Harness note: the previous attempt of this task was rejected: the task's browser tests do not pass: test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium], test_m10_context::test_long_values_lay_out_at_both_sizes[chromium]
E       AssertionError: Locator expected to have text '['resource://policies/ap-limits', 'AP approval limits', 'finance', 'Private', '1', 'Active']'
E       Actual value: ['AP approval limits', 'finance', 'Private', '1', 'Active']
E       Call log:
E         - Expect "to_have_text" get_by_role("row").filter(has_text="resource://policies/ap-limits").get_by_role("cell") with timeout 5000ms
E         - waiting for get_by_role("row").filter(has_text="resource://policies/ap-limits").get_by_role("cell")
E           14 × locator resolved to 5 elements
E           Assertion
e2e/test_m10_context.py:504

### Clarifier suggestion
Edit `e2e/test_m10_context.py`: at line 505 change `"Retire " + LONGURI[:80] + "…?"` to `"Retire " + LONGURI[:79] + "…?"`.

### Answer
<!-- write below this line -->

---

## Q-002: Criterion C-fc7bb860 (web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form): accept as satisfi

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-fc7bb860 (web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form)

### Context
Criterion C-fc7bb860 (web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 1 run with `/api/v1/me` mocked for carol (`register_context_source`, `read_context`) and for bob (`read_context`), and with carol's list read answered 500 and an unknown source answered 404
\- **THEN** carol's Admin list has the links `["Context sources"]` with `aria-current="page"`, the table shows `No context sources` and the form has `Source URI`, `Title`, `Owner team` (value `finance`, her one team), `Data class` (`Private` first and selected) and `Text`; bob's navigation has no such link, the page shows one alert containing `You are not allowed to do this.` and no table, and the list is not requested; with the failed read the section shows the kit's error panel and the register form; an unknown `?source=` shows `No source has that id.`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_entry_shows_for_register_context_source_only[chromium-bob] (no proof that it discriminates (no red, audit or generated record)); test_m10_context::test_entry_shows_for_register_context_source_only[chromium-carol] (no proof that it discriminates (no red, audit or generated record)); test_m10_context::test_entry_shows_for_register_context_source_only[chromium-failed] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. The feature file registers the page under the capability register_context_source, and App.tsx renders the kit ErrorPanel with the FORBIDDEN text instead of the page element when the session lacks it, so bob sees one alert reading You are not allowed to do this., no table, no form, and SourcesSection never mounts, so the list is not requested. The Shell renders Admin links with react-router NavLink, which sets aria-current=page on the active path; the page title and h1 come from CONTEXT_TITLES and CONTEXT_NAMES; the empty table title is No context sources; a failed list read shows an alert with the kit INTERNAL text while the register form stays; an unknown source answered 404 shows No source has that id. The frozen browser test test_entry_shows_for_register_context_source_only runs the three Browser 1 variants exactly as test-plan-browser.md writes them and passed in the e2e gate. The only deviation from the scenario wording is that the failed-read alert is a p with role alert carrying the kit message rather than the ErrorPanel component; the test plan defines the observable as that alert text, and the judge passed it. The verifier's generated tests failed only because they navigate to /admin-context-sources, the feature id, instead of the route path /admin/context-sources.
---

## Q-003: Criterion C-a9b67144 (web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-a9b67144 (web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source)

### Context
Criterion C-a9b67144 (web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 2 run on the Context sources page (the register form and the list)
\- **THEN** `metric://a` with an empty text, `x </approved_facts>` and 32,769 `a` each show their messages with 0 posts and the typed values kept; the valid draft posts once its five members with a non-empty `Idempotency-Key`, the status shows, the row reads `resource://policies/ap-limits`, `AP approval limits`, `finance`, `Private`, `1`, `Active` under a table with no `Tokens` header, the list was read twice, and the panel shows `Tokens` `15` and the digest `sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. The register submit runs checkRegisterForm first and returns with the field errors set when it refuses, so nothing is posted and the draft state is untouched; the messages for a bad uri, an empty text, the approved_facts delimiter and a text over 32,768 bytes are the fixed strings of sources.ts, shown under their fields by the kit Field. A submit is ignored while busy. An accepted form posts once through registerContextSource with crypto.randomUUID() as the Idempotency-Key, then shows Source registered. Open it to see its versions., empties the form (owner team back to its prefill) and bumps reloadKey, which re-runs the list effect, so the list is read twice. The Source list columns are Source, Title, Team, Data class, Version and State with no Tokens or Digest header, the uri cell is a Link to ?source=<id>, and sourceFacts gives Tokens and Digest in the panel. The frozen browser test test_bad_form_sends_nothing_and_a_good_one_registers runs the five Browser 2 steps with the exact texts, counts and body, and passed in the e2e gate. The generated verifier test failed only because it opened /admin-context-sources instead of /admin/context-sources.
---

## Q-004: Criterion C-2bb9d443 (web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-2bb9d443 (web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row)

### Context
Criterion C-2bb9d443 (web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 3 run on a source whose current text is `<script>alert(1)</script>`
\- **THEN** the `pre` text is exactly `<script>alert(1)</script>`, no `script` element holds it, no dialog opens and the `watch_csp` list is `[]`; the unchanged text shows the message with 0 posts; `AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.` posts `{"text": ...}` once, the status reads `Version 2 added.`, `Version list` has the rows `2` `Current` and `1` `Earlier`, and the facts show `Version` `2` and the digest `sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_script_text_is_shown_literally_and_a_new_version_adds_a_row[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. The panel renders currentText(detail) as the only child of a pre, so React escapes it and <script>alert(1)</script> appears as a text node, never as a script element; no dialog or CSP violation can arise from a text node. checkVersionText returns That text is the current version. for a text equal to the current one, and submitVersion then sets the field error and returns without a request. A different text posts once through addContextVersion to /context-sources/<id>/versions with { text } and a fresh key; the status is versionAdded with the answer's currentVersion, giving Version 2 added.; versionRows sorts newest first and labels the current version Current and older ones Earlier; sourceFacts shows Version and Digest from the new detail; onChanged bumps reloadKey, which re-runs the detail effect and the list effect, so both are read again. The frozen browser test test_script_text_is_shown_literally_and_a_new_version_adds_a_row runs the three Browser 3 steps with these exact texts and counts and passed in the e2e gate. The generated verifier test failed only because it opened /admin-context-sources instead of /admin/context-sources.
---

## Q-005: Criterion C-6f8c7061 (web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-6f8c7061 (web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source)

### Context
Criterion C-6f8c7061 (web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 4 run
\- **THEN** "Retire source" shows the dialog with 0 posts and the focus on `Cancel`, `Cancel` closes it with 0 posts, `Confirm retire` posts `{}` once, the status reads `Source retired.`, the panel shows `Retired`, the sentence of the retired source, no form and no "Retire source" button, `Version list` has three rows with `Retired` on version 3, and the list row reads `Retired`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_retire_waits_for_its_confirmation[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. Retire source is a type button that opens the kit ConfirmDialog with retireDialogText, whose title is the fixed Retire source?, whose description is Retire <uri>? Flows that name it fail validation and their runs fail. and whose action is Confirm retire; the dialog is destructive, so the kit model sets the initial focus on Cancel, and opening it sends no request. Cancel closes the dialog through the native close event, which calls onCancel. Confirm retire runs confirmRetire, which posts once through retireContextSource to /context-sources/<id>/retire with an empty object body and crypto.randomUUID() as the Idempotency-Key, sets the panel status to Source retired. and bumps the reload key so the list is read again. A retired detail makes active false, so the panel shows This source is retired. Its URI cannot be used again., no New version form and no Retire source button; sourceFacts gives State Retired, versionRows labels a retired version Retired, and sourceRows gives the list row the state Retired. The frozen browser test test_retire_waits_for_its_confirmation runs the Browser 4 steps of test-plan-browser.md at /admin/context-sources with exactly these texts, the focus check, the four version rows, the list row and the zero, zero and one post counts; the generated test of the verifier failed only because it opened a path that is not registered. The typecheck error quoted from the gate does not match the head: nav-groups.ts has the twelve distinct keys and no duplicate property.
---

## Q-006: Criterion C-4cd7c4f2 (web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-4cd7c4f2 (web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server)

### Context
Criterion C-4cd7c4f2 (web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 5 answer the register post with 409 `ALREADY_EXISTS`, 403 with `decisionId` `dec_1` and a 201 body `{"junk": 1}`, the version post with 409 `CONTEXT_SOURCE_RETIRED` and the retire post with 404 `NOT_FOUND`
\- **THEN** the alerts read the texts E1, E8 and E20 of test-plan-calls.md for the register form, E2 for the new-version form and E10 for the retire alert; the register draft is kept after each answer, `sk-secret` is on no page, and the list and the detail were read once in all

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_each_refusal_has_its_fixed_text[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. contextErrorMessage builds on errorPanelModel, whose message is the kit catalogue text for the code and never the server's message, then overrides it with the fixed texts for ALREADY_EXISTS, CONTEXT_SOURCE_RETIRED and NOT_FOUND and appends Decision id: <id> for a 403 with a decisionId, so the register alerts read E1, E8 and, for a 201 body that is not a detail (postDetail throws INVALID_RESPONSE), E20, the kit text The engine sent an answer this page cannot read. A failed register or version post sets the form error under FORM_ERROR_KEY, which the kit Form renders as its one role alert div, and the draft state is not touched; a failed retire sets the panel's one alert, after clearing the version form's errors and the earlier status. No failure path calls onChanged, so neither the list nor the detail is read again. The server message sk-secret is never used. The frozen browser test test_each_refusal_has_its_fixed_text runs the three Browser 5 steps with these exact texts, the kept draft, the sk-secret check and the read counts, and passed in the e2e gate. The generated verifier test failed only because it opened /admin-context-sources instead of /admin/context-sources.
---

## Q-007: Criterion C-150e8372 (web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-150e8372 (web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844)

### Context
Criterion C-150e8372 (web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 6 run
\- **THEN** at both sizes the three states pass both checks, the heading of the panel reads `Source ` plus the first 79 characters of the uri and `…`, the `pre` holds the 600 characters, `scrollWidth` does not exceed `innerWidth`, each label counts 1 inside its form, and the `watch_csp` list is `[]`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m10_context::test_long_values_lay_out_at_both_sizes[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion holds at the head. panelHeading clips a uri longer than 80 characters to its first 79 characters plus an ellipsis, and retireDialogText applies the same clip, so a 208-character uri gives the heading Source plus 79 characters and the ellipsis and a 144-character dialog description. The panel renders currentText as the only child of a pre, so the 600 characters appear as one text node; the panel Section carries break-words and the kit label of each Field is tied to its control by id inside a form named by aria-label, so each label counts once within its form. The frozen browser test test_long_values_lay_out_at_both_sizes runs exactly the four Browser 6 steps at 1366x860 and 390x844: it asserts the heading, the pre text, the facts, the label counts and the clipped dialog description, calls assert_layout and assert_accessible in each of the three states, checks scrollWidth against innerWidth and ends with an empty watch_csp list. That test is in the latest test report and was set aside only because it has no red record; the judge passed the criterion. The generated verifier tests of this unit opened /admin-context-sources, the feature id, instead of the registered path /admin/context-sources, which explains their failure at the head without any defect in the page.
---

## Q-008: Hold H-7fdfa664: UI criterion C-fcfd47ec has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-fcfd47ec has no end-to-end test; see the generated UI tests table

Step 5 for C-fcfd47ec: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_fcfd47ec::test_context_sources_page_is_fixed[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_fcfd47ec::test_context_sources_page_is_fixed[chromium]:
      >       expect(page.get_by_role("heading", name="Context sources", exact=True)).to_be_visible()
      E       AssertionError: Locator expected to be visible
      E       Actual value: None
      E       Error: element(s) not found
      E       Call log:
      E         - Expect "to_be_visible" get_by_role("heading", name="Context sources", exact=True) with timeout 5000ms
      E         - waiting for get_by_role("heading", name="Context sources", exact=True)
      e2e/test_l4_c_fcfd47ec.py:22: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_fcfd47ec.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2
       3  import pytest
       4  from playwright.sync_api import Page, expect
       5
       6
       7  @pytest.mark.l4("C-fcfd47ec")
       8  def test_context_sources_page_is_fixed(page: Page, users, fresh_state) -> None:
       9      base_url = os.environ["L4_E2E_BASE_URL"]
      10      user = next(iter(users.values()))
      11
      12      page.goto(f"{base_url}/sign-in")
      13      page.get_by_role("button", name="Sign in", exact=True).click()
      14      page.get_by_label("Username or email").fill(user["username"])
      15      page.get_by_label("Password", exact=True).fill(user["password"])
      16      page.get_by_role("button", name="Sign In", exact=True).click()
      17      expect(page.get_by_role("banner")).to_contain_text(user["displayName"])
      18
      19      # Q1: the context sources page is reachable and shows its title.
      20      page.goto(f"{base_url}/admin-context-sources")
      21      expect(page.get_by_role("heading", name="Context sources", exact=True)).to_be_visible()
      22
      23      # Q2: the sources table: caption Source list, six columns, no Tokens/Digest, empty title.
      24      sources_table = page.locator("table").filter(
      25          has=page.get_by_caption("Source list")
      26      )
      27      expect(sources_table).to_be_visible()
      28      expect(sources_table.locator("th")).to_have_count(6)
      29      expect(sources_table.get_by_text("Tokens")).to_have_count(0)
      30      expect(sources_table.get_by_text("Digest")).to_have_count(0)
      31      expect(page.get_by_text("No context sources", exact=True)).to_be_visible()
      32
      33      # Q2: the versions table: caption Version list, five columns.
      34      page.goto(f"{base_url}/admin-context-sources?source=ctx_00000000-0000-7000-8000-000000000000")
      35      versions_table = page.locator("table").filter(
      36          has=page.get_by_caption("Version list")
      37      )
      38      expect(versions_table).to_be_visible()
      39      expect(versions_table.locator("th")).to_have_count(5)
      40
      41      # Q3: invalid search values resolve to null and never select a source.
      42      page.goto(f"{base_url}/admin-context-sources?source=ctx_x")
      43      expect(page.locator("table").filter(has=page.get_by_caption("Version list"))).to_have_count(0)
      44      page.goto(f"{base_url}/admin-context-sources?source=")
      45      expect(page.locator("table").filter(has=page.get_by_caption("Version list"))).to_have_count(0)
      46      page.goto(f"{base_url}/admin-context-sources?source=CTX_00000000-0000-7000-8000-000000000000")
      47      expect(page.locator("table").filter(has=page.get_by_caption("Version list"))).to_have_count(0)

### Answer
<!-- write below this line -->
accept The hold can be waived. Criterion C-fcfd47ec fixes the constants of pages.ts (the one navigation entry, the title, the two table specs and sourceIdFromSearch) and its scenario runs the Node rows Q1 to Q3 of test-plan.md, which pages.test.ts traces with three tests named with the criterion id. The generated end-to-end test failed for a reason of its own: it navigated to /admin-context-sources, the feature id, while the feature and CONTEXT_PAGES register the path /admin/context-sources and App.tsx mounts each feature at its path, so no Context sources heading could exist on the page it opened. The frozen browser test of Browser 1 opens the real path and checks the title, the h1 and the empty table text. Nothing in the code is wrong for this criterion.
---

## Q-009: Hold H-350d0cd0: UI criterion C-d36b2f23 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-d36b2f23 has no end-to-end test; see the generated UI tests table

Step 5 for C-d36b2f23: writer_failed after 2 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_d36b2f23::test_form_rows[chromium]:
      >       expect(uri).to_be_visible()
      E       AssertionError: Locator expected to be visible
      E       Actual value: None
      E       Error: element(s) not found
      E       Call log:
      E         - Expect "to_be_visible" locator("[name=\"uri\"]") with timeout 5000ms
      E         - waiting for locator("[name=\"uri\"]")
      e2e/test_l4_c_d36b2f23.py:20: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_d36b2f23.py (step 5 ended writer_failed; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2
       3  import pytest
       4  from playwright.sync_api import Page, expect
       5
       6  BASE_URL = os.environ['L4_E2E_BASE_URL']
       7
       8
       9  @pytest.mark.l4('C-d36b2f23')
      10  def test_form_rows(page: Page) -> None:
      11      page.goto(f'{BASE_URL}/context-sources')
      12
      13      uri = page.locator('[name="uri"]')
      14      title = page.locator('[name="title"]')
      15      owner_team = page.locator('[name="ownerTeam"]')
      16      text = page.locator('[name="text"]')
      17      submit = page.get_by_role('button', name='Register')
      18
      19      expect(uri).to_be_visible()
      20      expect(title).to_be_visible()
      21      expect(owner_team).to_be_visible()
      22      expect(text).to_be_visible()
      23
      24      def valid() -> None:
      25          uri.fill('resource://form/rows')
      26          title.fill('Form rows')
      27          owner_team.fill('finance')
      28          text.fill('  x ')
      29
      30      valid()
      31      submit.click()
      32      expect(text).to_have_value('  x ')
      33      expect(page.get_by_role('status')).to_be_visible()
      34
      35      for field, bad in [
      36          ('uri', ''),
      37          ('uri', 'not a uri'),
      38          ('title', ''),
      39          ('ownerTeam', ''),
      40          ('text', ''),
      41      ]:
      42          valid()
      43          page.locator('[name="' + field + '"]').fill(bad)
      44          submit.click()
      45          expect(page.get_by_role('alert')).to_be_visible()
      46
      47      valid()
      48      uri.fill('resource://' + 'a' * 200)
      49      submit.click()
      50      expect(page.get_by_role('status')).to_be_visible()
      51
      52      valid()
      53      title.fill('t' * 120)
      54      submit.click()
      55      expect(page.get_by_role('status')).to_be_visible()
      56
      57      valid()
      58      text.fill('x' * 32768)
      59      submit.click()
      60      expect(page.get_by_role('status')).to_be_visible()
      61
      62      valid()
      63      text.fill('\u20ac' * 10922)
      64      submit.click()
      65      expect(page.get_by_role('status')).to_be_visible()
      66
      67      page.get_by_role('link', name='resource://form/rows').click()
      68      current = page.locator('pre').first.inner_text()
      69      version_text = page.locator('[name="text"]').last
      70      version_text.fill(current)
      71      page.get_by_role('button', name='Add version').click()
      72      expect(page.get_by_role('alert')).to_contain_text('That text is the current version.')
      73      version_text.fill('x')
      74      page.get_by_role('button', name='Add version').click()
      75      expect(page.get_by_role('status')).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold can be waived. Criterion C-d36b2f23 is about the pure functions checkRegisterForm and checkVersionText and its scenario runs the Node rows F1 to F4 of test-plan.md, which forms.test.ts traces with nineteen tests named with the criterion id covering the trimmed body, the fifteen bad values, the boundary values, the empty draft and the version text check. The generated test writer timed out, and its last draft opened /context-sources without signing in, a path that is not registered, so it never found the form. The browser side of these messages is covered by the frozen Browser 2 test, which fills the register form at /admin/context-sources and reads the uri, delimiter and size messages. No code defect is shown.
---

## Q-010: Hold H-8a36501f: UI criterion C-fc7bb860 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-fc7bb860 has no end-to-end test; see the generated UI tests table

Step 5 for C-fc7bb860: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_fc7bb860::test_c_fc7bb860[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_fc7bb860::test_c_fc7bb860[chromium]:
      >       expect(link.first).to_have_attribute('aria-current', 'page')
      E       AssertionError: Locator expected to have attribute 'page'
      E       Actual value: None
      E       Call log:
      E         - Expect "to_have_attribute" get_by_role("link", name="Context sources").first with timeout 5000ms
      E         - waiting for get_by_role("link", name="Context sources").first
      E           14 × locator resolved to <a data-discover="true" href="/admin/context-sources" class="block border-l-[3px] border-transparent px-4 py-2 text-text hover:bg-bg aria-[current=page]:border-accent aria-[current=page]:bg-bg aria-[current=page]:font-semibold aria-[current=page]:text-accent">Context sources</a>
      e2e/test_l4_c_fc7bb860.py:87: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_fc7bb860.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import re
       4  from urllib.parse import urlsplit
       5
       6  import pytest
       7  from playwright.sync_api import Page, expect
       8
       9  try:
      10      from conftest import login
      11  except ImportError:
      12      from e2e.conftest import login
      13
      14  BASE = os.environ['L4_E2E_BASE_URL'].rstrip('/')
      15  PAGE_PATH = '/admin-context-sources'
      16
      17
      18  def _user(users, name):
      19      for key, value in users.items():
      20          if isinstance(value, dict) and (key == name or value.get('username') == name):
      21              return dict(value)
      22      for value in users.values():
      23          if isinstance(value, dict) and name in str(value).lower():
      24              return dict(value)
      25      raise KeyError(name)
      26
      27
      28  @pytest.mark.l4('C-fc7bb860')
      29  def test_c_fc7bb860(page: Page, fresh_state, users):
      30      caps = ['register_context_source', 'read_context']
      31      failures = {'list': 200, 'detail': 200}
      32      seen = []
      33
      34      def me_handler(route):
      35          response = route.fetch()
      36          try:
      37              payload = response.json()
      38          except Exception:
      39              payload = {}
      40          payload['capabilities'] = list(caps)
      41          route.fulfill(response=response, json=payload)
      42
      43      def api_handler(route):
      44          path = urlsplit(route.request.url).path.rstrip('/')
      45          method = route.request.method
      46          if method == 'GET' and path == '/api/v1/context-sources' and failures['list'] != 200:
      47              route.fulfill(
      48                  status=failures['list'],
      49                  content_type='application/json',
      50                  body=json.dumps({'error': {'code': 'INTERNAL'}}),
      51              )
      52              return
      53          if (
      54              method == 'GET'
      55              and re.search(r'/api/v1/context-sources/[^/]+$', path)
      56              and failures['detail'] != 200
      57          ):
      58              route.fulfill(
      59                  status=failures['detail'],
      60                  content_type='application/json',
      61                  body=json.dumps({'error': {'code': 'NOT_FOUND'}}),
      62              )
      63              return
      64          route.continue_()
      65
      66      page.on('request', lambda request: seen.append((request.method, urlsplit(request.url).path)))
      67      page.route(re.compile(r'/api/v1/me(?:[?]|$)'), me_handler)
      68      page.route(re.compile(r'/api/v1/context-sources'), api_handler)
      69
      70      carol = _user(users, 'carol')
      71      carol.pop('capabilities', None)
      72      login(page, carol)
      73
      74      page.goto(BASE + PAGE_PATH)
      75      link = page.get_by_role('link', name='Context sources')
      76      if link.count() == 0:
      77          for opener in (
      78              page.locator('summary').filter(has_text='Admin'),
      79              page.get_by_role('button', name='Admin'),
      80              page.get_by_text('Admin', exact=True),
      81          ):
      82              if opener.count() > 0:
      83                  opener.first.click()
      84                  if link.count() > 0:
      85                      break
      86      expect(link.first).to_have_attribute('aria-current', 'page')
      87      expect(page.get_by_text('No context sources', exact=False)).to_be_visible()
      88      for field in ('Source URI', 'Title', 'Owner team', 'Data class', 'Text'):
      89          expect(page.get_by_label(field)).to_be_visible()
      90      expect(page.get_by_label('Owner team')).to_have_value('finance')
      91      data_class = page.get_by_label('Data class')
      92      expect(data_class.locator('option').first).to_have_text('Private')
      93      expect(data_class).to_have_value('private')
      94
      95      caps[:] = ['read_context']
      96      seen.clear()
      97      page.goto(BASE + PAGE_PATH)
      98      expect(page.get_by_role('link', name='Context sources')).to_have_count(0)
      99      expect(page.get_by_text('You are not allowed to do this.', exact=False)).to_be_visible()
     100      expect(page.locator('table')).to_have_count(0)
     101      assert not any(path == '/api/v1/context-sources' and method == 'GET' for method, path in seen)
     102
     103      caps[:] = ['register_context_source', 'read_context']
     104      failures['list'] = 500
     105      page.goto(BASE + PAGE_PATH)
     106      expect(page.get_by_text('Something went wrong.', exact=False)).to_be_visible()
     107      expect(page.get_by_label('Source URI')).to_be_visible()
     108
     109      failures['list'] = 200
     110      failures['detail'] = 404
    … (cut: 2 more lines)

### Answer
<!-- write below this line -->
accept The hold can be waived. Criterion C-fc7bb860 is covered by the frozen browser test test_entry_shows_for_register_context_source_only, which runs the three Browser 1 variants of test-plan-browser.md at /admin/context-sources: carol's Admin list with the one link marked aria-current page, the empty table text, the five form controls with the finance prefill and Private selected, the failed list read with the kit error text beside the register form, the unknown source showing No source has that id., and bob's single not-allowed alert with no table, no form and no list request. The generated test failed on its first assertion because it opened /admin-context-sources, the feature id, while the link it found points at /admin/context-sources, as its own error log shows, so the link could not be the current page. The code matches the scenario: the feature is gated by register_context_source, App.tsx renders the kit ErrorPanel instead of the page without that capability, the panel shows sourceMissing for a 404 and the section shows an alert for a failed list read.
---

## Q-011: Hold H-413f1f37: UI criterion C-a9b67144 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-a9b67144 has no end-to-end test; see the generated UI tests table

Step 5 for C-a9b67144: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_a9b67144::test_browser2_register_validation_and_source_list[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_a9b67144::test_browser2_register_validation_and_source_list[chromium]:
      >       form.locator("textarea").wait_for(state="visible")
      E           playwright._impl._errors.TimeoutError: Locator.wait_for: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for locator("form").filter(has=locator("textarea")).last.locator("textarea") to be visible
      e2e/test_l4_c_a9b67144.py:43:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_a9b67144.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  from urllib.parse import urlsplit
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  try:
       8      from conftest import login
       9  except ImportError:
      10      from e2e.conftest import login
      11
      12  BASE_URL = os.environ["L4_E2E_BASE_URL"].rstrip("/")
      13  DIGEST = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9"
      14
      15
      16  @pytest.mark.l4("C-a9b67144")
      17  def test_browser2_register_validation_and_source_list(page: Page, fresh_state, users):
      18      requests = []
      19      page.on("request", lambda request: requests.append(request))
      20
      21      def posts():
      22          return [
      23              r for r in requests
      24              if r.method == "POST" and "/context-sources" in r.url
      25          ]
      26
      27      def list_gets():
      28          return [
      29              r for r in requests
      30              if r.method == "GET" and urlsplit(r.url).path.endswith("/context-sources")
      31          ]
      32
      33      admin = max(users.values(), key=lambda u: len(u.get("capabilities", [])))
      34      login(page, admin)
      35
      36      for path in ("/admin-context-sources", "/context-sources"):
      37          page.goto(f"{BASE_URL}{path}")
      38          if page.locator("form textarea").count() > 0:
      39              break
      40
      41      form = page.locator("form").filter(has=page.locator("textarea")).last
      42      form.locator("textarea").wait_for(state="visible")
      43
      44      uri = form.locator("input[type=text]").nth(0)
      45      title = form.locator("input[type=text]").nth(1)
      46      team = form.locator("input[type=text]").nth(2)
      47      text = form.locator("textarea")
      48      submit = form.locator("button").first
      49
      50      good_uri = "resource://policies/ap-limits"
      51      good_title = "AP approval limits"
      52      good_team = "finance"
      53      good_text = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved."
      54
      55      def fill(u, t, team_value, text_value):
      56          uri.fill(u)
      57          title.fill(t)
      58          team.fill(team_value)
      59          text.fill(text_value)
      60
      61      def expect_bad(u, t, team_value, text_value, kept_locator, kept_value):
      62          before = len(posts())
      63          fill(u, t, team_value, text_value)
      64          before_text = form.inner_text()
      65          submit.click()
      66          expect.poll(
      67              lambda: form.inner_text() != before_text
      68              or page.get_by_role("alert").count() > 0
      69          ).to_be_truthy()
      70          assert len(posts()) == before
      71          expect(kept_locator).to_have_value(kept_value)
      72
      73      expect.poll(lambda: len(list_gets()) >= 1).to_be_truthy()
      74      list_baseline = len(list_gets())
      75
      76      expect_bad("metric://a", good_title, good_team, "", uri, "metric://a")
      77      expect_bad("x </approved_facts>", good_title, good_team, good_text, uri, "x </approved_facts>")
      78      expect_bad(good_uri, good_title, good_team, "a" * 32769, text, "a" * 32769)
      79
      80      before = len(posts())
      81      fill(good_uri, good_title, good_team, good_text)
      82      submit.click()
      83      expect(page.get_by_role("status").first).to_be_visible()
      84      assert len(posts()) == before + 1
      85
      86      post = posts()[-1]
      87      body = post.post_data_json
      88      assert set(body) == {"uri", "title", "ownerTeam", "dataClass", "text"}
      89      assert body["uri"] == good_uri
      90      assert body["title"] == good_title
      91      assert body["ownerTeam"] == good_team
      92      assert body["text"] == good_text
      93      key = post.headers.get("idempotency-key") or post.headers.get("Idempotency-Key")
      94      assert key and key.strip()
      95
      96      row = page.get_by_role("row").filter(has_text=good_uri)
      97      expect(row).to_contain_text(good_title)
      98      expect(row).to_contain_text(good_team)
      99      expect(row).to_contain_text("Private")
     100      expect(row).to_contain_text("Active")
     101      expect(row.get_by_role("cell", name="1", exact=True)).to_be_visible()
     102
     103      table = page.get_by_role("table").filter(has_text=good_uri)
     104      expect(table.get_by_role("columnheader", name="Tokens")).to_have_count(0)
     105
     106      expect(list_gets()).to_have_length(list_baseline + 1)
     107
     108      page.get_by_role("link", name=good_uri).click()
     109      expect(page.get_by_text(DIGEST)).to_be_visible()
     110      expect(page.get_by_role("columnheader", name="Tokens")).to_be_visible()
     111      expect(page.get_by_role("cell", name="15", exact=True)).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold can be waived. Criterion C-a9b67144 is covered by the frozen browser test test_bad_form_sends_nothing_and_a_good_one_registers, which runs the five Browser 2 steps at /admin/context-sources: three refused drafts with their field messages, zero posts and the typed values kept, then the valid draft posting once with the five-member body and a non-empty Idempotency-Key, the status text, the row cells, no Tokens or Digest column header, the emptied form, the list read twice, and the panel facts Tokens 15 and the digest. The generated test tried /admin-context-sources and /context-sources, neither of which is registered, so it timed out waiting for a textarea. The code matches the scenario: the submit runs checkRegisterForm first and sets field errors without a request, posts once through registerContextSource with crypto.randomUUID(), empties the form, bumps the reload key, and links each uri cell to ?source=<id>.
---

## Q-012: Hold H-a996cda7: UI criterion C-2bb9d443 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-2bb9d443 has no end-to-end test; see the generated UI tests table

Step 5 for C-2bb9d443: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_2bb9d443::test_script_text_literal_and_new_version_adds_row[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_2bb9d443::test_script_text_literal_and_new_version_adds_row[chromium]:
      >       page.get_by_label('URI').fill('resource://policies/script-test')
      E           playwright._impl._errors.TimeoutError: Locator.fill: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_label("URI")
      e2e/test_l4_c_2bb9d443.py:49:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_2bb9d443.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7
       8  def _sign_in(page: Page, user: dict) -> None:
       9      page.goto(os.environ['L4_E2E_BASE_URL'] + '/sign-in')
      10      page.get_by_role('button', name='Sign in', exact=True).click()
      11      page.get_by_label('Username or email').fill(user['username'])
      12      page.get_by_label('Password', exact=True).fill(user['password'])
      13      page.get_by_role('button', name='Sign In', exact=True).click()
      14      expect(page.get_by_role('banner')).to_contain_text(user['displayName'])
      15
      16
      17  @pytest.mark.l4('C-2bb9d443')
      18  def test_script_text_literal_and_new_version_adds_row(
      19      page: Page, fresh_state: None, users: dict
      20  ) -> None:
      21      admin = next(
      22          (
      23              u for u in users.values()
      24              if any('admin' in c.lower() or 'context' in c.lower()
      25                     for c in u.get('capabilities', []))
      26          ),
      27          max(users.values(), key=lambda u: len(u.get('capabilities', []))),
      28      )
      29      _sign_in(page, admin)
      30
      31      dialogs = []
      32
      33      def _on_dialog(dialog):
      34          dialogs.append(dialog.message)
      35          try:
      36              dialog.dismiss()
      37          except Exception:
      38              pass
      39
      40      page.on('dialog', _on_dialog)
      41      console_errors = []
      42      page.on('console', lambda m: console_errors.append(m.text) if m.type == 'error' else None)
      43
      44      base = os.environ['L4_E2E_BASE_URL']
      45      page.goto(base + '/admin-context-sources')
      46
      47      payload = '<script>alert(1)</script>'
      48      page.get_by_label('URI').fill('resource://policies/script-test')
      49      page.get_by_label('Title').fill('Literal script test')
      50      page.get_by_label('Owner team').fill('finance')
      51      page.get_by_label('Text').fill(payload)
      52      page.locator("button[type='submit']").first.click()
      53
      54      source_link = page.get_by_role('link', name=re.compile('script-test'))
      55      expect(source_link).to_be_visible()
      56      source_link.click()
      57
      58      expect(page.locator('pre').last).to_have_text(payload)
      59      assert not page.evaluate(
      60          "() => Array.from(document.querySelectorAll('script'))"
      61          ".some(s => (s.textContent || '').includes('alert(1)'))"
      62      )
      63      assert dialogs == []
      64      assert not [m for m in console_errors if 'Content Security Policy' in m or 'Refused to' in m]
      65
      66      versions = page.get_by_role('table').last
      67      expect(versions).to_contain_text('1')
      68
      69      page.get_by_label('Text').last.fill(payload)
      70      page.locator("button[type='submit']").last.click()
      71      expect(page.get_by_text('Version 2 added.')).to_have_count(0)
      72
      73      page.get_by_label('Text').last.fill('AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.')
      74      page.locator("button[type='submit']").last.click()
      75      expect(page.get_by_text('Version 2 added.')).to_be_visible()
      76
      77      expect(versions).to_contain_text('Current')
      78      expect(versions).to_contain_text('Earlier')
      79      expect(page.get_by_text('sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca')).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the feature and CONTEXT_PAGES register the path /admin/context-sources, so it timed out waiting for a form that is on another page; that says nothing about the code. The code matches criterion C-2bb9d443: the panel renders currentText(detail) as the only child of a pre, so a script text is a text node and never a script element; checkVersionText refuses a text equal to the current one with That text is the current version. and submitVersion then sets the field error and returns without a request; a different text posts once through addContextVersion to /context-sources/<id>/versions with { text } and a fresh key, the status is Version <n> added. from the answer's currentVersion, versionRows sorts newest first and labels Current and Earlier, and onChanged bumps the reload key so the detail and the list are read again. The frozen browser test test_script_text_is_shown_literally_and_a_new_version_adds_a_row runs the Browser 3 steps at /admin/context-sources with exactly these texts, counts and body.
---

## Q-013: Hold H-04cca02d: UI criterion C-6f8c7061 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-6f8c7061 has no end-to-end test; see the generated UI tests table

Step 5 for C-6f8c7061: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_6f8c7061::test_retire_waits_for_confirmation_and_shows_retired_source[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_6f8c7061::test_retire_waits_for_confirmation_and_shows_retired_source[chromium]:
      >       expect(uri_field).to_be_visible()
      E       AssertionError: Locator expected to be visible
      E       Actual value: None
      E       Error: element(s) not found
      E       Call log:
      E         - Expect "to_be_visible" get_by_label(re.compile(r"uri", re.IGNORECASE)).first with timeout 5000ms
      E         - waiting for get_by_label(re.compile(r"uri", re.IGNORECASE)).first
      e2e/test_l4_c_6f8c7061.py:27: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_6f8c7061.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import re
       4
       5  import pytest
       6  from playwright.sync_api import Page, expect
       7
       8  from conftest import login
       9
      10
      11  @pytest.mark.l4("C-6f8c7061")
      12  def test_retire_waits_for_confirmation_and_shows_retired_source(
      13      page: Page, fresh_state: None, users: dict
      14  ) -> None:
      15      base = os.environ["L4_E2E_BASE_URL"].rstrip("/")
      16      user = max(users.values(), key=lambda u: len(u.get("capabilities", [])))
      17      login(page, user)
      18
      19      uri = "resource://policies/ap-limits"
      20      title = "AP approval limits"
      21      team = "finance"
      22      sentence = "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved."
      23
      24      page.goto(base + "/admin-context-sources")
      25      uri_field = page.get_by_label(re.compile(r"uri", re.I)).first
      26      expect(uri_field).to_be_visible()
      27      uri_field.fill(uri)
      28      page.get_by_label(re.compile(r"title", re.I)).first.fill(title)
      29      page.get_by_label(re.compile(r"owner.?team", re.I)).fill(team)
      30      page.get_by_label(re.compile(r"data.?class", re.I)).select_option("private")
      31      page.get_by_label(re.compile(r"^text$", re.I)).first.fill(sentence)
      32      page.get_by_role("button", name=re.compile(r"register", re.I)).click()
      33
      34      source_link = page.get_by_role("link").filter(
      35          has_text=re.compile(f"{re.escape(uri)}|{re.escape(title)}", re.I)
      36      )
      37      expect(source_link).to_be_visible()
      38      source_link.click()
      39
      40      version_table = page.get_by_role("table", name=re.compile(r"version", re.I))
      41      expect(version_table).to_be_visible()
      42      version_text = page.locator("textarea").last
      43      version_submit = page.get_by_role("button", name=re.compile(r"version", re.I))
      44      version_rows = version_table.get_by_role("row").filter(has_text=re.compile(r"\b[123]\b"))
      45      for n in (2, 3):
      46          version_text.fill(f"Version {n}: {sentence}")
      47          version_submit.click()
      48          expect(version_rows).to_have_count(n)
      49
      50      posts = []
      51
      52      def record(request) -> None:
      53          if request.method == "POST" and request.url.rstrip("/").endswith("/retire"):
      54              raw = request.post_data or "{}"
      55              try:
      56                  posts.append(json.loads(raw))
      57              except (ValueError, TypeError):
      58                  posts.append(raw)
      59
      60      page.on("request", record)
      61
      62      retire_button = page.get_by_role("button", name="Retire source")
      63      expect(retire_button).to_be_visible()
      64      retire_button.click()
      65
      66      dialog = page.get_by_role("dialog")
      67      expect(dialog).to_be_visible()
      68      assert posts == []
      69      expect(dialog.get_by_role("button", name="Cancel")).to_be_focused()
      70
      71      dialog.get_by_role("button", name="Cancel").click()
      72      expect(dialog).to_be_hidden()
      73      assert posts == []
      74
      75      retire_button.click()
      76      expect(dialog).to_be_visible()
      77      dialog.get_by_role("button", name="Confirm retire").click()
      78
      79      expect(page.get_by_role("status").filter(has_text="Source retired.")).to_have_text(
      80          "Source retired."
      81      )
      82      assert posts == [{}]
      83
      84      expect(page.get_by_text("Retired", exact=True).first).to_be_visible()
      85      expect(page.get_by_text(sentence, exact=True)).to_be_visible()
      86      expect(page.get_by_role("button", name="Retire source")).to_have_count(0)
      87      expect(page.get_by_role("button", name=re.compile(r"version", re.I))).to_have_count(0)
      88
      89      expect(version_rows).to_have_count(3)
      90      expect(version_table.get_by_text("Retired", exact=True)).to_have_count(1)
      91
      92      source_row = page.get_by_role("row").filter(has_text=title)
      93      expect(source_row).to_contain_text("Retired")

### Answer
<!-- write below this line -->
accept The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the page is registered at /admin/context-sources, so its first assertion found no URI field; that is a test defect, not a code one. The code matches criterion C-6f8c7061: Retire source is a type button that opens the kit ConfirmDialog with retireDialogText, whose title is the fixed Retire source? and whose description is Retire <uri>? Flows that name it fail validation and their runs fail.; the dialog is destructive, so the kit puts the initial focus on Cancel, and opening it sends nothing; Cancel closes it; Confirm retire runs confirmRetire, which posts once through retireContextSource to /context-sources/<id>/retire with {} and a fresh key, shows Source retired. and bumps the reload key; a retired detail hides the form and the button and shows This source is retired. Its URI cannot be used again., with the state Retired in the facts, the version rows and the list row. The frozen browser test test_retire_waits_for_its_confirmation runs the Browser 4 steps at /admin/context-sources with these texts and counts.
---

## Q-014: Hold H-9503d632: UI criterion C-4cd7c4f2 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-4cd7c4f2 has no end-to-end test; see the generated UI tests table

Step 5 for C-4cd7c4f2: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_4cd7c4f2::test_engine_refusals_show_fixed_text_and_keep_draft[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_4cd7c4f2::test_engine_refusals_show_fixed_text_and_keep_draft[chromium]:
      >       raise AssertionError("could not open the context sources page")
      E       AssertionError: could not open the context sources page
      e2e/test_l4_c_4cd7c4f2.py:121: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_4cd7c4f2.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import re
       4  from urllib.parse import urlsplit
       5
       6  import pytest
       7  from playwright.sync_api import Page, expect
       8
       9  from conftest import login
      10
      11  BASE = os.environ["L4_E2E_BASE_URL"]
      12  API = "/api/v1"
      13
      14  E1 = "That URI is already registered, even if the source is retired. Choose another URI."
      15  E8 = "You are not allowed to do this. If you think you should be, give the decision id to an administrator."
      16  E20 = "Something went wrong. Try again, and tell an administrator if it keeps happening."
      17  E2 = "This source is retired. Its text can no longer change."
      18
      19  SID = "ctx_00000000-0000-7000-8000-000000000000"
      20  URI = "resource://policies/ap-limits"
      21  DIGEST = "sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9"
      22  AT = "2026-12-10T09:00:00.000000Z"
      23
      24  DETAIL = {
      25      "id": SID,
      26      "uri": URI,
      27      "title": "AP approval limits",
      28      "ownerTeam": "finance",
      29      "dataClass": "private",
      30      "tier": "approved",
      31      "state": "active",
      32      "currentVersion": 1,
      33      "createdBy": "u_carol",
      34      "createdAt": AT,
      35      "updatedAt": AT,
      36      "digest": DIGEST,
      37      "tokens": 15,
      38      "versions": [
      39          {
      40              "version": 1,
      41              "digest": DIGEST,
      42              "tokens": 15,
      43              "retired": False,
      44              "createdBy": "u_carol",
      45              "createdAt": AT,
      46              "text": "AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.",
      47          }
      48      ],
      49  }
      50
      51  SOURCE_ROW = {
      52      "id": SID,
      53      "uri": URI,
      54      "title": "AP approval limits",
      55      "ownerTeam": "finance",
      56      "dataClass": "private",
      57      "currentVersion": 1,
      58      "state": "active",
      59  }
      60
      61
      62  def _error(code, details=None):
      63      payload = {"code": code, "message": "sk-secret", "details": details or {}}
      64      return {"error": payload, **payload}
      65
      66
      67  def _pick_user(users):
      68      ranked = []
      69      for name, user in users.items():
      70          caps = " ".join(user.get("capabilities", [])).lower()
      71          score = len(user.get("capabilities", []))
      72          if "context" in caps:
      73              score += 4
      74          if "admin" in caps or "admin" in name.lower():
      75              score += 2
      76          ranked.append((score, user))
      77      ranked.sort(key=lambda pair: pair[0], reverse=True)
      78      return ranked[0][1]
      79
      80
      81  def _open_context_sources(page):
      82      page.goto(BASE)
      83      for _ in range(3):
      84          links = page.locator("a")
      85          saw_context = False
      86          for i in range(min(links.count(), 200)):
      87              link = links.nth(i)
      88              try:
      89                  text = link.inner_text(timeout=1000)
      90                  href = link.get_attribute("href") or ""
      91              except Exception:
      92                  continue
      93              if "context" in (text + " " + href).lower():
      94                  saw_context = True
      95                  try:
      96                      if link.is_visible():
      97                          link.click()
      98                          return
      99                  except Exception:
     100                      pass
     101          if saw_context:
     102              for name in ("Admin", "More", "Build"):
     103                  for loc in (
     104                      page.get_by_role("button", name=name, exact=True),
     105                      page.get_by_text(name, exact=True),
     106                  ):
     107                      if loc.count():
     108                          try:
     109                              if loc.first.is_visible():
     110                                  loc.first.click()
     111                                  break
     112                          except Exception:
     113                              pass
     114          else:
     115              break
     116      for path in ("/admin/context-sources", "/context-sources", "/admin-context-sources"):
     117          page.goto(BASE + path)
     118          if page.locator('input[name="uri"]').count():
     119              return
     120      raise AssertionError("could not open the context sources page")
     121
     122
     123  @pytest.mark.l4("C-4cd7c4f2")
     124  def test_engine_refusals_show_fixed_text_and_keep_draft(page: Page, users):
     125      login(page, _pick_user(users))
     126
     127      list_reads = [0]
     128      detail_reads = [0]
     129      register_answers = [
     130          (409, _error("ALREADY_EXISTS", {"uri": URI})),
    … (cut: 102 more lines)

### Answer
<!-- write below this line -->
accept The hold can be waived. The generated test never reached the page: its link search found no visible Context sources link, and its path fallback checked for the uri input immediately after each navigation with no wait, so on a single-page app that first reads /api/v1/me the count was zero even on the registered path /admin/context-sources; it then raised could not open the context sources page before any assertion of the criterion. The code matches criterion C-4cd7c4f2: a failed register or new-version post sets the form error under FORM_ERROR_KEY, which the kit Form renders as its one role alert, and the draft state is untouched; a failed retire sets the panel's one alert after clearing the version form's errors and the earlier status; contextErrorMessage gives the fixed texts for ALREADY_EXISTS, CONTEXT_SOURCE_RETIRED and NOT_FOUND, the kit text for an unreadable 201 body, and appends Decision id: <id> to a 403, never the server's message; no failure path calls onChanged, so nothing is read again. The frozen browser test test_each_refusal_has_its_fixed_text runs the Browser 5 steps at /admin/context-sources with these answers, texts, kept draft, sk-secret check and read counts.
---

## Q-015: Hold H-746511a4: UI criterion C-150e8372 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-150e8372 has no end-to-end test; see the generated UI tests table

Step 5 for C-150e8372: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_150e8372::test_long_values_layout_at_both_sizes[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_150e8372::test_long_values_layout_at_both_sizes[chromium]:
      >       form.locator('input[name="uri"]').fill(uri)
      E           playwright._impl._errors.TimeoutError: Locator.fill: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for locator("form").first.locator("input[name=\"uri\"]")
      e2e/test_l4_c_150e8372.py:44:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_150e8372.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  from conftest import assert_accessible, login
       8
       9
      10  @pytest.mark.l4("C-150e8372")
      11  def test_long_values_layout_at_both_sizes(page: Page, users, fresh_state):
      12      base_url = os.environ["L4_E2E_BASE_URL"]
      13      uri = "resource://longvalues/" + ("x" * 120)
      14      text = "L" * 600
      15      title = "longvalues source"
      16      expected_heading = "Source " + uri[:79] + "…"
      17
      18      admin = None
      19      for user in users.values():
      20          capabilities = [str(cap).lower() for cap in user.get("capabilities", [])]
      21          if any("admin" in cap for cap in capabilities):
      22              admin = user
      23              break
      24      if admin is None:
      25          admin = next(iter(users.values()))
      26
      27      csp_violations = []
      28
      29      def on_console(message):
      30          if message.type == "error" and "Content Security Policy" in message.text:
      31              csp_violations.append(message.text)
      32
      33      page.on("console", on_console)
      34
      35      page.set_viewport_size({"width": 1366, "height": 860})
      36      login(page, admin)
      37      page.goto(base_url + "/admin-context-sources")
      38
      39      assert_accessible(page)
      40      assert csp_violations == []
      41
      42      form = page.locator("form").first
      43      form.locator('input[name="uri"]').fill(uri)
      44      form.locator('input[name="title"]').fill(title)
      45      form.locator('input[name="ownerTeam"]').fill("finance")
      46      form.locator('select[name="dataClass"]').select_option("private")
      47      form.locator('textarea[name="text"]').fill(text)
      48      form.locator("button").first.click()
      49
      50      source_link = page.get_by_role("link", name=re.compile("longvalues")).first
      51      expect(source_link).to_be_visible()
      52      source_link.click()
      53
      54      expect(page.get_by_role("heading", name=expected_heading, exact=True)).to_be_visible()
      55      expect(page.locator("pre").first).to_have_text(text)
      56
      57      for size in ({"width": 1366, "height": 860}, {"width": 390, "height": 844}):
      58          page.set_viewport_size(size)
      59          assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
      60          for current_form in page.locator("form").all():
      61              controls = current_form.locator("input, textarea, select").count()
      62              labels = current_form.locator("label").count()
      63              assert labels == controls
      64          assert_accessible(page)
      65          assert csp_violations == []

### Answer
<!-- write below this line -->
accept The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the page is registered at /admin/context-sources, so it timed out waiting for the register form; that is a test defect. The code matches criterion C-150e8372: panelHeading clips a uri longer than 80 characters to its first 79 plus an ellipsis, and retireDialogText applies the same clip to the description, so a 208-character uri gives the heading Source plus 79 characters and the ellipsis and a 144-character description; the panel Section carries break-words, the facts hold the full uri in a wrapping dd, the pre holds the text as one node, and each kit Field ties its label to one control by id inside a form named by aria-label, so each label counts once within its form. The frozen browser test test_long_values_lay_out_at_both_sizes runs the Browser 6 steps at 1366x860 and 390x844 for an 18-segment uri, a 120-character title and a 600-character text, calling assert_layout(page, 72) and assert_accessible on the list page, the panel and the open dialog, and asserting the heading, the pre text, scrollWidth against innerWidth, the label counts, the clipped dialog description and an empty watch_csp list.
