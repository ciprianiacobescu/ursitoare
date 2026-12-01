# Verification: openspec:add-keycloak-realm-followup-1: PASS (round 1)

traceability: 11/11 criteria covered by a discriminating test

- Base: `323146c243ff3c8625f7d3e90a3891e81f0c132d`
- Head: `75b67d636509f32e6502a854d5fa5d2fd9041768`
- Implementer profiles: deepseek-free, beam
- Judge: nemotron-judge, 2 call(s), prompt sha256 `8ab3663937db03a62e1b1061aa5df8eab283266b89c409156fc38335f1ac2259`
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 0, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), beam reflection (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@323146c243 as 75b67d6365 (5 commits) |
| 1 | integrity | ok | 317.7 | 11 sub-checks; scope: 14 changed file(s) |
| 2 | build | ok | 37.6 |  |
| 3 | tests | ok | 525.7 |  |
| 4 | traceability | ok | 0.2 | 11/11 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | 100.0% of the changed executable lines ran |
| 8 | s1 judge | ok | 0.7 | 10/11 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 183.9 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261130T2025Z-2a5f/026-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261130T2025Z-2a5f/027-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261130T2025Z-2a5f/028-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261130T2025Z-2a5f/029-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261130T2025Z-2a5f/030-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261130T2025Z-2a5f/031-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261130T2025Z-2a5f/032-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 1 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 1 task(s): red and green compared |
| test path freeze | ok | 2 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | skipped | no production file changed |
| suppressions | skipped | not checked: python only; changed files outside it: test/deploy/initdb-keycloak-executable.test.ts, test/deploy/realm-first-password.test.ts, test/deploy/realm-template.test.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3319 of 3319 base tests pass on the unit's code with its 2 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test/deploy/realm-template.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-834fdff6 | deploy-keycloak › The first user changes the init-secrets password at first sign-in — feedback FB-001 › The first user changes the init-secrets password at first sign-in | covered | test.deploy.realm-first-password.test.ts::C-834fdff6 the first user changes the init-secrets password at first sign-in (passed, red_assertion) | - | 0.92 |
| C-32ad3ca4 | deploy-keycloak › The realm template takes its values from six placeholders › The constants, the reader and the substitution | covered | test.deploy.realm-render.test.ts::C-32ad3ca4 the constants, the reader and the substitution (passed, pass_to_pass) | - | 0.94 |
| C-bc176b5f | deploy-keycloak › The realm template takes its values from six placeholders › The committed template names the six placeholders and renders with test values | covered | test.deploy.realm-template.test.ts::C-bc176b5f the committed template names the six placeholders and renders with test values (passed, pass_to_pass) | - | 0.92 |
| C-998a2d20 | deploy-keycloak › The realm holds the organization, the groups, two clients and the first user › The committed template is the realm of the test plan | covered | test.deploy.realm-template.test.ts::C-998a2d20 the committed template is the realm of the test plan (passed, pass_to_pass) | - | 0.94 |
| C-a1c5860f | deploy-keycloak › The realm binds a one-page browser flow › The bound browser flow has no organization step | covered | test.deploy.realm-template.test.ts::C-a1c5860f the bound browser flow has no organization step (passed, pass_to_pass) | - | 0.79 |
| C-cdf2b51e | deploy-keycloak › realmClaimProblems lists each way the realm could stop emitting what the engine reads › Each broken rule gives its own problem | covered | test.deploy.realm-claims.test.ts::C-cdf2b51e each broken rule gives its own problem (passed, pass_to_pass) | - | 0.84 |
| C-87ac6333 | deploy-keycloak › realmClaimProblems lists each way the realm could stop emitting what the engine reads › A non-object, an empty object and a leftover placeholder | covered | test.deploy.realm-claims.test.ts::C-87ac6333 a non-object, an empty object and a leftover placeholder (passed, pass_to_pass) | - | 0.77 |
| C-a612c0ca | deploy-keycloak › The realm's claims have the shape the fake OIDC contract and the engine expect › The realm's claims have the fake's shapes and the engine reads them | covered | test.deploy.realm-fake.test.ts::C-a612c0ca the realm's claims have the fake's shapes and the engine reads them (passed, pass_to_pass) | - | - |
| C-1aae0873 | deploy-keycloak › The realm values come from the first-run files › init-secrets files fill the realm | covered | test.deploy.realm-secrets.test.ts::C-1aae0873 init-secrets files fill the realm (passed, pass_to_pass) | - | 0.88 |
| C-ac7f4766 | deploy-keycloak › Keycloak's role and database are created from the secret file › The init script creates exactly the role and database from the secret file | covered | test.deploy.initdb-keycloak.test.ts::C-ac7f4766 the init script creates exactly the role and database from the secret file (passed, pass_to_pass) | - | 0.85 |
| C-e7a41fbe | deploy-keycloak › Keycloak's role and database are created from the secret file › Each deviation of the init script gives its own problem | covered | test.deploy.initdb-keycloak.test.ts::C-e7a41fbe each deviation of the init script gives its own problem (passed, pass_to_pass) | - | 0.89 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

100.0% of the changed executable lines ran.

| Function | Status | Lines run | Tests |
|---|---|---|---|

### Tests

3472 of 3472 passed, 0 failed, 0 errored, 0 skipped.
1 of 1 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-834fdff6 | ok | 0.920 | jev-1.13.0 | jev | - |
| C-32ad3ca4 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bc176b5f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-998a2d20 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a1c5860f | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cdf2b51e | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-87ac6333 | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a612c0ca | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-1aae0873 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ac7f4766 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e7a41fbe | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-834fdff6 | deploy-keycloak › The first user changes the init-secrets password at first sign-in — feedback FB-001 › The first user changes the init-secrets password at first sign-in | pass | pass | the judge passed it and a discriminating test passes |
| C-32ad3ca4 | deploy-keycloak › The realm template takes its values from six placeholders › The constants, the reader and the substitution | pass | pass | the judge passed it and a discriminating test passes |
| C-bc176b5f | deploy-keycloak › The realm template takes its values from six placeholders › The committed template names the six placeholders and renders with test values | pass | pass | the judge passed it and a discriminating test passes |
| C-998a2d20 | deploy-keycloak › The realm holds the organization, the groups, two clients and the first user › The committed template is the realm of the test plan | pass | pass | the judge passed it and a discriminating test passes |
| C-a1c5860f | deploy-keycloak › The realm binds a one-page browser flow › The bound browser flow has no organization step | pass | pass | the judge passed it and a discriminating test passes |
| C-cdf2b51e | deploy-keycloak › realmClaimProblems lists each way the realm could stop emitting what the engine reads › Each broken rule gives its own problem | pass | pass | the judge passed it and a discriminating test passes |
| C-87ac6333 | deploy-keycloak › realmClaimProblems lists each way the realm could stop emitting what the engine reads › A non-object, an empty object and a leftover placeholder | pass | pass | the judge passed it and a discriminating test passes |
| C-a612c0ca | deploy-keycloak › The realm's claims have the shape the fake OIDC contract and the engine expect › The realm's claims have the fake's shapes and the engine reads them | pass | pass | the judge passed it and a discriminating test passes |
| C-1aae0873 | deploy-keycloak › The realm values come from the first-run files › init-secrets files fill the realm | pass | pass | the judge passed it and a discriminating test passes |
| C-ac7f4766 | deploy-keycloak › Keycloak's role and database are created from the secret file › The init script creates exactly the role and database from the secret file | pass | pass | the judge passed it and a discriminating test passes |
| C-e7a41fbe | deploy-keycloak › Keycloak's role and database are created from the secret file › Each deviation of the init script gives its own problem | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## Feedback

- FB-001: addressed at 75b67d6365: deploy/keycloak/import/ursitoare-realm.json:104 adds "requiredActions": ["UPDATE_PASSWORD"] while temporary: true is kept; test.deploy.realm-first-password.test.ts::C-834fdff6 passed.
- FB-002: addressed at 75b67d6365: test/deploy/initdb-keycloak-executable.test.ts added, asserting git mode 100755; gate test "10-keycloak.sh is executable in git (mode 100755)" passed; existing tests and assertions unchanged.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.deploy.realm-first-password.test.ts::C-834fdff6 the first user changes the init-secrets password at first sign-in` (task 1.1): passed

## Guard events

- guard.test_tamper: test/deploy/realm-template.test.ts
- guard.test_tamper: test/deploy/initdb-keycloak.test.ts
