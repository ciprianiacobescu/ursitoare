# Verification: openspec:add-web-llm-admin-followup-1: PASS (round 1)

traceability: 12/12 criteria covered by a discriminating test

- Base: `40e07ddfa48a899928b99b17da0d397c485fcf7c`
- Head: `43cbcde90051ad284834a4ca4c6d73314e517219`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `d9ffb1ea96b45fce691daed6bff215d41893e2c81bc5b0aba20dda14d05ac300`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0371

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@40e07ddfa4 contained |
| 1 | integrity | ok | 413.3 | 11 sub-checks; scope: 10 changed file(s) |
| 2 | build | ok | 43.8 |  |
| 3 | tests | ok | 664.6 |  |
| 4 | traceability | ok | 0.3 | 12/12 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | ok | 12.8 | 1 not_testable; 1 not_testable covered by step 4: notes, no hold (L4-VER-067); 8 carried from the base (L4-VER-086); e2e support files shown to the writer: 1 |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: web/src/llm/providers.ts |
| 8 | s1 judge | ok | 0.8 | 12/12 criteria judged by jev |
| 9 | judge | ok | 202.3 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261215T0955Z-2f41/047-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261215T0955Z-2f41/048-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261215T0955Z-2f41/049-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261215T0955Z-2f41/050-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261215T0955Z-2f41/051-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261215T0955Z-2f41/052-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261215T0955Z-2f41/053-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 1 task(s): red and green compared |
| test path freeze | ok | 1 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/llm/providers.ts, web/src/llm/register-provider-id.test.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4180 of 4180 base tests pass on the unit's code with its 1 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-b2a18f9a | web-llm › registerProvider refuses a body without a valid provider id before any call — feedback FB-001 › registerProvider refuses a body without a valid provider id before any call | covered | web.src.llm.register-provider-id.test.ts::C-b2a18f9a registerProvider refuses a body without a valid provider id before any call (passed, red_assertion) | - | 0.94 | - |
| C-ccd3b37c | web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed | covered | web.src.llm.pages.test.ts::C-ccd3b37c Q1 the Models entry and title are fixed (passed, pass_to_pass); web.src.llm.pages.test.ts::C-ccd3b37c Q2 the providers table holds its caption, columns and empty title (passed, pass_to_pass); web.src.llm.pages.test.ts::C-ccd3b37c Q3 each access member comes from... | - | 0.88 | - |
| C-9ae405d3 | web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged | covered | web.src.llm.providers.test.ts::C-9ae405d3 A provider view is read strictly and the list is paged (passed, pass_to_pass) | - | 0.90 | - |
| C-d178bbb8 | web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named | covered | web.src.llm.providers.test.ts::C-d178bbb8 A provider form becomes the body and each bad field is named (passed, pass_to_pass) | - | 0.82 | - |
| C-fca2f8ef | web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential | covered | web.src.llm.keys.test.ts::C-fca2f8ef K1 key bodies follow the kind and the typed header (passed, pass_to_pass); web.src.llm.keys.test.ts::C-fca2f8ef K2 the header name is checked before the value (passed, pass_to_pass); web.src.llm.keys.test.ts::C-fca2f8ef K3 a rotation sends only the value (passed,... | - | 0.90 | - |
| C-173fc146 | web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text | covered | web.src.llm.calls.test.ts::C-173fc146 C1 to C3 the calls use their routes, bodies and keys (passed, pass_to_pass); web.src.llm.calls.test.ts::C-173fc146 E1 to E20 each refusal has its fixed text (passed, pass_to_pass); web.src.llm.calls.test.ts::C-173fc146 X1 to X6 bad ids, keys and bodies reject be... | - | 0.83 | - |
| C-9a4e5247 | web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require | covered | web.src.llm.llm-sources.test.ts::C-9a4e5247 N3 the models feature file registers the page (passed, pass_to_pass); web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 no page source holds a banned token or a rule hit (passed, pass_to_pass); web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 the page sources h... | - | 0.79 | - |
| C-71680526 | web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser | covered | test_m9_llm_models::test_empty_tenant_registers_a_provider_and_stores_its_key[chromium] (passed, pass_to_pass) | - | 0.76 | - |
| C-3f0f69a0 | web-llm › The sections and the navigation follow the caller's capabilities › Models appears only for edit_profile and the provider controls only for manage_credentials | covered | test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] (passed, pass_to_pass); test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-edit] (passed, pass_to_pass); test_m9_llm_models::test_capabilities_decide_the_models_controls[chromium-full] (passed, pass_to_pass); test_... | - | 0.91 | - |
| C-6e420a59 | web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind | covered | test_m9_llm_models::test_a_failed_key_submit_leaves_nothing_behind[chromium] (passed, pass_to_pass) | - | 0.67 | - |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | covered | web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed (passed, pass_to_pass); web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups (passed, pass_to_pass); web.src.app.nav-models.test.ts::C-e722bbf4 the map holds eleven ids an... | - | 0.91 | - |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | covered | web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups (passed, pass_to_pass); web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (passed... | - | 0.94 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/llm/providers.ts

### Tests

4368 of 4368 passed, 0 failed, 0 errored, 0 skipped.
1 of 1 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-ccd3b37c | carried | - | - | - | 0 | carried from the base: web.src.llm.pages.test.ts::C-ccd3b37c Q1 the Models entry and title are fixed, web.src.llm.pages.test.ts::C-ccd3b37c Q2 the providers table holds its caption, columns and empty title, web.src.llm.pages.test.ts::C-ccd3b37c Q3 each access member comes from its own capability (+1... | - |
| C-9ae405d3 | carried | - | - | - | 0 | carried from the base: web.src.llm.providers.test.ts::C-9ae405d3 A provider view is read strictly and the list is paged (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-d178bbb8 | carried | - | - | - | 0 | carried from the base: web.src.llm.providers.test.ts::C-d178bbb8 A provider form becomes the body and each bad field is named (the scenario and these tests are the base's, and they pass); a note, not a hold (L4-VER-086) | - |
| C-fca2f8ef | carried | - | - | - | 0 | carried from the base: web.src.llm.keys.test.ts::C-fca2f8ef K1 key bodies follow the kind and the typed header, web.src.llm.keys.test.ts::C-fca2f8ef K2 the header name is checked before the value, web.src.llm.keys.test.ts::C-fca2f8ef K3 a rotation sends only the value (+1 more) (the scenario and the... | - |
| C-173fc146 | carried | - | - | - | 0 | carried from the base: web.src.llm.calls.test.ts::C-173fc146 C1 to C3 the calls use their routes, bodies and keys, web.src.llm.calls.test.ts::C-173fc146 E1 to E20 each refusal has its fixed text, web.src.llm.calls.test.ts::C-173fc146 X1 to X6 bad ids, keys and bodies reject before the answer (the sc... | - |
| C-9a4e5247 | carried | - | - | - | 0 | carried from the base: web.src.llm.llm-sources.test.ts::C-9a4e5247 N3 the models feature file registers the page, web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 no page source holds a banned token or a rule hit, web.src.llm.llm-sources.test.ts::C-9a4e5247 N4 the page sources hold the required markup... | - |
| C-e722bbf4 | carried | - | - | - | 0 | carried from the base: web.src.app.nav-group-map.test.ts::C-e722bbf4 the group labels are fixed, web.src.app.nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups, web.src.app.nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes t... | - |
| C-4ef0679b | carried | - | - | - | 0 | carried from the base: web.src.app.nav-groups.test.ts::C-4ef0679b G1 carol's ten entries form three groups, web.src.app.nav-groups.test.ts::C-4ef0679b G2 and G3 leave out empty groups, web.src.app.nav-groups.test.ts::C-4ef0679b G5 an unknown id goes to more after build (+3 more) (the scenario and th... | - |
| C-b2a18f9a | not_testable | - | - | - | 1 | Unit-level contract of registerProvider (RangeError, zero calls to an injected api.post); not observable through the browser UI.; covered by step 4: web.src.llm.register-provider-id.test.ts::C-b2a18f9a registerProvider refuses a body without a valid provider id before any call; a note, not a hold (L... | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-b2a18f9a | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ccd3b37c | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9ae405d3 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d178bbb8 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fca2f8ef | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-173fc146 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9a4e5247 | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-71680526 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3f0f69a0 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6e420a59 | ok | 0.670 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e722bbf4 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4ef0679b | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-b2a18f9a | web-llm › registerProvider refuses a body without a valid provider id before any call — feedback FB-001 › registerProvider refuses a body without a valid provider id before any call | pass | pass | the judge passed it and a discriminating test passes |
| C-ccd3b37c | web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-9ae405d3 | web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged | pass | pass | the judge passed it and a discriminating test passes |
| C-d178bbb8 | web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named | pass | pass | the judge passed it and a discriminating test passes |
| C-fca2f8ef | web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential | pass | pass | the judge passed it and a discriminating test passes |
| C-173fc146 | web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text | pass | pass | the judge passed it and a discriminating test passes |
| C-9a4e5247 | web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require | pass | pass | the judge passed it and a discriminating test passes |
| C-71680526 | web-llm › A UI-only admin registers a provider, stores its key and reaches Profiles › An admin of an empty tenant registers a provider and stores its key in the browser | pass | pass | the judge passed it and a discriminating test passes |
| C-3f0f69a0 | web-llm › The sections and the navigation follow the caller's capabilities › Models appears only for edit_profile and the provider controls only for manage_credentials | pass | pass | the judge passed it and a discriminating test passes |
| C-6e420a59 | web-llm › A key stays write-only whatever the answer › A failed key submit leaves nothing behind | pass | pass | the judge passed it and a discriminating test passes |
| C-e722bbf4 | web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-4ef0679b | web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b2a18f9a): No end-to-end test traces criterion C-b2a18f9a (web-llm › registerProvider refuses a body without a valid provider id before any call — feedback FB-001 › registerProvider refuses a body without a valid provider id before any call); step 5 generates one.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-ccd3b37c): No end-to-end test traces criterion C-ccd3b37c (web-llm › The Models page is one navigation entry gated by edit_profile › The Models entry, the access and the search values are fixed); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9ae405d3): No end-to-end test traces criterion C-9ae405d3 (web-llm › A provider is read strictly from its view › A provider view is read strictly and the list is paged); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-d178bbb8): No end-to-end test traces criterion C-d178bbb8 (web-llm › A provider form becomes the registration body with its region and optional base path › A provider form becomes the body and each bad field is named); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-fca2f8ef): No end-to-end test traces criterion C-fca2f8ef (web-llm › A key is shaped by the provider kind and never kept › A key body follows the kind and the key texts follow the credential); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-173fc146): No end-to-end test traces criterion C-173fc146 (web-llm › Each call uses its route and each refusal has its text › The calls use their routes and each refusal has its fixed text); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-9a4e5247): No end-to-end test traces criterion C-9a4e5247 (web-llm › The names are fixed and the page sources follow the rules › The names are fixed and the sources hold the markup the rules require); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e722bbf4): No end-to-end test traces criterion C-e722bbf4 (web-shell › Navigation entries are grouped by a fixed map › The map covers every navigation id and nothing else); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4ef0679b): No end-to-end test traces criterion C-4ef0679b (web-shell › Navigation entries are grouped by a fixed map › Entries are grouped, ordered and passed through); it is unchanged on the base and its base tests pass, so step 5 generates none (L4-VER-086).

## Feedback

- FB-001: addressed at 43cbcde900: web/src/llm/providers.ts:270-272

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.llm.register-provider-id.test.ts::C-b2a18f9a registerProvider refuses a body without a valid provider id before any call` (task 1.1): passed
