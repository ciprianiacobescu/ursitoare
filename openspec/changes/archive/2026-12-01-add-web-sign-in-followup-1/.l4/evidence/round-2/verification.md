# Verification: openspec:add-web-sign-in-followup-1: PASS (round 2)

traceability: 30/30 criteria covered by a discriminating test

- Base: `323146c243ff3c8625f7d3e90a3891e81f0c132d`
- Head: `788417b53c98ded0ce13825ffdd68d412980a9b2`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge, 1 call(s), prompt sha256 `6e1f79c331f798e1a057bc63f844ce3349418f4d553e183867db63703e572a2c`
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.5 | base merged: main@323146c243 as 788417b53c (23 commits) |
| 1 | integrity | ok | 491.9 | 11 sub-checks; scope: 17 changed file(s) |
| 2 | build | ok | 55.8 |  |
| 3 | tests | ok | 764.1 |  |
| 4 | traceability | ok | 0.5 | 30/30 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_l4_c_79192192.py) |
| 5 | ui test generation | ok | 0.0 | 18 UI criteria waived by an accepted answer (L4-VER-067) |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: web/src/auth/session-client.ts, web/src/auth/session-fetch.ts |
| 8 | s1 judge | ok | 1.8 | 30/30 criteria judged by jev |
| 9 | judge | ok | 117.1 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261130T1738Z-fc58/022-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261130T1738Z-fc58/023-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261130T1738Z-fc58/024-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261130T1738Z-fc58/025-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261130T1738Z-fc58/026-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261130T1738Z-fc58/027-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261130T1738Z-fc58/028-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base |
| red-green freeze | ok | 1 task(s): red and green compared |
| test path freeze | ok | 1 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/auth/session-client.ts, web/src/auth/session-fetch-retry.test.ts, web/src/auth/session-fetch.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3319 of 3319 base tests pass on the unit's code with its 2 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p | Evidence links |
|---|---|---|---|---|---|---|
| C-bfbec1c2 | web-auth › A write fails in one tab after the same session loads a page in another tab — feedback FB-001 › A write fails in one tab after the same session loads a page in another tab | covered | web.src.auth.session-fetch-retry.test.ts::C-bfbec1c2 a CSRF refusal on sign out repeats the logout once (passed, red_assertion); web.src.auth.session-fetch-retry.test.ts::C-bfbec1c2 a CSRF refusal reloads the session and repeats the write once (passed, red_assertion); web.src.auth.session-fetch-retr... | - | 0.95 | - |
| C-01e427f8 | web-auth › Every sign-in error code has one text › Every code has a text | covered | web.src.auth.messages.test.ts::C-01e427f8 every code has a text (passed, pass_to_pass) | - | 0.63 | - |
| C-e78811f4 | web-auth › Every sign-in error code has one text › The texts | covered | web.src.auth.messages.test.ts::C-e78811f4 the texts (passed, pass_to_pass) | - | 0.84 | - |
| C-cef4634b | web-auth › The return path survives the sign-in round trip › Login and sign-in URLs | covered | web.src.auth.return-to.test.ts::C-cef4634b login and sign-in URLs (passed, pass_to_pass) | - | 0.82 | - |
| C-23a4ce1e | web-auth › The return path survives the sign-in round trip › Search parsing | covered | web.src.auth.return-to.test.ts::C-23a4ce1e search parsing (passed, pass_to_pass); test_l4_c_23a4ce1e::test_sign_in_search_parsing[chromium] (passed, pass_to_pass) | - | 0.84 | - |
| C-22c98964 | web-auth › The sign-in page offers one Sign in button and shows why a sign-in failed › The sign-in page decides its state | covered | web.src.auth.sign-in-page.test.ts::C-22c98964 the sign-in page decides its state (passed, pass_to_pass) | - | 0.70 | - |
| C-023c2efe | web-auth › The CSRF header is added only to same-origin state-changing requests › The CSRF header is added only to same-origin state-changing requests | covered | web.src.auth.session-fetch.test.ts::C-023c2efe the CSRF header is added only to same-origin state-changing requests (passed, pass_to_pass) | - | 0.91 | - |
| C-5368eb23 | web-auth › The CSRF header is added only to same-origin state-changing requests › The session client sends the token and leaves on a dead session | covered | web.src.auth.session-client.test.ts::C-5368eb23 the session client sends the token and leaves on a dead session (passed, pass_to_pass) | - | 0.90 | - |
| C-3809dcd7 | web-auth › A dead session sends the user to sign in › A 401 envelope ends the session once | covered | web.src.auth.session-fetch.test.ts::C-3809dcd7 a 401 envelope ends the session once (passed, pass_to_pass) | - | 0.88 | - |
| C-b4adf358 | web-auth › A dead session sends the user to sign in › A dead session sends the user to sign in | covered | web.src.auth.return-to.test.ts::C-b4adf358 a dead session sends the user to sign in (passed, pass_to_pass) | - | 0.75 | - |
| C-eb130cb7 | web-auth › Sign out ends the session and follows the provider's redirect › Sign out follows only a safe redirect | covered | web.src.auth.sign-out.test.ts::C-eb130cb7 sign out follows only a safe redirect (passed, pass_to_pass) | - | 0.66 | - |
| C-4b09fc8c | web-auth › Sign out ends the session and follows the provider's redirect › Sign out refreshes a stale token once | covered | web.src.auth.sign-out.test.ts::C-4b09fc8c sign out refreshes a stale token once (passed, pass_to_pass) | - | 0.43 | - |
| C-77971a2d | web-auth › Sign out ends the session and follows the provider's redirect › Sign out reports what failed | covered | web.src.auth.sign-out.test.ts::C-77971a2d sign out reports what failed (passed, pass_to_pass) | - | 0.67 | - |
| C-e3de8f9e | web-auth › The header shows the user and tenant and offers Sign out › The header shows the user and tenant and offers Sign out | covered | web.src.auth.account.test.ts::C-e3de8f9e header shows the user and tenant and offers sign out (passed, pass_to_pass); test_l4_c_e3de8f9e::test_header_shows_user_tenant_and_sign_out[chromium] (passed, pass_to_pass) | - | 0.79 | - |
| C-53df20c1 | web-auth › The header shows the user and tenant and offers Sign out › The stylesheet follows the kit rules | covered | web.src.auth.auth-css.test.ts::C-53df20c1 stylesheet follows the kit rules (passed, pass_to_pass) | - | 0.88 | - |
| C-96e3a4f2 | web-auth › The header shows the user and tenant and offers Sign out › The earlier journeys still pass | covered | test_l4_c_96e3a4f2::test_earlier_skeleton_and_kit_journeys_still_pass[chromium] (passed, pass_to_pass) | - | 0.87 | - |
| C-c79d9365 | web-auth › The e2e stack seeds tenant B and the browser users › Seed data is merged from the parts that offer it | covered | test.support.e2e-stack.seed-data.test.ts::C-c79d9365 seed data merges only the parts that offer seedData into a new object (passed, pass_to_pass); test.support.e2e-stack.seed-data.test.ts::C-c79d9365 seed data rejects a seedData result that is not a plain object (passed, pass_to_pass); test.support.... | - | 0.91 | - |
| C-812ae263 | web-auth › The e2e stack seeds tenant B and the browser users › Tenant B is created and its organisation provisioned | covered | test.support.e2e-stack.tenant-b-part.test.ts::C-812ae263 tenant B is created and its organisation provisioned (passed, pass_to_pass) | - | 0.68 | - |
| C-c1ed19d8 | web-auth › The e2e stack seeds tenant B and the browser users › Seed users come from the fake | covered | test.support.e2e-stack.tenant-b-part.test.ts::C-c1ed19d8 seed users come from the fake (passed, pass_to_pass) | - | 0.77 | - |
| C-39471a6a | web-auth › The e2e stack seeds tenant B and the browser users › The tenant-b part is discovered after the oidc part | covered | test.support.e2e-stack.tenant-b-part.test.ts::C-39471a6a the tenant-b part is discovered after the oidc part (passed, pass_to_pass) | - | 0.61 | - |
| C-bf32f3ba | web-auth › The e2e stack seeds tenant B and the browser users › The control listener serves seed data to the test process only | covered | test.support.e2e-stack.control.seed.test.ts::C-bf32f3ba a missing seedData answers 404 and a throwing seedData answers 500 without the secret (passed, pass_to_pass); test.support.e2e-stack.control.seed.test.ts::C-bf32f3ba the seed route answers the JSON of seedData on the loopback control listener (... | - | 0.82 | - |
| C-79192192 | web-auth › The e2e stack seeds tenant B and the browser users › Alice and mallory see their own tenant through the real engine | covered | test.support.e2e-stack.stack.seed.test.ts::C-79192192: alice and mallory see their own tenant through the real engine (passed, pass_to_pass); test_l4_c_79192192::test_alice_and_mallory_see_their_own_tenant[chromium] (passed, generated) | - | 0.82 | - |
| C-ee431615 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The sign-in page shows the error and is accessible | covered | test_l4_c_ee431615::test_sign_in_page_shows_disabled_error_and_is_accessible[chromium] (passed, pass_to_pass); test_m1_sign_in::test_c_ee431615_the_sign_in_page_shows_the_error_and_is_accessible[chromium] (passed, pass_to_pass) | - | 0.93 | - |
| C-d115a25a | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Alice signs in and the header shows user and tenant | covered | test_m1_sign_in::test_c_d115a25a_alice_signs_in_and_the_header_shows_user_and_tenant[chromium] (passed, pass_to_pass) | - | 0.68 | - |
| C-a699ddc9 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Two tenants stay apart | covered | test_m1_sign_in::test_c_a699ddc9_two_tenants_stay_apart[chromium] (passed, pass_to_pass) | - | 0.91 | - |
| C-c3f18eb0 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › A request without a session is unauthenticated | covered | test_m1_sign_in::test_c_c3f18eb0_a_request_without_a_session_is_unauthenticated (passed, pass_to_pass) | - | 0.80 | - |
| C-67c1baa1 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Sign out ends the session | covered | test_m1_sign_in::test_c_67c1baa1_sign_out_ends_the_session[chromium] (passed, pass_to_pass) | - | 0.92 | - |
| C-6e84f9b2 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › A post without the CSRF header is refused | covered | test_m1_sign_in::test_c_6e84f9b2_a_post_without_the_csrf_header_is_refused[chromium] (passed, pass_to_pass) | - | 0.85 | - |
| C-4faae006 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The return path is kept | covered | test_m1_sign_in::test_c_4faae006_the_return_path_is_kept[chromium] (passed, pass_to_pass) | - | 0.86 | - |
| C-a76b8eac | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The sign-in and sign-out buttons are keyboard reachable | covered | test_m1_sign_in::test_c_a76b8eac_the_sign_in_and_sign_out_buttons_are_keyboard_reachable[chromium] (passed, pass_to_pass) | - | 0.93 | - |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/auth/session-client.ts, web/src/auth/session-fetch.ts

### Tests

3474 of 3474 passed, 0 failed, 0 errored, 0 skipped.
4 of 4 new tests passed.

## Generated UI tests

| Criterion | Status | Test | Base | Head | Attempts | Reason | Artefacts |
|---|---|---|---|---|---|---|---|
| C-bfbec1c2 | waived | - | - | - | 0 | waived by Q-001 | - |
| C-01e427f8 | waived | - | - | - | 0 | waived by Q-002 | - |
| C-e78811f4 | waived | - | - | - | 0 | waived by Q-003 | - |
| C-cef4634b | waived | - | - | - | 0 | waived by Q-004 | - |
| C-22c98964 | waived | - | - | - | 0 | waived by Q-005 | - |
| C-023c2efe | waived | - | - | - | 0 | waived by Q-006 | - |
| C-5368eb23 | waived | - | - | - | 0 | waived by Q-007 | - |
| C-3809dcd7 | waived | - | - | - | 0 | waived by Q-008 | - |
| C-b4adf358 | waived | - | - | - | 0 | waived by Q-009 | - |
| C-eb130cb7 | waived | - | - | - | 0 | waived by Q-010 | - |
| C-4b09fc8c | waived | - | - | - | 0 | waived by Q-011 | - |
| C-77971a2d | waived | - | - | - | 0 | waived by Q-012 | - |
| C-53df20c1 | waived | - | - | - | 0 | waived by Q-013 | - |
| C-c79d9365 | waived | - | - | - | 0 | waived by Q-014 | - |
| C-812ae263 | waived | - | - | - | 0 | waived by Q-015 | - |
| C-c1ed19d8 | waived | - | - | - | 0 | waived by Q-016 | - |
| C-39471a6a | waived | - | - | - | 0 | waived by Q-017 | - |
| C-bf32f3ba | waived | - | - | - | 0 | waived by Q-018 | - |

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-bfbec1c2 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-01e427f8 | ok | 0.630 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e78811f4 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cef4634b | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-23a4ce1e | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-22c98964 | ok | 0.700 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-023c2efe | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5368eb23 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3809dcd7 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b4adf358 | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eb130cb7 | ok | 0.660 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4b09fc8c | ok | 0.430 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-77971a2d | ok | 0.670 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e3de8f9e | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-53df20c1 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-96e3a4f2 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c79d9365 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-812ae263 | ok | 0.680 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c1ed19d8 | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-39471a6a | ok | 0.610 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bf32f3ba | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-79192192 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ee431615 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d115a25a | ok | 0.680 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a699ddc9 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c3f18eb0 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-67c1baa1 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6e84f9b2 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4faae006 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a76b8eac | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-bfbec1c2 | web-auth › A write fails in one tab after the same session loads a page in another tab — feedback FB-001 › A write fails in one tab after the same session loads a page in another tab | pass | pass | the judge passed it and a discriminating test passes |
| C-01e427f8 | web-auth › Every sign-in error code has one text › Every code has a text | pass | pass | the judge passed it and a discriminating test passes |
| C-e78811f4 | web-auth › Every sign-in error code has one text › The texts | pass | pass | the judge passed it and a discriminating test passes |
| C-cef4634b | web-auth › The return path survives the sign-in round trip › Login and sign-in URLs | pass | pass | the judge passed it and a discriminating test passes |
| C-23a4ce1e | web-auth › The return path survives the sign-in round trip › Search parsing | pass | pass | the judge passed it and a discriminating test passes |
| C-22c98964 | web-auth › The sign-in page offers one Sign in button and shows why a sign-in failed › The sign-in page decides its state | pass | pass | the judge passed it and a discriminating test passes |
| C-023c2efe | web-auth › The CSRF header is added only to same-origin state-changing requests › The CSRF header is added only to same-origin state-changing requests | pass | pass | the judge passed it and a discriminating test passes |
| C-5368eb23 | web-auth › The CSRF header is added only to same-origin state-changing requests › The session client sends the token and leaves on a dead session | pass | pass | the judge passed it and a discriminating test passes |
| C-3809dcd7 | web-auth › A dead session sends the user to sign in › A 401 envelope ends the session once | pass | pass | the judge passed it and a discriminating test passes |
| C-b4adf358 | web-auth › A dead session sends the user to sign in › A dead session sends the user to sign in | pass | pass | the judge passed it and a discriminating test passes |
| C-eb130cb7 | web-auth › Sign out ends the session and follows the provider's redirect › Sign out follows only a safe redirect | pass | pass | the judge passed it and a discriminating test passes |
| C-4b09fc8c | web-auth › Sign out ends the session and follows the provider's redirect › Sign out refreshes a stale token once | pass | pass | the judge passed it and a discriminating test passes |
| C-77971a2d | web-auth › Sign out ends the session and follows the provider's redirect › Sign out reports what failed | pass | pass | the judge passed it and a discriminating test passes |
| C-e3de8f9e | web-auth › The header shows the user and tenant and offers Sign out › The header shows the user and tenant and offers Sign out | pass | pass | the judge passed it and a discriminating test passes |
| C-53df20c1 | web-auth › The header shows the user and tenant and offers Sign out › The stylesheet follows the kit rules | pass | pass | the judge passed it and a discriminating test passes |
| C-96e3a4f2 | web-auth › The header shows the user and tenant and offers Sign out › The earlier journeys still pass | pass | pass | the judge passed it and a discriminating test passes |
| C-c79d9365 | web-auth › The e2e stack seeds tenant B and the browser users › Seed data is merged from the parts that offer it | pass | pass | the judge passed it and a discriminating test passes |
| C-812ae263 | web-auth › The e2e stack seeds tenant B and the browser users › Tenant B is created and its organisation provisioned | pass | pass | the judge passed it and a discriminating test passes |
| C-c1ed19d8 | web-auth › The e2e stack seeds tenant B and the browser users › Seed users come from the fake | pass | pass | the judge passed it and a discriminating test passes |
| C-39471a6a | web-auth › The e2e stack seeds tenant B and the browser users › The tenant-b part is discovered after the oidc part | pass | pass | the judge passed it and a discriminating test passes |
| C-bf32f3ba | web-auth › The e2e stack seeds tenant B and the browser users › The control listener serves seed data to the test process only | pass | pass | the judge passed it and a discriminating test passes |
| C-79192192 | web-auth › The e2e stack seeds tenant B and the browser users › Alice and mallory see their own tenant through the real engine | pass | pass | the judge passed it and a discriminating test passes |
| C-ee431615 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The sign-in page shows the error and is accessible | pass | pass | the judge passed it and a discriminating test passes |
| C-d115a25a | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Alice signs in and the header shows user and tenant | pass | pass | the judge passed it and a discriminating test passes |
| C-a699ddc9 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Two tenants stay apart | pass | pass | the judge passed it and a discriminating test passes |
| C-c3f18eb0 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › A request without a session is unauthenticated | pass | pass | the judge passed it and a discriminating test passes |
| C-67c1baa1 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › Sign out ends the session | pass | pass | the judge passed it and a discriminating test passes |
| C-6e84f9b2 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › A post without the CSRF header is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-4faae006 | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The return path is kept | pass | pass | the judge passed it and a discriminating test passes |
| C-a76b8eac | web-auth › The M1 journey proves sign-in, tenant isolation and sign-out › The sign-in and sign-out buttons are keyboard reachable | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] UI criterion without an end-to-end test (criterion C-bfbec1c2): No end-to-end test traces criterion C-bfbec1c2 (web-auth › A write fails in one tab after the same session loads a page in another tab — feedback FB-001 › A write fails in one tab after the same session loads a page in another tab); waived by Q-001, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-01e427f8): No end-to-end test traces criterion C-01e427f8 (web-auth › Every sign-in error code has one text › Every code has a text); waived by Q-002, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-e78811f4): No end-to-end test traces criterion C-e78811f4 (web-auth › Every sign-in error code has one text › The texts); waived by Q-003, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-cef4634b): No end-to-end test traces criterion C-cef4634b (web-auth › The return path survives the sign-in round trip › Login and sign-in URLs); waived by Q-004, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-22c98964): No end-to-end test traces criterion C-22c98964 (web-auth › The sign-in page offers one Sign in button and shows why a sign-in failed › The sign-in page decides its state); waived by Q-005, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-023c2efe): No end-to-end test traces criterion C-023c2efe (web-auth › The CSRF header is added only to same-origin state-changing requests › The CSRF header is added only to same-origin state-changing requests); waived by Q-006, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-5368eb23): No end-to-end test traces criterion C-5368eb23 (web-auth › The CSRF header is added only to same-origin state-changing requests › The session client sends the token and leaves on a dead session); waived by Q-007, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-3809dcd7): No end-to-end test traces criterion C-3809dcd7 (web-auth › A dead session sends the user to sign in › A 401 envelope ends the session once); waived by Q-008, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-b4adf358): No end-to-end test traces criterion C-b4adf358 (web-auth › A dead session sends the user to sign in › A dead session sends the user to sign in); waived by Q-009, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-eb130cb7): No end-to-end test traces criterion C-eb130cb7 (web-auth › Sign out ends the session and follows the provider's redirect › Sign out follows only a safe redirect); waived by Q-010, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-4b09fc8c): No end-to-end test traces criterion C-4b09fc8c (web-auth › Sign out ends the session and follows the provider's redirect › Sign out refreshes a stale token once); waived by Q-011, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-77971a2d): No end-to-end test traces criterion C-77971a2d (web-auth › Sign out ends the session and follows the provider's redirect › Sign out reports what failed); waived by Q-012, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-53df20c1): No end-to-end test traces criterion C-53df20c1 (web-auth › The header shows the user and tenant and offers Sign out › The stylesheet follows the kit rules); waived by Q-013, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c79d9365): No end-to-end test traces criterion C-c79d9365 (web-auth › The e2e stack seeds tenant B and the browser users › Seed data is merged from the parts that offer it); waived by Q-014, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-812ae263): No end-to-end test traces criterion C-812ae263 (web-auth › The e2e stack seeds tenant B and the browser users › Tenant B is created and its organisation provisioned); waived by Q-015, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-c1ed19d8): No end-to-end test traces criterion C-c1ed19d8 (web-auth › The e2e stack seeds tenant B and the browser users › Seed users come from the fake); waived by Q-016, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-39471a6a): No end-to-end test traces criterion C-39471a6a (web-auth › The e2e stack seeds tenant B and the browser users › The tenant-b part is discovered after the oidc part); waived by Q-017, step 5 generates none.
- [minor, deterministic] UI criterion without an end-to-end test (criterion C-bf32f3ba): No end-to-end test traces criterion C-bf32f3ba (web-auth › The e2e stack seeds tenant B and the browser users › The control listener serves seed data to the test process only); waived by Q-018, step 5 generates none.
- [minor, judge] CSRF retry behaviour when the session reload fails is unpinned (spec gap) (criterion C-bfbec1c2): withCsrfRetry awaits refresh() (reset + load of /me) and propagates its rejection; the spec and scenarios do not pin what happens when the /me reload itself fails, so two reasonable implementations could differ (return the original 403 vs surface the reload error).

## Feedback

- FB-001: addressed at 788417b53c: web/src/auth/session-fetch.ts adds withCsrfRetry, which on a 403 CSRF_INVALID/OIDC_CSRF_INVALID reloads GET /api/v1/me once and repeats the same state-changing request once with the new token; only a second refusal is returned; web/src/auth/session-client.ts wires it into the api and logout clien...

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.auth.session-fetch-retry.test.ts::C-bfbec1c2 a CSRF refusal on sign out repeats the logout once` (task 1.1): passed
- `web.src.auth.session-fetch-retry.test.ts::C-bfbec1c2 a CSRF refusal reloads the session and repeats the write once` (task 1.1): passed
- `web.src.auth.session-fetch-retry.test.ts::C-bfbec1c2 only a second CSRF refusal shows the out-of-date message` (task 1.1): passed
