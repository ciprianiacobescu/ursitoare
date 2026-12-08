# Verification: openspec:add-model-profiles: PASS (round 1)

traceability: 8/8 criteria covered by a discriminating test

- Base: `ce8fe4b4b413b681ec78fb05017dbad2b8bc94f7`
- Head: `c5b07459e82396587a4673b73149aa7a58870e88`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge-oc2, 3 call(s), judged in 2 parts, prompt sha256 `840c79b2a0533bd962603f6b0bd0918982a86f5fd9cfd18cdf3ca04953fe95a9`
  - part 1: 15 file(s), 118152 characters, profile nemotron-judge-oc2, reply repaired
  - part 2: 6 file(s), 21290 characters, profile nemotron-judge-oc2, reply retried
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.7 | base main@ce8fe4b4b4 contained |
| 1 | integrity | ok | 1055.5 | 11 sub-checks; scope: 22 changed file(s) |
| 2 | build | ok | 40.9 |  |
| 3 | tests | ok | 584.6 |  |
| 4 | traceability | ok | 0.2 | 8/8 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/llm/index.ts, src/llm/model-store.ts, src/llm/profile-ref.ts, src/llm/profile-store.ts, src/llm/profiles.ts and 4 more |
| 8 | s1 judge | ok | 0.5 | 8/8 criteria judged by jev |
| 9 | judge | ok | 698.1 | 3 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T1528Z-14a3/008-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T1528Z-14a3/009-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T1528Z-14a3/010-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T1528Z-14a3/011-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T1528Z-14a3/012-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T1528Z-14a3/013-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T1528Z-14a3/014-e2e.log |

## Files by part

- part 1: src/db/migrations/0670_model_profiles.sql (4257 characters)
- part 1: src/llm/index.ts (1214 characters)
- part 1: src/runs/store/memory-store.ts (638 characters)
- part 1: src/llm/model-store.db.test.ts (15991 characters)
- part 1: src/llm/model-store.ts (15807 characters)
- part 1: test/support/profile-pins.db.test.ts (5006 characters)
- part 1: src/llm/profile-ref.test.ts (2539 characters)
- part 1: src/llm/profile-ref.ts (2042 characters)
- part 1: src/llm/profile-schema.db.test.ts (13730 characters)
- part 1: src/llm/profile-store.db.test.ts (17071 characters)
- part 1: src/llm/profile-store.ts (13248 characters)
- part 1: src/llm/profiles.db.test.ts (16573 characters)
- part 1: src/llm/profiles.ts (7536 characters)
- part 1: test/support/stack/reset-main.test.ts (857 characters)
- part 1: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: src/runs/store/run-pins.db.test.ts (9148 characters)
- part 2: src/runs/store/run-repository.ts (2526 characters)
- part 2: openspec/changes/add-model-profiles/tasks.md (7016 characters)
- part 2: src/runs/store/types.ts (535 characters)
- part 2: src/runs/store/validate.ts (1419 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/llm/index.ts, src/llm/model-store.db.test.ts, src/llm/model-store.ts, src/llm/profile-ref.test.ts, src/llm/profile-ref.ts (+14 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3842 of 3842 base tests pass on the unit's code with its 10 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@5044c9d14485cf39)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@5044c9d14485cf39)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@5044c9d14485cf39)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-0e9d2859 | node-profiles › Migration 0670 stores model alias and profile versions, their heads and the run pins › Migration 0670 stores aliases, profiles and pins and constrains them | covered | src.llm.profile-schema.db.test.ts::C-0e9d2859 Migration 0670 stores aliases, profiles and pins and constrains them (passed, red_assertion) | - | 0.92 |
| C-892eba39 | node-profiles › The llm module reads a profile reference with one structural rule › The llm copy of the reference rule parses and keys the listed texts | covered | src.llm.profile-ref.test.ts::C-892eba39 F1 parses a profile alias, a bare model profile and both at their maximum lengths (passed, red_assertion); src.llm.profile-ref.test.ts::C-892eba39 F2 gives undefined for the ten refused texts (passed, red_assertion); src.llm.profile-ref.test.ts::C-892eba39 F3 ... | - | 0.95 |
| C-3a10a509 | node-profiles › A model alias is stored in versions, created and moved by name, each write with its audit event › A model alias is created, versioned, moved, read and refused with its events and one number per version | covered | src.llm.model-store.db.test.ts::C-3a10a509 a model alias is created versioned moved read and audited (passed, red_assertion); src.llm.model-store.db.test.ts::C-3a10a509 concurrent versions are numbered apart under the advisory lock (passed, red_assertion); src.llm.model-store.db.test.ts::C-3a10a509 ... | - | 0.91 |
| C-4b907d0f | node-profiles › A profile is stored in versions and bound to aliases, a first binding at once, each write with its audit event › Profile versions and aliases are written, a first binding is stored at once, a refusal writes nothing and versions are numbered apart | covered | src.llm.profile-store.db.test.ts::C-4b907d0f concurrent profile versions are numbered apart under the advisory lock (passed, red_assertion); src.llm.profile-store.db.test.ts::C-4b907d0f profile refusals carry their code and details and write nothing (passed, red_assertion); src.llm.profile-store.db.... | - | 0.91 |
| C-dc6af786 | node-profiles › resolveProfile pins one strict record from the heads or from a flow's held versions › A profile resolves to a pinned record, what cannot resolve is refused with its ref and a held version is pinned | covered | src.llm.profiles.db.test.ts::C-dc6af786 a flow's held versions are pinned and a head is read before its answer (passed, red_assertion); src.llm.profiles.db.test.ts::C-dc6af786 resolveProfile pins the heads with the provider region of the moment (passed, red_assertion); src.llm.profiles.db.test.ts::C... | - | 0.87 |
| C-ed5eacc4 | node-profiles › pinsFor resolves each distinct effective key once, in order, and names the failing node › Distinct keys resolve once in order and a failure names its node | covered | src.llm.profiles.db.test.ts::C-ed5eacc4 pinsFor names the failing node and refuses bad texts (passed, red_assertion); src.llm.profiles.db.test.ts::C-ed5eacc4 pinsFor resolves each distinct key once in order (passed, red_assertion) | - | 0.88 |
| C-3cdc4dd7 | node-profiles › A run keeps the pins it was created with and nothing updates them › A run keeps its pins in the database and in memory and no update changes them | covered | src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 a transition and a repeated create keep the pins (passed, red_assertion); src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 both stores refuse a pins that is not a plain object (passed, red_assertion); src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 create ... | - | 0.78 |
| C-af5875a4 | node-profiles › A run keeps the pins it was created with and nothing updates them › A pin made by pinsFor is stored with its run and an earlier run keeps its region | covered | test.support.profile-pins.db.test.ts::C-af5875a4 a pin made by pinsFor is stored with its run and an earlier run keeps its region (passed, red_assertion) | - | 0.85 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-model-profiles/.l4/ledger/r-20261208T1247Z-6133.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-profiles/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/db/migrations/0670_model_profiles.sql` | db | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/model-store.db.test.ts` |  | relevant | new test file |
| `src/llm/model-store.ts` | llm | relevant | named in the spec |
| `src/llm/profile-ref.test.ts` |  | relevant | new test file |
| `src/llm/profile-ref.ts` | llm | relevant | named in the spec |
| `src/llm/profile-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/profile-store.db.test.ts` |  | relevant | new test file |
| `src/llm/profile-store.ts` | llm | relevant | named in the spec |
| `src/llm/profiles.db.test.ts` |  | relevant | new test file |
| `src/llm/profiles.ts` | llm | relevant | named in the spec |
| `src/runs/store/memory-store.ts` | runs | relevant | module `runs` is named in the spec |
| `src/runs/store/run-pins.db.test.ts` |  | relevant | new test file |
| `src/runs/store/run-repository.ts` | runs | relevant | module `runs` is named in the spec |
| `src/runs/store/types.ts` | runs | relevant | module `runs` is named in the spec |
| `src/runs/store/validate.ts` | runs | relevant | named in the spec |
| `test/support/profile-pins.db.test.ts` |  | relevant | new test file |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/llm/index.ts, src/llm/model-store.ts, src/llm/profile-ref.ts, src/llm/profile-store.ts, src/llm/profiles.ts and 4 more

### Tests

4023 of 4023 passed, 0 failed, 0 errored, 0 skipped.
22 of 22 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-0e9d2859 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-892eba39 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3a10a509 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4b907d0f | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dc6af786 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ed5eacc4 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3cdc4dd7 | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-af5875a4 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-0e9d2859 | node-profiles › Migration 0670 stores model alias and profile versions, their heads and the run pins › Migration 0670 stores aliases, profiles and pins and constrains them | pass | pass | the judge passed it and a discriminating test passes |
| C-892eba39 | node-profiles › The llm module reads a profile reference with one structural rule › The llm copy of the reference rule parses and keys the listed texts | pass | pass | the judge passed it and a discriminating test passes |
| C-3a10a509 | node-profiles › A model alias is stored in versions, created and moved by name, each write with its audit event › A model alias is created, versioned, moved, read and refused with its events and one number per version | pass | pass | the judge passed it and a discriminating test passes |
| C-4b907d0f | node-profiles › A profile is stored in versions and bound to aliases, a first binding at once, each write with its audit event › Profile versions and aliases are written, a first binding is stored at once, a refusal writes nothing and versions are numbered apart | pass | pass | the judge passed it and a discriminating test passes |
| C-dc6af786 | node-profiles › resolveProfile pins one strict record from the heads or from a flow's held versions › A profile resolves to a pinned record, what cannot resolve is refused with its ref and a held version is pinned | pass | pass | the judge passed it and a discriminating test passes |
| C-ed5eacc4 | node-profiles › pinsFor resolves each distinct effective key once, in order, and names the failing node › Distinct keys resolve once in order and a failure names its node | pass | pass | the judge passed it and a discriminating test passes |
| C-3cdc4dd7 | node-profiles › A run keeps the pins it was created with and nothing updates them › A run keeps its pins in the database and in memory and no update changes them | pass | pass | the judge passed it and a discriminating test passes |
| C-af5875a4 | node-profiles › A run keeps the pins it was created with and nothing updates them › A pin made by pinsFor is stored with its run and an earlier run keeps its region | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] confirmation reader throwing mid-resolve is unpinned by any scenario (spec gap) (criterion C-dc6af786): No E/Z/K row makes the confirmation reader throw. In resolveProfile the reader's profileVersion/modelVersion are awaited with no try/catch, so a reader rejection propagates out of resolveProfile unchanged rather than as a ProfileError; two reasonable implementations could differ.
- [minor, judge] createModelAliasTx checks provider availability before alias existence (spec gap) (criterion C-3a10a509): No scenario creates an alias that already exists while its input provider is unavailable. In createModelAliasTx the provider is checked (PROVIDER_UNAVAILABLE) before the alias-existence check (PROFILE_EXISTS); the error ordering for that input is unpinned.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.llm.model-store.db.test.ts::C-3a10a509 a model alias is created versioned moved read and audited` (task 3.1): passed
- `src.llm.model-store.db.test.ts::C-3a10a509 concurrent versions are numbered apart under the advisory lock` (task 3.1): passed
- `src.llm.model-store.db.test.ts::C-3a10a509 model alias refusals carry their code and details and write nothing` (task 3.1): passed
- `src.llm.profile-ref.test.ts::C-892eba39 F1 parses a profile alias, a bare model profile and both at their maximum lengths` (task 1.1): passed
- `src.llm.profile-ref.test.ts::C-892eba39 F2 gives undefined for the ten refused texts` (task 1.1): passed
- `src.llm.profile-ref.test.ts::C-892eba39 F3 gives undefined for a non-string text` (task 1.1): passed
- `src.llm.profile-ref.test.ts::C-892eba39 F4 keys the five listed nodes` (task 1.1): passed
- `src.llm.profile-schema.db.test.ts::C-0e9d2859 Migration 0670 stores aliases, profiles and pins and constrains them` (task 2.1): passed
- `src.llm.profile-store.db.test.ts::C-4b907d0f concurrent profile versions are numbered apart under the advisory lock` (task 3.2): passed
- `src.llm.profile-store.db.test.ts::C-4b907d0f profile refusals carry their code and details and write nothing` (task 3.2): passed
- `src.llm.profile-store.db.test.ts::C-4b907d0f profile versions and aliases are written read and audited` (task 3.2): passed
- `src.llm.profiles.db.test.ts::C-dc6af786 a flow's held versions are pinned and a head is read before its answer` (task 4.1): passed
- `src.llm.profiles.db.test.ts::C-dc6af786 resolveProfile pins the heads with the provider region of the moment` (task 4.1): passed
- `src.llm.profiles.db.test.ts::C-dc6af786 resolveProfile refuses what cannot resolve with its ref` (task 4.1): passed
- `src.llm.profiles.db.test.ts::C-ed5eacc4 pinsFor names the failing node and refuses bad texts` (task 4.1): passed
- `src.llm.profiles.db.test.ts::C-ed5eacc4 pinsFor resolves each distinct key once in order` (task 4.1): passed
- `src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 a transition and a repeated create keep the pins` (task 2.2): passed
- `src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 both stores refuse a pins that is not a plain object` (task 2.2): passed
- `src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 create keeps pins and the column defaults to an empty object` (task 2.2): passed
- `src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 get, list and another tenant read pins` (task 2.2): passed
- `src.runs.store.run-pins.db.test.ts::C-3cdc4dd7 the memory store keeps pins and returns a copy` (task 2.2): passed
- `test.support.profile-pins.db.test.ts::C-af5875a4 a pin made by pinsFor is stored with its run and an earlier run keeps its region` (task 4.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.global-setup.test.ts::C-589bae1c global setup publishes the coordinates of a migrated shared cluster (task 2.2 green attempt 1)
- test.journeys.m2-admin.test.ts::C-06a71640 alice is refused and carol finds the id and disables her (task 3.1 green attempt 2)
- test.journeys.m2-admin.test.ts::C-dd02e61e carol manages mappings and teams and reads the log (task 3.1 green attempt 2)
