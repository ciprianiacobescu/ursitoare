# Questions — add-web-llm-admin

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
| Q-001 | accepted | 3.1 | technical | web/src/llm/calls.test.ts:104, 151 and 373 contradict the Interfaces and the test plan |
| Q-002 | answered | none | verdict | Criterion C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser): accept |
| Q-003 | answered | none | verdict | Criterion C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind): accept as satisfied? |
| Q-004 | answered | none | verdict | Finding F-253e3ec8: registerProvider does not reject a bad provider id before calling the API |
| Q-005 | answered | none | verdict | Hold H-a59bf928: UI criterion C-71680526 has no end-to-end test; see the generated UI tests table |
| Q-006 | answered | none | verdict | Hold H-e135ee7c: UI criterion C-6e420a59 has no end-to-end test; see the generated UI tests table |
<!-- l4:index:end -->

---

## Q-001: web/src/llm/calls.test.ts:104, 151 and 373 contradict the Interfaces and the test plan

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-10T14:52Z by hy4, run r-20261210T1335Z-e7bd, task 3.1

### Context
The frozen red test asserts { ok: VIEW1 } (line 104), { ok: 1 } (line 132) and { ok: 2 } (line 151) as the resolved values of registerProvider/storeProviderKey/rotateProviderKey, but its settled() helper (lines 32-39) unwraps the ok field before returning, and the spec, design Interfaces (Promise<ProviderView> / Promise<number>) and test-plan-calls.md C1-C3 require the parsed view/keyVersion directly. Independently, line 373 asserts ROWS.length === 30 while the ROWS table holds 29 entries (E1-E19 plus ten E20 rows), so the E test cannot pass even once registerLlmMessages() and llmErrorMessage() are implemented.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `web/src/llm/calls.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-admin`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `web/src/llm/calls.test.ts`: replace `{ ok: VIEW1 }` with `VIEW1` (line 104), `{ ok: 1 }` with `1` (line 132), `{ ok: 2 }` with `2` (line 151), and `assert.equal(ROWS.length, 30, "E1 to E20 hold 30 rows")` with `assert.equal(ROWS.length, 29, "E1 to E20 hold 29 rows")` (line 373).

### Clarifier suggestion
Edit `web/src/llm/calls.test.ts`: replace `{ ok: VIEW1 }` with `VIEW1` (line 104), `{ ok: 1 }` with `1` (line 132), `{ ok: 2 }` with `2` (line 151), and `assert.equal(ROWS.length, 30, "E1 to E20 hold 30 rows")` with `assert.equal(ROWS.length, 29, "E1 to E20 hold 29 rows")` (line 373).

### Answer
<!-- write below this line -->

---

## Q-002: Criterion C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser): accept 

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser)

### Context
Criterion C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
\- **THEN** the register post is `{"id":"claude","kind":"anthropic","origin":"https://api.anthropic.com","region":"us"}`; the key post is `{"authScheme":"API_KEY_HEADER","headerName":"x-api-key","value":"sk-test-123"}` once, the input is empty and neither the page text nor any input holds the value; the row reads `A key is stored (version 1).`; "Open profiles" has the href `/admin/models/profiles`; layout and accessibility checks pass and two screenshots are written

Why: uncovered: no adequate discriminating test traces it
Judge: fail
Tracing tests: none
Ignored tests: test_m9_llm_models::test_empty_tenant_registers_a_provider_and_stores_its_key[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The committed browser test test_empty_tenant_registers_a_provider_and_stores_its_key in e2e/test_m9_llm_models.py follows Browser 1 of test-plan-browser.md step by step: it asserts the register post body, the single key post body, the empty key input, the absence of the key in page content and body text, the row text A key is stored (version 1)., the Open profiles href, and runs the layout and accessibility checks with two screenshots at both sizes; it ran in the e2e gate of this round and passed. The judge marked the criterion uncovered only because that test has no red record, which is the project's own convention for browser-only criteria (AGENTS.md says the verifier checks them). The code implements each THEN: providerBody sends only id, kind, origin and region; keyBody for anthropic sends API_KEY_HEADER with x-api-key; ProviderPanel clears the uncontrolled input before the await; the success bumps reloadKey so the row shows keyText of the reloaded view; ModelsPage links to /admin/models/profiles.
---

## Q-003: Criterion C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind)

### Context
Criterion C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind) is needs human after round 1.

Scenario:
\- **WHEN** the steps of test-plan-browser.md § Browser 3 run
\- **THEN** a rotate answered 503 `vault_not_configured` leaves the input empty, shows "The key vault is not configured. Ask an operator." and no copy of `sk-rotate-9`; the retry shows "Key rotated." and "A key is stored (version 2)." and no copy of `sk-rotate-10`; the bodies are `{"value":"sk-rotate-9"}` and `{"value":"sk-rotate-10"}` once each

Why: uncovered: no adequate discriminating test traces it
Judge: fail
Tracing tests: none
Ignored tests: test_m9_llm_models::test_a_failed_key_submit_leaves_nothing_behind[chromium] (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is satisfied. The committed browser test test_a_failed_key_submit_leaves_nothing_behind in e2e/test_m9_llm_models.py runs Browser 3 of test-plan-browser.md: a rotate answered 503 EGRESS_UNAVAILABLE vault_not_configured, the form alert with the fixed text, the empty input, no copy of sk-rotate-9, the list still read once, then the retry with Key rotated., A key is stored (version 2)., no copy of either key, and the two bodies once each; it ran in the e2e gate and passed. The code makes each THEN true: ProviderPanel reads and clears the uncontrolled input before the await, rotateBody sends only value, a failure sets the form error to llmErrorMessage (shown as the Form's role alert) without reloading, llmErrorMessage maps the vault reason to the fixed text, and a success sets the one status Key rotated. and bumps reloadKey. The judge's only reason was the missing red record of a browser test, which the project convention expects.
---

## Q-004: Finding F-253e3ec8: registerProvider does not reject a bad provider id before calling the API

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
The judge raised a major finding in round 1, and no deterministic check confirms it.

Title: registerProvider does not reject a bad provider id before calling the API
Detail: The spec requires registerProvider, like storeProviderKey and rotateProviderKey, to reject RangeError before any call for a bad id. The committed registerProvider only validates the idempotency key and that the body is an object; it never validates body.id (no checkProviderId call), so a body whose id breaks the provider id rule is POSTed to /llm-providers instead of being rejected.

Answer `accept` to waive the finding, or `reject` and say why: a rejected finding is fixed by a fix unit, and your reason comes first in it.
This finding cites no criterion: end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals, or no fix can be made from the reject.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The finding is waived. registerProvider takes no provider id: its signature in the unit's Interfaces is (api, body: unknown, key), so the spec's bad-id rejection applies to the two functions that take a providerId, which both call checkProviderId. The spec defines the scenario by the plan rows, and rows X1 to X3 of test-plan-calls.md test the bad id on storeProviderKey only, while row C1 passes registerProvider a body of just { id: "claude" } and expects the call to go through, so registerProvider is specified as not inspecting the body beyond it being an object. The id of a registration is checked first by providerBody, which is the only producer of the body the page sends, and the engine validates it again. No test or scenario of the unit expects registerProvider to reject a body id, and the criterion C-173fc146 that covers these calls passed.
---

## Q-005: Hold H-a59bf928: UI criterion C-71680526 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-71680526 has no end-to-end test; see the generated UI tests table

Step 5 for C-71680526: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size0], test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size1].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size0]:
      >       expect(form).to_be_visible() (same for 2 tests)
      E       AssertionError: Locator expected to be visible (same for 2 tests)
      E       Actual value: None (same for 2 tests)
      E       Error: element(s) not found (same for 2 tests)
      E       Call log: (same for 2 tests)
      E         - Expect "to_be_visible" locator("form").first with timeout 5000ms (same for 2 tests)
      E         - waiting for locator("form").first (same for 2 tests)
      e2e/test_l4_c_71680526.py:105: AssertionError (same for 2 tests)
    test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size1]:

Harness note: the last test step 5 wrote, e2e/test_l4_c_71680526.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import urllib.parse
       4
       5  import pytest
       6  from playwright.sync_api import Page, expect
       7
       8  BASE = os.environ["L4_E2E_BASE_URL"]
       9
      10  CAPS = [
      11      "edit_profile",
      12      "manage_llm_providers",
      13      "manage_providers",
      14      "manage_credentials",
      15      "manage_llm_credentials",
      16  ]
      17
      18
      19  @pytest.mark.l4("C-71680526")
      20  @pytest.mark.parametrize("size", [(1366, 860), (390, 844)])
      21  def test_admin_registers_provider_and_stores_key(page: Page, size, tmp_path):
      22      page.set_viewport_size({"width": size[0], "height": size[1]})
      23      state = {"provider": None, "version": None}
      24      register_posts = []
      25      key_posts = []
      26
      27      def json_reply(route, status, body):
      28          route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
      29
      30      def view():
      31          p = state["provider"]
      32          if p is None:
      33              return None
      34          out = dict(p)
      35          out.update(
      36              {
      37                  "local": False,
      38                  "state": "active",
      39                  "noKeyNeeded": False,
      40                  "registeredBy": "u_admin",
      41                  "registeredAt": "2026-12-01T10:00:00.000000Z",
      42                  "credential": None,
      43              }
      44          )
      45          if state["version"] is not None:
      46              out["credential"] = {
      47                  "id": "c1",
      48                  "serviceId": "s1",
      49                  "authScheme": "API_KEY_HEADER",
      50                  "headerName": "x-api-key",
      51                  "targetOrigin": p["origin"],
      52                  "keyVersion": state["version"],
      53              }
      54          return out
      55
      56      def handler(route, request):
      57          path = urllib.parse.urlsplit(request.url).path
      58          method = request.method
      59          if path.endswith("/me"):
      60              return json_reply(
      61                  route,
      62                  200,
      63                  {
      64                      "id": "u_admin",
      65                      "userId": "u_admin",
      66                      "username": "admin",
      67                      "displayName": "Admin",
      68                      "tenantId": "t1",
      69                      "capabilities": CAPS,
      70                  },
      71              )
      72          if path.endswith("/llm-providers/claude/credential") and method == "POST":
      73              key_posts.append(json.loads(request.post_data or "{}"))
      74              state["version"] = 1
      75              return json_reply(
      76                  route,
      77                  201,
      78                  {
      79                      "id": "c1",
      80                      "serviceId": "s1",
      81                      "authScheme": "API_KEY_HEADER",
      82                      "headerName": "x-api-key",
      83                      "targetOrigin": "https://api.anthropic.com",
      84                      "keyVersion": 1,
      85                  },
      86              )
      87          if path.endswith("/llm-providers") and method == "POST":
      88              body = json.loads(request.post_data or "{}")
      89              register_posts.append(body)
      90              state["provider"] = dict(body)
      91              state["provider"].setdefault("region", "us")
      92              return json_reply(route, 201, view())
      93          if path.endswith("/llm-providers") and method == "GET":
      94              v = view()
      95              return json_reply(
      96                  route, 200, {"items": [v] if v else [], "nextCursor": None}
      97              )
      98          return json_reply(route, 404, {"error": {"code": "NOT_FOUND", "message": "x"}})
      99
     100      page.route("**/api/v1/**", handler)
     101
     102      page.goto(f"{BASE}/admin/models")
     103      form = page.locator("form").first
     104      expect(form).to_be_visible()
     105      texts = form.locator("input[type=text]")
     106      texts.nth(0).fill("claude")
     107      form.locator("select").select_option("anthropic")
     108      texts.nth(1).fill("https://api.anthropic.com")
     109      texts.nth(3).fill("us")
     110      form.locator("button[type=submit]").click()
     111
     112      link = page.get_by_role("link", name="claude", exact=True)
     113      expect(link).to_be_visible()
     114      assert register_posts == [
     115          {
     116              "id": "claude",
     117              "kind": "anthropic",
     118              "origin": "https://api.anthropic.com",
     119              "region": "us",
     120          }
     121      ]
     122
     123      link.click()
     124      secret = page.locator("input[type=password]")
    … (cut: 21 more lines)

### Answer
<!-- write below this line -->
accept The unit can go on. The generated test failed for its own defects, not because of the code. Its mocked /api/v1/me answer is a flat object with id, username and capabilities, but the kit's parseMe requires user and tenant records and a csrfToken string, so the session state is failed, modelsAccess is never computed, canManage stays false and ProvidersSection renders no register form, which is exactly the element the test could not find. Its mocked list page also uses nextCursor where parseCursorPage reads next_cursor, so the list read would be INVALID_RESPONSE as well. The committed test test_empty_tenant_registers_a_provider_and_stores_its_key mocks /me with the real shape, follows Browser 1 of the plan and passed in the e2e gate, so the criterion has a working end-to-end test.
---

## Q-006: Hold H-e135ee7c: UI criterion C-6e420a59 has no end-to-end test; see the generated UI tests table

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: UI criterion C-6e420a59 has no end-to-end test; see the generated UI tests table

Step 5 for C-6e420a59: fails_at_head after 2 attempt(s); the test fails at the head: test_l4_c_6e420a59::test_failed_key_submit_leaves_nothing_behind[chromium].
An accept lasts until the criterion's text or its tracing tests change (or a later reject); meanwhile this hold is not asked again, whatever step 5 reports in a later round.
The harness notes below show the test step 5 wrote and why it failed at the head: read them to tell a wrong test from wrong code.

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Harness notes
Harness note: why the test step 5 wrote failed at the head (redacted; paths relative to the repository):

    test_l4_c_6e420a59::test_failed_key_submit_leaves_nothing_behind[chromium]:
      >       expect(texts.first).to_be_visible()
      E       AssertionError: Locator expected to be visible
      E       Actual value: None
      E       Error: element(s) not found
      E       Call log:
      E         - Expect "to_be_visible" locator("form").filter(has=locator("input[type=text]")).first.locator("input[type=text]").first with timeout 5000ms
      E         - waiting for locator("form").filter(has=locator("input[type=text]")).first.locator("input[type=text]").first
      e2e/test_l4_c_6e420a59.py:50: AssertionError

Harness note: the last test step 5 wrote, e2e/test_l4_c_6e420a59.py (step 5 ended fails_at_head; not committed, the file is removed after the run; at most 200 lines and 6,000 characters):

       1  import json
       2  import os
       3  import uuid
       4
       5  import pytest
       6  from playwright.sync_api import Page, expect
       7
       8  from conftest import login
       9
      10  BASE = os.environ["L4_E2E_BASE_URL"]
      11
      12
      13  @pytest.mark.l4("C-6e420a59")
      14  def test_failed_key_submit_leaves_nothing_behind(page: Page, fresh_state, users) -> None:
      15      user = next(
      16          (u for u in users.values() if "edit_profile" in u.get("capabilities", [])),
      17          next(iter(users.values())),
      18      )
      19      login(page, user)
      20
      21      bodies = []
      22      calls = {"n": 0}
      23
      24      def on_request(request) -> None:
      25          if request.method == "POST" and request.url.split("?")[0].endswith("/credential/rotate"):
      26              bodies.append(json.loads(request.post_data or "null"))
      27
      28      page.on("request", on_request)
      29
      30      def rotate_route(route) -> None:
      31          calls["n"] += 1
      32          if calls["n"] == 1:
      33              route.fulfill(
      34                  status=503,
      35                  content_type="application/json",
      36                  body=json.dumps(
      37                      {"error": {"code": "vault_not_configured", "message": "vault", "details": {}}}
      38                  ),
      39              )
      40          else:
      41              route.continue_()
      42
      43      page.route("**/credential/rotate", rotate_route)
      44
      45      pid = "rot-" + uuid.uuid4().hex[:6]
      46      page.goto(BASE + "/admin/models")
      47      register = page.locator("form").filter(has=page.locator("input[type=text]")).first
      48      texts = register.locator("input[type=text]")
      49      expect(texts.first).to_be_visible()
      50      texts.nth(0).fill(pid)
      51      register.locator("select").select_option("anthropic")
      52      texts.nth(1).fill("https://api.anthropic.com")
      53      texts.nth(3).fill("us")
      54      register.locator("button[type=submit]").click()
      55
      56      page.get_by_role("link", name=pid, exact=True).click()
      57      key_form = page.locator("form").filter(has=page.locator("input[type=password]"))
      58      secret = key_form.locator("input[type=password]")
      59      expect(secret).to_be_visible()
      60      secret.fill("sk-store-1")
      61      key_form.locator("button[type=submit]").click()
      62      expect(page.get_by_text("A key is stored (version 1).")).to_be_visible()
      63
      64      secret = key_form.locator("input[type=password]")
      65      secret.fill("sk-rotate-9")
      66      key_form.locator("button[type=submit]").click()
      67      expect(page.get_by_text("The key vault is not configured. Ask an operator.")).to_be_visible()
      68      expect(secret).to_have_value("")
      69      assert "sk-rotate-9" not in page.locator("body").inner_text()
      70
      71      secret.fill("sk-rotate-10")
      72      key_form.locator("button[type=submit]").click()
      73      expect(page.get_by_text("Key rotated.")).to_be_visible()
      74      expect(page.get_by_text("A key is stored (version 2).")).to_be_visible()
      75      expect(key_form.locator("input[type=password]")).to_have_value("")
      76      assert "sk-rotate-10" not in page.locator("body").inner_text()
      77
      78      assert bodies == [{"value": "sk-rotate-9"}, {"value": "sk-rotate-10"}]

### Answer
<!-- write below this line -->
accept The unit can go on. The generated test signed in for real and chose the user whose seed record lists edit_profile among its capabilities, but the fake stack's /seed answer gives each user only username, password, displayName and tenantName, so the lookup fell back to the first user, alice. Alice is in ursitoare-authors, mapped to the author role, which the policies grant edit_profile but not manage_credentials, so the page correctly showed the provider table and no register form, as the spec requires without manage_credentials, and the test's locator for a form with text inputs found nothing. Its 503 mock would also have failed later: it used vault_not_configured as the error code instead of EGRESS_UNAVAILABLE with that reason, which llmErrorMessage does not map to the expected text. The committed test test_a_failed_key_submit_leaves_nothing_behind mocks the answers as the plan says, follows Browser 3 and passed in the e2e gate.
