# Questions — add-web-llm-profiles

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
| Q-001 | answered | 1.1, 2.1, 3.1, 4.1, 5.1, 6.1 | ambiguous | Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict |
| Q-002 | answered | 1.1, 2.1, 3.1, 4.1, 5.1, 6.1 | ambiguous | Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin adds an alias, and its row shows the provider's region read-only" conflict |
| Q-003 | answered | none | verdict | Criterion C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser): accept as |
| Q-004 | answered | none | verdict | Criterion C-8e23f0e0 (web-llm › An owner confirms with the head version shown, and a moved head is reported with the new state › A confirmation sends the shown head, a moved head is reported with the |
| Q-005 | answered | none | verdict | Criterion C-6b891688 (web-llm › The Profiles page follows the caller's capabilities › The Profiles page needs edit_profile and the confirm button needs edit_flow): accept as satisfied? |
| Q-006 | answered | none | verdict | Finding F-4ed16a7b: Profiles capability gating criterion not satisfied per verifier test |
| Q-007 | answered | none | verdict | Finding F-838abe42: Profiles page omits the not-allowed alert and still renders the heading without edit_profile |
| Q-008 | answered | none | verdict | Hold H-f34a512b: UI criterion C-9ee3f7b3 has no end-to-end test; see the generated UI tests table |
| Q-009 | answered | none | verdict | Hold H-357c56ed: UI criterion C-8e23f0e0 has no end-to-end test; see the generated UI tests table |
| Q-010 | answered | none | verdict | Hold H-6356c003: UI criterion C-6b891688 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1, 5.1, 6.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser), C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser (specs/web-llm/spec.md:45)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed name and a temperature of 3 send nothing; the profile post is `{"modelAlias": "haiku-fast"}`, the version post adds `"params": {"temperature": 0.2}` and the move put is `{"version": 1}`; the page says "Bound default@production to version 1 (first binding). It takes effect at once."; layout and accessibility pass and two screenshots are written
- web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser (openspec/specs/web-llm/spec.md:53)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the register post is `{"id":"claude","kind":"anthropic","origin":"https://api.anthropic.com","region":"us"}`; the key post is `{"authScheme":"API_KEY_HEADER","headerName":"x-api-key","value":"sk-test-123"}` once, the input is empty and neither the page text nor any input holds the value; the row reads `A key is stored (version 1).`; "Open profiles" has the href `/admin/models/profiles`; layout and accessibility checks pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses only look identical: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 1 describe journeys on different pages. The base spec's scenario (from add-web-llm-admin, U70) is § Browser 1 of the archived add-web-llm-admin plan: start on /admin/models, the register post, the key post and the link "Open profiles"; it is already covered by U70's merged, frozen browser test test_empty_tenant_registers_a_provider_and_stores_its_key in e2e/test_m9_llm_models.py, tagged C-71680526, and stays as it is. This unit's scenario is § Browser 1 of openspec/changes/add-web-llm-profiles/test-plan-browser.md: start on /admin/models/profiles with mocked models, flows and profiles, the refused Bad Name and temperature 3, the profile post {"modelAlias": "haiku-fast"}, the version post with params temperature 0.2, the move put {"version": 1} and the status "Bound default@production to version 1 (first binding). It takes effect at once.". The two pages are distinct routes, so one UI satisfies both: the Models page keeps the behaviour of add-web-llm-admin and the new Profiles page implements this unit's requirement. To remove the textual collision, reword only this unit's WHEN in openspec/changes/add-web-llm-profiles/specs/web-llm/spec.md line 46 to name its own plan and page, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-profiles) § Browser 1 "an admin of an empty tenant creates a profile and binds its first alias" run on /admin/models/profiles at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec openspec/specs/web-llm/spec.md and no existing test file, and keep e2e/test_m9_llm_profiles.py as the new browser file of this unit. The earlier unit add-web-llm-models met the same lint collision with the base spec and resolved it the same way.
---

## Q-002: Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin adds an alias, and its row shows the provider's region read-only" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1, 5.1, 6.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser), C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser (specs/web-llm/spec.md:45)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed name and a temperature of 3 send nothing; the profile post is `{"modelAlias": "haiku-fast"}`, the version post adds `"params": {"temperature": 0.2}` and the move put is `{"version": 1}`; the page says "Bound default@production to version 1 (first binding). It takes effect at once."; layout and accessibility pass and two screenshots are written
- web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only (openspec/specs/web-llm/spec.md:102)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the alias post is `{"alias":"haiku-fast","providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-01","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}`, with no `region`; the form has no control named "Region"; the row shows region `us`; "Open profiles" is still present; layout and accessibility checks pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses collide only in their text: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two § Browser 1 journeys run on different pages. The base spec's scenario "An admin adds an alias, and its row shows the provider's region read-only" comes from add-web-llm-models (U70d): its requirement starts "On /admin/models with edit_profile", its journey is the Models page alias add (the models post with no region, no Region control, the row with region us, the link "Open profiles" still present), and it is already covered by that unit's merged, frozen browser test test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region, tagged C-23b5ca6e, which goes to /admin/models. It stays as it is and no code of this unit may change it. This unit's scenario is § Browser 1 of openspec/changes/add-web-llm-profiles/test-plan-browser.md (C-9ee3f7b3): start on /admin/models/profiles with mocked models, flows and profiles, the refused Bad Name and temperature 3, the profile post {"modelAlias": "haiku-fast"}, the version post with params temperature 0.2, the move put {"version": 1} and the status "Bound default@production to version 1 (first binding). It takes effect at once.". The Models page and the Profiles page are distinct routes, so one UI satisfies both. To remove the textual collision, as Q-001 already directed for the add-web-llm-admin pair, reword only this unit's WHEN at openspec/changes/add-web-llm-profiles/specs/web-llm/spec.md line 46 to name its own plan and page, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-profiles) § Browser 1 "an admin of an empty tenant creates a profile and binds its first alias" run on /admin/models/profiles at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec openspec/specs/web-llm/spec.md and no existing test file, and keep e2e/test_m9_llm_profiles.py as the new browser file of this unit.

---

## Q-003: Criterion C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser): accept as

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser)

### Context
Criterion C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
\- **THEN** a malformed name and a temperature of 3 send nothing; the profile post is `{"modelAlias": "haiku-fast"}`, the version post adds `"params": {"temperature": 0.2}` and the move put is `{"version": 1}`; the page says "Bound default@production to version 1 (first binding). It takes effect at once."; layout and accessibility pass and two screenshots are written

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_profiles::test_an_admin_of_an_empty_tenant_creates_a_profile_and_binds_its_first_alias[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The browser test test_an_admin_of_an_empty_tenant_creates_a_profile_and_binds_its_first_alias in e2e/test_m9_llm_profiles.py follows § Browser 1 of the unit's test-plan-browser.md step by step: it mocks me, models, flows, profiles, the version post and the alias put, asserts that the malformed name and the temperature of 3 leave the version post at zero hits, asserts the profile post body {"modelAlias": "haiku-fast"}, the version post body with params temperature 0.2 and an Idempotency-Key header, the move put body {"version": 1}, the status text "Bound default@production to version 1 (first binding). It takes effect at once.", and ends with both(), which runs assert_layout and assert_accessible at 1366x860 and 390x844 and writes a non-empty screenshot at each size. The code gives those behaviours: newProfileCheck and versionBody run before any call in ProfilesPage, profileMoveText returns the first-binding sentence when from is null, and ProfilePanel shows it as the panel's status. The test was only ignored for lacking a red record, which a browser test cannot have under the project's rules (a red step runs only the Node gate).
---

## Q-004: Criterion C-8e23f0e0 (web-llm › An owner confirms with the head version shown, and a moved head is reported with the new state › A confirmation sends the shown head, a moved head is reported with the 

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-8e23f0e0 (web-llm › An owner confirms with the head version shown, and a moved head is reported with the new state › A confirmation sends the shown head, a moved head is reported with the new state and a refusal is shown)

### Context
Criterion C-8e23f0e0 (web-llm › An owner confirms with the head version shown, and a moved head is reported with the new state › A confirmation sends the shown head, a moved head is reported with the new state and a refusal is shown) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 2 run
\- **THEN** the move lists `rf-1-core: guards_consequential, needs confirmation` with one sentence and one link; cancelling sends nothing; the first confirmation posts `to` 2, is answered 409 `head_moved`, shows "The change moved after you reviewed it. The list now shows the new state; review it and confirm again." and the row reads `Version 3`; the second posts `to` 3, is answered 403 and shows the decision id; the third posts `to` 3 and the section says "Confirmed default@production for rf-1-core: it now uses version 3."

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test_m9_llm_profiles::test_a_confirmation_sends_the_shown_head_and_a_moved_head_is_reported[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The browser test test_a_confirmation_sends_the_shown_head_and_a_moved_head_is_reported in e2e/test_m9_llm_profiles.py runs § Browser 2 of the unit's test-plan-browser.md: after the move it asserts the Affected flows list shows "rf-1-core: guards_consequential, needs confirmation", that the confirmation sentence appears exactly once and the link "Review rf-1-core" has the expected href; cancelling the dialog leaves the confirmation post at zero hits; the first confirmation posts to 2 and, answered 409 IN_USE head_moved, shows exactly one alert with the moved-head text while the row reads Version 3 and the list has been read again; the second posts to 3, is answered 403 and the alert shows "Decision id: dec_1"; the third posts to 3 and the section's status reads "Confirmed default@production for rf-1-core: it now uses version 3.". The code gives those behaviours: confirmBody sends the headVersion the row showed, PendingSection reads the list again only on 409 head_moved and 422 nothing_pending, llmErrorMessage has the moved-head text and appends the decision id, and ProfilePanel renders confirmNotes with a Link to reviewHref.
---

## Q-005: Criterion C-6b891688 (web-llm › The Profiles page follows the caller's capabilities › The Profiles page needs edit_profile and the confirm button needs edit_flow): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-6b891688 (web-llm › The Profiles page follows the caller's capabilities › The Profiles page needs edit_profile and the confirm button needs edit_flow)

### Context
Criterion C-6b891688 (web-llm › The Profiles page follows the caller's capabilities › The Profiles page needs edit_profile and the confirm button needs edit_flow) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 3 run for its three variants
\- **THEN** the full caller sees the table, both forms and the confirm button; without `edit_flow` the row shows and the button does not; without `edit_profile` one alert reads "You are not allowed to do this." and the heading and form are absent

Why: uncovered: no adequate discriminating test traces it
Judge: fail
Tracing tests: none
Ignored tests: test_m9_llm_profiles::test_the_profiles_page_needs_edit_profile_and_the_confirm_button_needs_edit_flow[chromium-full] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_profiles::test_the_profiles_page_needs_edit_profile_and_the_confirm_button_needs_edit_flow[chromium-noedit] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_profiles::test_the_profiles_page_needs_edit_profile_and_the_confirm_button_needs_edit_flow[chromium-noprof] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The without-edit_profile variant is enforced by the application shell, not by ProfilesPage: the feature file registers admin-profiles with capability edit_profile, and FeaturePage in web/src/app/App.tsx renders the kit ErrorPanel with a 403 FORBIDDEN error instead of the feature element when the session lacks that capability. ErrorPanel is a section with role alert whose message is the kit's FORBIDDEN text starting "You are not allowed to do this.", so the heading and the New profile form, which live inside the unrendered ProfilesPage, are absent. The merged, frozen Models page test relies on exactly the same gate for its no-capability variant. Without edit_flow, profilesAccess sets confirm false and PendingSection returns null for the confirm cell, so the row shows and the button does not. The full caller sees the table, both forms (gated by canEdit) and the button. The three-variant browser test asserts each of these.
---

## Q-006: Finding F-4ed16a7b: Profiles capability gating criterion not satisfied per verifier test

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
The judge raised a major finding in round 1, and no deterministic check confirms it (criterion C-6b891688).

Title: Profiles capability gating criterion not satisfied per verifier test
Detail: The verifier-generated discriminating e2e test e2e/test_l4_c_6b891688.py fails at head for C-6b891688 (base fail, head fail). The criterion requires: without edit_profile, one alert "You are not allowed to do this." with no heading/form; without edit_flow, the pending row shows but no confirm button; full caller sees table, both forms, and confirm button. Although the implementer's own e2e tests pass, the verifier's failing test is gate-report evidence that the committed page does not reliably enforce the capability gating.

Answer `accept` to waive the finding, or `reject` and say why: a rejected finding is fixed by a fix unit, and your reason comes first in it.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against criterion C-6b891688 as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The finding is waived. Its conclusion that the page does not enforce the capability gating is contradicted by the code: the Profiles feature is registered with capability edit_profile, and FeaturePage in web/src/app/App.tsx renders the kit ErrorPanel (role alert, FORBIDDEN text "You are not allowed to do this. ...") instead of the feature element when the session lacks it, so the heading and form never mount. The confirm button is rendered only when profilesAccess gives confirm from edit_flow, and the forms only when editProfiles holds. This is the same shell gate the merged, frozen Models page test already relies on for its no-capability variant. The verifier's generated test is not in the tree and its failure output is not given; it also failed at base, and no deterministic check confirms the finding, while the unit's own three-variant browser test asserts each variant of the scenario.
---

## Q-007: Finding F-838abe42: Profiles page omits the not-allowed alert and still renders the heading without edit_profile

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
The judge raised a major finding in round 1, and no deterministic check confirms it (criterion C-6b891688).

Title: Profiles page omits the not-allowed alert and still renders the heading without edit_profile
Detail: Without edit_profile the criterion requires one alert reading 'You are not allowed to do this.' with the heading and form absent. Committed web/src/llm/ProfilesPage.tsx renders <PageHeader title={label('profilesHeading')}> unconditionally and only gates NewProfileForm behind `canEdit`; it never renders the not-allowed alert. The gate report's verifier-generated discriminating test e2e/test_l4_c_6b891688.py fails at head (base fail, head fail), confirming the without-edit_profile variant is not satisfied.

Answer `accept` to waive the finding, or `reject` and say why: a rejected finding is fixed by a fix unit, and your reason comes first in it.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against criterion C-6b891688 as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The finding is waived because its premise is wrong. ProfilesPage does not need to render the not-allowed alert or hide its own heading: the feature file registers admin-profiles with capability edit_profile, and FeaturePage in web/src/app/App.tsx returns the kit ErrorPanel with a 403 FORBIDDEN error instead of the feature element when the session lacks that capability. ErrorPanel is a section with role alert carrying the kit text "You are not allowed to do this. ...", and since ProfilesPage is never mounted, its PageHeader and New profile form are absent. The merged Models page uses the same mechanism: ModelsPage also renders its PageHeader unconditionally and the frozen test_m9_llm_models.py no-capability variant passes through the shell gate. The generated test is not in the tree, so its failure cannot be attributed to this premise.
---

## Q-008: Hold H-f34a512b: UI criterion C-9ee3f7b3 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-9ee3f7b3 has no end-to-end test; see the generated UI tests table

Step 5 for C-9ee3f7b3: not_testable after 1 attempt(s); The steps live in test-plan-browser.md § Browser 1, which isn't shown. The mocked API routes, response shapes and sign-in handling aren't visible either, so a reliable e2e test can't be written..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The hold can be waived: criterion C-9ee3f7b3 has an end-to-end test in the unit's own browser file. The test test_an_admin_of_an_empty_tenant_creates_a_profile_and_binds_its_first_alias in e2e/test_m9_llm_profiles.py is tagged with the criterion id and follows § Browser 1 of the unit's test-plan-browser.md step by step: it mocks me, models, flows, profiles, the version post and the alias put, asserts that the malformed name and the temperature of 3 leave the version post at zero hits, asserts the profile post body {"modelAlias": "haiku-fast"}, the version post body with params temperature 0.2 and a non-empty Idempotency-Key header, the move put body {"version": 1}, the status text "Bound default@production to version 1 (first binding). It takes effect at once.", and ends with both(), which runs the layout and accessibility checks at 1366x860 and 390x844 and writes a non-empty screenshot at each size. The code gives those behaviours: profileMoveText returns the first-binding sentence when from is null, ProfilePanel shows it as the panel's status, and ProfilesPage runs newProfileCheck and versionBody before any call. The verifier's generator could not see the plan and the mocks, which is a limit of the generator, not a gap in the unit.
---

## Q-009: Hold H-357c56ed: UI criterion C-8e23f0e0 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-8e23f0e0 has no end-to-end test; see the generated UI tests table

Step 5 for C-8e23f0e0: not_testable after 1 attempt(s); Depends on test-plan-browser.md § Browser 2, which is not provided: seed user, profile/alias to move and the fake stack's scripted 409/403 answers are unknown..
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept The hold can be waived: criterion C-8e23f0e0 has an end-to-end test in the unit's own browser file. The test test_a_confirmation_sends_the_shown_head_and_a_moved_head_is_reported in e2e/test_m9_llm_profiles.py is tagged with the criterion id and runs § Browser 2 of the unit's test-plan-browser.md with mocked answers and nobody signed in: the alias move lists "rf-1-core: guards_consequential, needs confirmation", the confirmation sentence appears exactly once and the link "Review rf-1-core" has the expected href; cancelling the dialog leaves the confirmation post at zero hits; the first confirmation posts to 2, is answered 409 IN_USE head_moved, shows one alert with the moved-head text while the row reads Version 3 and the list is read a second time; the second posts to 3, is answered 403 and the alert shows "Decision id: dec_1"; the third posts to 3 and the section's status reads "Confirmed default@production for rf-1-core: it now uses version 3.". The code gives those behaviours: confirmBody sends the headVersion the row showed, PendingSection reads the list again only on 409 head_moved and 422 nothing_pending, and llmErrorMessage holds the moved-head text. The seed user and scripted answers the generator missed are the mocks of the plan, which the test defines.
---

## Q-010: Hold H-6356c003: UI criterion C-6b891688 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-6b891688 has no end-to-end test; see the generated UI tests table

Step 5 for C-6b891688: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_6b891688::test_profiles_page_follows_capabilities[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_6b891688::test_profiles_page_follows_capabilities[chromium]:
      >               pytest.fail(f"no seed user for variant {key}")
      E               Failed: no seed user for variant full
      e2e/test_l4_c_6b891688.py:47: Failed

Harness note: the last test step 5 wrote, e2e/test_l4_c_6b891688.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import os
       2  import re
       3
       4  import pytest
       5  from playwright.sync_api import Page, expect
       6
       7  from conftest import is_me_response, login
       8
       9  BASE = os.environ["L4_E2E_BASE_URL"]
      10  PATH = "/admin/models/profiles"
      11  DENIED = "You are not allowed to do this."
      12
      13
      14  def _granted(browser, user):
      15      context = browser.new_context(base_url=BASE)
      16      try:
      17          page = context.new_page()
      18          seen = []
      19          page.on("response", lambda r: seen.append(r.json().get("capabilities", [])) if is_me_response(r) else None)
      20          plain = {k: v for k, v in user.items() if k != "capabilities"}
      21          try:
      22              login(page, plain)
      23          except Exception:
      24              return None
      25          return set(seen[-1]) if seen else None
      26      finally:
      27          context.close()
      28
      29
      30  @pytest.mark.l4("C-6b891688")
      31  def test_profiles_page_follows_capabilities(page: Page, users):
      32      browser = page.context.browser
      33      chosen = {}
      34      for user in users.values():
      35          caps = _granted(browser, user)
      36          if caps is None:
      37              continue
      38          if "edit_profile" in caps and "edit_flow" in caps:
      39              chosen.setdefault("full", user)
      40          elif "edit_profile" in caps:
      41              chosen.setdefault("noflow", user)
      42          else:
      43              chosen.setdefault("noprofile", user)
      44      for key in ("full", "noflow", "noprofile"):
      45          if key not in chosen:
      46              pytest.fail(f"no seed user for variant {key}")
      47
      48      confirm = page.get_by_role("button", name=re.compile(r"^Confirm for "))
      49      row = page.get_by_role("row").filter(has_text=re.compile(r"Model alias |Profile "))
      50
      51      # full caller
      52      login(page, {k: v for k, v in chosen["full"].items() if k != "capabilities"})
      53      page.goto(PATH)
      54      expect(page.get_by_role("button", name="New profile", exact=True)).to_be_visible()
      55      expect(page.get_by_role("table").first).to_be_visible()
      56      flow_select = page.get_by_label("Flow")
      57      values = [
      58          o for o in flow_select.locator("option").evaluate_all("els => els.map(e => e.value)") if o
      59      ]
      60      flow = None
      61      for value in values:
      62          flow_select.select_option(value)
      63          try:
      64              expect(confirm.first).to_be_visible(timeout=3000)
      65              flow = value
      66              break
      67          except AssertionError:
      68              continue
      69      assert flow is not None, "no flow shows a confirm button for the full caller"
      70      expect(page.get_by_role("button", name="Move alias", exact=True).first).to_be_visible()
      71
      72      # without edit_flow
      73      page.context.clear_cookies()
      74      login(page, {k: v for k, v in chosen["noflow"].items() if k != "capabilities"})
      75      page.goto(PATH)
      76      expect(page.get_by_role("button", name="New profile", exact=True)).to_be_visible()
      77      page.get_by_label("Flow").select_option(flow)
      78      expect(row.first).to_be_visible()
      79      expect(confirm).to_have_count(0)
      80
      81      # without edit_profile
      82      page.context.clear_cookies()
      83      login(page, {k: v for k, v in chosen["noprofile"].items() if k != "capabilities"})
      84      page.goto(PATH)
      85      expect(page.get_by_role("alert").filter(has_text=DENIED)).to_have_count(1)
      86      expect(page.get_by_role("button", name="New profile", exact=True)).to_have_count(0)
      87      expect(page.get_by_role("table")).to_have_count(0)

### Answer
<!-- write below this line -->
accept The hold can be waived: criterion C-6b891688 has an end-to-end test in the unit's own browser file, and the generated test failed for a reason unrelated to the code. The test test_the_profiles_page_needs_edit_profile_and_the_confirm_button_needs_edit_flow in e2e/test_m9_llm_profiles.py is tagged with the criterion id and runs the three variants of § Browser 3 with a mocked me answer: the full caller sees the table "Profile list", both forms and the button "Confirm for rf-1-core"; without edit_flow the row shows and the button has count 0; without edit_profile one alert contains "You are not allowed to do this." and the h1 and the form "New profile" have count 0. The code gives those behaviours: the feature registers admin-profiles with capability edit_profile and FeaturePage in App.tsx renders the kit ErrorPanel with a FORBIDDEN error instead of the page when the session lacks it; ProfilesPage renders the forms only with editProfiles and passes confirm to PendingSection, which renders no button without it. The generated test failed with "no seed user for variant full" because it signed real seed users in and found none holding both edit_profile and edit_flow, which is a limit of its approach, not a defect of the page.
