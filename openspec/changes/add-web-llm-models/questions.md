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
