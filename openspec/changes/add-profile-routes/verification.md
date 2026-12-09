# Verification: openspec:add-profile-routes: PASS (round 1)

traceability: 5/5 criteria covered by a discriminating test

- Base: `48823f938d9d3774351caa861d01da5aa0289381`
- Head: `1b5008c58d746ec935816186d1ff4bf68246f6df`
- Implementer profiles: hy4
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `756cbc6608a6f734db8a55973a2ac3a45bab2e8ecf91d6056e288bb025fc7d60`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base main@48823f938d contained |
| 1 | integrity | ok | 1769.3 | 11 sub-checks; scope: 16 changed file(s) |
| 2 | build | ok | 62.2 |  |
| 3 | tests | ok | 887.7 |  |
| 4 | traceability | ok | 0.3 | 5/5 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/profile-diff.ts, src/api/profile-routes.ts, src/llm/confirm.ts, src/llm/index.ts and 1 more |
| 8 | s1 judge | ok | 0.7 | 4/5 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 141.5 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261209T0711Z-f423/082-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261209T0711Z-f423/083-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261209T0711Z-f423/084-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261209T0711Z-f423/085-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261209T0711Z-f423/086-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261209T0711Z-f423/087-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261209T0711Z-f423/088-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 2 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/index.ts, src/api/people-openapi.test.ts, src/api/profile-confirm.db.test.ts, src/api/profile-diff.ts, src/api/profile-lock.db.test.ts (+8 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3963 of 3963 base tests pass on the unit's code with its 7 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@c39190fdf7ca001c)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@c39190fdf7ca001c)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-d101d3c5 | profile-routes › A first binding is recorded with its flows and an event lists at most fifty of them › A first binding is recorded with its flows and an event lists at most fifty of them | covered | src.llm.first-binding.db.test.ts::C-d101d3c5 B1 records one event with two flows in order and count two (passed, red_assertion); src.llm.first-binding.db.test.ts::C-d101d3c5 B2 caps the audited flows at fifty and counts all fifty-one (passed, red_assertion); src.llm.first-binding.db.test.ts::C-d101d... | - | 0.95 |
| C-63e7b4f4 | profile-routes › Profile versions are saved and aliases move, a first binding at once › Profile versions are saved, aliases move, a first binding takes effect at once and a guard change is held | covered | src.api.profile-routes.db.test.ts::C-63e7b4f4 P1 lists careful default and fast (passed, red_assertion); src.api.profile-routes.db.test.ts::C-63e7b4f4 P2 reads default with two versions and a missing name is 404 (passed, red_assertion); src.api.profile-routes.db.test.ts::C-63e7b4f4 P3 saves a new ve... | - | - |
| C-60eb21ba | profile-routes › A profile row is listed and confirmed like a model alias row › A profile row is listed and confirmed by the owner team like a model alias row | covered | src.api.profile-confirm.db.test.ts::C-60eb21ba K1 the owner team lists and confirms a held profile row (passed, red_assertion) | - | 0.90 |
| C-cae958ad | profile-routes › A profile alias move waits for the tenant's move lock › A profile alias move waits for the tenant's move lock | covered | src.api.profile-lock.db.test.ts::C-cae958ad X3 a profile alias move waits on the tenant move lock and answers as P5 after release (passed, red_assertion) | - | 0.93 |
| C-2f264e9f | profile-routes › The public document lists the four profile paths and the routes are defined without a database › The public document lists the four profile paths and the routes are defined without a database | covered | src.main.profile-routes.test.ts::C-2f264e9f the four profile routes are defined without a database (passed, red_assertion); src.main.profile-routes.test.ts::C-2f264e9f the public document lists the four profile paths (passed, red_assertion) | - | 0.82 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-routes/.l4/ledger/r-20261209T0711Z-f423.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-routes/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/api/profile-confirm.db.test.ts` |  | relevant | new test file |
| `src/api/profile-diff.ts` | api | relevant | named in the spec |
| `src/api/profile-lock.db.test.ts` |  | relevant | new test file |
| `src/api/profile-routes.db.test.ts` |  | relevant | new test file |
| `src/api/profile-routes.ts` | api | relevant | named in the spec |
| `src/llm/confirm.ts` | llm | relevant | named in the spec |
| `src/llm/first-binding.db.test.ts` |  | relevant | new test file |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.profile-routes.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/profile-diff.ts, src/api/profile-routes.ts, src/llm/confirm.ts, src/llm/index.ts and 1 more

### Tests

4137 of 4137 passed, 0 failed, 0 errored, 0 skipped.
15 of 15 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-d101d3c5 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-63e7b4f4 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-60eb21ba | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cae958ad | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2f264e9f | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-d101d3c5 | profile-routes › A first binding is recorded with its flows and an event lists at most fifty of them › A first binding is recorded with its flows and an event lists at most fifty of them | pass | pass | the judge passed it and a discriminating test passes |
| C-63e7b4f4 | profile-routes › Profile versions are saved and aliases move, a first binding at once › Profile versions are saved, aliases move, a first binding takes effect at once and a guard change is held | pass | pass | the judge passed it and a discriminating test passes |
| C-60eb21ba | profile-routes › A profile row is listed and confirmed like a model alias row › A profile row is listed and confirmed by the owner team like a model alias row | pass | pass | the judge passed it and a discriminating test passes |
| C-cae958ad | profile-routes › A profile alias move waits for the tenant's move lock › A profile alias move waits for the tenant's move lock | pass | pass | the judge passed it and a discriminating test passes |
| C-2f264e9f | profile-routes › The public document lists the four profile paths and the routes are defined without a database › The public document lists the four profile paths and the routes are defined without a database | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.profile-confirm.db.test.ts::C-60eb21ba K1 the owner team lists and confirms a held profile row` (task 2.1): passed
- `src.api.profile-lock.db.test.ts::C-cae958ad X3 a profile alias move waits on the tenant move lock and answers as P5 after release` (task 3.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P1 lists careful default and fast` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P2 reads default with two versions and a missing name is 404` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P3 saves a new version and a new profile without moving a head` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P4 moves careful to two without a hold or an affected flow` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P5 moves default to two and holds rf-1-core with its flag` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P6 binds fast first and default candidate without a hold` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P7 refusals write nothing` (task 2.1): passed
- `src.api.profile-routes.db.test.ts::C-63e7b4f4 P8 principals without the action are refused` (task 2.1): passed
- `src.llm.first-binding.db.test.ts::C-d101d3c5 B1 records one event with two flows in order and count two` (task 1.1): passed
- `src.llm.first-binding.db.test.ts::C-d101d3c5 B2 caps the audited flows at fifty and counts all fifty-one` (task 1.1): passed
- `src.llm.first-binding.db.test.ts::C-d101d3c5 B3 appends nothing for an empty list and nothing after a rollback` (task 1.1): passed
- `src.main.profile-routes.test.ts::C-2f264e9f the four profile routes are defined without a database` (task 3.2): passed
- `src.main.profile-routes.test.ts::C-2f264e9f the public document lists the four profile paths` (task 3.2): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.stack.seed.test.ts::C-79192192: alice and mallory see their own tenant through the real engine (task 2.1 green attempt 1)
