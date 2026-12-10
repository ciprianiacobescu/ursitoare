# Questions — add-web-llm-models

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
| Q-001 | answered | 1.1, 2.1, 3.1, 4.1 | ambiguous | Scenarios "An admin adds an alias, and its row shows the provider's region read-only" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict |
| Q-002 | answered | 1.1, 2.1, 3.1, 4.1 | ambiguous | Scenarios "A region change is confirmed before it is sent and lists the flows it touches" and "A failed key submit leaves nothing behind" conflict |
| Q-003 | answered | none | verdict | Criterion C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-5d967ac2 (web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials): accept as |
| Q-005 | answered | none | verdict | Criterion C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches): accept as satisfie |
| Q-006 | answered | none | verdict | Criterion C-b3162759 (web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags): accept as satisfie |
| Q-007 | answered | none | verdict | Hold H-170a9bd0: UI criterion C-f2e88092 has no end-to-end test; see the generated UI tests table |
| Q-008 | answered | none | verdict | Hold H-88d22bc6: UI criterion C-2b2b3e6e has no end-to-end test; see the generated UI tests table |
| Q-009 | answered | none | verdict | Hold H-12d61944: UI criterion C-23b5ca6e has no end-to-end test; see the generated UI tests table |
| Q-010 | answered | none | verdict | Hold H-bf7d662a: UI criterion C-5d967ac2 has no end-to-end test; see the generated UI tests table |
| Q-011 | answered | none | verdict | Hold H-8c48bdab: UI criterion C-28a20897 has no end-to-end test; see the generated UI tests table |
| Q-012 | answered | none | verdict | Hold H-85163b0e: UI criterion C-b3162759 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: Scenarios "An admin adds an alias, and its row shows the provider's region read-only" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only), C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only (specs/web-llm/spec.md:38)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the alias post is `{"alias":"haiku-fast","providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-01","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}`, with no `region`; the form has no control named "Region"; the row shows region `us`; "Open profiles" is still present; layout and accessibility checks pass and two screenshots are written
- web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser (openspec/specs/web-llm/spec.md:53)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the register post is `{"id":"claude","kind":"anthropic","origin":"https://api.anthropic.com","region":"us"}`; the key post is `{"authScheme":"API_KEY_HEADER","headerName":"x-api-key","value":"sk-test-123"}` once, the input is empty and neither the page text nor any input holds the value; the row reads `A key is stored (version 1).`; "Open profiles" has the href `/admin/models/profiles`; layout and accessibility checks pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses only look identical: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 1 describe different journeys on the same Models page. The base spec's scenario (from add-web-llm-admin, U70) is § Browser 1 of the archived add-web-llm-admin plan: an empty tenant, the register post, the key post and "Open profiles"; it is already covered by U70's merged, frozen browser test and stays as it is. This unit's scenario is § Browser 1 of add-web-llm-models/test-plan-browser.md: a tenant that already has provider claude, the alias post with no region, the row showing region us, and "Open profiles" still present. The page implements both: the Providers section, the key form and the "Open profiles" link behave as in add-web-llm-admin (this unit's spec, requirement "An admin adds a model alias whose region comes from its provider"), and the new "Model aliases" section is added after them. To remove the textual collision, reword only this unit's WHEN in openspec/changes/add-web-llm-models/specs/web-llm/spec.md to name its own plan, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-models) § Browser 1 "an admin adds an alias" run at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec and no test file, and keep e2e/test_m9_llm_aliases.py as the new file of tasks.md 4.1.
---

## Q-002: Scenarios "A region change is confirmed before it is sent and lists the flows it touches" and "A failed key submit leaves nothing behind" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches), C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches (specs/web-llm/spec.md:52)
  WHEN the steps of test-plan-browser.md § Browser 3 run
  THEN `EU` shows a field error and sends 0 calls; `eu` then Cancel sends 0 calls; `eu` then "Apply region change" sends `{"region":"eu"}` once and shows "Region of claude changed from us to eu." with the items `rf-1-core: widens_residency` and `triage-reads: no flags`, and the alias row then shows region `eu`
- web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind (openspec/specs/web-llm/spec.md:67)
  WHEN the steps of test-plan-browser.md § Browser 3 run
  THEN a rotate answered 503 `vault_not_configured` leaves the input empty, shows "The key vault is not configured. Ask an operator." and no copy of `sk-rotate-9`; the retry shows "Key rotated." and "A key is stored (version 2)." and no copy of `sk-rotate-10`; the bodies are `{"value":"sk-rotate-9"}` and `{"value":"sk-rotate-10"}` once each
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses only look identical: each spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 3 describe different journeys on the same Models page. The base spec's scenario "A failed key submit leaves nothing behind" comes from add-web-llm-admin (U70), whose archived plan's § Browser 3 is "a key stays write-only": a rotate answered 503 vault_not_configured, the empty input, the retry and the two bodies. It is already covered by U70's merged browser test and stays as it is. This unit's scenario "A region change is confirmed before it is sent and lists the flows it touches" is § Browser 3 of add-web-llm-models/test-plan-browser.md, "a region change waits for its dialog": EU refused with a field error, eu then Cancel, eu then "Apply region change" sending {"region":"eu"} once, the status "Region of claude changed from us to eu.", the two "Affected flows" items and the alias row reading eu. The page implements both: this unit's spec says the Providers section, the key form and "Open profiles" behave as in add-web-llm-admin, and the provider panel gains the "Provider region" form and its dialog on top. To remove the textual collision, reword only this unit's WHEN in openspec/changes/add-web-llm-models/specs/web-llm/spec.md to name its own plan, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-models) § Browser 3 "a region change waits for its dialog" run. Leave the THEN unchanged, change nothing in the base spec and no existing test file, and keep e2e/test_m9_llm_aliases.py as the new browser file of tasks.md 4.1, as Q-001 already settled for Browser 1.

---

## Q-003: Criterion C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only)

### Context
Criterion C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only) is needs human after round 2.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
\- **THEN** the alias post is `{"alias":"haiku-fast","providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-01","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}`, with no `region`; the form has no control named "Region"; the row shows region `us`; "Open profiles" is still present; layout and accessibility checks pass and two screenshots are written

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_aliases::test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. ModelsPage renders the Model aliases section after the Providers section and before the Open profiles link. The section holds the table Model alias list with the empty title No model aliases and, with edit_profile, the form Add model alias whose fields are Alias name, a Provider select of the active providers with the first option Choose a provider, Model, Snapshot, both prices, Currency defaulting to USD and Retires on. The form has no Region control; the sentence Region of this alias comes from its provider is the Provider field's hint. modelBody builds the body from named members only, so the post is exactly the alias, providerId, model, snapshot and price of the scenario with no region. A success sets the one status Model alias added and calls onChanged, which re-reads providers and aliases; the row cell for region is the alias's own region from the list, so it reads us. The unit's browser test asserts each of these outcomes, including the body, the absent Region control, the row, Open profiles, and runs the layout and accessibility checks with two screenshots at both viewports.
---

## Q-004: Criterion C-5d967ac2 (web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials): accept as 

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-5d967ac2 (web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials)

### Context
Criterion C-5d967ac2 (web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials) is needs human after round 2.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 2 run with two mocked `/api/v1/me` answers
\- **THEN** with `read_registry`, `manage_credentials` and `edit_profile` the alias form, the panel's "Provider region" form and "Change region" show; with `read_registry` and `edit_profile` the alias form shows and the region form and button have count 0; `?alias=nope` shows the text

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-edit] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-full] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. modelsAccess maps edit_profile to editModels and manage_credentials to manageProviders; ModelsPage passes editModels as canEdit to the aliases section and manageProviders as canManage to the provider panel. The Add model alias form and the alias panel's forms render only when canEdit is true, and the Provider region form, its Change region button and the confirm dialog render only when canManage is true, so with read_registry and edit_profile alone the form and button have count 0. An alias query that names no alias in the list shows the paragraph No model alias has that name. The unit's browser test checks both capability sets and the unknown alias text.
---

## Q-005: Criterion C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches): accept as satisfie

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches)

### Context
Criterion C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches) is needs human after round 2.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 3 run
\- **THEN** `EU` shows a field error and sends 0 calls; `eu` then Cancel sends 0 calls; `eu` then "Apply region change" sends `{"region":"eu"}` once and shows "Region of claude changed from us to eu." with the items `rf-1-core: widens_residency` and `triage-reads: no flags`, and the alias row then shows region `eu`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_aliases::test_a_region_change_waits_for_its_dialog_and_lists_the_flows[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The Provider region form's submit first runs regionBody; a bad region such as EU sets the field error under New region and returns without opening the dialog or sending anything. A valid region opens the kit ConfirmDialog whose description is the regionNote sentence and whose confirm action is Apply region change; the dialog's Cancel button only closes it. Only the confirm action calls changeProviderRegion with a fresh idempotency key and the body from regionBody, which is exactly region eu. The result goes through regionResultText: the summary Region of claude changed from us to eu becomes the panel's one status and the per-flow lines, rf-1-core: widens_residency and triage-reads: no flags, fill the list Affected flows. onChanged then re-reads providers and aliases, so the alias row shows the new region. The unit's browser test asserts the zero-call cases, the single put with its body, the status, the two items and the eu cells.
---

## Q-006: Criterion C-b3162759 (web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags): accept as satisfie

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier
- **Criteria:** C-b3162759 (web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags)

### Context
Criterion C-b3162759 (web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags) is needs human after round 2.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 4 run at 1366x860 and 390x844
\- **THEN** "Add version", which starts with the head version's values, posts `{"providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-20","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}` to `/models/haiku-fast/versions` and shows "Version 6 added."; "Move head" with 6 puts `{"version":6}` and lists `rf-1-core: widens_residency, needs confirmation` and `triage-reads: no flags`; a 404 with reason `version` shows "That alias has no such version."; both viewports pass the layout and accessibility checks

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_aliases::test_an_alias_gets_a_version_and_moves_and_lists_each_flow[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The alias panel Model alias <name> holds the Add version form, whose state starts from versionDraft of the alias's list item (its provider, model, snapshot, both prices as text, currency, empty Retires on) and which has no Alias name or Region field; its submit builds modelBody with alias null, so the post to /models/<alias>/versions carries providerId, model, snapshot and price only. The returned version number gives the status Version N added. The Move alias form posts moveBody to /models/<alias>/current; a success shows moveText as the status and moveLines, which append needs confirmation to a flagged flow and read no flags for an empty list, in the list Affected flows. A refusal maps through llmErrorMessage, which gives That alias has no such version for a 404 with reason version, and the kit form renders it as the form's alert. The unit's browser test asserts the prefilled values, both bodies, the two statuses, the alert text, the two items and the layout and accessibility checks at both viewports.
---

## Q-007: Hold H-170a9bd0: UI criterion C-f2e88092 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-f2e88092 has no end-to-end test; see the generated UI tests table

Step 5 for C-f2e88092: uncollectable after 1 attempt(s); no test of the new file ran at the merge base (collection error or no test).
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: the last test step 5 wrote, e2e/test_l4_c_f2e88092.py (step 5 ended uncollectable; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  from conftest import login
       8
       9
      10  @pytest.mark.l4("C-f2e88092")
      11  def test_model_alias_rows(page: Page, users: dict, fresh_state: None) -> None:
      12      base_url = os.environ["L4_E2E_BASE_URL"]
      13
      14      editor = next(
      15          (user for user in users.values() if "editModels" in user.get("capabilities", [])),
      16          None,
      17      )
      18      if editor is None:
      19          pytest.skip("no seeded user has the editModels capability")
      20
      21      login(page, editor)
      22      page.goto(f"{base_url}/admin/models")
      23
      24      expect(page.locator("input[name='alias']").first).to_be_visible()
      25
      26      alias_links = page.get_by_role("link", href=re.compile(r"[?&]alias="))
      27      if alias_links.count() == 0:
      28          pytest.skip("no model aliases are seeded")
      29
      30      alias_links.first.click()
      31
      32      expect(page.locator("input[name='retireOn']").last).to_have_value("")
      33
      34      status = page.get_by_role("status")
      35      affected = page.get_by_role("list", name=re.compile("affected", re.I))
      36
      37      for bad in ["", "abc", "0", "-1", "1.5", "2147483648", "NaN", "1e-2"]:
      38          page.locator("input[name='version']").first.fill(bad)
      39          page.locator("input[name='version']").first.press("Enter")
      40          expect(status).to_have_count(0)
      41          expect(affected.locator("li")).to_have_count(0)
      42
      43      page.locator("input[name='version']").first.fill("2")
      44      page.locator("input[name='version']").first.press("Enter")
      45      expect(status.first).to_be_visible()
      46      assert affected.locator("li").count() >= 1

### Answer
<!-- write below this line -->
accept The hold may be waived. Criterion C-f2e88092 is not a browser criterion: its scenario is that rows A1 to A7 of the unit's test-plan.md run, and that plan states its rows are Node tests with no DOM. The functions it covers, parseModelAlias, modelBody, moveBody, parseMoveResult, moveText, moveLines, aliasRows and versionDraft, are pure helpers in web/src/llm/models.ts with no page of their own. The unit's Node test file for models holds one test per row, each named with this criterion's id, and the judge already passed the criterion with a discriminating test. The browser behaviour that builds on these helpers is covered by the four browser criteria and their own tests. An end-to-end test adds nothing here, and the generated one could not even be collected because of a harness import error.
---

## Q-008: Hold H-88d22bc6: UI criterion C-2b2b3e6e has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-2b2b3e6e has no end-to-end test; see the generated UI tests table

Step 5 for C-2b2b3e6e: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_2b2b3e6e::test_aliases_table_columns_and_empty_title[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_2b2b3e6e::test_aliases_table_columns_and_empty_title[chromium]:
      >       expect(table).to_be_visible()
      E       AssertionError: Locator expected to be visible
      E       Actual value: None
      E       Error: element(s) not found
      E       Call log:
      E         - Expect "to_be_visible" get_by_role("table", name="Model alias list") with timeout 5000ms
      E         - waiting for get_by_role("table", name="Model alias list")
      e2e/test_l4_c_2b2b3e6e.py:17: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_2b2b3e6e.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2
       3  import pytest
       4  from playwright.sync_api import Page, expect
       5
       6  from conftest import login
       7
       8
       9  @pytest.mark.l4("C-2b2b3e6e")
      10  def test_aliases_table_columns_and_empty_title(page: Page, fresh_state, users) -> None:
      11      base = os.environ["L4_E2E_BASE_URL"]
      12      page.goto(f"{base}/admin/models")
      13      if page.get_by_role("button", name="Sign in", exact=True).is_visible():
      14          login(page, next(iter(users.values())))
      15      table = page.get_by_role("table", name="Model alias list")
      16      expect(table).to_be_visible()
      17      expect(table.get_by_role("columnheader")).to_have_count(8)
      18      expect(page.get_by_text("No model aliases")).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold may be waived. Criterion C-2b2b3e6e is not a browser criterion: its scenario is that alias-pages.test.ts and alias-sources.test.ts read aliasFromSearch, LLM_TABLES, LLM_NAMES and the sources, rows N1 to N4 of the unit's Node test plan. Both files exist, each test is named with this criterion's id, and together they assert the aliases table with its caption, eight columns and empty title, the 26 names, the three aliasFromSearch cases and the source scanners. The generated browser test failed for a reason of its own: it asked for a table role named Model alias list while the list was empty, but the kit's DataTable renders the EmptyState inside a group named by the caption and renders the table element only when there are rows, so a table with eight column headers and the empty title can never be visible at the same time. The unit's own browser test reads the empty title through that group. The code satisfies the criterion and the generated test cannot pass against the kit as designed.
---

## Q-009: Hold H-12d61944: UI criterion C-23b5ca6e has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-23b5ca6e has no end-to-end test; see the generated UI tests table

Step 5 for C-23b5ca6e: uncollectable after 1 attempt(s); no test of the new file ran at the merge base (collection error or no test).
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: the last test step 5 wrote, e2e/test_l4_c_23b5ca6e.py (step 5 ended uncollectable; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import re
       4  from pathlib import Path
       5  from urllib.parse import urlsplit
       6
       7  import pytest
       8  from playwright.sync_api import APIRequestRoute, Page, expect
       9
      10  try:
      11      from conftest import assert_accessible
      12  except ImportError:  # pragma: no cover - depends on e2e suite layout
      13      from e2e.conftest import assert_accessible
      14
      15  ALIAS_BODY = {
      16      "alias": "haiku-fast",
      17      "providerId": "claude",
      18      "model": "claude-haiku",
      19      "snapshot": "claude-haiku-2026-12-01",
      20      "price": {
      21          "inputMicrosPerMtok": 1000000,
      22          "outputMicrosPerMtok": 5000000,
      23          "currency": "USD",
      24      },
      25  }
      26
      27  _PROVIDERS = [
      28      {"id": "claude", "state": "active", "region": "us"},
      29  ]
      30
      31
      32  def _route_handler(
      33      route: APIRequestRoute,
      34      captured: list,
      35      aliases: list,
      36      origin,
      37  ) -> None:
      38      request = route.request
      39      parts = urlsplit(request.url)
      40      if parts.hostname != origin.hostname or parts.port != origin.port:
      41          route.abort()
      42          return
      43      if not parts.path.startswith("/api/v1/"):
      44          route.continue_()
      45          return
      46      if request.method == "OPTIONS":
      47          route.fulfill(status=204)
      48          return
      49      if parts.path == "/api/v1/me":
      50          route.fulfill(status=200, json={"capabilities": ["editModels"]})
      51          return
      52      if "providers" in parts.path:
      53          route.fulfill(status=200, json=_PROVIDERS)
      54          return
      55      if "alias" in parts.path or "models" in parts.path:
      56          if request.method == "POST":
      57              body = json.loads(request.post_body or b"{}")
      58              captured.append(body)
      59              aliases.append(dict(body))
      60              route.fulfill(status=201, json=body)
      61              return
      62          route.fulfill(status=200, json=aliases)
      63          return
      64      route.fulfill(status=200, json={})
      65
      66
      67  @pytest.mark.l4("C-23b5ca6e")
      68  @pytest.mark.parametrize(
      69      "width,height",
      70      [(1366, 860), (390, 844)],
      71      ids=["1366x860", "390x844"],
      72  )
      73  def test_admin_adds_model_alias_region_read_only(
      74      page: Page,
      75      width: int,
      76      height: int,
      77  ) -> None:
      78      base_url = os.environ["L4_E2E_BASE_URL"]
      79      origin = urlsplit(base_url)
      80
      81      captured: list = []
      82      aliases: list = []
      83
      84      page.route("**/*", lambda route: _route_handler(route, captured, aliases, origin))
      85
      86      page.set_viewport_size({"width": width, "height": height})
      87      page.goto(base_url.rstrip("/") + "/admin/models")
      88
      89      expect(page.get_by_role("link", name="Open profiles")).to_be_visible()
      90      expect(page.get_by_label("Region")).to_have_count(0)
      91      expect(page.locator('[name="region"]')).to_have_count(0)
      92
      93      page.get_by_label("Alias").fill("haiku-fast")
      94      page.get_by_label("Provider").select_option("claude")
      95      page.get_by_label("Model").fill("claude-haiku")
      96      page.get_by_label("Snapshot").fill("claude-haiku-2026-12-01")
      97      page.get_by_label("Input price").fill("1000000")
      98      page.get_by_label("Output price").fill("5000000")
      99      page.get_by_label("Currency").fill("USD")
     100      page.get_by_role("button", name=re.compile("add alias", re.I)).click()
     101
     102      expect(page.get_by_role("link", name="haiku-fast")).to_be_visible()
     103      row = page.get_by_role("row").filter(has_text=re.compile(r"haiku-fast"))
     104      expect(row.get_by_text("us", exact=True)).to_be_visible()
     105
     106      assert len(captured) == 1
     107      assert captured[0] == ALIAS_BODY
     108      assert "region" not in captured[0]
     109
     110      assert not page.evaluate(
     111          "() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"
     112      )
     113
     114      assert_accessible(page)
     115
     116      screenshots = Path(__file__).resolve().parent / "screenshots"
     117      screenshots.mkdir(exist_ok=True)
     118      page.snapshot = None
     119      page.screenshot(
     120          path=screenshots / f"{Path(__file__).stem}-{width}x{height}.png",
     121          full_page=True,
     122      )

### Answer
<!-- write below this line -->
accept The hold may be waived. The generated test never ran: it imports APIRequestRoute from playwright.sync_api, a name that does not exist there, so the import error is the test's own and says nothing about the code. The unit's own browser file e2e/test_m9_llm_aliases.py holds a test tagged with C-23b5ca6e that runs every step of Browser 1 with mocked answers: the empty table, the form's fields and the Provider select with its two options, the Open profiles link, the alias post whose body is exactly the alias, providerId, model, snapshot and price with no region, the absent Region control, the hint sentence, the status Model alias added, the row cells including region us, and the layout and accessibility checks with a screenshot at both viewports. The e2e gate runs pytest on the whole e2e folder, so this file is the end-to-end test of the criterion. The code matches: modelBody builds the body from named members only, the success sets the one status and calls onChanged, and ModelsPage renders the aliases section after the providers and before Open profiles.
---

## Q-010: Hold H-bf7d662a: UI criterion C-5d967ac2 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-5d967ac2 has no end-to-end test; see the generated UI tests table

Step 5 for C-5d967ac2: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_5d967ac2::test_alias_region_forms[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_5d967ac2::test_alias_region_forms[chromium]:
      >       expect(page.get_by_role("banner")).to_contain_text(display_name)
      E       AssertionError: Locator expected to contain text 'Alice Example'
      E       Actual value: UrsitoareHome
      E       Call log:
      E         - Expect "to_contain_text" get_by_role("banner") with timeout 5000ms
      E         - waiting for get_by_role("banner")
      E           - locator resolved to <header class="flex min-h-(--ui-banner-height) flex-nowrap items-center gap-3 border-b border-divider bg-bg px-4 lg:col-span-2">…</header>
      e2e/test_l4_c_5d967ac2.py:42: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_5d967ac2.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  from urllib.parse import parse_qs, urlsplit
       4
       5  import pytest
       6  from playwright.sync_api import Page, expect
       7
       8  BASE_URL = os.environ["L4_E2E_BASE_URL"]
       9  SIGN_IN_URL = BASE_URL + "/sign-in"
      10  MODELS_URL = BASE_URL + "/admin/models"
      11  ME_URL = BASE_URL + "/api/v1/me"
      12  PHASE_ONE = ["read_registry", "manage_credentials", "edit_profile"]
      13  PHASE_TWO = ["read_registry", "edit_profile"]
      14
      15
      16  @pytest.mark.l4("C-5d967ac2")
      17  def test_alias_region_forms(page: Page, users: dict) -> None:
      18      username, user = next(iter(users.items()))
      19      display_name = user["displayName"]
      20
      21      state = {"caps": None}
      22
      23      def me_handler(route):
      24          payload = json.dumps(
      25              {
      26                  "id": "u_alice",
      27                  "username": username,
      28                  "displayName": display_name,
      29                  "capabilities": state["caps"],
      30              }
      31          ).encode("utf-8")
      32          route.fulfill(status=200, content_type="application/json", body=payload)
      33
      34      page.goto(SIGN_IN_URL)
      35      page.get_by_role("button", name="Sign in", exact=True).click()
      36      page.get_by_label("Username or email").fill(user["username"])
      37      page.get_by_label("Password", exact=True).fill(user["password"])
      38      page.route(ME_URL, me_handler)
      39      state["caps"] = PHASE_ONE
      40      page.get_by_role("button", name="Sign In", exact=True).click()
      41      expect(page.get_by_role("banner")).to_contain_text(display_name)
      42
      43      page.goto(MODELS_URL)
      44      provider_links = page.locator("a[href*='?provider=']")
      45      expect(provider_links.first).to_be_visible()
      46      provider_links.first.click()
      47
      48      expect(page.get_by_role("button", name="Add alias")).to_be_visible()
      49      expect(page.get_by_text("Provider region")).to_be_visible()
      50      expect(page.get_by_role("button", name="Change region", exact=True)).to_be_visible()
      51
      52      state["caps"] = PHASE_TWO
      53      page.reload()
      54
      55      expect(page.get_by_role("button", name="Add alias")).to_be_visible()
      56      expect(page.get_by_text("Provider region")).to_have_count(0)
      57      expect(page.get_by_role("button", name="Change region", exact=True)).to_have_count(0)
      58
      59      page.goto(f"{BASE_URL}/admin/models?alias=nope")
      60      expect(page.get_by_text("Alias not found")).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold may be waived. The generated test failed inside its own sign-in step: the banner never showed the display name, before any page of this unit was reached, so the failure is the test's login flow and not the code. Its later locators also contradict the unit's fixed names: it waits for a button Add alias where the form and its submit are named Add model alias, and for the text Alias not found where the page shows No model alias has that name. The unit's own browser file holds a test tagged with C-5d967ac2 parametrized over the two capability sets of the scenario: with read_registry, manage_credentials and edit_profile it sees the alias form, the Provider region form and the Change region button and then the unknown alias text; with read_registry and edit_profile it sees the alias form while the region form and button have count 0. The code matches: modelsAccess maps edit_profile to editModels and manage_credentials to manageProviders, the alias forms render only with canEdit, the region form and its dialog only with canManage, and an alias query that names no listed alias shows the fixed sentence.
---

## Q-011: Hold H-8c48bdab: UI criterion C-28a20897 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-28a20897 has no end-to-end test; see the generated UI tests table

Step 5 for C-28a20897: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_28a20897::test_provider_region_change[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_28a20897::test_provider_region_change[chromium]:
      >       page.get_by_role("link", name="claude", exact=True).first.click()
      E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
      E           Call log:
      E             - waiting for get_by_role("link", name="claude", exact=True).first
      e2e/test_l4_c_28a20897.py:28:
      e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError

Harness note: the last test step 5 wrote, e2e/test_l4_c_28a20897.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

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
      11  @pytest.mark.l4("C-28a20897")
      12  def test_provider_region_change(page: Page, fresh_state, users) -> None:
      13      base = os.environ["L4_E2E_BASE_URL"].rstrip("/")
      14      assert users, "the seed has no users"
      15
      16      user = None
      17      for name in ("admin", "root", "alice"):
      18          if name in users:
      19              user = users[name]
      20              break
      21      if user is None:
      22          user = max(users.values(), key=lambda u: len(u.get("capabilities") or []))
      23
      24      login(page, user)
      25      page.goto(f"{base}/admin/models")
      26
      27      page.get_by_role("link", name="claude", exact=True).first.click()
      28
      29      region_input = page.get_by_label(re.compile(r"region", re.I)).first
      30      expect(region_input).to_be_visible()
      31
      32      submit = page.get_by_role("button", name=re.compile(r"region", re.I)).first
      33      expect(submit).to_be_visible()
      34
      35      mutations = []
      36
      37      def record(request) -> None:
      38          if request.method == "GET":
      39              return
      40          if request.url.startswith(base) and "/api/" in request.url:
      41              mutations.append(request)
      42
      43      page.on("request", record)
      44
      45      region_input.fill("EU")
      46      submit.click()
      47      expect(page.get_by_role("dialog")).not_to_be_visible()
      48      expect(region_input).to_have_attribute("aria-invalid", "true")
      49      assert len(mutations) == 0, f"EU sent calls: {[(m.method, m.url) for m in mutations]}"
      50
      51      region_input.fill("eu")
      52      submit.click()
      53      dialog = page.get_by_role("dialog")
      54      expect(dialog).to_be_visible()
      55      assert len(mutations) == 0, "opening the dialog must send no calls"
      56      dialog.get_by_role("button", name="Cancel", exact=True).click()
      57      expect(dialog).not_to_be_visible()
      58      assert len(mutations) == 0, "Cancel must send no calls"
      59
      60      region_input.fill("eu")
      61      submit.click()
      62      expect(dialog).to_be_visible()
      63      dialog.get_by_role("button", name="Apply region change", exact=True).click()
      64
      65      expect(page.get_by_text("Region of claude changed from us to eu.")).to_be_visible()
      66      expect(page.get_by_text("rf-1-core: widens_residency")).to_be_visible()
      67      expect(page.get_by_text("triage-reads: no flags")).to_be_visible()
      68
      69      region_calls = [
      70          r
      71          for r in mutations
      72          if r.post_data and "region" in r.post_data and "eu" in r.post_data
      73      ]
      74      assert len(region_calls) == 1, f"expected one region call, got {len(region_calls)}"
      75      assert json.loads(region_calls[0].post_data) == {"region": "eu"}
      76
      77      expect(
      78          page.get_by_role("row").filter(has_text="claude").filter(has_text="eu").first
      79      ).to_be_visible()

### Answer
<!-- write below this line -->
accept The hold may be waived. The generated test ran against the stack with a real sign-in and waited for a link named claude on the Models page without registering or mocking any provider, so it timed out before the first step of the scenario; the unit's plan and spec say the answers are mocked and nobody signs in. The unit's own browser file holds a test tagged with C-28a20897 that runs every step of Browser 3: EU gives the field error, no dialog and 0 calls; eu opens the dialog with the description sentence, Cancel closes it with 0 calls; eu then Apply region change sends one PUT with body region eu and an Idempotency-Key, the panel's status reads Region of claude changed from us to eu, the list Affected flows holds rf-1-core: widens_residency and triage-reads: no flags, and the provider row and the alias row then read eu. The code matches: the submit runs regionBody first and sets a field error without opening the dialog, a valid region opens the ConfirmDialog with the regionNote description, only its action calls changeProviderRegion, the result goes through regionResultText into the one status and the list, and onChanged re-reads both lists.
---

## Q-012: Hold H-85163b0e: UI criterion C-b3162759 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 2, verifier

### Context
After round 2 the verifier cannot decide on its own: UI criterion C-b3162759 has no end-to-end test; see the generated UI tests table

Step 5 for C-b3162759: writer_failed after 2 attempt(s); no answer within 600s.
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_b3162759::test_alias_add_version_move_and_missing_version[chromium-1366-860]:
      >       raise AssertionError("no seeded user can edit models") (same for 2 tests)
      E       AssertionError: no seeded user can edit models (same for 2 tests)
      e2e/test_l4_c_b3162759.py:29: AssertionError (same for 2 tests)
    test_l4_c_b3162759::test_alias_add_version_move_and_missing_version[chromium-390-844]:

Harness note: the last test step 5 wrote, e2e/test_l4_c_b3162759.py (step 5 ended writer_failed; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import re
       4
       5  import pytest
       6  from playwright.sync_api import Page, expect
       7
       8  from conftest import assert_accessible, login
       9
      10  BASE_URL = os.environ["L4_E2E_BASE_URL"]
      11
      12  ADD_VERSION_BODY = {
      13      "providerId": "claude",
      14      "model": "claude-haiku",
      15      "snapshot": "claude-haiku-2026-12-20",
      16      "price": {
      17          "inputMicrosPerMtok": 1000000,
      18          "outputMicrosPerMtok": 5000000,
      19          "currency": "USD",
      20      },
      21  }
      22
      23
      24  def _editor_user(users: dict) -> dict:
      25      for user in users.values():
      26          if "editModels" in (user.get("capabilities") or []):
      27              return user
      28      raise AssertionError("no seeded user can edit models")
      29
      30
      31  def _assert_layout(page: Page) -> None:
      32      sizes = page.evaluate(
      33          "() => ({ sw: document.documentElement.scrollWidth,"
      34          " cw: document.documentElement.clientWidth })"
      35      )
      36      assert sizes["sw"] <= sizes["cw"] + 1, f"horizontal overflow: {sizes}"
      37
      38
      39  @pytest.mark.l4("C-b3162759")
      40  @pytest.mark.parametrize("width,height", [(1366, 860), (390, 844)])
      41  def test_alias_add_version_move_and_missing_version(
      42      page: Page, fresh_state, users, width, height
      43  ):
      44      page.set_viewport_size({"width": width, "height": height})
      45      login(page, _editor_user(users))
      46      page.goto(f"{BASE_URL}/admin/models")
      47      page.get_by_role("link", name="haiku-fast", exact=True).click()
      48      expect(page.get_by_role("heading", name=re.compile("Model alias haiku-fast"))).to_be_visible()
      49
      50      with page.expect_response(
      51          lambda r: r.request.method == "POST"
      52          and "/models/haiku-fast/versions" in r.url
      53      ) as added:
      54          page.get_by_role("button", name="Add version", exact=True).click()
      55      assert added.value.request.post_data_json == ADD_VERSION_BODY
      56      expect(page.get_by_text("Version 6 added.")).to_be_visible()
      57
      58      page.locator('input[name="version"]').fill("6")
      59      with page.expect_response(
      60          lambda r: r.request.method == "PUT"
      61          and r.request.post_data_json == {"version": 6}
      62      ) as moved:
      63          page.get_by_role("button", name="Move head", exact=True).click()
      64      assert moved.value.request.post_data_json == {"version": 6}
      65      expect(
      66          page.get_by_text("rf-1-core: widens_residency, needs confirmation")
      67      ).to_be_visible()
      68      expect(page.get_by_text("triage-reads: no flags")).to_be_visible()
      69
      70      def _version_404(route):
      71          request = route.request
      72          if request.method in ("PUT", "POST"):
      73              data = request.post_data_json
      74              if isinstance(data, dict) and data.get("version") == 99:
      75                  route.fulfill(
      76                      status=404,
      77                      content_type="application/json",
      78                      body=json.dumps(
      79                          {
      80                              "error": {
      81                                  "code": "not_found",
      82                                  "details": {"reason": "version"},
      83                              }
      84                          }
      85                      ),
      86                  )
      87                  return
      88          route.continue_()
      89
      90      page.route(f"{BASE_URL}/**", _version_404)
      91      page.locator('input[name="version"]').fill("99")
      92      page.get_by_role("button", name="Move head", exact=True).click()
      93      expect(page.get_by_text("That alias has no such version.")).to_be_visible()
      94
      95      _assert_layout(page)
      96      assert_accessible(page)

### Answer
<!-- write below this line -->
accept The hold may be waived. The generated test failed before reaching the page: it searched the seed users for a capability named editModels, which is the UI's internal access flag derived from the capability edit_profile and not a capability name, so it could find no user and stopped. The unit's own browser file holds a test tagged with C-b3162759 that runs every step of Browser 4 with mocked answers: the Add version form starts with the head version's values and has no Alias name or Region control, the version post to /models/haiku-fast/versions carries exactly providerId, model, snapshot and price, the status reads Version 6 added, a 404 with reason version shows That alias has no such version as the form's alert, the move puts version 6 and lists rf-1-core: widens_residency, needs confirmation and triage-reads: no flags, and the layout and accessibility checks run at both viewports. The code matches: the form state starts from versionDraft, the body is built with alias null, moveLines appends needs confirmation and reads no flags, and llmErrorMessage gives the fixed text for the version reason.
