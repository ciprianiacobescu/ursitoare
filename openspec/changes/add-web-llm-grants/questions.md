# Questions — add-web-llm-grants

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
| Q-001 | answered | 1.1, 2.1, 3.1, 4.1 | ambiguous | Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin of an empty tenant registers a provider and stores its key in the browser" con |
| Q-002 | answered | 1.1, 2.1, 3.1, 4.1 | ambiguous | Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin adds an alias, and its row shows the provider's region read-only" conflict |
| Q-003 | answered | 1.1, 2.1, 3.1, 4.1 | ambiguous | Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin of an empty tenant creates a profile and binds its first alias in the browser" |
<!-- l4:index:end -->

---

## Q-001: Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin of an empty tenant registers a provider and stores its key in the browser" con

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-fc0964f4 (web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened), C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened (specs/web-llm/spec.md:38)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed role sends nothing; the role grant posts `{"subject": {"kind": "role", "role": "author"}, "modelAlias": "haiku-fast"}` and its row reads `Active, waiting for deploy`; the user grant posts the user body (count 2); after a fresh load that follows a deploy of the first grant its row reads `Active, deployed` (count 1) and each button "Revoke" is described by its grant id; the revocation posts `{}` and the row reads `Revoked, still in force until the next deploy` with no button (count 2); after a fresh load that follows a second deploy the rows read `Revoked` and `Active, deployed` (count 0); layout and accessibility pass and two screenshots are written
- web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser (openspec/specs/web-llm/spec.md:53)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the register post is `{"id":"claude","kind":"anthropic","origin":"https://api.anthropic.com","region":"us"}`; the key post is `{"authScheme":"API_KEY_HEADER","headerName":"x-api-key","value":"sk-test-123"}` once, the input is empty and neither the page text nor any input holds the value; the row reads `A key is stored (version 1).`; "Open profiles" has the href `/admin/models/profiles`; layout and accessibility checks pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses collide only in their text: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 1 describe different journeys on the same Models page. The base spec's scenario "An admin of an empty tenant registers a provider and stores its key in the browser" comes from add-web-llm-admin (U70): § Browser 1 of the archived plan openspec/changes/archive/2026-12-10-add-web-llm-admin/test-plan-browser.md is "an admin of an empty tenant" (the register post, the key post, "Open profiles"), it is already covered by U70's merged, frozen browser test tagged C-71680526, and it stays as it is; no code of this unit may change it. This unit's scenario is § Browser 1 of openspec/changes/add-web-llm-grants/test-plan-browser.md, "grants for a role and a user, a revocation and the deploy state" (C-fc0964f4): start with ADMIN on /admin/models, the refused Bad Role, the role grant post, the user grant post, the fresh load after a deploy with Active, deployed, the revocation posting {} with Revoked, still in force until the next deploy, the second fresh load with Revoked and Active, deployed and Waiting for deploy: 0. One page satisfies both: this unit's requirement "The grants section follows the caller's capabilities" says a caller without deploy_policy sees the Models page of add-web-llm-admin and add-web-llm-models unchanged, and the new "Alias grants" section is added after the model aliases and before "Open profiles" (design decisions 1 and 3). To remove the textual collision, as add-web-llm-models and add-web-llm-profiles did for the same lint collision with the same base scenario, reword only this unit's WHEN at openspec/changes/add-web-llm-grants/specs/web-llm/spec.md line 39 to name its own plan, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-grants) § Browser 1 "grants for a role and a user, a revocation and the deploy state" run on /admin/models at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec openspec/specs/web-llm/spec.md and no existing test file, and keep the new browser file of tasks.md 4.1 as this unit's only browser test file.
---

## Q-002: Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin adds an alias, and its row shows the provider's region read-only" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-fc0964f4 (web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened), C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened (specs/web-llm/spec.md:38)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed role sends nothing; the role grant posts `{"subject": {"kind": "role", "role": "author"}, "modelAlias": "haiku-fast"}` and its row reads `Active, waiting for deploy`; the user grant posts the user body (count 2); after a fresh load that follows a deploy of the first grant its row reads `Active, deployed` (count 1) and each button "Revoke" is described by its grant id; the revocation posts `{}` and the row reads `Revoked, still in force until the next deploy` with no button (count 2); after a fresh load that follows a second deploy the rows read `Revoked` and `Active, deployed` (count 0); layout and accessibility pass and two screenshots are written
- web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only (openspec/specs/web-llm/spec.md:102)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN the alias post is `{"alias":"haiku-fast","providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-01","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}`, with no `region`; the form has no control named "Region"; the row shows region `us`; "Open profiles" is still present; layout and accessibility checks pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses collide only in their text: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 1 describe different journeys on the same Models page. The base spec's scenario "An admin adds an alias, and its row shows the provider's region read-only" comes from add-web-llm-models (U70d): § Browser 1 of the archived plan openspec/changes/archive/2026-12-10-add-web-llm-models/test-plan-browser.md is "an admin adds an alias" (the alias post with no region, the row showing region us, "Open profiles" still present), it is already covered by U70d's merged, frozen browser test tagged C-23b5ca6e in e2e/test_m9_llm_aliases.py, and it stays as it is; no code of this unit may change it. This unit's scenario is § Browser 1 of openspec/changes/add-web-llm-grants/test-plan-browser.md, "grants for a role and a user, a revocation and the deploy state" (C-fc0964f4): start with ADMIN on /admin/models, the refused Bad Role, the role grant post, the user grant post, the fresh load after a deploy with Active, deployed, the revocation posting {} with Revoked, still in force until the next deploy, the second fresh load with Revoked and Active, deployed and Waiting for deploy: 0. One page satisfies both: the merged ModelsPage.tsx renders AliasesSection and then the link "Open profiles", design decision 1 inserts GrantsSection after the model aliases and before "Open profiles", and this unit's requirement "The grants section follows the caller's capabilities" says a caller without deploy_policy sees the Models page of add-web-llm-admin and add-web-llm-models unchanged and sends no grants request, so U70d's browser test, whose FULL caller holds no deploy_policy, is untouched. To remove the textual collision, reword only this unit's WHEN at openspec/changes/add-web-llm-grants/specs/web-llm/spec.md line 39 to name its own plan, in the same wording Q-001 gave, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-grants) § Browser 1 "grants for a role and a user, a revocation and the deploy state" run on /admin/models at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec openspec/specs/web-llm/spec.md and no existing test file, and keep the new browser file of tasks.md 4.1 as this unit's only browser test file.
---

## Q-003: Scenarios "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" and "An admin of an empty tenant creates a profile and binds its first alias in the browser"

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1, 2.1, 3.1, 4.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-fc0964f4 (web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened), C-9ee3f7b3 (web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened (specs/web-llm/spec.md:38)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed role sends nothing; the role grant posts `{"subject": {"kind": "role", "role": "author"}, "modelAlias": "haiku-fast"}` and its row reads `Active, waiting for deploy`; the user grant posts the user body (count 2); after a fresh load that follows a deploy of the first grant its row reads `Active, deployed` (count 1) and each button "Revoke" is described by its grant id; the revocation posts `{}` and the row reads `Revoked, still in force until the next deploy` with no button (count 2); after a fresh load that follows a second deploy the rows read `Revoked` and `Active, deployed` (count 0); layout and accessibility pass and two screenshots are written
- web-llm › A UI-only admin creates the first profile and binds its first alias › An admin of an empty tenant creates a profile and binds its first alias in the browser (openspec/specs/web-llm/spec.md:165)
  WHEN the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
  THEN a malformed name and a temperature of 3 send nothing; the profile post is `{"modelAlias": "haiku-fast"}`, the version post adds `"params": {"temperature": 0.2}` and the move put is `{"version": 1}`; the page says "Bound default@production to version 1 (first binding). It takes effect at once."; layout and accessibility pass and two screenshots are written
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
Both behaviours are wanted; neither scenario is wrong and neither is deleted. The two WHEN clauses collide only in their text: each unit's spec refers to the test-plan-browser.md of its own change folder, and the two documents' § Browser 1 describe different journeys on different pages. The base spec's scenario "An admin of an empty tenant creates a profile and binds its first alias in the browser" (openspec/specs/web-llm/spec.md line 165) comes from add-web-llm-profiles (U70a): § Browser 1 of the archived plan openspec/changes/archive/2026-12-11-add-web-llm-profiles/test-plan-browser.md is "an admin of an empty tenant creates a profile and binds its first alias" (C-9ee3f7b3), it runs on /admin/models/profiles, it is already covered by U70a's merged, frozen browser test tagged C-9ee3f7b3, and it stays as it is; no code of this unit may change it. This unit's scenario is § Browser 1 of openspec/changes/add-web-llm-grants/test-plan-browser.md, "grants for a role and a user, a revocation and the deploy state" (C-fc0964f4), on /admin/models: start with ADMIN, the refused Bad Role, the role grant post, the user grant post, the fresh load after a deploy with Active, deployed, the revocation posting {} with Revoked, still in force until the next deploy, the second fresh load with Revoked and Active, deployed and Waiting for deploy: 0. The two cannot conflict in one page: the Profiles page is out of scope for this unit (proposal § Out of scope) and this unit only adds the Alias grants section to /admin/models after the model aliases and before "Open profiles" (design decision 1). To remove the textual collision, as the earlier answers Q-001 and Q-002 did for the same lint collision with the other base scenarios, reword only this unit's WHEN at openspec/changes/add-web-llm-grants/specs/web-llm/spec.md line 39 to name its own plan, for example: WHEN the steps of this unit's test-plan-browser.md (add-web-llm-grants) § Browser 1 "grants for a role and a user, a revocation and the deploy state" run on /admin/models at 1366x860 and 390x844 (answers mocked, nobody signed in). Leave the THEN unchanged, change nothing in the base spec openspec/specs/web-llm/spec.md and no existing test file, and keep the new browser file of tasks.md 4.1 as this unit's only browser test file.
