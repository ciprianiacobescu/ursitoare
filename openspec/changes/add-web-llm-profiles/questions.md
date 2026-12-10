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
| Q-001 | open | 1.1, 2.1, 3.1, 4.1, 5.1, 6.1 | ambiguous | Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict |
| Q-002 | open | 1.1, 2.1, 3.1, 4.1, 5.1, 6.1 | ambiguous | Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin adds an alias, and its row shows the provider's region read-only" conflict |
<!-- l4:index:end -->

---

## Q-001: Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin of an empty tenant registers a provider and stores its key in the browser" conflict

- **Status:** open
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
---

## Q-002: Scenarios "An admin of an empty tenant creates a profile and binds its first alias in the browser" and "An admin adds an alias, and its row shows the provider's region read-only" conflict

- **Status:** open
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
