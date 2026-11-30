# Verification: openspec:add-stack-seeding: PASS (round 2)

traceability: 12/15 criteria covered by a discriminating test

- Base: `1b17a0eabcc06cf5399e7e653527e6617117bbf2`
- Head: `6e609e3099ea8e8094a3c629d4ea9256774819eb`
- Implementer profiles: beam, claude-sonnet, deepseek-free
- Judge: nemotron-judge, 2 call(s), judged in 2 parts, prompt sha256 `83440d333c3985e52e88f5c6deb16532679b37393e33d3922e332dddb93a39f2`
  - part 1: 14 file(s), 108544 characters, profile nemotron-judge, reply repaired
  - part 2: 2 file(s), 21888 characters, profile nemotron-judge, reply valid
- Judge replies of nemotron-judge (this unit, all rounds): valid 2, repaired 2, retried 0, discarded 1; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), beam reflection (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.5 | base merged: main@1b17a0eabc as 6e609e3099 (2 commits) |
| 1 | integrity | ok | 482.5 | 11 sub-checks (+2 unfrozen by human answers); scope: 31 changed file(s) |
| 2 | build | ok | 54.7 |  |
| 3 | tests | ok | 767.8 |  |
| 4 | traceability | ok | 0.4 | 12/15 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/conftest.py, e2e/test_stack_seeding.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/50-journeys.sh, test/support/stack/control.ts, test/support/stack/keycloak-login.ts, test/support/stack/runner-main.ts, test/support/stack/seed.ts |
| 8 | s1 judge | ok | 0.7 | 15/15 criteria judged by jev |
| 9 | judge | ok | 414.3 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261130T2203Z-2c93/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261130T2203Z-2c93/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261130T2203Z-2c93/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261130T2203Z-2c93/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261130T2203Z-2c93/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261130T2203Z-2c93/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261130T2203Z-2c93/010-e2e.log |

## Files by part

- part 1: scripts/stack-e2e.d/50-journeys.sh (525 characters)
- part 1: e2e/conftest.py (6504 characters)
- part 1: test/support/stack/control.test.ts (9282 characters)
- part 1: test/support/stack/control.ts (3635 characters)
- part 1: test/support/stack/journeys-step.test.ts (5263 characters)
- part 1: test/support/stack/keycloak-login.test.ts (15289 characters)
- part 1: test/support/stack/keycloak-login.ts (11092 characters)
- part 1: test/support/README.md (1153 characters)
- part 1: test/support/stack/runner-control.test.ts (5721 characters)
- part 1: test/support/stack/runner-main.ts (1973 characters)
- part 1: test/support/stack/seed.ts (15052 characters)
- part 1: test/support/stack/seed-plan.test.ts (5011 characters)
- part 1: test/support/stack/seed-settings.test.ts (9335 characters)
- part 1: test/support/stack/seed-stack.test.ts (18709 characters)
- part 2: e2e/test_stack_seeding.py (13602 characters)
- part 2: openspec/changes/add-stack-seeding/tasks.md (8286 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 2 test file(s) compared with the base |
| red-green freeze | ok | 7 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/50-journeys.sh, test/support/stack/control.test.ts, test/support/stack/control.ts, test/support/stack/journeys-step.test.ts, test/support/stack/keycloak-login.test.ts (+7 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | ok | 2 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3328 of 3328 base tests pass on the unit's code with its 7 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- e2e/conftest.py kept at head for the run (task 7.1: unfrozen by plan:m8@b2965335fe24fd25)
- test/support/stack/control.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- test/support/stack/control.test.ts (task 1.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- e2e/conftest.py (task 7.1, unfrozen by Q-002 (agent))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-67438cd6 | e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test | covered | test_e2e_stack::test_fresh_state_clears_faults[chromium] (passed, pass_to_pass); test_e2e_stack::test_injected_fault_fails_the_route[chromium] (passed, pass_to_pass) | - | 0.91 |
| C-ef0357b4 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control | covered | test_e2e_stack::test_fresh_state_is_a_noop_on_the_stack_profile (passed, pass_to_pass); test_e2e_stack::test_fresh_state_reports_an_unreachable_control_url (passed, pass_to_pass) | - | 0.92 |
| C-9f2ca313 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL | uncovered | - | test_stack_seeding::test_fresh_state_on_the_stack_profile (no proof that it discriminates (no red, audit or generated record)) | 0.11 |
| C-2da4ce8c | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset | covered | test.support.stack.control.test.ts::C-2da4ce8c: the control server serialises resets and sanitises failures (passed, red_assertion) | - | 0.94 |
| C-4660e7aa | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close | covered | test.support.stack.control.test.ts::C-4660e7aa: the control server seeds, rejects unknown routes and closes after a reset (passed, red_assertion) | - | 0.93 |
| C-991f47b8 | e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port | covered | test.support.stack.runner-control.test.ts::C-991f47b8: control on, off and on a busy port (passed, red_assertion) | - | 0.92 |
| C-2acfa75f | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack | covered | test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (passed, red_assertion) | - | 0.92 |
| C-1ed4fe46 | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals | covered | test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (passed, red_assertion) | - | 0.91 |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | covered | test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps (passed, red_assertion) | - | 0.85 |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | covered | test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (passed, red_assertion) | - | 0.90 |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | covered | test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (passed, red_assertion) | - | 0.90 |
| C-d91866cf | e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition | covered | test.support.stack.seed-settings.test.ts::C-d91866cf the seed settings match (passed, red_assertion) | - | 0.91 |
| C-96935fd5 | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check | uncovered | - | test_stack_seeding::test_the_login_capability_check (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_users_on_the_stack_profile (no proof that it discriminates (no red, audit or generated record)) | 0.18 |
| C-78c649be | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them | uncovered | - | test_stack_seeding::test_fake_only_list_and_hook (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_pytest_collects_the_fake_only_tests_and_deselects_them (no proof that it discriminates (no red, audit or generated record)) | 0.10 |
| C-41ff6de3 | e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row | covered | test.support.stack.journeys-step.test.ts::C-41ff6de3 the journeys step and conftest (passed, red_assertion) | - | 0.85 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/conftest.py` |  | relevant | named in the spec |
| `e2e/test_stack_seeding.py` |  | relevant | new test file |
| `openspec/changes/add-stack-seeding/.l4/evidence/round-1/evidence.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/evidence/round-1/verdict.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/evidence/round-1/verification.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261129T2353Z-286d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0119Z-da26.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0348Z-29c9.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0620Z-b5a2.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0852Z-e57d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1112Z-df15.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1213Z-f0bb.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1230Z-2172.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1455Z-8e67.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1722Z-fa46.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/verification.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/50-journeys.sh` | scripts | relevant | named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/stack/control.test.ts` |  | relevant | new test file |
| `test/support/stack/control.ts` | test | relevant | named in the spec |
| `test/support/stack/journeys-step.test.ts` |  | relevant | new test file |
| `test/support/stack/keycloak-login.test.ts` |  | relevant | new test file |
| `test/support/stack/keycloak-login.ts` | test | relevant | named in the spec |
| `test/support/stack/runner-control.test.ts` |  | relevant | new test file |
| `test/support/stack/runner-main.ts` | test | relevant | named in the spec |
| `test/support/stack/seed-plan.test.ts` |  | relevant | new test file |
| `test/support/stack/seed-settings.test.ts` |  | relevant | new test file |
| `test/support/stack/seed-stack.test.ts` |  | relevant | new test file |
| `test/support/stack/seed.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/50-journeys.sh, test/support/stack/control.ts, test/support/stack/keycloak-login.ts, test/support/stack/runner-main.ts, test/support/stack/seed.ts

### Tests

3493 of 3493 passed, 0 failed, 0 errored, 0 skipped.
15 of 15 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-67438cd6 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ef0357b4 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9f2ca313 | ok | 0.110 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2da4ce8c | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4660e7aa | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-991f47b8 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2acfa75f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1ed4fe46 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5c2cb89 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dac2edea | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5f0e0f91 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d91866cf | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-96935fd5 | ok | 0.180 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-78c649be | ok | 0.100 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-41ff6de3 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-003 accept C-67438cd6 by the delegate (claude-fable-5-1 via claude-code): On the fake profile the fresh_state fixture still calls reset_state, which posts POST /reset to E2E_CONTROL_URL with a 60-second timeout, and the fake's reset runner clears the fault table before re-seeding, so a faulted GET /health answers 200 after fresh_state and 503 FAULT_INJECTED without it. Bo...
- Q-004 accept C-ef0357b4 by the delegate (claude-fable-5-1 via claude-code): With E2E_PROFILE=stack and no E2E_STACK_CONTROL_URL, reset_state returns before building any request, so the fixture returns None without a request. With profile fake and E2E_CONTROL_URL http://127.0.0.1:1 the connection is refused, urllib raises URLError, and reset_state re-raises a RuntimeError wh...
- Q-005 accept C-9f2ca313 by the delegate (claude-fable-5-1 via claude-code): The conftest satisfies every clause of the scenario by reading. On the stack profile reset_state posts POST /reset to E2E_STACK_CONTROL_URL with no data (so urllib adds no Content-Type and sends an empty body) and timeout STACK_RESET_TIMEOUT_S, which is 300; a 500 with the engine envelope raises Run...
- Q-006 accept C-2da4ce8c by the delegate (claude-fable-5-1 via claude-code): startStackControl chains each POST /reset on a promise so resets run one at a time, answers 204 on success and 500 with code STACK_RESET_FAILED, the fixed message The stack reset failed at step <step> and details.step, where the step is taken from the rejection only when it matches one to 64 charact...
- Q-007 accept C-4660e7aa by the delegate (claude-fable-5-1 via claude-code): GET /seed answers 200 with cache-control no-store and a users object whose entries hold exactly username, password, displayName, tenantName and capabilities, and 500 STACK_SEED_FAILED when opts.users() throws. Every other method and path, including POST /faults, DELETE /faults, GET /reset, GET / and...
- Q-008 accept C-991f47b8 by the delegate (claude-fable-5-1 via claude-code): runnerMain starts the control server only when opts.control is given, after the forwarders and before the child, closes it in a finally block in every case, and on a listen failure closes the forwarders, writes the fixed stderr line with the error code, and returns 1 without spawning the child. The ...
- Q-009 accept C-2acfa75f by the delegate (claude-fable-5-1 via claude-code): signInThroughKeycloak follows the engine's login redirect by hand, posts the form, follows the callback with cookies kept per origin, reads /api/v1/me and answers the session cookie pair, the csrfToken and the capabilities. request sends the cookie, accept json, x-csrf-token for every method but GET...
- Q-010 accept C-1ed4fe46 by the delegate (claude-fable-5-1 via claude-code): The second test builds an engine and a provider server on two loopback origins per row F1 to F7 exactly as test-plan-rows.md describes: Keycloak's attribute order with onsubmit before action and a hidden credentialId, the fake's order, a username-only form, no form, a foreign redirect, a refusing ca...
- Q-011 accept C-b5c2cb89 by the delegate (claude-fable-5-1 via claude-code): seedPlan is a pure function that emits, per tenant, tenant-create then tenant-idp with the issuer and organization, then tenant-sink for sink tenants, admin bootstrap-admin with a tenantIdOf placeholder for bootstrap tenants, one catalogue step, one groupmap step per tenantMaps entry, and as carol t...
- Q-012 accept C-dac2edea by the delegate (claude-fable-5-1 via claude-code): seedStack runs the plan in order: cli steps through runCli with the owner environment and the default registry, capturing stdout and stderr into arrays and taking each tenant id from the tenant <id> "<name>" line; catalogue through importCatalogue and groupmap through setGroupMapping over a pool bui...
- Q-013 accept C-5f0e0f91 by the delegate (claude-fable-5-1 via claude-code): The tracing Node test builds rows E1 to E10 exactly as test-plan-rows.md § Seed failures lists them (a missing owner password file, the broker token as proxy token, a missing proxy token, a wrong owner password, carol's password wrong, users without carol, carol with bob's record and the manage_user...
- Q-014 accept C-d91866cf by the delegate (claude-fable-5-1 via claude-code): The tracing Node test runs stackSeedDeps on a temp dir holding only users.json and deep-equals ownerEnv both to the Settings table and to the owner-job environment of deploy/compose.yaml with /run/secrets/ rewritten, checks each secret file name against SECRET_FILES, asserts engineOrigin equals the ...
- Q-015 accept C-96935fd5 by the delegate (claude-fable-5-1 via claude-code): The conftest satisfies each clause by reading. seed_users on the stack profile with E2E_STACK_CONTROL_URL set reads GET /seed at that URL once and returns the users object; with the variable unset on the stack profile neither branch matches and it raises RuntimeError the users fixture needs the fake...
- Q-016 accept C-78c649be by the delegate (claude-fable-5-1 via claude-code): The conftest defines FAKE_ONLY_TESTS as the two pairs of the scenario, and both files hold the named tests: test_e2e_stack.py has six test functions and test_m4_runs.py holds the Alice and Bob journeys. is_fake_only matches the file name exactly and the test name against the listed name or *, so it ...
- Q-017 accept C-41ff6de3 by the delegate (claude-fable-5-1 via claude-code): The committed step file begins with set -euo pipefail after the shebang and runs the journeys once with $COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m "not fake_only and not stack" --tb=short --junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml", byte for byte the text of test-p...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-67438cd6 | e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): On the fake profile the fresh_state fixture still calls reset_state, which posts POST /reset to E2E_CONTROL_URL with a 60-second timeout, and the fake's reset runner clears the fault table before re-seeding, so a faulted GET /health answer... |
| C-ef0357b4 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): With E2E_PROFILE=stack and no E2E_STACK_CONTROL_URL, reset_state returns before building any request, so the fixture returns None without a request. With profile fake and E2E_CONTROL_URL http://127.0.0.1:1 the connection is refused, urllib... |
| C-9f2ca313 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The conftest satisfies every clause of the scenario by reading. On the stack profile reset_state posts POST /reset to E2E_STACK_CONTROL_URL with no data (so urllib adds no Content-Type and sends an empty body) and timeout STACK_RESET_TIMEO... |
| C-2da4ce8c | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): startStackControl chains each POST /reset on a promise so resets run one at a time, answers 204 on success and 500 with code STACK_RESET_FAILED, the fixed message The stack reset failed at step <step> and details.step, where the step is ta... |
| C-4660e7aa | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): GET /seed answers 200 with cache-control no-store and a users object whose entries hold exactly username, password, displayName, tenantName and capabilities, and 500 STACK_SEED_FAILED when opts.users() throws. Every other method and path, ... |
| C-991f47b8 | e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): runnerMain starts the control server only when opts.control is given, after the forwarders and before the child, closes it in a finally block in every case, and on a listen failure closes the forwarders, writes the fixed stderr line with t... |
| C-2acfa75f | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): signInThroughKeycloak follows the engine's login redirect by hand, posts the form, follows the callback with cookies kept per origin, reads /api/v1/me and answers the session cookie pair, the csrfToken and the capabilities. request sends t... |
| C-1ed4fe46 | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The second test builds an engine and a provider server on two loopback origins per row F1 to F7 exactly as test-plan-rows.md describes: Keycloak's attribute order with onsubmit before action and a hidden credentialId, the fake's order, a u... |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): seedPlan is a pure function that emits, per tenant, tenant-create then tenant-idp with the issuer and organization, then tenant-sink for sink tenants, admin bootstrap-admin with a tenantIdOf placeholder for bootstrap tenants, one catalogue... |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): seedStack runs the plan in order: cli steps through runCli with the owner environment and the default registry, capturing stdout and stderr into arrays and taking each tenant id from the tenant <id> "<name>" line; catalogue through importC... |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The tracing Node test builds rows E1 to E10 exactly as test-plan-rows.md § Seed failures lists them (a missing owner password file, the broker token as proxy token, a missing proxy token, a wrong owner password, carol's password wrong, use... |
| C-d91866cf | e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The tracing Node test runs stackSeedDeps on a temp dir holding only users.json and deep-equals ownerEnv both to the Settings table and to the owner-job environment of deploy/compose.yaml with /run/secrets/ rewritten, checks each secret fil... |
| C-96935fd5 | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The conftest satisfies each clause by reading. seed_users on the stack profile with E2E_STACK_CONTROL_URL set reads GET /seed at that URL once and returns the users object; with the variable unset on the stack profile neither branch matche... |
| C-78c649be | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The conftest defines FAKE_ONLY_TESTS as the two pairs of the scenario, and both files hold the named tests: test_e2e_stack.py has six test functions and test_m4_runs.py holds the Alice and Bob journeys. is_fake_only matches the file name e... |
| C-41ff6de3 | e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The committed step file begins with set -euo pipefail after the shebang and runs the journeys once with $COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m "not fake_only and not stack" --tb=short --junitxml="/run/stack-ou... |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-9f2ca313): test_stack_seeding::test_fresh_state_on_the_stack_profile: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96935fd5): test_stack_seeding::test_the_login_capability_check: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96935fd5): test_stack_seeding::test_users_on_the_stack_profile: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-78c649be): test_stack_seeding::test_fake_only_list_and_hook: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-78c649be): test_stack_seeding::test_pytest_collects_the_fake_only_tests_and_deselects_them: no proof that it discriminates (no red, audit or generated record)

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.stack.control.test.ts::C-2da4ce8c: the control server serialises resets and sanitises failures` (task 1.1): passed
- `test.support.stack.control.test.ts::C-4660e7aa: the control server seeds, rejects unknown routes and closes after a reset` (task 1.1): passed
- `test.support.stack.journeys-step.test.ts::C-41ff6de3 the journeys step and conftest` (task 7.1): passed
- `test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals` (task 2.1): passed
- `test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack` (task 2.1): passed
- `test.support.stack.runner-control.test.ts::C-991f47b8: control on, off and on a busy port` (task 6.1): passed
- `test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps` (task 3.1): passed
- `test.support.stack.seed-settings.test.ts::C-d91866cf the seed settings match` (task 5.1): passed
- `test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps` (task 4.1): passed
- `test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats` (task 4.1): passed

## Guard events

- guard.violation: test/support/stack/seed.ts
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py
- guard.violation: e2e/conftest.py

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.cli.setup.bootstrap-chain.test.ts::C-d5ac552b five steps twice on a fresh cluster (task 4.1 red attempt 1)
