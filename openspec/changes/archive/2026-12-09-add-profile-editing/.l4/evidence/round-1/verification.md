# Verification: openspec:add-profile-editing: NEEDS_HUMAN (round 1)

traceability: 10/10 criteria covered by a discriminating test

- Base: `fce7159b18b1f3fb40f64a9e131409f9ae5ba920`
- Head: `68f2a29409d802bfa450ad44bc80bd4533f49182`
- Implementer profiles: deepseek-free, claude-sonnet, hy4
- Judge: nemotron-judge-oc2, 4 call(s), judged in 4 parts, prompt sha256 `5687451e9f22d59a9ca8e46644b162df973c29da31ebc0fe8bf47d9316ff095f`
  - part 1: 14 file(s), 110567 characters, profile nemotron-judge-oc2, reply repaired
  - part 2: 1 file(s), 11923 characters, profile nemotron-judge-oc2, reply repaired
  - part 3: 1 file(s), 118459 characters, profile nemotron-judge-oc2, reply repaired
  - part 4: 11 file(s), 75526 characters, profile nemotron-judge-oc2, reply valid
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 3, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@fce7159b18 contained |
| 1 | integrity | ok | 1117.5 | 11 sub-checks (+3 unfrozen by human answers); scope: 33 changed file(s) |
| 2 | build | ok | 41.2 |  |
| 3 | tests | ok | 610.9 |  |
| 4 | traceability | ok | 0.2 | 10/10 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-confirmation-routes.ts, src/api/model-routes.ts, src/api/profile-diff.ts, src/llm/confirm.ts and 3 more |
| 8 | s1 judge | ok | 0.4 | 8/10 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 1224.2 | 4 call(s) |
| 10 | aggregation | ok | 0.0 | NEEDS_HUMAN |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261209T0532Z-0426/018-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261209T0532Z-0426/019-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261209T0532Z-0426/020-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261209T0532Z-0426/021-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261209T0532Z-0426/022-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261209T0532Z-0426/023-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261209T0532Z-0426/024-e2e.log |

## Files by part

- part 1: src/db/migrations/0675_llm_confirmation.sql (1236 characters)
- part 1: src/llm/confirm.db.test.ts (18427 characters)
- part 1: src/llm/confirm.ts (9779 characters)
- part 1: src/llm/confirm-schema.db.test.ts (6276 characters)
- part 1: src/api/index.ts (828 characters)
- part 1: src/llm/index.ts (527 characters)
- part 1: src/api/llm-confirmation-routes.db.test.ts (16456 characters)
- part 1: src/api/llm-confirmation-routes.ts (8436 characters)
- part 1: src/main.conventions.test.ts (662 characters)
- part 1: src/main.flows.test.ts (1383 characters)
- part 1: src/main.profile-editing.test.ts (8915 characters)
- part 1: src/main.ts (1159 characters)
- part 1: src/api/model-move.db.test.ts (20263 characters)
- part 1: src/api/model-routes.db.test.ts (16220 characters)
- part 2: src/api/model-routes.ts (11923 characters)
- part 3: docs/api/openapi.json (237586 characters)
- part 4: src/api/people-openapi.test.ts (649 characters)
- part 4: src/api/profile-diff.db.test.ts (16456 characters)
- part 4: src/api/profile-diff.ts (19092 characters)
- part 4: src/api/profile-editing-race.db.test.ts (11072 characters)
- part 4: test/support/profile-editing-seed.ts (9358 characters)
- part 4: src/llm/policy/profiles.cedar (426 characters)
- part 4: src/llm/profiles-policy.test.ts (5116 characters)
- part 4: test/support/stack/reset-main.test.ts (857 characters)
- part 4: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 4: test/support/stack/reset-template.test.ts (646 characters)
- part 4: openspec/changes/add-profile-editing/tasks.md (10211 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 6 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 9 task(s): red and green compared (+3 unfrozen by a delegate or an agent) |
| test path freeze | ok | 9 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/index.ts, src/api/llm-confirmation-routes.db.test.ts, src/api/llm-confirmation-routes.ts, src/api/model-move.db.test.ts, src/api/model-routes.db.test.ts (+18 more) |
| tdd history | ok | 9 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3916 of 3916 base tests pass on the unit's code with its 12 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/api/profile-diff.db.test.ts kept at head for the run (task 3.1: unfrozen by Q-003)
- src/api/profile-editing-race.db.test.ts kept at head for the run (task 5.1: unfrozen by Q-004)
- src/main.profile-editing.test.ts kept at head for the run (task 6.1: unfrozen by Q-005)
- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@4fb8183af2017782)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@4fb8183af2017782)
- src.main.flows.test.ts::C-f696603a the real engine serves and documents the flow routes (named by the task text, plan:m9@4fb8183af2017782)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@4fb8183af2017782)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@4fb8183af2017782)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@4fb8183af2017782)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/api/profile-diff.db.test.ts (task 3.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))
- src/api/profile-editing-race.db.test.ts (task 5.1, unfrozen by Q-004 (delegate_override, claude-fable-5-1))
- src/main.profile-editing.test.ts (task 6.1, unfrozen by Q-005 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-2d1ef7b5 | profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted | covered | src.llm.confirm-schema.db.test.ts::C-2d1ef7b5 Migration 0675 stores one held version per flow and ref, written once and deleted (passed, red_assertion) | - | 0.80 |
| C-1a4b16ac | profile-editing › A hold, a confirmation and a release each change one row and append one event › A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only | covered | src.llm.confirm.db.test.ts::C-1a4b16ac A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only (passed, red_assertion) | - | 0.55 |
| C-9fa58508 | profile-editing › The profiles fragment lets admins and authors edit profiles and nobody else › The profiles fragment lets admins and authors edit profiles and nobody else | covered | src.llm.profiles-policy.test.ts::C-9fa58508 F1 the fragment file holds the exact text (passed, red_assertion); src.llm.profiles-policy.test.ts::C-9fa58508 F2 the fragment is loaded as a platform source (passed, red_assertion); src.llm.profiles-policy.test.ts::C-9fa58508 F3 edit_profile is allowed to... | - | 0.86 |
| C-c78ba587 | profile-editing › The differ reads every non-draft version through the effective profile rule › The differ reads every non-draft version through the effective profile rule and a failing dependency fails the move | covered | src.api.profile-diff.db.test.ts::C-c78ba587 D1 the behaviour digest covers the model and the params only (passed, red_assertion); src.api.profile-diff.db.test.ts::C-c78ba587 D1 the resolvers answer hosts, credentials, residency and behaviour digests (passed, red_assertion); src.api.profile-diff.db.t... | - | - |
| C-3e51c617 | profile-editing › Model aliases are listed, created and versioned with the provider's region read-only › Model aliases are listed, created and versioned with the provider's region read-only | covered | src.api.model-routes.db.test.ts::C-3e51c617 A1 the model list is scoped by action and by tenant (passed, red_assertion); src.api.model-routes.db.test.ts::C-3e51c617 A2 an author creates a version one alias with the provider region (passed, red_assertion); src.api.model-routes.db.test.ts::C-3e51c617 ... | - | 0.91 |
| C-9f0011de | profile-editing › A model alias move holds what needs confirmation and clears what no longer does › A model alias move holds what needs confirmation, clears what no longer does and reports every flow it affects | covered | src.api.model-move.db.test.ts::C-9f0011de T1 a residency-widening move holds both flows and pins the held version (passed, red_assertion); src.api.model-move.db.test.ts::C-9f0011de T10 a failing catalogue answers 500 and changes nothing (passed, red_assertion); src.api.model-move.db.test.ts::C-9f001... | - | - |
| C-c281ebd1 | profile-editing › A confirmation by the owner team ends a hold and later benign moves are not held › A confirmation by the owner team ends a hold and a later benign move is not held | covered | src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U1 the owner team confirms a held move and one row and one event follow (passed, red_assertion); src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U2 after a confirmation the flow pins the head and the other keeps the held version (passed, ... | - | 0.94 |
| C-bc6f616e | profile-editing › The confirmation list shows a flow's held changes › The confirmation routes list a flow's held changes and confirm one for the owner team only | covered | src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N1 the list shows the held change with its flags (passed, red_assertion); src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N2 the list is empty after the confirmation (passed, red_assertion); src.api.llm-confirmation-routes.db.test.ts::C-b... | - | 0.94 |
| C-f49e63ab | profile-editing › Moves and confirmations of a tenant run one at a time › Moves and confirmations of a tenant run one at a time | covered | src.api.profile-editing-race.db.test.ts::C-f49e63ab X1 a move waits on the advisory lock the test holds and answers as T1 after release (passed, red_assertion); src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (passed, ... | - | 0.80 |
| C-50ab184f | profile-editing › The public document lists the four paths and the routes are defined without a database › The public document lists the four paths with their actions and the routes are defined without a database | covered | src.main.profile-editing.test.ts::C-50ab184f the public document lists the four paths with their actions (passed, red_assertion); src.main.profile-editing.test.ts::C-50ab184f the routes are defined without a database (passed, red_assertion) | - | 0.81 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/.l4/ledger/r-20261209T0132Z-d840.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/.l4/ledger/r-20261209T0136Z-31d7.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/.l4/ledger/r-20261209T0310Z-fb13.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/.l4/ledger/r-20261209T0446Z-8087.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/.l4/ledger/r-20261209T0532Z-0426.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-editing/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/llm-confirmation-routes.db.test.ts` |  | relevant | new test file |
| `src/api/llm-confirmation-routes.ts` | api | relevant | named in the spec |
| `src/api/model-move.db.test.ts` |  | relevant | new test file |
| `src/api/model-routes.db.test.ts` |  | relevant | new test file |
| `src/api/model-routes.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/api/profile-diff.db.test.ts` |  | relevant | new test file |
| `src/api/profile-diff.ts` | api | relevant | named in the spec |
| `src/api/profile-editing-race.db.test.ts` |  | relevant | new test file |
| `src/db/migrations/0675_llm_confirmation.sql` | db | relevant | named in the spec |
| `src/llm/confirm-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/confirm.db.test.ts` |  | relevant | new test file |
| `src/llm/confirm.ts` | llm | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/policy/profiles.cedar` | llm | relevant | named in the spec |
| `src/llm/profiles-policy.test.ts` |  | relevant | new test file |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.flows.test.ts` |  | relevant | named in the spec |
| `src/main.profile-editing.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `test/support/profile-editing-seed.ts` | test | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-confirmation-routes.ts, src/api/model-routes.ts, src/api/profile-diff.ts, src/llm/confirm.ts and 3 more

### Tests

4122 of 4122 passed, 0 failed, 0 errored, 0 skipped.
47 of 47 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-2d1ef7b5 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1a4b16ac | ok | 0.550 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9fa58508 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c78ba587 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-3e51c617 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9f0011de | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-c281ebd1 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bc6f616e | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f49e63ab | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-50ab184f | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-2d1ef7b5 | profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted | pass | pass | the judge passed it and a discriminating test passes |
| C-1a4b16ac | profile-editing › A hold, a confirmation and a release each change one row and append one event › A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only | pass | pass | the judge passed it and a discriminating test passes |
| C-9fa58508 | profile-editing › The profiles fragment lets admins and authors edit profiles and nobody else › The profiles fragment lets admins and authors edit profiles and nobody else | pass | pass | the judge passed it and a discriminating test passes |
| C-c78ba587 | profile-editing › The differ reads every non-draft version through the effective profile rule › The differ reads every non-draft version through the effective profile rule and a failing dependency fails the move | pass | pass | the judge passed it and a discriminating test passes |
| C-3e51c617 | profile-editing › Model aliases are listed, created and versioned with the provider's region read-only › Model aliases are listed, created and versioned with the provider's region read-only | pass | pass | the judge passed it and a discriminating test passes |
| C-9f0011de | profile-editing › A model alias move holds what needs confirmation and clears what no longer does › A model alias move holds what needs confirmation, clears what no longer does and reports every flow it affects | pass | pass | the judge passed it and a discriminating test passes |
| C-c281ebd1 | profile-editing › A confirmation by the owner team ends a hold and later benign moves are not held › A confirmation by the owner team ends a hold and a later benign move is not held | pass | pass | the judge passed it and a discriminating test passes |
| C-bc6f616e | profile-editing › The confirmation list shows a flow's held changes › The confirmation routes list a flow's held changes and confirm one for the owner team only | pass | pass | the judge passed it and a discriminating test passes |
| C-f49e63ab | profile-editing › Moves and confirmations of a tenant run one at a time › Moves and confirmations of a tenant run one at a time | pass | pass | the judge passed it and a discriminating test passes |
| C-50ab184f | profile-editing › The public document lists the four paths and the routes are defined without a database › The public document lists the four paths with their actions and the routes are defined without a database | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] confirmTx answers { from, from } when a held alias has no head version (spec gap) (criterion C-c281ebd1): No scenario pins a held row whose alias no longer has a head (deleted alias). confirmTx computes `const to = (await headVersionTx(tx, ctx, row.kind, row.ref)) ?? from;`, so it would delete the row and answer success with `to` equal to the held version; another implementation could refuse. Observable in src/llm/confirm.ts confirmTx.

## Needs a human

- judge view: the diff of `docs/api/openapi.json` is longer than one part (120000 characters): the judge saw only its start

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N1 the list shows the held change with its flags` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N2 the list is empty after the confirmation` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N3 an unknown flow and another tenant answer 404` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-bc6f616e N4 a principal outside the owner team is refused the list` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U1 the owner team confirms a held move and one row and one event follow` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U2 after a confirmation the flow pins the head and the other keeps the held version` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U3 a later move after a confirmation is held only for the unconfirmed flow` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U4 a principal outside the owner team is refused and the row is kept` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U5 a missing hold, an unknown flow and bad bodies are refused` (task 4.3): passed
- `src.api.llm-confirmation-routes.db.test.ts::C-c281ebd1 U6 a stale head is refused and the current head confirms` (task 4.3): passed
- `src.api.model-move.db.test.ts::C-9f0011de T1 a residency-widening move holds both flows and pins the held version` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T10 a failing catalogue answers 500 and changes nothing` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T2 a snapshot and price move writes no hold` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T3 a model change holds only the flow whose decision guards a payment` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T4 moving back to the held version releases both rows` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T5 a benign move judged from the held version releases both rows` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T6 a second widening move keeps both held rows` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T7 a move to the current head lists nothing and writes nothing` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T8 four refused bodies change no head, row or event` (task 4.2): passed
- `src.api.model-move.db.test.ts::C-9f0011de T9 an idempotent move replays the answer and holds once` (task 4.2): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A1 the model list is scoped by action and by tenant` (task 4.1): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A2 an author creates a version one alias with the provider region` (task 4.1): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A3 refusals map to api errors and write nothing` (task 4.1): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A4 a version is added without moving the head and an unknown alias is 404` (task 4.1): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A5 an idempotent create replays and a changed body reuses the key` (task 4.1): passed
- `src.api.model-routes.db.test.ts::C-3e51c617 A6 the list pages two aliases with a cursor` (task 4.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D1 the behaviour digest covers the model and the params only` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D1 the resolvers answer hosts, credentials, residency and behaviour digests` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D2 usedBy lists the flows whose non-draft versions use the change` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D3 an alias move to another region widens residency for both flows` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D4 a snapshot and a price change nothing and a model change guards the classifier` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D5 a profile version with new params guards only the flow whose decide guards a consequence` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D6 a provider region change widens residency for both flows` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D7 a held flow is judged from its held version` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D8 a failing catalogue or reader rejects with its own error and writes nothing` (task 3.1): passed
- `src.api.profile-diff.db.test.ts::C-c78ba587 D9 each version is diffed on its own so an older one cannot hide a widening` (task 3.1): passed
- `src.api.profile-editing-race.db.test.ts::C-f49e63ab X1 a move waits on the advisory lock the test holds and answers as T1 after release` (task 5.1): passed
- `src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times` (task 5.1): passed
- `src.llm.confirm-schema.db.test.ts::C-2d1ef7b5 Migration 0675 stores one held version per flow and ref, written once and deleted` (task 1.1): passed
- `src.llm.confirm.db.test.ts::C-1a4b16ac A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only` (task 2.1): passed
- `src.llm.profiles-policy.test.ts::C-9fa58508 F1 the fragment file holds the exact text` (task 2.2): passed
- `src.llm.profiles-policy.test.ts::C-9fa58508 F2 the fragment is loaded as a platform source` (task 2.2): passed
- `src.llm.profiles-policy.test.ts::C-9fa58508 F3 edit_profile is allowed to an admin and an author only` (task 2.2): passed
- `src.llm.profiles-policy.test.ts::C-9fa58508 F4 no shipped fragment permits invoke_llm` (task 2.2): passed
- `src.llm.profiles-policy.test.ts::C-9fa58508 F5 the fragment lists edit_profile and keeps decimal narrowing on` (task 2.2): passed
- `src.main.profile-editing.test.ts::C-50ab184f the public document lists the four paths with their actions` (task 6.1): passed
- `src.main.profile-editing.test.ts::C-50ab184f the routes are defined without a database` (task 6.1): passed

## Guard events

- guard.violation: src/db/migrations/0675_llm_confirmation.sql
- guard.violation: test/support/profile-editing-seed.ts
