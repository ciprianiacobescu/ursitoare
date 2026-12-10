# Verification: openspec:add-web-llm-admin: PASS (round 2)

traceability: 9/11 criteria covered by a discriminating test

- Base: `5905cc448d1254401fd2efab6fff397fa1648343`
- Head: `ef884dc3d26689212f55820a51409aae2d0b37c2`
- Implementer profiles: hy4, deepseek-free
- Judge: nemotron-judge-oc2, 4 call(s), prompt sha256 `60ff73c0c67be4af63f695df2060ace33ab3e4bc0eb10df7d25c7e7350089df2`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared), deepseek-free deepseek (declared)
- Cost: $1.1152

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m9_llm_models.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T1456Z-87e3/057-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T1456Z-87e3/058-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T1456Z-87e3/059-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T1456Z-87e3/060-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T1456Z-87e3/061-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T1456Z-87e3/062-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T1456Z-87e3/063-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 1 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/app/nav-group-map.test.ts, web/src/app/nav-groups.ts, web/src/app/nav-models.test.ts, web/src/features/68-admin-models.tsx, web/src/llm/ModelsPage.tsx (+12 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4086 of 4086 base tests pass on the unit's code with its 8 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- web/src/llm/calls.test.ts kept at head for the run (task 3.1: unfrozen by Q-001)
- web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups (named by the task text, plan:m9@75ef5898907d63d1)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- web/src/llm/calls.test.ts (task 3.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-ccd3b37c | web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed | covered | web.src.llm.pages.test.ts::C-ccd3b37c Q1 the Models entry and title are fixed (passed, red_assertion); web.src.llm.pages.test.ts::C-ccd3b37c Q2 the providers table holds its caption, columns and empty title (passed, red_assertion); web.src.llm.pages.test.ts::C-ccd3b37c Q3 each access member comes fr... | - | 0.92 | - |
| C-9ae405d3 | web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged | covered | web.src.llm.providers.test.ts::C-9ae405d3 A provider view is read strictly and the list is paged (passed, red_assertion) | - | 0.90 | - |
| C-d178bbb8 | web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named | covered | web.src.llm.providers.test.ts::C-d178bbb8 A provider form becomes the body and each bad field is named (passed, red_assertion) | - | 0.76 | - |
| C-fca2f8ef | web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential | covered | web.src.llm.keys.test.ts::C-fca2f8ef K1 key bodies follow the kind and the typed header (passed, red_assertion); web.src.llm.keys.test.ts::C-fca2f8ef K2 the header name is checked before the value (passed, red_assertion); web.src.llm.keys.test.ts::C-fca2f8ef K3 a rotation sends only the value (passe... | - | 0.91 | - |
| C-173fc146 | web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text | covered | web.src.llm.calls.test.ts::C-173fc146 C1 to C3 the calls use their routes, bodies and keys (passed, red_assertion); web.src.llm.calls.test.ts::C-173fc146 E1 to E20 each refusal has its fixed text (passed, red_assertion); web.src.llm.calls.test.ts::C-173fc146 X1 to X6 bad ids, keys and bodies reject ... | - | 0.88 | - |
| C-9a4e5247 | web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require | covered | web.src.llm.llm-sources.test.ts::C-9a4e5247 N3 the models feature file registers the page (passed, red_assertion); web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 no page source holds a banned token or a rule hit (passed, red_assertion); web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 the page sources... | - | 0.82 | - |
| C-71680526 | web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser | uncovered | - | test_m9_llm_models::test_empty_tenant_registers_a_provider_and_stores_its_key[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.19 | `e2e/test_l4_c_71680526.py`, `test-results/test-l4-c-71680526-py-test-admin-registers-provider-and-stores-key-chromium-size0/test-failed-1.png`, `test-results/test-l4-c-71680526-py-test-admin-registers-provider-and-stores-key-chromium-size0/trace.zip`, `test-results/test-l4-c-71680526-py-test-admin-... |
| C-3f0f69a0 | web-llm › The sections and the navigation follow the caller's capabilities › Models appears only for edit_profile and the provider controls only for manage_credentials | covered | test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] (passed, generated, base fail, head pass) | test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-edit] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-full] (no proof that it discriminates (no red, audit or generated record)); ... | 0.91 | `e2e/test_l4_c_3f0f69a0.py`, `.l4-out/e2e/page.html` |
| C-6e420a59 | web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind | uncovered | - | test_m9_llm_models::test_a_failed_key_submit_leaves_nothing_behind[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.12 | `e2e/test_l4_c_6e420a59.py`, `test-results/test-l4-c-6e420a59-py-test-failed-key-submit-leaves-nothing-behind-chromium/test-failed-1.png`, `test-results/test-l4-c-6e420a59-py-test-failed-key-submit-leaves-nothing-behind-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | covered | web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups (passed, red_assertion); web.src.app.nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group (passed, red_assertion) | web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed (no proof that it discriminates (no red, audit or generated record)) | 0.89 | - |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | covered | web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (passed... | - | 0.92 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm_models.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-admin/.l4/ledger/r-20261210T1335Z-e7bd.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-admin/.l4/ledger/r-20261210T1456Z-87e3.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-admin/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-admin/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `web/src/app/nav-group-map.test.ts` |  | relevant | named in the spec |
| `web/src/app/nav-groups.ts` | web | relevant | named in the spec |
| `web/src/app/nav-models.test.ts` |  | relevant | new test file |
| `web/src/features/68-admin-models.tsx` | web | relevant | named in the spec |
| `web/src/llm/ModelsPage.tsx` | web | relevant | named in the spec |
| `web/src/llm/ProviderPanel.tsx` | web | relevant | named in the spec |
| `web/src/llm/ProvidersSection.tsx` | web | relevant | named in the spec |
| `web/src/llm/calls.test.ts` |  | relevant | new test file |
| `web/src/llm/common.ts` | web | relevant | named in the spec |
| `web/src/llm/keys.test.ts` |  | relevant | new test file |
| `web/src/llm/llm-sources.test.ts` |  | relevant | new test file |
| `web/src/llm/messages.ts` | web | relevant | named in the spec |
| `web/src/llm/names.test.ts` |  | relevant | new test file |
| `web/src/llm/pages.test.ts` |  | relevant | new test file |
| `web/src/llm/pages.ts` | web | relevant | named in the spec |
| `web/src/llm/providers.test.ts` |  | relevant | new test file |
| `web/src/llm/providers.ts` | web | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/app/nav-groups.ts, web/src/features/68-admin-models.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/ProviderPanel.tsx, web/src/llm/ProvidersSection.tsx and 4 more

### Tests

4268 of 4268 passed, 0 failed, 0 errored, 0 skipped.
23 of 23 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-4ef0679b | carried | - | - | - | 0 | carried from the base: web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups, web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups, web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (+3 more) (the scenario and th... | - |
| C-ccd3b37c | not_testable | - | - | - | 1 | Q3 and Q4 check internal functions (modelsAccess capability tables, providerIdFromSearch parsing), with no browser-visible outcome to assert in an e2e test.; covered by step 4: web.src.llm.pages.test.ts::C-ccd3b37c Q1 the Models entry and title are fixed, web.src.llm.pages.test.ts::C-ccd3b37c Q2 the... | - |
| C-9ae405d3 | not_testable | - | - | - | 1 | Criterion covers unit-level parse/paging functions in providers.ts (test-plan rows P1-P4) with mocked API; no user-visible browser behaviour to check via e2e.; covered by step 4: web.src.llm.providers.test.ts::C-9ae405d3 A provider view is read strictly and the list is paged; a note, not a hold (L4-... | - |
| C-d178bbb8 | not_testable | - | - | - | 1 | Rows B1 to B4 of test-plan.md are not shown, so the inputs and exact error messages are unknown. The criterion also targets providerBody unit logic, which browser tests cannot observe directly.; covered by step 4: web.src.llm.providers.test.ts::C-d178bbb8 A provider form becomes the body and each ba... | - |
| C-fca2f8ef | not_testable | - | - | - | 1 | Rows K1-K4 check pure key-body, validation and key-text functions (keyBody, rotateBody, keyAction, keyText, keyDetail, providerRows) that are covered by unit tests; no browser-observable flow exposes them with the shown fake stack.; covered by step 4: web.src.llm.keys.test.ts::C-fca2f8ef K1 key bodi... | - |
| C-173fc146 | not_testable | - | - | - | 1 | The criterion concerns unit-level calls (routes, bodies, keys, thrown errors, message texts) run against a recording fake API. It has no browser-observable behaviour, and the unit tests in calls.test.ts already cover it.; covered by step 4: web.src.llm.calls.test.ts::C-173fc146 C1 to C3 the calls us... | - |
| C-9a4e5247 | not_testable | - | - | - | 1 | Checks the LLM_NAMES constants and source-file tokens (node unit tests on source text), not user-visible browser behavior.; covered by step 4: web.src.llm.llm-sources.test.ts::C-9a4e5247 N3 the models feature file registers the page, web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 no page source hold... | - |
| C-71680526 | fails_at_head | e2e/test_l4_c_71680526.py | fail | fail | 2 | the test fails at the head: test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size0], test_l4_c_71680526::test_admin_registers_provider_and_stores_key[chromium-size1] | test-results/test-l4-c-71680526-py-test-admin-registers-provider-and-stores-key-chromium-size0/test-failed-1.png, test-results/test-l4-c-71680526-py-test-admin-registers-provider-and-stores-key-chromium-size0/trace.zip, test-results/test-l4-c-71680526-py-test-admin-registers-provider-and-stores-key-... |
| C-3f0f69a0 | accepted | e2e/test_l4_c_3f0f69a0.py | fail | pass | 2 | - | - |
| C-6e420a59 | fails_at_head | e2e/test_l4_c_6e420a59.py | fail | fail | 2 | the test fails at the head: test_l4_c_6e420a59::test_failed_key_submit_leaves_nothing_behind[chromium] | test-results/test-l4-c-6e420a59-py-test-failed-key-submit-leaves-nothing-behind-chromium/test-failed-1.png, test-results/test-l4-c-6e420a59-py-test-failed-key-submit-leaves-nothing-behind-chromium/trace.zip |
| C-e722bbf4 | not_testable | - | - | - | 1 | The criterion is about internal constants (NAV_GROUP_OF, NAV_GROUP_LABELS, page tables, navGroups) that node unit tests read; a browser cannot observe them directly.; covered by step 4: web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups, web.... | - |

## Generated UI tests that were not accepted

- C-71680526 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_71680526.py`

      Failure at the head:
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
      The test (at most 200 lines and 6,000 characters):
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

- C-6e420a59 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_6e420a59.py`

      Failure at the head:
        test_l4_c_6e420a59::test_failed_key_submit_leaves_nothing_behind[chromium]:
          >       expect(texts.first).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" locator("form").filter(has=locator("input[type=text]")).first.locator("input[type=text]").first with timeout 5000ms
          E         - waiting for locator("form").filter(has=locator("input[type=text]")).first.locator("input[type=text]").first
          e2e/test_l4_c_6e420a59.py:50: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-ccd3b37c | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9ae405d3 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d178bbb8 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fca2f8ef | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-173fc146 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9a4e5247 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-71680526 | ok | 0.190 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3f0f69a0 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6e420a59 | ok | 0.120 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e722bbf4 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4ef0679b | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-002 accept C-71680526 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The committed browser test test_empty_tenant_registers_a_provider_and_stores_its_key in e2e/test_m9_llm_models.py follows Browser 1 of test-plan-browser.md step by step: it asserts the register post body, the single key post body, the empty key input, the absence of the k...
- Q-003 accept C-6e420a59 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The committed browser test test_a_failed_key_submit_leaves_nothing_behind in e2e/test_m9_llm_models.py runs Browser 3 of test-plan-browser.md: a rotate answered 503 EGRESS_UNAVAILABLE vault_not_configured, the form alert with the fixed text, the empty input, no copy of sk...
- Q-004 accept F-253e3ec8 by the delegate (claude-fable-5-1 via claude-code): The finding is waived. registerProvider takes no provider id: its signature in the unit's Interfaces is (api, body: unknown, key), so the spec's bad-id rejection applies to the two functions that take a providerId, which both call checkProviderId. The spec defines the scenario by the plan rows, and ...
- Q-005 accept H-a59bf928 by the delegate (claude-fable-5-1 via claude-code): The unit can go on. The generated test failed for its own defects, not because of the code. Its mocked /api/v1/me answer is a flat object with id, username and capabilities, but the kit's parseMe requires user and tenant records and a csrfToken string, so the session state is failed, modelsAccess is...
- Q-006 accept H-e135ee7c by the delegate (claude-fable-5-1 via claude-code): The unit can go on. The generated test signed in for real and chose the user whose seed record lists edit_profile among its capabilities, but the fake stack's /seed answer gives each user only username, password, displayName and tenantName, so the lookup fell back to the first user, alice. Alice is ...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-ccd3b37c | web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-9ae405d3 | web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged | pass | pass | the judge passed it and a discriminating test passes |
| C-d178bbb8 | web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named | pass | pass | the judge passed it and a discriminating test passes |
| C-fca2f8ef | web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential | pass | pass | the judge passed it and a discriminating test passes |
| C-173fc146 | web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text | pass | pass | the judge passed it and a discriminating test passes |
| C-9a4e5247 | web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require | pass | pass | the judge passed it and a discriminating test passes |
| C-71680526 | web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser | fail | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The committed browser test test_empty_tenant_registers_a_provider_and_stores_its_key in e2e/test_m9_llm_models.py follows Browser 1 of test-plan-browser.md step by step: it asserts the register post body, the si... |
| C-3f0f69a0 | web-llm › The sections and the navigation follow the caller's capabilities › Models appears only for edit_profile and the provider controls only for manage_credentials | pass | pass | the judge passed it and a discriminating test passes |
| C-6e420a59 | web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind | fail | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The committed browser test test_a_failed_key_submit_leaves_nothing_behind in e2e/test_m9_llm_models.py runs Browser 3 of test-plan-browser.md: a rotate answered 503 EGRESS_UNAVAILABLE vault_not_configured, the f... |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | pass | pass | the judge passed it and a discriminating test passes |
- C-71680526: counterexample unexecuted (not executed in M0: the verifier worktree is M1 (verifier 1.5))
- C-6e420a59: counterexample unexecuted (not executed in M0: the verifier worktree is M1 (verifier 1.5))

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-71680526): test_m9_llm_models::test_empty_tenant_registers_a_provider_and_stores_its_key[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-3f0f69a0): test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-edit]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-3f0f69a0): test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-full]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-3f0f69a0): test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-none]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-6e420a59): test_m9_llm_models::test_a_failed_key_submit_leaves_nothing_behind[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-e722bbf4): web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-ccd3b37c): No end-to-end test traces criterion C-ccd3b37c (web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9ae405d3): No end-to-end test traces criterion C-9ae405d3 (web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-d178bbb8): No end-to-end test traces criterion C-d178bbb8 (web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-fca2f8ef): No end-to-end test traces criterion C-fca2f8ef (web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-173fc146): No end-to-end test traces criterion C-173fc146 (web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9a4e5247): No end-to-end test traces criterion C-9a4e5247 (web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-71680526): The end-to-end test test_m9_llm_models::test_empty_tenant_registers_a_provider_and_stores_its_key[chromium] traces criterion C-71680526 (web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3f0f69a0): The end-to-end test test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-edit], test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-full], test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-none] traces criterion C-3f0f69a0 (web-llm › The sections and the navigation follow the caller's capabilities › Models appears only for edit_profile and the provider controls only for manage_credentials), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6e420a59): The end-to-end test test_m9_llm_models::test_a_failed_key_submit_leaves_nothing_behind[chromium] traces criterion C-6e420a59 (web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e722bbf4): No end-to-end test traces criterion C-e722bbf4 (web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4ef0679b): No end-to-end test traces criterion C-4ef0679b (web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, judge] registerProvider does not reject a bad provider id before calling the API: The spec requires registerProvider, like storeProviderKey and rotateProviderKey, to reject RangeError before any call for a bad id. The committed registerProvider only validates the idempotency key and that the body is an object; it never validates body.id (no checkProviderId call), so a body whose id breaks the provider id rule is POSTed to /llm-providers instead of being rejected. (waived by the delegate (claude-fable-5-1 via claude-code): The finding is waived. registerProvider takes no provider id: its signature in the unit's Interfaces is (api, body: unknown, key), so the spec's bad-id re...

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.app.nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group` (task 1.1): passed
- `web.src.llm.calls.test.ts::C-173fc146 C1 to C3 the calls use their routes, bodies and keys` (task 3.1): passed
- `web.src.llm.calls.test.ts::C-173fc146 E1 to E20 each refusal has its fixed text` (task 3.1): passed
- `web.src.llm.calls.test.ts::C-173fc146 X1 to X6 bad ids, keys and bodies reject before the answer` (task 3.1): passed
- `web.src.llm.keys.test.ts::C-fca2f8ef K1 key bodies follow the kind and the typed header` (task 2.2): passed
- `web.src.llm.keys.test.ts::C-fca2f8ef K2 the header name is checked before the value` (task 2.2): passed
- `web.src.llm.keys.test.ts::C-fca2f8ef K3 a rotation sends only the value` (task 2.2): passed
- `web.src.llm.keys.test.ts::C-fca2f8ef K4 the key action, texts and rows follow the credential` (task 2.2): passed
- `web.src.llm.llm-sources.test.ts::C-9a4e5247 N3 the models feature file registers the page` (task 5.1): passed
- `web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 no page source holds a banned token or a rule hit` (task 5.1): passed
- `web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 the page sources hold the required markup` (task 5.1): passed
- `web.src.llm.names.test.ts::C-9a4e5247 the names are fixed and no value is a navigation label` (task 4.1): passed
- `web.src.llm.pages.test.ts::C-ccd3b37c Q1 the Models entry and title are fixed` (task 1.1): passed
- `web.src.llm.pages.test.ts::C-ccd3b37c Q2 the providers table holds its caption, columns and empty title` (task 1.1): passed
- `web.src.llm.pages.test.ts::C-ccd3b37c Q3 each access member comes from its own capability` (task 1.1): passed
- `web.src.llm.pages.test.ts::C-ccd3b37c Q4 the first provider value follows the id rule` (task 1.1): passed
- `web.src.llm.providers.test.ts::C-9ae405d3 A provider view is read strictly and the list is paged` (task 2.1): passed
- `web.src.llm.providers.test.ts::C-d178bbb8 A provider form becomes the body and each bad field is named` (task 2.1): passed
