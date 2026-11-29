# Verification: openspec:add-stack-realm-reset: PASS (round 1)

traceability: 10/10 criteria covered by a discriminating test

- Base: `ed2954114de5393415774fca446efd897bb19b30`
- Head: `51af2005e9a470259f82654275588e008180f3d7`
- Implementer profiles: beam, claude-sonnet, deepseek-free
- Judge: hy4-judge, 4 call(s), prompt sha256 `d2b9a48dd8ca3f23ddc726623451b96a1db79e34e70d9dcc539bd994662e0970`
- Judge replies of hy4-judge (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): hy4-judge tencent (declared), beam reflection (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@ed2954114d contained |
| 1 | integrity | ok | 310.6 | 11 sub-checks; scope: 18 changed file(s) |
| 2 | build | ok | 37.4 |  |
| 3 | tests | ok | 530.7 |  |
| 4 | traceability | ok | 0.2 | 10/10 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/10-overlay.sh, scripts/stack-e2e.d/20-reset.sh, test/support/stack/fake-admin.ts, test/support/stack/keycloak-overlay.ts, test/support/stack/reset.ts |
| 8 | s1 judge | ok | 0.4 | 7/10 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 1002.6 | 4 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261129T2017Z-c642/065-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261129T2017Z-c642/066-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261129T2017Z-c642/067-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261129T2017Z-c642/068-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261129T2017Z-c642/069-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261129T2017Z-c642/070-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261129T2017Z-c642/071-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/10-overlay.sh, scripts/stack-e2e.d/20-reset.sh, test/support/stack/fake-admin.ts, test/support/stack/keycloak-overlay.ts, test/support/stack/overlay-admin.test.ts (+8 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3300 of 3300 base tests pass on the unit's code with its 8 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-9920f974 | stack-overlay › The overlay names what the base realm lacks › Four users, another group and no users | covered | test.support.stack.overlay-plan.test.ts::C-9920f974 stackOverlay lists what the base realm lacks (passed, red_assertion) | - | 0.88 |
| C-5dd23c67 | stack-overlay › planOverlay answers only what is missing, in creation order › The base realm, a full realm and altered copies | covered | test.support.stack.overlay-plan.test.ts::C-5dd23c67 planOverlay answers only what is missing, in creation order (passed, red_assertion) | - | 0.90 |
| C-b5f086b2 | stack-overlay › applyRealmOverlay reads the realm, writes in rounds and checks the result › A fresh realm, then the same overlay again | covered | test.support.stack.overlay-admin.test.ts::C-b5f086b2 applyRealmOverlay applies on a fresh realm then again (passed, red_assertion) | - | 0.91 |
| C-73d5b45e | stack-overlay › applyRealmOverlay reads the realm, writes in rounds and checks the result › Each failure names its step and holds no secret | covered | test.support.stack.overlay-admin.test.ts::C-73d5b45e E1 a wrong admin password names the token request (passed, red_assertion); test.support.stack.overlay-admin.test.ts::C-73d5b45e E2 a missing realm names the first read (passed, red_assertion); test.support.stack.overlay-admin.test.ts::C-73d5b45e E... | - | - |
| C-e1275325 | stack-overlay › The overlay entry prints one line and reads its settings from files › A state directory, two runs, bad input and the compose file | covered | test.support.stack.overlay-main.test.ts::C-e1275325 overlayMain prints one line and reads its settings from files (passed, red_assertion) | - | 0.89 |
| C-654b40e1 | stack-overlay › prepareTemplate keeps the template current with the code's migrations › Create, repeat, a template one migration behind, and refusals | covered | test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (passed, red_assertion) | - | - |
| C-e7afc0a8 | stack-overlay › resetEngineDatabase recreates the engine database from the template and waits for the engine › Recreate, a restart, a silent engine and refusals | covered | test.support.stack.reset-engine.test.ts::C-e7afc0a8 resetEngineDatabase recreates restarts times out and refuses (passed, red_assertion) | - | 0.94 |
| C-fe275e04 | stack-overlay › An interrupted reset recovers at the next start › A reset that fails after the drop, then db-roles, db-prepare and a reset | covered | test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (passed, red_assertion) | - | 0.90 |
| C-a4af60ed | stack-overlay › The reset entry reads its settings from files and reports one outcome › Prepare, wait, a dead engine, bad input and the compose file | covered | test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (passed, red_assertion) | - | - |
| C-9a0e988e | stack-overlay › The two steps follow the step rules and the README lists the helpers › The committed steps, two altered copies and the README row | covered | test.support.stack.steps.test.ts::C-9a0e988e: the committed steps, two altered copies and the README row (passed, red_assertion) | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-stack-realm-reset/.l4/ledger/r-20261129T1532Z-43e3.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-realm-reset/.l4/ledger/r-20261129T1806Z-4b01.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-realm-reset/.l4/ledger/r-20261129T2017Z-c642.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-realm-reset/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/10-overlay.sh` | scripts | relevant | named in the spec |
| `scripts/stack-e2e.d/20-reset.sh` | scripts | relevant | named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/stack/fake-admin.ts` | test | relevant | named in the spec |
| `test/support/stack/keycloak-overlay.ts` | test | relevant | named in the spec |
| `test/support/stack/overlay-admin.test.ts` |  | relevant | new test file |
| `test/support/stack/overlay-main.test.ts` |  | relevant | new test file |
| `test/support/stack/overlay-plan.test.ts` |  | relevant | new test file |
| `test/support/stack/reset-engine.test.ts` |  | relevant | new test file |
| `test/support/stack/reset-main.test.ts` |  | relevant | new test file |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | new test file |
| `test/support/stack/reset-template.test.ts` |  | relevant | new test file |
| `test/support/stack/reset.ts` | test | relevant | named in the spec |
| `test/support/stack/steps.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/10-overlay.sh, scripts/stack-e2e.d/20-reset.sh, test/support/stack/fake-admin.ts, test/support/stack/keycloak-overlay.ts, test/support/stack/reset.ts

### Tests

3468 of 3468 passed, 0 failed, 0 errored, 0 skipped.
17 of 17 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-9920f974 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5dd23c67 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5f086b2 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-73d5b45e | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-e1275325 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-654b40e1 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-e7afc0a8 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fe275e04 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a4af60ed | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-9a0e988e | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-9920f974 | stack-overlay › The overlay names what the base realm lacks › Four users, another group and no users | pass | pass | the judge passed it and a discriminating test passes |
| C-5dd23c67 | stack-overlay › planOverlay answers only what is missing, in creation order › The base realm, a full realm and altered copies | pass | pass | the judge passed it and a discriminating test passes |
| C-b5f086b2 | stack-overlay › applyRealmOverlay reads the realm, writes in rounds and checks the result › A fresh realm, then the same overlay again | pass | pass | the judge passed it and a discriminating test passes |
| C-73d5b45e | stack-overlay › applyRealmOverlay reads the realm, writes in rounds and checks the result › Each failure names its step and holds no secret | pass | pass | the judge passed it and a discriminating test passes |
| C-e1275325 | stack-overlay › The overlay entry prints one line and reads its settings from files › A state directory, two runs, bad input and the compose file | pass | pass | the judge passed it and a discriminating test passes |
| C-654b40e1 | stack-overlay › prepareTemplate keeps the template current with the code's migrations › Create, repeat, a template one migration behind, and refusals | pass | pass | the judge passed it and a discriminating test passes |
| C-e7afc0a8 | stack-overlay › resetEngineDatabase recreates the engine database from the template and waits for the engine › Recreate, a restart, a silent engine and refusals | pass | pass | the judge passed it and a discriminating test passes |
| C-fe275e04 | stack-overlay › An interrupted reset recovers at the next start › A reset that fails after the drop, then db-roles, db-prepare and a reset | pass | pass | the judge passed it and a discriminating test passes |
| C-a4af60ed | stack-overlay › The reset entry reads its settings from files and reports one outcome › Prepare, wait, a dead engine, bad input and the compose file | pass | pass | the judge passed it and a discriminating test passes |
| C-9a0e988e | stack-overlay › The two steps follow the step rules and the README lists the helpers › The committed steps, two altered copies and the README row | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] spec gap: a missing group's effect on an existing user's membership is not reported (spec gap) (criterion C-5dd23c67): overlayGaps only pushes `user <name> in group <group>` when the group is found in the read state, and planOverlay only emits the PUT when that group id exists. When a group is absent from the realm but present in the overlay and an existing overlay user lacks it, only `group <name>` is reported and the membership is added in a later round. No scenario (P1-P7) pins this combination, and an implementation that also reported the membership gap would differ observably in the still-lacks message.
- [minor, judge] spec gap: a missing organization's effect on an existing user's membership is not reported (spec gap) (criterion C-5dd23c67): The same pattern applies to organizations: when the user's organization is missing from state, overlayGaps emits `organization <alias>` but not `user <name> in organization <alias>`, and planOverlay defers the member POST until the organization exists. P1 (both missing) and P6 (organization present) do not pin this combination.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E1 a wrong admin password names the token request` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E2 a missing realm names the first read` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E3 a failing client create leaves the callers uncreated` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E4 a silent server times out` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E5 nothing listening could not be sent` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E6 a user the list hides is still lacking after the rounds` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E7 a groups answer that is not a list` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-73d5b45e E8 a token answer without an access token` (task 2.1): passed
- `test.support.stack.overlay-admin.test.ts::C-b5f086b2 applyRealmOverlay applies on a fresh realm then again` (task 2.1): passed
- `test.support.stack.overlay-main.test.ts::C-e1275325 overlayMain prints one line and reads its settings from files` (task 3.1): passed
- `test.support.stack.overlay-plan.test.ts::C-5dd23c67 planOverlay answers only what is missing, in creation order` (task 1.1): passed
- `test.support.stack.overlay-plan.test.ts::C-9920f974 stackOverlay lists what the base realm lacks` (task 1.1): passed
- `test.support.stack.reset-engine.test.ts::C-e7afc0a8 resetEngineDatabase recreates restarts times out and refuses` (task 5.1): passed
- `test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` (task 6.1): passed
- `test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` (task 5.1): passed
- `test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` (task 4.1): passed
- `test.support.stack.steps.test.ts::C-9a0e988e: the committed steps, two altered copies and the README row` (task 7.1): passed

## Guard events

- guard.violation: test/support/stack/reset.ts
- guard.violation: scripts/stack-e2e.d/10-overlay.sh
- guard.violation: scripts/stack-e2e.d/20-reset.sh
- guard.violation: test/support/README.md

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.mcp-part.cluster.test.ts::C-24cbda4b P5 the mcp part runs in a crash cluster and its origin refuses after close (task 1.1 green attempt 1)
- test.journeys.m5-code-hooks.test.ts::C-1f095289 alice and bob run demo-hooks and alice meets the X3 rule (task 5.1 red attempt 3)
- test.support.e2e-stack.internal-part.test.ts::C-cf9e4239 the internal part binds the fake's tokens and turns nothing on (task 7.1 red attempt 1)
