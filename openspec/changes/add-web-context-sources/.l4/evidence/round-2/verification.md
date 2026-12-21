# Verification: openspec:add-web-context-sources: PASS (round 2)

traceability: 7/13 criteria covered by a discriminating test

- Base: `13f39a538762c80ca3456d1e150ed3b08729f5e5`
- Head: `9f38dfe82181db3dbe0525e133dfab04938b216c`
- Implementer profiles: claude-sonnet, deepseek-free
- Judge: hy4-judge-oc2, 9 call(s), prompt sha256 `0d14c47495f7bf2b586fd847d7c83926bddf41751c4a3b1461698f34a6529152`
- Judge replies of hy4-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): hy4-judge-oc2 tencent (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m10_context.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261221T0214Z-3667/027-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261221T0214Z-3667/028-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261221T0214Z-3667/029-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261221T0214Z-3667/030-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261221T0214Z-3667/031-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261221T0214Z-3667/032-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261221T0214Z-3667/033-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/app/nav-context.test.ts, web/src/app/nav-group-map.test.ts, web/src/app/nav-groups.ts, web/src/app/nav-models.test.ts, web/src/context/ContextSourcesPage.tsx (+14 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4324 of 4324 base tests pass on the unit's code with its 11 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- e2e/test_m10_context.py kept at head for the run (task 6.1: unfrozen by Q-001)
- web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups (named by the task text, plan:m10@16189604fe11e841)
- web.src.app.nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group (named by the task text, plan:m10@16189604fe11e841)
- web.src.runs.llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined (named by the task text, plan:m10@16189604fe11e841)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- e2e/test_m10_context.py (task 6.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-fcfd47ec | web-context › The Context sources page is one navigation entry gated by register_context_source › The entry, the title, the tables and the search value are fixed | covered | web.src.context.pages.test.ts::C-fcfd47ec Q1 the entry and the title are fixed (passed, red_assertion); web.src.context.pages.test.ts::C-fcfd47ec Q2 the two tables hold their captions, columns and empty titles (passed, red_assertion); web.src.context.pages.test.ts::C-fcfd47ec Q3 the source id is the... | - | 0.89 | `e2e/test_l4_c_fcfd47ec.py`, `test-results/test-l4-c-fcfd47ec-py-test-context-sources-page-is-fixed-chromium/test-failed-1.png`, `test-results/test-l4-c-fcfd47ec-py-test-context-sources-page-is-fixed-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-48482c34 | web-context › A source is read strictly from its views and the list is paged › A list item carries names only, the detail adds the digest and the versions, and an unreadable answer is refused | covered | web.src.context.sources.test.ts::C-48482c34 P1 a list item keeps its 11 members and drops digest and tokens (passed, red_assertion); web.src.context.sources.test.ts::C-48482c34 P2 each of 18 malformed items is null (passed, red_assertion); web.src.context.sources.test.ts::C-48482c34 P3 a detail has ... | - | 0.95 | - |
| C-d36b2f23 | web-context › A form becomes the registration body and each bad input is named before any request › Each bad input has its field message and a valid form becomes the body | covered | web.src.context.forms.test.ts::C-d36b2f23 F1 a valid form becomes the trimmed body and the text is kept (passed, red_assertion); web.src.context.forms.test.ts::C-d36b2f23 F2 class names its field with its message (passed, red_assertion); web.src.context.forms.test.ts::C-d36b2f23 F2 team blank names ... | - | - | `e2e/test_l4_c_d36b2f23.py`, `.l4-out/e2e/page.html` |
| C-209335d2 | web-context › Each call uses its route and each refusal has its fixed text › The calls use their routes and each refusal has its fixed text | covered | web.src.context.calls.test.ts::C-209335d2 C1 register posts the body with its key and returns the detail (passed, red_assertion); web.src.context.calls.test.ts::C-209335d2 C2 add version posts the text with its key (passed, red_assertion); web.src.context.calls.test.ts::C-209335d2 C3 retire posts an... | - | 0.87 | `e2e/test_l4_c_209335d2.py`, `.l4-out/e2e/page.html` |
| C-98dea1f4 | web-context › Rows, facts and the retirement text are fixed and the page sources follow the rules › The table rows, the facts, the dialog text, the names and the sources are fixed | covered | web.src.context.context-sources.test.ts::C-98dea1f4 N3 the feature file registers the entry, the messages and the page (passed, red_assertion); web.src.context.context-sources.test.ts::C-98dea1f4 N4 each page source holds its kit parts and none holds a banned token (passed, red_assertion); web.src.c... | - | - | - |
| C-fc7bb860 | web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form | uncovered | - | test_m10_context::test_entry_shows_for_register_context_source_only[chromium-bob] (no proof that it discriminates (no red, audit or generated record)); test_m10_context::test_entry_shows_for_register_context_source_only[chromium-carol] (no proof that it discriminates (no red, audit or generated reco... | 0.18 | `e2e/test_l4_c_fc7bb860.py`, `test-results/test-l4-c-fc7bb860-py-test-c-fc7bb860-chromium/test-failed-1.png`, `test-results/test-l4-c-fc7bb860-py-test-c-fc7bb860-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-a9b67144 | web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source | uncovered | - | test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.13 | `e2e/test_l4_c_a9b67144.py`, `test-results/test-l4-c-a9b67144-py-test-browser2-register-validation-and-source-list-chromium/test-failed-1.png`, `test-results/test-l4-c-a9b67144-py-test-browser2-register-validation-and-source-list-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-2bb9d443 | web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row | uncovered | - | test_m10_context::test_script_text_is_shown_literally_and_a_new_version_adds_a_row[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.17 | `e2e/test_l4_c_2bb9d443.py`, `test-results/test-l4-c-2bb9d443-py-test-script-text-literal-and-new-version-adds-row-chromium/test-failed-1.png`, `test-results/test-l4-c-2bb9d443-py-test-script-text-literal-and-new-version-adds-row-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-6f8c7061 | web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source | uncovered | - | test_m10_context::test_retire_waits_for_its_confirmation[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.11 | `e2e/test_l4_c_6f8c7061.py`, `test-results/test-l4-c-6f8c7061-py-test-retire-waits-for-confirmation-and-shows-retired-source-chromium/test-failed-1.png`, `test-results/test-l4-c-6f8c7061-py-test-retire-waits-for-confirmation-and-shows-retired-source-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-4cd7c4f2 | web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server | uncovered | - | test_m10_context::test_each_refusal_has_its_fixed_text[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.15 | `e2e/test_l4_c_4cd7c4f2.py`, `test-results/test-l4-c-4cd7c4f2-py-test-engine-refusals-show-fixed-text-and-keep-draft-chromium/test-failed-1.png`, `test-results/test-l4-c-4cd7c4f2-py-test-engine-refusals-show-fixed-text-and-keep-draft-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-150e8372 | web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844 | uncovered | - | test_m10_context::test_long_values_lay_out_at_both_sizes[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.12 | `e2e/test_l4_c_150e8372.py`, `test-results/test-l4-c-150e8372-py-test-long-values-layout-at-both-sizes-chromium/test-failed-1.png`, `test-results/test-l4-c-150e8372-py-test-long-values-layout-at-both-sizes-chromium/trace.zip`, `.l4-out/e2e/page.html` |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | covered | web.src.app.nav-context.test.ts::C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group (passed, red_assertion); web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups (passed, red_assertion); web.src.app.nav-models.... | web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed (no proof that it discriminates (no red, audit or generated record)) | 0.76 | - |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | covered | web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (passed... | - | 0.93 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m10_context.py` |  | relevant | new test file |
| `openspec/changes/add-web-context-sources/.l4/ledger/r-20261220T2357Z-99b6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-context-sources/.l4/ledger/r-20261221T0214Z-3667.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-context-sources/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-context-sources/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `web/src/app/nav-context.test.ts` |  | relevant | new test file |
| `web/src/app/nav-group-map.test.ts` |  | relevant | named in the spec |
| `web/src/app/nav-groups.ts` | web | relevant | named in the spec |
| `web/src/app/nav-models.test.ts` |  | relevant | named in the spec |
| `web/src/context/ContextSourcesPage.tsx` | web | relevant | named in the spec |
| `web/src/context/SourcePanel.tsx` | web | relevant | named in the spec |
| `web/src/context/SourcesSection.tsx` | web | relevant | named in the spec |
| `web/src/context/calls.test.ts` |  | relevant | new test file |
| `web/src/context/context-sources.test.ts` |  | relevant | new test file |
| `web/src/context/forms.test.ts` |  | relevant | new test file |
| `web/src/context/messages.ts` | web | relevant | named in the spec |
| `web/src/context/names.test.ts` |  | relevant | new test file |
| `web/src/context/pages.test.ts` |  | relevant | new test file |
| `web/src/context/pages.ts` | web | relevant | named in the spec |
| `web/src/context/sources.test.ts` |  | relevant | new test file |
| `web/src/context/sources.ts` | web | relevant | named in the spec |
| `web/src/context/views.test.ts` |  | relevant | new test file |
| `web/src/features/72-admin-context-sources.tsx` | web | relevant | named in the spec |
| `web/src/runs/llm-run-page.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/app/nav-groups.ts, web/src/context/ContextSourcesPage.tsx, web/src/context/SourcePanel.tsx, web/src/context/SourcesSection.tsx, web/src/context/messages.ts and 3 more

### Tests

4565 of 4565 passed, 0 failed, 0 errored, 0 skipped.
54 of 54 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-4ef0679b | carried | - | - | - | 0 | carried from the base: web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups, web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups, web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (+3 more) (the scenario and th... | - |
| C-fcfd47ec | fails_at_head | e2e/test_l4_c_fcfd47ec.py | fail | fail | 2 | the test fails at the head: test_l4_c_fcfd47ec::test_context_sources_page_is_fixed[chromium] | test-results/test-l4-c-fcfd47ec-py-test-context-sources-page-is-fixed-chromium/test-failed-1.png, test-results/test-l4-c-fcfd47ec-py-test-context-sources-page-is-fixed-chromium/trace.zip |
| C-48482c34 | not_testable | - | - | - | 1 | This criterion drives unit-level parse/load rows P1-P7 (nulls for malformed items/details, exact API call counts 1/1/20 before INVALID_RESPONSE, 500 pass-through); those outcomes are not observable through the browser's public UI and no user action runs 'rows P1 to P7'.; covered by step 4: web.src.c... | - |
| C-d36b2f23 | writer_failed | e2e/test_l4_c_d36b2f23.py | - | - | 2 | no answer within 600s | - |
| C-209335d2 | not_testable | e2e/test_l4_c_209335d2.py | - | - | 2 | The criterion requires inspecting a recording fake's call log (routes, bodies, idempotency keys, and per-row call counts of 0 or 1) and calling registerContextMessages() directly; these are internal to the API client and are not observable through the browser's public interface against a live base U... | - |
| C-98dea1f4 | not_testable | - | - | - | 1 | The criterion verifies internal TypeScript unit test modules (views.test.ts, names.test.ts, context-sources.test.ts) executing specific rows V1-V6 and N1-N4 of test-plan-calls.md, including confirmDialogModel acceptance and required/banned tokens. There is no browser-visible public interface for run... | - |
| C-fc7bb860 | fails_at_head | e2e/test_l4_c_fc7bb860.py | fail | fail | 2 | the test fails at the head: test_l4_c_fc7bb860::test_c_fc7bb860[chromium] | test-results/test-l4-c-fc7bb860-py-test-c-fc7bb860-chromium/test-failed-1.png, test-results/test-l4-c-fc7bb860-py-test-c-fc7bb860-chromium/trace.zip |
| C-a9b67144 | fails_at_head | e2e/test_l4_c_a9b67144.py | fail | fail | 2 | the test fails at the head: test_l4_c_a9b67144::test_browser2_register_validation_and_source_list[chromium] | test-results/test-l4-c-a9b67144-py-test-browser2-register-validation-and-source-list-chromium/test-failed-1.png, test-results/test-l4-c-a9b67144-py-test-browser2-register-validation-and-source-list-chromium/trace.zip |
| C-2bb9d443 | fails_at_head | e2e/test_l4_c_2bb9d443.py | fail | fail | 2 | the test fails at the head: test_l4_c_2bb9d443::test_script_text_literal_and_new_version_adds_row[chromium] | test-results/test-l4-c-2bb9d443-py-test-script-text-literal-and-new-version-adds-row-chromium/test-failed-1.png, test-results/test-l4-c-2bb9d443-py-test-script-text-literal-and-new-version-adds-row-chromium/trace.zip |
| C-6f8c7061 | fails_at_head | e2e/test_l4_c_6f8c7061.py | fail | fail | 2 | the test fails at the head: test_l4_c_6f8c7061::test_retire_waits_for_confirmation_and_shows_retired_source[chromium] | test-results/test-l4-c-6f8c7061-py-test-retire-waits-for-confirmation-and-shows-retired-source-chromium/test-failed-1.png, test-results/test-l4-c-6f8c7061-py-test-retire-waits-for-confirmation-and-shows-retired-source-chromium/trace.zip |
| C-4cd7c4f2 | fails_at_head | e2e/test_l4_c_4cd7c4f2.py | fail | fail | 2 | the test fails at the head: test_l4_c_4cd7c4f2::test_engine_refusals_show_fixed_text_and_keep_draft[chromium] | test-results/test-l4-c-4cd7c4f2-py-test-engine-refusals-show-fixed-text-and-keep-draft-chromium/test-failed-1.png, test-results/test-l4-c-4cd7c4f2-py-test-engine-refusals-show-fixed-text-and-keep-draft-chromium/trace.zip |
| C-150e8372 | fails_at_head | e2e/test_l4_c_150e8372.py | fail | fail | 2 | the test fails at the head: test_l4_c_150e8372::test_long_values_layout_at_both_sizes[chromium] | test-results/test-l4-c-150e8372-py-test-long-values-layout-at-both-sizes-chromium/test-failed-1.png, test-results/test-l4-c-150e8372-py-test-long-values-layout-at-both-sizes-chromium/trace.zip |
| C-e722bbf4 | not_testable | - | - | - | 1 | The criterion asserts internal TypeScript module data (NAV_GROUP_OF exact keys/values, NAV_GROUP_LABELS deep equality, and navGroups output for a given input), which a Playwright browser test cannot inspect through the rendered page.; covered by step 4: web.src.app.nav-context.test.ts::C-e722bbf4 th... | - |

## Generated UI tests that were not accepted

- C-fcfd47ec (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_fcfd47ec.py`

      Failure at the head:
        test_l4_c_fcfd47ec::test_context_sources_page_is_fixed[chromium]:
          >       expect(page.get_by_role("heading", name="Context sources", exact=True)).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" get_by_role("heading", name="Context sources", exact=True) with timeout 5000ms
          E         - waiting for get_by_role("heading", name="Context sources", exact=True)
          e2e/test_l4_c_fcfd47ec.py:22: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-d36b2f23 (writer_failed after 2 attempt(s)): `e2e/test_l4_c_d36b2f23.py`

      Failure at the head:
        test_l4_c_d36b2f23::test_form_rows[chromium]:
          >       expect(uri).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" locator("[name=\"uri\"]") with timeout 5000ms
          E         - waiting for locator("[name=\"uri\"]")
          e2e/test_l4_c_d36b2f23.py:20: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-209335d2 (not_testable after 2 attempt(s)): `e2e/test_l4_c_209335d2.py`

      Failure at the head:
        test_l4_c_209335d2::test_context_source_calls_and_refusals[chromium]:
          >       expect(page.get_by_role("heading", name="Context sources")).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" get_by_role("heading", name="Context sources") with timeout 5000ms
          E         - waiting for get_by_role("heading", name="Context sources")
          e2e/test_l4_c_209335d2.py:20: AssertionError
      The test (at most 200 lines and 6,000 characters):
         1  import os
         2  import pytest
         3  from playwright.sync_api import Page, expect
         4
         5
         6  @pytest.mark.l4("C-209335d2")
         7  def test_context_source_calls_and_refusals(page: Page, users) -> None:
         8      base_url = os.environ["L4_E2E_BASE_URL"]
         9      user = next(iter(users.values()))
        10
        11      page.goto(f"{base_url}/sign-in")
        12      page.get_by_role("button", name="Sign in", exact=True).click()
        13      page.get_by_label("Username or email").fill(user["username"])
        14      page.get_by_label("Password", exact=True).fill(user["password"])
        15      page.get_by_role("button", name="Sign In", exact=True).click()
        16      expect(page.get_by_role("banner")).to_contain_text(user["displayName"])
        17
        18      page.goto(f"{base_url}/context-sources")
        19      expect(page.get_by_role("heading", name="Context sources")).to_be_visible()
        20
        21      page.get_by_label("URI").fill("resource://policies/ap-limits")
        22      page.get_by_label("Title").fill("AP approval limits")
        23      page.get_by_role("button", name="Register").click()
        24      expect(page.get_by_role("status")).to_contain_text("registered")
        25      expect(page.get_by_text("resource://policies/ap-limits")).to_be_visible()
        26
        27      page.get_by_label("URI").fill("resource://policies/ap-limits")
        28      page.get_by_role("button", name="Register").click()
        29      expect(page.get_by_role("alert")).to_be_visible()
        30
        31      body_text = page.locator("body").inner_text()
        32      assert "sk-secret" not in body_text

- C-fc7bb860 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_fc7bb860.py`

      Failure at the head:
        test_l4_c_fc7bb860::test_c_fc7bb860[chromium]:
          >       expect(link.first).to_have_attribute('aria-current', 'page')
          E       AssertionError: Locator expected to have attribute 'page'
          E       Actual value: None
          E       Call log:
          E         - Expect "to_have_attribute" get_by_role("link", name="Context sources").first with timeout 5000ms
          E         - waiting for get_by_role("link", name="Context sources").first
          E           14 × locator resolved to <a data-discover="true" href="/admin/context-sources" class="block border-l-[3px] border-transparent px-4 py-2 text-text hover:bg-bg aria-[current=page]:border-accent aria-[current=page]:bg-bg aria-[current=page]:font-semibold aria-[current=page]:text-accent">Context sources</a>
          e2e/test_l4_c_fc7bb860.py:87: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-a9b67144 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_a9b67144.py`

      Failure at the head:
        test_l4_c_a9b67144::test_browser2_register_validation_and_source_list[chromium]:
          >       form.locator("textarea").wait_for(state="visible")
          E           playwright._impl._errors.TimeoutError: Locator.wait_for: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for locator("form").filter(has=locator("textarea")).last.locator("textarea") to be visible
          e2e/test_l4_c_a9b67144.py:43:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

- C-2bb9d443 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_2bb9d443.py`

      Failure at the head:
        test_l4_c_2bb9d443::test_script_text_literal_and_new_version_adds_row[chromium]:
          >       page.get_by_label('URI').fill('resource://policies/script-test')
          E           playwright._impl._errors.TimeoutError: Locator.fill: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for get_by_label("URI")
          e2e/test_l4_c_2bb9d443.py:49:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

- C-6f8c7061 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_6f8c7061.py`

      Failure at the head:
        test_l4_c_6f8c7061::test_retire_waits_for_confirmation_and_shows_retired_source[chromium]:
          >       expect(uri_field).to_be_visible()
          E       AssertionError: Locator expected to be visible
          E       Actual value: None
          E       Error: element(s) not found
          E       Call log:
          E         - Expect "to_be_visible" get_by_label(re.compile(r"uri", re.IGNORECASE)).first with timeout 5000ms
          E         - waiting for get_by_label(re.compile(r"uri", re.IGNORECASE)).first
          e2e/test_l4_c_6f8c7061.py:27: AssertionError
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

- C-4cd7c4f2 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_4cd7c4f2.py`

      Failure at the head:
        test_l4_c_4cd7c4f2::test_engine_refusals_show_fixed_text_and_keep_draft[chromium]:
          >       raise AssertionError("could not open the context sources page")
          E       AssertionError: could not open the context sources page
          e2e/test_l4_c_4cd7c4f2.py:121: AssertionError
      The test (at most 200 lines and 6,000 characters):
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

- C-150e8372 (fails_at_head after 2 attempt(s)): `e2e/test_l4_c_150e8372.py`

      Failure at the head:
        test_l4_c_150e8372::test_long_values_layout_at_both_sizes[chromium]:
          >       form.locator('input[name="uri"]').fill(uri)
          E           playwright._impl._errors.TimeoutError: Locator.fill: Timeout 30000ms exceeded.
          E           Call log:
          E             - waiting for locator("form").first.locator("input[name=\"uri\"]")
          e2e/test_l4_c_150e8372.py:44:
          e2e/.venv/lib/python3.12/site-packages/playwright/_impl/_connection.py:632: TimeoutError
      The test (at most 200 lines and 6,000 characters):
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

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-fcfd47ec | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-48482c34 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d36b2f23 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-209335d2 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-98dea1f4 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-fc7bb860 | ok | 0.180 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a9b67144 | ok | 0.130 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2bb9d443 | ok | 0.170 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6f8c7061 | ok | 0.110 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4cd7c4f2 | ok | 0.150 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-150e8372 | ok | 0.120 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e722bbf4 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4ef0679b | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-002 accept C-fc7bb860 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The feature file registers the page under the capability register_context_source, and App.tsx renders the kit ErrorPanel with the FORBIDDEN text instead of the page element when the session lacks it, so bob sees one alert reading You are not allowed to do this., no t...
- Q-003 accept C-a9b67144 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The register submit runs checkRegisterForm first and returns with the field errors set when it refuses, so nothing is posted and the draft state is untouched; the messages for a bad uri, an empty text, the approved_facts delimiter and a text over 32,768 bytes are the...
- Q-004 accept C-2bb9d443 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The panel renders currentText(detail) as the only child of a pre, so React escapes it and <script>alert(1)</script> appears as a text node, never as a script element; no dialog or CSP violation can arise from a text node. checkVersionText returns That text is the cur...
- Q-005 accept C-6f8c7061 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. Retire source is a type button that opens the kit ConfirmDialog with retireDialogText, whose title is the fixed Retire source?, whose description is Retire <uri>? Flows that name it fail validation and their runs fail. and whose action is Confirm retire; the dialog i...
- Q-006 accept C-4cd7c4f2 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. contextErrorMessage builds on errorPanelModel, whose message is the kit catalogue text for the code and never the server's message, then overrides it with the fixed texts for ALREADY_EXISTS, CONTEXT_SOURCE_RETIRED and NOT_FOUND and appends Decision id: <id> for a 403...
- Q-007 accept C-150e8372 by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. panelHeading clips a uri longer than 80 characters to its first 79 characters plus an ellipsis, and retireDialogText applies the same clip, so a 208-character uri gives the heading Source plus 79 characters and the ellipsis and a 144-character dialog description. The...
- Q-008 accept H-7fdfa664 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. Criterion C-fcfd47ec fixes the constants of pages.ts (the one navigation entry, the title, the two table specs and sourceIdFromSearch) and its scenario runs the Node rows Q1 to Q3 of test-plan.md, which pages.test.ts traces with three tests named with the criterion id. The ge...
- Q-009 accept H-350d0cd0 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. Criterion C-d36b2f23 is about the pure functions checkRegisterForm and checkVersionText and its scenario runs the Node rows F1 to F4 of test-plan.md, which forms.test.ts traces with nineteen tests named with the criterion id covering the trimmed body, the fifteen bad values, ...
- Q-010 accept H-8a36501f by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. Criterion C-fc7bb860 is covered by the frozen browser test test_entry_shows_for_register_context_source_only, which runs the three Browser 1 variants of test-plan-browser.md at /admin/context-sources: carol's Admin list with the one link marked aria-current page, the empty ta...
- Q-011 accept H-413f1f37 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. Criterion C-a9b67144 is covered by the frozen browser test test_bad_form_sends_nothing_and_a_good_one_registers, which runs the five Browser 2 steps at /admin/context-sources: three refused drafts with their field messages, zero posts and the typed values kept, then the valid...
- Q-012 accept H-a996cda7 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the feature and CONTEXT_PAGES register the path /admin/context-sources, so it timed out waiting for a form that is on another page; that says nothing about the code. The code matches criterion C-2bb9d443:...
- Q-013 accept H-04cca02d by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the page is registered at /admin/context-sources, so its first assertion found no URI field; that is a test defect, not a code one. The code matches criterion C-6f8c7061: Retire source is a type button th...
- Q-014 accept H-9503d632 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. The generated test never reached the page: its link search found no visible Context sources link, and its path fallback checked for the uri input immediately after each navigation with no wait, so on a single-page app that first reads /api/v1/me the count was zero even on the...
- Q-015 accept H-746511a4 by the delegate (claude-fable-5-1 via claude-code): The hold can be waived. The generated test opened /admin-context-sources, the feature id, while the page is registered at /admin/context-sources, so it timed out waiting for the register form; that is a test defect. The code matches criterion C-150e8372: panelHeading clips a uri longer than 80 chara...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-fcfd47ec | web-context › The Context sources page is one navigation entry gated by register_context_source › The entry, the title, the tables and the search value are fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-48482c34 | web-context › A source is read strictly from its views and the list is paged › A list item carries names only, the detail adds the digest and the versions, and an unreadable answer is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-d36b2f23 | web-context › A form becomes the registration body and each bad input is named before any request › Each bad input has its field message and a valid form becomes the body | pass | pass | the judge passed it and a discriminating test passes |
| C-209335d2 | web-context › Each call uses its route and each refusal has its fixed text › The calls use their routes and each refusal has its fixed text | pass | pass | the judge passed it and a discriminating test passes |
| C-98dea1f4 | web-context › Rows, facts and the retirement text are fixed and the page sources follow the rules › The table rows, the facts, the dialog text, the names and the sources are fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-fc7bb860 | web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The feature file registers the page under the capability register_context_source, and App.tsx renders the kit ErrorPanel with the FORBIDDEN text instead of the page element when the session lacks it, so bob... |
| C-a9b67144 | web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The register submit runs checkRegisterForm first and returns with the field errors set when it refuses, so nothing is posted and the draft state is untouched; the messages for a bad uri, an empty text, the ... |
| C-2bb9d443 | web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. The panel renders currentText(detail) as the only child of a pre, so React escapes it and <script>alert(1)</script> appears as a text node, never as a script element; no dialog or CSP violation can arise fr... |
| C-6f8c7061 | web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. Retire source is a type button that opens the kit ConfirmDialog with retireDialogText, whose title is the fixed Retire source?, whose description is Retire <uri>? Flows that name it fail validation and thei... |
| C-4cd7c4f2 | web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. contextErrorMessage builds on errorPanelModel, whose message is the kit catalogue text for the code and never the server's message, then overrides it with the fixed texts for ALREADY_EXISTS, CONTEXT_SOURCE_... |
| C-150e8372 | web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844 | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds at the head. panelHeading clips a uri longer than 80 characters to its first 79 characters plus an ellipsis, and retireDialogText applies the same clip, so a 208-character uri gives the heading Source plus 79 characters... |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-fc7bb860): test_m10_context::test_entry_shows_for_register_context_source_only[chromium-bob]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-fc7bb860): test_m10_context::test_entry_shows_for_register_context_source_only[chromium-carol]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-fc7bb860): test_m10_context::test_entry_shows_for_register_context_source_only[chromium-failed]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-a9b67144): test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-2bb9d443): test_m10_context::test_script_text_is_shown_literally_and_a_new_version_adds_a_row[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-6f8c7061): test_m10_context::test_retire_waits_for_its_confirmation[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-4cd7c4f2): test_m10_context::test_each_refusal_has_its_fixed_text[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-150e8372): test_m10_context::test_long_values_lay_out_at_both_sizes[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-e722bbf4): web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-fcfd47ec): No end-to-end test traces criterion C-fcfd47ec (web-context › The Context sources page is one navigation entry gated by register_context_source › The entry, the title, the tables and the search value are fixed); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-48482c34): No end-to-end test traces criterion C-48482c34 (web-context › A source is read strictly from its views and the list is paged › A list item carries names only, the detail adds the digest and the versions, and an unreadable answer is refused); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-d36b2f23): No end-to-end test traces criterion C-d36b2f23 (web-context › A form becomes the registration body and each bad input is named before any request › Each bad input has its field message and a valid form becomes the body); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-209335d2): No end-to-end test traces criterion C-209335d2 (web-context › Each call uses its route and each refusal has its fixed text › The calls use their routes and each refusal has its fixed text); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-98dea1f4): No end-to-end test traces criterion C-98dea1f4 (web-context › Rows, facts and the retirement text are fixed and the page sources follow the rules › The table rows, the facts, the dialog text, the names and the sources are fixed); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-fc7bb860): The end-to-end test test_m10_context::test_entry_shows_for_register_context_source_only[chromium-bob], test_m10_context::test_entry_shows_for_register_context_source_only[chromium-carol], test_m10_context::test_entry_shows_for_register_context_source_only[chromium-failed] traces criterion C-fc7bb860 (web-context › The navigation and the page follow the caller's capability › The entry shows for register_context_source only and an empty tenant shows the form), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a9b67144): The end-to-end test test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium] traces criterion C-a9b67144 (web-context › A source is registered after the checks and the list shows names only › A bad form sends nothing and a good one registers a source), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-2bb9d443): The end-to-end test test_m10_context::test_script_text_is_shown_literally_and_a_new_version_adds_a_row[chromium] traces criterion C-2bb9d443 (web-context › The panel shows the text as text and a new text is a new version › A script text is shown literally and a new version adds a row), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-6f8c7061): The end-to-end test test_m10_context::test_retire_waits_for_its_confirmation[chromium] traces criterion C-6f8c7061 (web-context › Retiring a source needs a confirmation › Retire waits for its confirmation and then shows the retired source), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4cd7c4f2): The end-to-end test test_m10_context::test_each_refusal_has_its_fixed_text[chromium] traces criterion C-4cd7c4f2 (web-context › Each refusal shows its fixed text and keeps the draft › Each engine refusal shows its fixed text and nothing from the server), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-150e8372): The end-to-end test test_m10_context::test_long_values_lay_out_at_both_sizes[chromium] traces criterion C-150e8372 (web-context › The page lays out and passes the accessibility checks at both sizes › Long values lay out at 1366x860 and 390x844), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e722bbf4): No end-to-end test traces criterion C-e722bbf4 (web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4ef0679b): No end-to-end test traces criterion C-4ef0679b (web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, judge] Owner team input overrides its native combobox role to textbox (criterion C-fc7bb860): SourcesSection.tsx sets role="textbox" on the input that carries list={teamListId}. The implementer's note says this was done so get_by_role("textbox") finds the field; it overrides the native combobox semantics of an input with a datalist. Axe reports no violation, so this is a semantic nit rather than a criterion failure.
- [minor, judge] Ordering of equality and text validity in checkVersionText is unpinned (spec gap) (criterion C-d36b2f23): checkVersionText runs textProblem before the equality check. No F-row scenario pins the case where the proposed text equals an empty current text, so a reasonable implementation could return the 'current version' message instead. The committed behaviour is to return the empty-text message first.
- [minor, judge] FORBIDDEN with a malformed decisionId is unpinned (spec gap) (criterion C-209335d2): E8 covers a well-formed decisionId and E9 covers none, but no row pins a FORBIDDEN error whose decisionId is malformed. contextErrorMessage only appends a suffix when errorPanelModel yields a decision id, so a malformed one is silently dropped; another implementation could echo it.

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.app.nav-context.test.ts::C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group` (task 1.1): passed
- `web.src.context.calls.test.ts::C-209335d2 C1 register posts the body with its key and returns the detail` (task 4.1): passed
- `web.src.context.calls.test.ts::C-209335d2 C2 add version posts the text with its key` (task 4.1): passed
- `web.src.context.calls.test.ts::C-209335d2 C3 retire posts an empty object with its key` (task 4.1): passed
- `web.src.context.calls.test.ts::C-209335d2 E1 to E21 each refusal has its fixed text and never the server message` (task 4.1): passed
- `web.src.context.calls.test.ts::C-209335d2 X1 to X5 a bad id, key or body rejects RangeError with no call` (task 4.1): passed
- `web.src.context.calls.test.ts::C-209335d2 X6 an answer that is not a detail rejects INVALID_RESPONSE after one call` (task 4.1): passed
- `web.src.context.context-sources.test.ts::C-98dea1f4 N3 the feature file registers the entry, the messages and the page` (task 6.1): passed
- `web.src.context.context-sources.test.ts::C-98dea1f4 N4 each page source holds its kit parts and none holds a banned token` (task 6.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F1 a valid form becomes the trimmed body and the text is kept` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 class names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 team blank names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 team case names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text close tag names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text empty names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text null names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text open tag names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text over bytes names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text over chars names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 text surrogate names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 title empty names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 title long names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 title tab names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 uri long names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2 uri scheme names its field with its message` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F2b the boundary values are accepted and the text is unchanged` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F3 an empty draft names uri, title, ownerTeam and text` (task 3.1): passed
- `web.src.context.forms.test.ts::C-d36b2f23 F4 a version text is checked against the current one` (task 3.1): passed
- `web.src.context.names.test.ts::C-98dea1f4 N1 CONTEXT_NAMES holds the 29 names` (task 5.1): passed
- `web.src.context.names.test.ts::C-98dea1f4 N2 only the heading is a navigation label and none names the product` (task 5.1): passed
- `web.src.context.pages.test.ts::C-fcfd47ec Q1 the entry and the title are fixed` (task 1.1): passed
- `web.src.context.pages.test.ts::C-fcfd47ec Q2 the two tables hold their captions, columns and empty titles` (task 1.1): passed
- `web.src.context.pages.test.ts::C-fcfd47ec Q3 the source id is the first well-formed source value` (task 1.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P1 a list item keeps its 11 members and drops digest and tokens` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P2 each of 18 malformed items is null` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P3 a detail has 14 members and 7 per version and drops extras` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P4 each of 14 malformed details is null` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P5 the list is read page by page with the cursor` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P6 an unreadable page is refused and a 500 passes through` (task 2.1): passed
- `web.src.context.sources.test.ts::C-48482c34 P7 one detail is read and a bad id or a list item is refused` (task 2.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V1 a list row has names only and no token count` (task 5.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V2 version rows run newest first` (task 5.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V3 the facts are seven pairs` (task 5.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V4 the current text is the head version text` (task 5.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V5 the retire dialog text is fixed and clips a long uri` (task 5.1): passed
- `web.src.context.views.test.ts::C-98dea1f4 V6 the panel heading clips a uri to 80 characters` (task 5.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.journeys.m7-tools.test.ts::C-ef502704 carol registers three servers and alice dry-runs through all three adapters (task 1.1 green attempt 1)
- test.journeys.m3-authoring.test.ts::C-830797f7 alice, bob and mallory read graphs from the engine (task 2.1 green attempt 1)
- test.journeys.m5-code-hooks.test.ts::C-1f095289 alice and bob run demo-hooks and alice meets the X3 rule (task 4.1 green attempt 1)
