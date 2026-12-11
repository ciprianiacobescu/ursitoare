# Verification: openspec:add-web-llm-grants: PASS (round 2)

traceability: 4/6 criteria covered by a discriminating test

- Base: `73dcc53fb17e0db373ca5f683852da9690659ae0`
- Head: `0ee20c3b3ea25ba8be178b24a3f639cc07d15a25`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `280032e43b69a39f13d52182db16a2f0d43b2687a1c7acd0c27aa19789907ecf`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.4985

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m9_llm_grants.py) |
| 5 | ui test generation | reused | 0.0 | reused (round 1) |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261211T0346Z-0da5/085-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261211T0346Z-0da5/086-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261211T0346Z-0da5/087-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261211T0346Z-0da5/088-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261211T0346Z-0da5/089-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261211T0346Z-0da5/090-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261211T0346Z-0da5/091-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/llm/GrantsSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/grant-calls.test.ts, web/src/llm/grant-names.test.ts, web/src/llm/grant-pages.test.ts (+5 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4149 of 4149 base tests pass on the unit's code with its 6 test and support files at the base (base: base worktree) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-79672971 | web-llm › The grants table and the access rule are fixed › The grants table and the access rule are fixed | covered | web.src.llm.grant-pages.test.ts::C-79672971 Q1 the grants table holds its caption, columns and empty title (passed, red_assertion); web.src.llm.grant-pages.test.ts::C-79672971 Q2 can manage grants needs deploy policy and read registry (passed, red_assertion) | - | 0.95 | - |
| C-1d57bde6 | web-llm › An alias grant is read strictly and described by its deploy state › An alias grant is read strictly, its form becomes a body and its row says whether it is deployed | covered | web.src.llm.grants.test.ts::C-1d57bde6 G1 a grant is read strictly and keeps no extra member (passed, red_assertion); web.src.llm.grants.test.ts::C-1d57bde6 G2 ten malformed grants are refused (passed, red_assertion); web.src.llm.grants.test.ts::C-1d57bde6 G3 each grant states its deploy state and t... | - | 0.94 | - |
| C-65d1102f | web-llm › Each alias grant call uses its route and each refusal has its text › The alias grant calls use their routes and each refusal has its fixed text | covered | web.src.llm.grant-calls.test.ts::C-65d1102f E1 to E3 each grant refusal has its fixed text and earlier texts stay (passed, red_assertion); web.src.llm.grant-calls.test.ts::C-65d1102f L1 the grant list is read in one get of the grants route (passed, red_assertion); web.src.llm.grant-calls.test.ts::C-... | - | 0.92 | - |
| C-a615a4bc | web-llm › The grant names are fixed and the section source follows the rules › The grant names are fixed and the sources hold the markup the rules require | covered | web.src.llm.grant-names.test.ts::C-a615a4bc N1 N2 the grant names are fixed and no value is a navigation label (passed, red_assertion); web.src.llm.grants-sources.test.ts::C-a615a4bc N3 the grant sources hold the required markup and no banned token (passed, red_assertion) | - | 0.91 | - |
| C-fc0964f4 | web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened | uncovered | - | test_m9_llm_grants::test_a_grant_is_created_for_a_role_and_a_user_revoked_and_deployed[chromium] (no proof that it discriminates (no red, audit or generated record)) | 0.19 | - |
| C-8d6ed0d4 | web-llm › The grants section follows the caller's capabilities › The grants section needs deploy_policy and read_registry | uncovered | - | test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-admin-me2] (no proof that it discriminates (no red, audit or generated record)); test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-editor-me0] (no proof that it discrim... | 0.04 | `e2e/test_l4_c_8d6ed0d4.py`, `.l4-out/e2e/page.html` |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm_grants.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-grants/.l4/ledger/r-20261211T0340Z-1078.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-grants/.l4/ledger/r-20261211T0346Z-0da5.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-grants/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-grants/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `web/src/llm/GrantsSection.tsx` | web | relevant | named in the spec |
| `web/src/llm/ModelsPage.tsx` | web | relevant | named in the spec |
| `web/src/llm/grant-calls.test.ts` |  | relevant | new test file |
| `web/src/llm/grant-names.test.ts` |  | relevant | new test file |
| `web/src/llm/grant-pages.test.ts` |  | relevant | new test file |
| `web/src/llm/grants-sources.test.ts` |  | relevant | new test file |
| `web/src/llm/grants.test.ts` |  | relevant | new test file |
| `web/src/llm/grants.ts` | web | relevant | named in the spec |
| `web/src/llm/messages.ts` | web | relevant | named in the spec |
| `web/src/llm/pages.ts` | web | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/llm/GrantsSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/grants.ts, web/src/llm/messages.ts, web/src/llm/pages.ts

### Tests

4343 of 4343 passed, 0 failed, 0 errored, 0 skipped.
19 of 19 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-79672971 | not_testable | - | - | - | 1 | Q1 and Q2 check the LLM_TABLES constant and the canManageGrants function directly. A browser test can't set those capability combinations, and the e2e support files show no seed users for them.; covered by step 4: web.src.llm.grant-pages.test.ts::C-79672971 Q1 the grants table holds its caption, col... | - |
| C-1d57bde6 | not_testable | - | - | - | 1 | Criterion covers pure unit functions (parseAliasGrant, grantStateText, grantRows, grantBody) run as node unit tests; they are not reachable through the browser UI.; covered by step 4: web.src.llm.grants.test.ts::C-1d57bde6 G1 a grant is read strictly and keeps no extra member, web.src.llm.grants.tes... | - |
| C-65d1102f | not_testable | - | - | - | 1 | The criterion checks the grants.ts API-call functions and llmErrorMessage against an in-process recording fake. It is not a browser-visible outcome, so a Playwright e2e test can't check it.; covered by step 4: web.src.llm.grant-calls.test.ts::C-65d1102f E1 to E3 each grant refusal has its fixed text... | - |
| C-a615a4bc | not_testable | - | - | - | 1 | The criterion checks the LLM_NAMES constants and the source files' tokens and scanner output. A browser test can't observe any of that.; covered by step 4: web.src.llm.grant-names.test.ts::C-a615a4bc N1 N2 the grant names are fixed and no value is a navigation label, web.src.llm.grants-sources.test.... | - |
| C-fc0964f4 | not_testable | - | - | - | 1 | Needs test-plan-browser.md § Browser 1, which isn't shown. The mocked /me and models-page API shapes and the cut-off axe/screenshot helpers are also unknown. | - |
| C-8d6ed0d4 | uncollectable | e2e/test_l4_c_8d6ed0d4.py | - | - | 1 | no test of the new file ran at the merge base (collection error or no test) | - |

## Generated UI tests that were not accepted

- C-8d6ed0d4 (uncollectable after 1 attempt(s)): `e2e/test_l4_c_8d6ed0d4.py`

      The test (at most 200 lines and 6,000 characters):
         1  import os
         2  import urllib.parse
         3
         4  import pytest
         5  from playwright.sync_api import Page, expect
         6
         7  from conftest import login
         8
         9  BASE = os.environ["L4_E2E_BASE_URL"]
        10
        11
        12  def _pick(users, deploy, registry):
        13      for user in users.values():
        14          caps = user.get("capabilities")
        15          if caps is None:
        16              continue
        17          if ("deploy_policy" in caps) == deploy and ("read_registry" in caps) == registry:
        18              return user
        19      return None
        20
        21
        22  def _open_models(page: Page, user: dict):
        23      login(page, user)
        24      grants_requests = []
        25
        26      def on_request(request):
        27          path = urllib.parse.urlsplit(request.url).path
        28          if request.method == "GET" and path.endswith("/model-grants"):
        29              grants_requests.append(request.url)
        30
        31      page.on("request", on_request)
        32      page.goto(BASE + "/admin/models")
        33      page.wait_for_load_state("networkidle")
        34      return grants_requests
        35
        36
        37  @pytest.mark.l4("C-8d6ed0d4")
        38  @pytest.mark.parametrize("deploy,registry", [(False, True), (True, False)])
        39  def test_grants_section_hidden_without_both_capabilities(page: Page, users, deploy, registry):
        40      user = _pick(users, deploy, registry)
        41      if user is None:
        42          pytest.skip("no seed user with this capability combination")
        43      requests = _open_models(page, user)
        44      expect(page.get_by_role("heading", name="Alias grants")).to_have_count(0)
        45      expect(page.get_by_role("form", name="Create grant")).to_have_count(0)
        46      assert requests == []
        47
        48
        49  @pytest.mark.l4("C-8d6ed0d4")
        50  def test_grants_section_shown_with_both_capabilities(page: Page, users):
        51      user = _pick(users, True, True)
        52      if user is None:
        53          pytest.skip("no seed user with both capabilities")
        54      requests = _open_models(page, user)
        55      expect(page.get_by_role("heading", name="Alias grants")).to_be_visible()
        56      expect(page.get_by_role("form", name="Create grant")).to_be_visible()
        57      assert len(requests) == 1

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-79672971 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1d57bde6 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-65d1102f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a615a4bc | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fc0964f4 | ok | 0.190 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8d6ed0d4 | ok | 0.040 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-004 accept C-fc0964f4 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The unit's browser test e2e/test_m9_llm_grants.py, written in the red step of task 4.1 as tasks.md requires, traces C-fc0964f4 and asserts every clause of the THEN in the order of test-plan-browser.md § Browser 1: the malformed role leaves the creation fake at zero hits, ...
- Q-005 accept C-8d6ed0d4 by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The parametrized browser test in e2e/test_m9_llm_grants.py traces C-8d6ed0d4 over the three variants of test-plan-browser.md § Browser 2: EDITOR holds read_registry without deploy_policy, NOREAD holds deploy_policy without read_registry, and ADMIN holds both. For the firs...
- Q-006 accept H-e07e6cc0 by the delegate (claude-fable-5-1 via claude-code): The unit can go on. The hold says C-fc0964f4 has no end-to-end test, but the unit ships one: the first test of e2e/test_m9_llm_grants.py is tagged with the criterion and follows the eight steps of test-plan-browser.md § Browser 1, asserting the refused malformed role, both posted bodies, the four st...
- Q-007 accept H-03addb21 by the delegate (claude-fable-5-1 via claude-code): The unit can go on. The hold says C-8d6ed0d4 has no end-to-end test, but the unit ships one: the parametrized second test of e2e/test_m9_llm_grants.py is tagged with the criterion and runs the three variants of test-plan-browser.md § Browser 2, asserting no Alias grants region and no GET /model-gran...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-79672971 | web-llm › The grants table and the access rule are fixed › The grants table and the access rule are fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-1d57bde6 | web-llm › An alias grant is read strictly and described by its deploy state › An alias grant is read strictly, its form becomes a body and its row says whether it is deployed | pass | pass | the judge passed it and a discriminating test passes |
| C-65d1102f | web-llm › Each alias grant call uses its route and each refusal has its text › The alias grant calls use their routes and each refusal has its fixed text | pass | pass | the judge passed it and a discriminating test passes |
| C-a615a4bc | web-llm › The grant names are fixed and the section source follows the rules › The grant names are fixed and the sources hold the markup the rules require | pass | pass | the judge passed it and a discriminating test passes |
| C-fc0964f4 | web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened | insufficient_evidence | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The unit's browser test e2e/test_m9_llm_grants.py, written in the red step of task 4.1 as tasks.md requires, traces C-fc0964f4 and asserts every clause of the THEN in the order of test-plan-browser.md § Browser ... |
| C-8d6ed0d4 | web-llm › The grants section follows the caller's capabilities › The grants section needs deploy_policy and read_registry | insufficient_evidence | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is satisfied. The parametrized browser test in e2e/test_m9_llm_grants.py traces C-8d6ed0d4 over the three variants of test-plan-browser.md § Browser 2: EDITOR holds read_registry without deploy_policy, NOREAD holds deploy_pol... |

## Findings

- [minor, deterministic] a pre-existing test is flaky on the unit's code: src.grants.policy-memory.test.ts::C-5fed171a: repeated validations and deploys leave memory flat
- [minor, deterministic] a test is ignored as evidence (criterion C-fc0964f4): test_m9_llm_grants::test_a_grant_is_created_for_a_role_and_a_user_revoked_and_deployed[chromium]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8d6ed0d4): test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-admin-me2]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8d6ed0d4): test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-editor-me0]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8d6ed0d4): test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-noread-me1]: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-79672971): No end-to-end test traces criterion C-79672971 (web-llm › The grants table and the access rule are fixed › The grants table and the access rule are fixed); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-1d57bde6): No end-to-end test traces criterion C-1d57bde6 (web-llm › An alias grant is read strictly and described by its deploy state › An alias grant is read strictly, its form becomes a body and its row says whether it is deployed); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-65d1102f): No end-to-end test traces criterion C-65d1102f (web-llm › Each alias grant call uses its route and each refusal has its text › The alias grant calls use their routes and each refusal has its fixed text); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-a615a4bc): No end-to-end test traces criterion C-a615a4bc (web-llm › The grant names are fixed and the section source follows the rules › The grant names are fixed and the sources hold the markup the rules require); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-fc0964f4): The end-to-end test test_m9_llm_grants::test_a_grant_is_created_for_a_role_and_a_user_revoked_and_deployed[chromium] traces criterion C-fc0964f4 (web-llm › An admin creates and revokes alias grants and sees which wait for a deploy › A grant is created for a role and a user, revoked, and its row says whether the deploy happened), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-8d6ed0d4): The end-to-end test test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-admin-me2], test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-editor-me0], test_m9_llm_grants::test_the_grants_section_needs_deploy_policy_and_read_registry[chromium-noread-me1] traces criterion C-8d6ed0d4 (web-llm › The grants section follows the caller's capabilities › The grants section needs deploy_policy and read_registry), but it was never proved to fail without the change (no red, audit or generated record), so it is not evidence; step 5...
- [minor, judge] grantBody trims draft fields without spec basis (spec gap) (criterion C-1d57bde6): The spec requires grantBody to validate the chosen subject against its role/user id pattern and then the model alias against its pattern, but does not state whether leading/trailing whitespace is trimmed. The committed code trims d.role, d.userId and d.modelAlias before pattern matching (web/src/llm/grants.ts grantBody), so a draft such as role ' author ' is accepted. A reasonable implementation could instead reject untrimmed values; no scenario pins down this input.

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.llm.grant-calls.test.ts::C-65d1102f E1 to E3 each grant refusal has its fixed text and earlier texts stay` (task 2.1): passed
- `web.src.llm.grant-calls.test.ts::C-65d1102f L1 the grant list is read in one get of the grants route` (task 2.1): passed
- `web.src.llm.grant-calls.test.ts::C-65d1102f L2 a grant is created with its body and idempotency key` (task 2.1): passed
- `web.src.llm.grant-calls.test.ts::C-65d1102f L3 a grant is revoked by id and must answer that grant` (task 2.1): passed
- `web.src.llm.grant-calls.test.ts::C-65d1102f an engine error passes through each grant call unchanged` (task 2.1): passed
- `web.src.llm.grant-names.test.ts::C-a615a4bc N1 N2 the grant names are fixed and no value is a navigation label` (task 3.1): passed
- `web.src.llm.grant-pages.test.ts::C-79672971 Q1 the grants table holds its caption, columns and empty title` (task 1.1): passed
- `web.src.llm.grant-pages.test.ts::C-79672971 Q2 can manage grants needs deploy policy and read registry` (task 1.1): passed
- `web.src.llm.grants-sources.test.ts::C-a615a4bc N3 the grant sources hold the required markup and no banned token` (task 4.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G1 a grant is read strictly and keeps no extra member` (task 1.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G2 ten malformed grants are refused` (task 1.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G3 each grant states its deploy state and the waiting count follows` (task 1.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G4 the rows name the grant, its subject, alias and state` (task 1.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G5 the body carries only the chosen subject` (task 1.1): passed
- `web.src.llm.grants.test.ts::C-1d57bde6 G6 each bad field is named with its message` (task 1.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.sandbox.deadline.test.ts::C-8bb9cb9b: the watchdog kills a stuck worker and a replacement answers (task 2.1 green attempt 1)
