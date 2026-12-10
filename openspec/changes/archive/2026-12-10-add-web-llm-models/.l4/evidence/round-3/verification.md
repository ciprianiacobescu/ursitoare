# Verification: openspec:add-web-llm-models: PASS (round 3)

traceability: 4/8 criteria covered by a discriminating test

- Base: `9e400a935af1f0718d98a8863d9f927f8bbb6152`
- Head: `e0b7eaf9f9a70deded63303b5cee30738033f0c9`
- Implementer profiles: deepseek-free, claude-sonnet, hy4
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `344c925bc9fa1de402c50d14526e07fdef4956500ffba2c24c89bfc71b39483a`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 2) |
| 1 | integrity | reused | 0.0 | reused (round 2) |
| 2 | build | reused | 0.0 | reused (round 2) |
| 3 | tests | reused | 0.0 | reused (round 2) |
| 4 | traceability | reused | 0.0 | reused (round 2) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_l4_c_3f0f69a0.py, e2e/test_m9_llm_aliases.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 2) |
| 6 | quality | reused | 0.0 | reused (round 2) |
| 8 | s1 judge | reused | 0.0 | reused (round 2) |
| 9 | judge | reused | 0.0 | reused (round 2) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T2025Z-20b1/016-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T2025Z-20b1/017-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T2025Z-20b1/018-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T2025Z-20b1/019-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T2025Z-20b1/020-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T2025Z-20b1/021-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T2025Z-20b1/022-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 2 test file(s) compared with the base (+1 by humans, listed) |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 5 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/llm/AliasesSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/ProviderPanel.tsx, web/src/llm/alias-calls.test.ts, web/src/llm/alias-pages.test.ts (+7 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 2 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4104 of 4104 base tests pass on the unit's code with its 6 test and support files at the base (base: not needed) |

## Test changes made by humans (allowed, L4-SEC-004)

- e2e/test_l4_c_3f0f69a0.py::test_models_follows_capabilities changed by 7ce9ff86af
- e2e/test_l4_c_3f0f69a0.py kept at head for the run (only people's commits changed it (7ce9ff86af))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-f2e88092 | web-llm › A model alias, its form and its move result are read strictly and carry no region › A model alias is read, its body has no region and a move result may have no from | covered | web.src.llm.models.test.ts::C-f2e88092 A1 the view is read and the row is built (passed, red_assertion); web.src.llm.models.test.ts::C-f2e88092 A2 ten malformed aliases are refused (passed, red_assertion); web.src.llm.models.test.ts::C-f2e88092 A3 the body carries no region (passed, red_assertion); ... | - | - | `e2e/test_l4_c_f2e88092.py`, `.l4-out/e2e/page.html` |
| C-28452763 | web-llm › A region is checked, sent and reported › A region is checked, sent and reported | covered | web.src.llm.region.test.ts::C-28452763 G1 a region is trimmed and checked (passed, red_assertion); web.src.llm.region.test.ts::C-28452763 G2 the region change is one keyed PUT to its route (passed, red_assertion); web.src.llm.region.test.ts::C-28452763 G3 the region result is worded (passed, red_ass... | - | 0.94 | - |
| C-eded972b | web-llm › The alias calls use their routes and the alias refusals have their texts › The alias calls use their routes and each alias refusal has its fixed text | covered | web.src.llm.alias-calls.test.ts::C-eded972b C1 to C3 the alias calls use their routes, bodies and keys (passed, red_assertion); web.src.llm.alias-calls.test.ts::C-eded972b C4 and C5 the alias list is read page by page (passed, red_assertion); web.src.llm.alias-calls.test.ts::C-eded972b E1 to E5 each... | - | 0.93 | - |
| C-2b2b3e6e | web-llm › The alias names, the table and the sources follow the rules › The alias names are fixed and the sources hold the markup the rules require | covered | web.src.llm.alias-pages.test.ts::C-2b2b3e6e N1 the aliases table holds its caption, columns and empty title (passed, red_assertion); web.src.llm.alias-pages.test.ts::C-2b2b3e6e N2 the alias names are fixed and are no navigation label (passed, red_assertion); web.src.llm.alias-pages.test.ts::C-2b2b3e... | - | 0.93 | `e2e/test_l4_c_2b2b3e6e.py`, `test-results/test-l4-c-2b2b3e6e-py-test-aliases-table-columns-and-empty-title-chromium/test-failed-1.png`, `test-results/test-l4-c-2b2b3e6e-py-test-aliases-table-columns-and-empty-title-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-23b5ca6e | web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only | uncovered | - | test_m9_llm_aliases::test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.20 | `e2e/test_l4_c_23b5ca6e.py`, `.l4-out/e2e/page.html` |
| C-5d967ac2 | web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials | uncovered | - | test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-edit] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-full] (no pr... | 0.15 | `e2e/test_l4_c_5d967ac2.py`, `test-results/test-l4-c-5d967ac2-py-test-alias-region-forms-chromium/test-failed-1.png`, `test-results/test-l4-c-5d967ac2-py-test-alias-region-forms-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-28a20897 | web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches | uncovered | - | test_m9_llm_aliases::test_a_region_change_waits_for_its_dialog_and_lists_the_flows[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.10 | `e2e/test_l4_c_28a20897.py`, `test-results/test-l4-c-28a20897-py-test-provider-region-change-chromium/test-failed-1.png`, `test-results/test-l4-c-28a20897-py-test-provider-region-change-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-b3162759 | web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags | uncovered | - | test_m9_llm_aliases::test_an_alias_gets_a_version_and_moves_and_lists_each_flow[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.16 | `e2e/test_l4_c_b3162759.py`, `.l4-out/e2e/page.html` |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_l4_c_3f0f69a0.py` |  | none | changed by human commit 7ce9ff86af |
| `e2e/test_m9_llm_aliases.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-models-fix-1/.l4/fix.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models-fix-1/.openspec.yaml` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models-fix-1/proposal.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models-fix-1/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models-fix-1/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/evidence/round-1/evidence.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/evidence/round-1/verdict.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/evidence/round-1/verification.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/ledger/r-20261210T1750Z-265a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/ledger/r-20261210T1755Z-ca55.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/ledger/r-20261210T2025Z-20b1.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/verification.md` |  | none | exempt: harness, spec or documentation path |
| `web/src/llm/AliasesSection.tsx` | web | relevant | named in the spec |
| `web/src/llm/ModelsPage.tsx` | web | relevant | named in the spec |
| `web/src/llm/ProviderPanel.tsx` | web | relevant | named in the spec |
| `web/src/llm/alias-calls.test.ts` |  | relevant | new test file |
| `web/src/llm/alias-pages.test.ts` |  | relevant | new test file |
| `web/src/llm/alias-sources.test.ts` |  | relevant | new test file |
| `web/src/llm/messages.ts` | web | relevant | named in the spec |
| `web/src/llm/models.test.ts` |  | relevant | new test file |
| `web/src/llm/models.ts` | web | relevant | named in the spec |
| `web/src/llm/pages.ts` | web | relevant | named in the spec |
| `web/src/llm/providers.ts` | web | relevant | named in the spec |
| `web/src/llm/region.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/llm/AliasesSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/ProviderPanel.tsx, web/src/llm/messages.ts, web/src/llm/models.ts and 2 more

### Tests

4296 of 4296 passed, 0 failed, 0 errored, 0 skipped.
27 of 27 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-f2e88092 | uncollectable | e2e/test_l4_c_f2e88092.py | - | - | 1 | no test of the new file ran at the merge base (collection error or no test) | - |
| C-28452763 | not_testable | - | - | - | 1 | G2 names an exact PUT path plus a randomly generated UUID key, G4 asserts API-client call counts (0 vs 1) and error types (RangeError vs INVALID_RESPONSE), and G5 asserts regionResultText returning null; these are internal API-client behaviors requiring control of server responses and are not observ... | - |
| C-eded972b | not_testable | - | - | - | 1 | The test-plan.md rows defining the expected C1-C5 routes/bodies/keys, X1-X5 rejection call counts, and E1-E5 fixed refusal texts (including E5's base-unit text) are not provided, so the exact acceptance expectations cannot be encoded in an automated test from the given sources.; covered by step 4: w... | - |
| C-2b2b3e6e | fails_at_head | e2e/test_l4_c_2b2b3e6e.py | fail | fail | 2 | the test fails at the head: test_l4_c_2b2b3e6e::test_aliases_table_columns_and_empty_title[chromium] | test-results/test-l4-c-2b2b3e6e-py-test-aliases-table-columns-and-empty-title-chromium/test-failed-1.png, test-results/test-l4-c-2b2b3e6e-py-test-aliases-table-columns-and-empty-title-chromium/trace.zip |
| C-23b5ca6e | uncollectable | e2e/test_l4_c_23b5ca6e.py | - | - | 1 | no test of the new file ran at the merge base (collection error or no test) | - |
| C-5d967ac2 | fails_at_head | e2e/test_l4_c_5d967ac2.py | fail | fail | 2 | the test fails at the head: test_l4_c_5d967ac2::test_alias_region_forms[chromium] | test-results/test-l4-c-5d967ac2-py-test-alias-region-forms-chromium/test-failed-1.png, test-results/test-l4-c-5d967ac2-py-test-alias-region-forms-chromium/trace.zip |
| C-28a20897 | fails_at_head | e2e/test_l4_c_28a20897.py | fail | fail | 2 | the test fails at the head: test_l4_c_28a20897::test_provider_region_change[chromium] | test-results/test-l4-c-28a20897-py-test-provider-region-change-chromium/test-failed-1.png, test-results/test-l4-c-28a20897-py-test-provider-region-change-chromium/trace.zip |
| C-b3162759 | writer_failed | e2e/test_l4_c_b3162759.py | - | - | 2 | no answer within 600s | - |

## Generated UI tests that were not accepted

- C-f2e88092 (uncollectable after 1 attempt(s)): `e2e/test_l4_c_f2e88092.py`

      The test (at most 200 lines and 6,000 characters):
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

- C-2b2b3e6e (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_2b2b3e6e.py`

      Failure at the head:
        test_l4_c_2b2b3e6e::test_aliases_table_columns_and_empty_title[chromium]:
          >       expect(table).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" get_by_role("table", name="Model alias list") with timeout 5000ms
          E         - waiting for get_by_role("table", name="Model alias list")
          e2e/test_l4_c_2b2b3e6e.py:17: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-23b5ca6e (uncollectable after 1 attempt(s)): `e2e/test_l4_c_23b5ca6e.py`

      The test (at most 200 lines and 6,000 characters):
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

- C-5d967ac2 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_5d967ac2.py`

      Failure at the head:
        test_l4_c_5d967ac2::test_alias_region_forms[chromium]:
          >       expect(page.get_by_role("banner")).to_contain_text(display_name)
          E       AssertionError: Locator expected to contain text 'Alice Example'
          E       Actual value: UrsitoareHome
          E       Call log:
          E         - Expect "to_contain_text" get_by_role("banner") with timeout 5000ms
          E         - waiting for get_by_role("banner")
          E           - locator resolved to <header class="flex min-h-(--ui-banner-height) flex-nowrap items-center gap-3 border-b border-divider bg-bg px-4 lg:col-span-2">…</header>
          e2e/test_l4_c_5d967ac2.py:42: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-28a20897 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_28a20897.py`

      Failure at the head:
        test_l4_c_28a20897::test_provider_region_change[chromium]:
          >       page.get_by_role("link", name="claude", exact=True).first.click()
          E           playwright._impl._errors.TimeoutError: Locator.click: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_role("link", name="claude", exact=True).first
          e2e/test_l4_c_28a20897.py:28:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

- C-b3162759 (writer_failed after 2 attempt(s)): `e2e/test_l4_c_b3162759.py`

      Failure at the head:
        test_l4_c_b3162759::test_alias_add_version_move_and_missing_version[chromium-1366-860]:
          >       raise AssertionError("no seeded user can edit models") (same for 2 tests)
          E       AssertionError: no seeded user can edit models (same for 2 tests)
          e2e/test_l4_c_b3162759.py:29: AssertionError (same for 2 tests)
        test_l4_c_b3162759::test_alias_add_version_move_and_missing_version[chromium-390-844]:
      The test (at most 200 lines and 6,000 characters):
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

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-f2e88092 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-28452763 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eded972b | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2b2b3e6e | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-23b5ca6e | ok | 0.200 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5d967ac2 | ok | 0.150 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-28a20897 | ok | 0.100 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b3162759 | ok | 0.160 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-003 accept C-23b5ca6e by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. ModelsPage renders the Model aliases section after the Providers section and before the Open profiles link. The section holds the table Model alias list with the empty title No model aliases and, with edit_profile, the form Add model alias whose fields are Alias name, a P...
- Q-004 accept C-5d967ac2 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. modelsAccess maps edit_profile to editModels and manage_credentials to manageProviders; ModelsPage passes editModels as canEdit to the aliases section and manageProviders as canManage to the provider panel. The Add model alias form and the alias panel's forms render only ...
- Q-005 accept C-28a20897 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The Provider region form's submit first runs regionBody; a bad region such as EU sets the field error under New region and returns without opening the dialog or sending anything. A valid region opens the kit ConfirmDialog whose description is the regionNote sentence and w...
- Q-006 accept C-b3162759 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The alias panel Model alias <name> holds the Add version form, whose state starts from versionDraft of the alias's list item (its provider, model, snapshot, both prices as text, currency, empty Retires on) and which has no Alias name or Region field; its submit builds mod...
- Q-007 accept H-170a9bd0 by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. Criterion C-f2e88092 is not a browser criterion: its scenario is that rows A1 to A7 of the unit's test-plan.md run, and that plan states its rows are Node tests with no DOM. The functions it covers, parseModelAlias, modelBody, moveBody, parseMoveResult, moveText, moveLines, a...
- Q-008 accept H-88d22bc6 by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. Criterion C-2b2b3e6e is not a browser criterion: its scenario is that alias-pages.test.ts and alias-sources.test.ts read aliasFromSearch, LLM_TABLES, LLM_NAMES and the sources, rows N1 to N4 of the unit's Node test plan. Both files exist, each test is named with this criterio...
- Q-009 accept H-12d61944 by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The generated test never ran: it imports APIRequestRoute from playwright.sync_api, a name that does not exist there, so the import error is the test's own and says nothing about the code. The unit's own browser file e2e/test_m9_llm_aliases.py holds a test tagged with C-23b5ca...
- Q-010 accept H-bf7d662a by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The generated test failed inside its own sign-in step: the banner never showed the display name, before any page of this unit was reached, so the failure is the test's login flow and not the code. Its later locators also contradict the unit's fixed names: it waits for a butto...
- Q-011 accept H-8c48bdab by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The generated test ran against the stack with a real sign-in and waited for a link named claude on the Models page without registering or mocking any provider, so it timed out before the first step of the scenario; the unit's plan and spec say the answers are mocked and nobod...
- Q-012 accept H-85163b0e by the delegate (claude-fable-5-1 via claude-code): The hold may be waived. The generated test failed before reaching the page: it searched the seed users for a capability named editModels, which is the UI's internal access flag derived from the capability edit_profile and not a capability name, so it could find no user and stopped. The unit's own br...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-f2e88092 | web-llm › A model alias, its form and its move result are read strictly and carry no region › A model alias is read, its body has no region and a move result may have no from | pass | pass | the judge passed it and a discriminating test passes |
| C-28452763 | web-llm › A region is checked, sent and reported › A region is checked, sent and reported | pass | pass | the judge passed it and a discriminating test passes |
| C-eded972b | web-llm › The alias calls use their routes and the alias refusals have their texts › The alias calls use their routes and each alias refusal has its fixed text | pass | pass | the judge passed it and a discriminating test passes |
| C-2b2b3e6e | web-llm › The alias names, the table and the sources follow the rules › The alias names are fixed and the sources hold the markup the rules require | pass | pass | the judge passed it and a discriminating test passes |
| C-23b5ca6e | web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. ModelsPage renders the Model aliases section after the Providers section and before the Open profiles link. The section holds the table Model alias list with the empty title No model aliases and, with edit_profi... |
| C-5d967ac2 | web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. modelsAccess maps edit_profile to editModels and manage_credentials to manageProviders; ModelsPage passes editModels as canEdit to the aliases section and manageProviders as canManage to the provider panel. The ... |
| C-28a20897 | web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The Provider region form's submit first runs regionBody; a bad region such as EU sets the field error under New region and returns without opening the dialog or sending anything. A valid region opens the kit Con... |
| C-b3162759 | web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The alias panel Model alias <name> holds the Add version form, whose state starts from versionDraft of the alias's list item (its provider, model, snapshot, both prices as text, currency, empty Retires on) and w... |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-23b5ca6e): test_m9_llm_aliases::test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5d967ac2): test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-edit]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5d967ac2): test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-full]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-28a20897): test_m9_llm_aliases::test_a_region_change_waits_for_its_dialog_and_lists_the_flows[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b3162759): test_m9_llm_aliases::test_an_alias_gets_a_version_and_moves_and_lists_each_flow[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-f2e88092): No end-to-end test traces criterion C-f2e88092 (web-llm › A model alias, its form and its move result are read strictly and carry no region › A model alias is read, its body has no region and a move result may have no from); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-28452763): No end-to-end test traces criterion C-28452763 (web-llm › A region is checked, sent and reported › A region is checked, sent and reported); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-eded972b): No end-to-end test traces criterion C-eded972b (web-llm › The alias calls use their routes and the alias refusals have their texts › The alias calls use their routes and each alias refusal has its fixed text); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-2b2b3e6e): No end-to-end test traces criterion C-2b2b3e6e (web-llm › The alias names, the table and the sources follow the rules › The alias names are fixed and the sources hold the markup the rules require); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-23b5ca6e): The end-to-end test test_m9_llm_aliases::test_an_admin_adds_an_alias_and_its_row_shows_the_provider_region[chromium] traces criterion C-23b5ca6e (web-llm › An admin adds a model alias whose region comes from its provider › An admin adds an alias, and its row shows the provider's region read-only), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-5d967ac2): The end-to-end test test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-edit], test_m9_llm_aliases::test_aliases_need_edit_profile_and_the_region_form_needs_manage_credentials[chromium-full] traces criterion C-5d967ac2 (web-llm › The alias forms follow edit_profile and the region form follows manage_credentials › Aliases need edit_profile and the region form needs manage_credentials), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-28a20897): The end-to-end test test_m9_llm_aliases::test_a_region_change_waits_for_its_dialog_and_lists_the_flows[chromium] traces criterion C-28a20897 (web-llm › A region change waits for its dialog and its answer lists the flows › A region change is confirmed before it is sent and lists the flows it touches), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b3162759): The end-to-end test test_m9_llm_aliases::test_an_alias_gets_a_version_and_moves_and_lists_each_flow[chromium] traces criterion C-b3162759 (web-llm › An alias gets versions and moves, and the result lists the flows › An alias gets a version and moves, and the result lists each flow with its flags), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.llm.alias-calls.test.ts::C-eded972b C1 to C3 the alias calls use their routes, bodies and keys` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b C4 and C5 the alias list is read page by page` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b E1 to E5 each alias refusal has its fixed text` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b X1 to X5 bad aliases, bodies and keys reject before the answer` (task 3.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N1 the aliases table holds its caption, columns and empty title` (task 4.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N2 the alias names are fixed and are no navigation label` (task 4.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N3 the first alias search value follows its rule` (task 4.1): passed
- `web.src.llm.alias-sources.test.ts::C-2b2b3e6e N4 no alias source holds a banned token or a rule hit` (task 4.1): passed
- `web.src.llm.alias-sources.test.ts::C-2b2b3e6e N4 the alias sources hold the required kit markup` (task 4.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A1 the view is read and the row is built` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A2 ten malformed aliases are refused` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A3 the body carries no region` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A4 twelve bad drafts name their field` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A5 a move body accepts a version of one or more` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A6 a move result is read and worded` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A6 eight malformed move results are refused` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A7 the version draft starts from the head version without a retire date` (task 1.1): passed
- `web.src.llm.region.test.ts::C-28452763 G1 a region is trimmed and checked` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G2 the region change is one keyed PUT to its route` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G3 the region result is worded` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G4 a bad region rejects before the call and a bad answer after it` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G5 a malformed region result is refused` (task 2.1): passed

## Guard events

- guard.test_tamper: e2e/test_l4_c_3f0f69a0.py

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 3.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 3.1 green attempt 1)
