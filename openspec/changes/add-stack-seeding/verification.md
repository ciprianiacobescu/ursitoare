# Verification: openspec:add-stack-seeding: NEEDS_HUMAN (round 1)

traceability: 12/15 criteria covered by a discriminating test

- Base: `323146c243ff3c8625f7d3e90a3891e81f0c132d`
- Head: `a54a51e4eeac187235e05f52354fbdbd47db437b`
- Implementer profiles: beam, claude-sonnet, deepseek-free
- Judge: mimo-judge, 11 call(s), prompt sha256 `ce85864d331cea122662758a1fb4f4a9a7819f409475c411d8fef22a7ebf5e96`
- Judge replies of mimo-judge (this unit, all rounds): valid 0, repaired 0, retried 0, discarded 0; this round: -
- independence: declared (unverified): mimo-judge xiaomi (declared), beam reflection (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@323146c243 contained |
| 1 | integrity | ok | 322.5 | 11 sub-checks (+2 unfrozen by human answers); scope: 26 changed file(s) |
| 2 | build | ok | 39.4 |  |
| 3 | tests | ok | 553.6 |  |
| 4 | traceability | ok | 0.3 | 12/15 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/conftest.py, e2e/test_stack_seeding.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/50-journeys.sh, test/support/stack/control.ts, test/support/stack/keycloak-login.ts, test/support/stack/runner-main.ts, test/support/stack/seed.ts |
| 8 | s1 judge | ok | 1.5 | 15/15 criteria judged by jev |
| 9 | judge | failed | 4254.4 | timeout: no answer within 600s |
| 10 | aggregation | ok | 0.0 | NEEDS_HUMAN |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261130T1455Z-8e67/019-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261130T1455Z-8e67/020-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261130T1455Z-8e67/021-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261130T1455Z-8e67/022-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261130T1455Z-8e67/023-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261130T1455Z-8e67/024-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261130T1455Z-8e67/025-e2e.log |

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
| pre-existing tests still pass | ok | 3321 of 3321 base tests pass on the unit's code with its 7 test and support files at the base (base: not needed) |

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
| C-2da4ce8c | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset | covered | test.support.stack.control.test.ts::C-2da4ce8c: the control server serialises resets and sanitises failures (passed, red_assertion) | - | 0.95 |
| C-4660e7aa | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close | covered | test.support.stack.control.test.ts::C-4660e7aa: the control server seeds, rejects unknown routes and closes after a reset (passed, red_assertion) | - | 0.93 |
| C-991f47b8 | e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port | covered | test.support.stack.runner-control.test.ts::C-991f47b8: control on, off and on a busy port (passed, red_assertion) | - | 0.91 |
| C-2acfa75f | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack | covered | test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (passed, red_assertion) | - | 0.92 |
| C-1ed4fe46 | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals | covered | test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (passed, red_assertion) | - | 0.92 |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | covered | test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps (passed, red_assertion) | - | 0.85 |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | covered | test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (passed, red_assertion) | - | 0.90 |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | covered | test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (passed, red_assertion) | - | 0.90 |
| C-d91866cf | e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition | covered | test.support.stack.seed-settings.test.ts::C-d91866cf the seed settings match (passed, red_assertion) | - | 0.90 |
| C-96935fd5 | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check | uncovered | - | test_stack_seeding::test_the_login_capability_check (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_users_on_the_stack_profile (no proof that it discriminates (no red, audit or generated record)) | 0.16 |
| C-78c649be | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them | uncovered | - | test_stack_seeding::test_fake_only_list_and_hook (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_pytest_collects_the_fake_only_tests_and_deselects_them (no proof that it discriminates (no red, audit or generated record)) | 0.10 |
| C-41ff6de3 | e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row | covered | test.support.stack.journeys-step.test.ts::C-41ff6de3 the journeys step and conftest (passed, red_assertion) | - | 0.84 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/conftest.py` |  | relevant | named in the spec |
| `e2e/test_stack_seeding.py` |  | relevant | new test file |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261129T2353Z-286d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0119Z-da26.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0348Z-29c9.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0620Z-b5a2.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T0852Z-e57d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1112Z-df15.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1213Z-f0bb.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1230Z-2172.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/.l4/ledger/r-20261130T1455Z-8e67.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-seeding/tasks.md` |  | none | exempt: harness, spec or documentation path |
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

3485 of 3485 passed, 0 failed, 0 errored, 0 skipped.
15 of 15 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-67438cd6 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ef0357b4 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9f2ca313 | ok | 0.110 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2da4ce8c | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4660e7aa | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-991f47b8 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2acfa75f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1ed4fe46 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5c2cb89 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dac2edea | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5f0e0f91 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d91866cf | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-96935fd5 | ok | 0.160 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-78c649be | ok | 0.100 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-41ff6de3 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-67438cd6 | e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test | - | needs_human | the judge gave no verdict for this criterion |
| C-ef0357b4 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control | - | needs_human | the judge gave no verdict for this criterion |
| C-9f2ca313 | e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL | - | needs_human | uncovered: no adequate discriminating test traces it |
| C-2da4ce8c | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset | - | needs_human | the judge gave no verdict for this criterion |
| C-4660e7aa | e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close | - | needs_human | the judge gave no verdict for this criterion |
| C-991f47b8 | e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port | - | needs_human | the judge gave no verdict for this criterion |
| C-2acfa75f | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack | - | needs_human | the judge gave no verdict for this criterion |
| C-1ed4fe46 | e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals | - | needs_human | the judge gave no verdict for this criterion |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | - | needs_human | the judge gave no verdict for this criterion |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | - | needs_human | the judge gave no verdict for this criterion |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | - | needs_human | the judge gave no verdict for this criterion |
| C-d91866cf | e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition | - | needs_human | the judge gave no verdict for this criterion |
| C-96935fd5 | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check | - | needs_human | uncovered: no adequate discriminating test traces it |
| C-78c649be | e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them | - | needs_human | uncovered: no adequate discriminating test traces it |
| C-41ff6de3 | e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row | - | needs_human | the judge gave no verdict for this criterion |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-9f2ca313): test_stack_seeding::test_fresh_state_on_the_stack_profile: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96935fd5): test_stack_seeding::test_the_login_capability_check: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96935fd5): test_stack_seeding::test_users_on_the_stack_profile: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-78c649be): test_stack_seeding::test_fake_only_list_and_hook: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-78c649be): test_stack_seeding::test_pytest_collects_the_fake_only_tests_and_deselects_them: no proof that it discriminates (no red, audit or generated record)

## Needs a human

- the judge's reply was discarded (part 1 of 2, timeout: no answer within 600s)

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
