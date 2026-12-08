# Verification: openspec:add-call-journal: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `c731f70ed3db82f869eb7c63ef998cce569b20ae`
- Head: `c41f8b5267d53a8cff77bdf1d7187d96c8bec7ce`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `70ee2c2244d89d8ac5ffc80685ccf1b430db57bc994e617674f1eb22e297a2d8`
  - part 1: 9 file(s), 103875 characters, profile nemotron-judge-oc2, reply repaired
  - part 2: 16 file(s), 93930 characters, profile nemotron-judge-oc2, reply valid
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@c731f70ed3 as c41f8b5267 (1 commit) |
| 1 | integrity | ok | 1064.4 | 11 sub-checks; scope: 28 changed file(s) |
| 2 | build | ok | 40.4 |  |
| 3 | tests | ok | 567.2 |  |
| 4 | traceability | ok | 0.2 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-call-routes.ts, src/llm/index.ts, src/llm/journal.ts, src/llm/price.ts and 1 more |
| 8 | s1 judge | ok | 0.7 | 12/13 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 878.3 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T1110Z-1a2e/028-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T1110Z-1a2e/029-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T1110Z-1a2e/030-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T1110Z-1a2e/031-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T1110Z-1a2e/032-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T1110Z-1a2e/033-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T1110Z-1a2e/034-e2e.log |

## Files by part

- part 1: src/db/migrations/0660_llm_call.sql (4155 characters)
- part 1: src/llm/call-id.test.ts (3249 characters)
- part 1: src/api/index.ts (456 characters)
- part 1: src/llm/index.ts (697 characters)
- part 1: src/llm/journal.ts (32353 characters)
- part 1: src/llm/journal-begin.db.test.ts (13597 characters)
- part 1: src/llm/journal-end.db.test.ts (22384 characters)
- part 1: src/llm/journal-read.db.test.ts (12445 characters)
- part 1: src/llm/journal-received.db.test.ts (14539 characters)
- part 2: src/llm/journal-schema.db.test.ts (17012 characters)
- part 2: src/api/llm-call-routes.db.test.ts (20160 characters)
- part 2: src/api/llm-call-routes.ts (9773 characters)
- part 2: src/main.conventions.test.ts (666 characters)
- part 2: src/main.llm-calls.test.ts (7230 characters)
- part 2: src/main.runs.test.ts (924 characters)
- part 2: src/main.ts (739 characters)
- part 2: docs/api/openapi.json (18491 characters)
- part 2: src/api/people-openapi.test.ts (649 characters)
- part 2: src/db/prepare.test.ts (376 characters)
- part 2: src/llm/price.test.ts (3877 characters)
- part 2: src/llm/price.ts (1836 characters)
- part 2: test/support/stack/reset-main.test.ts (857 characters)
- part 2: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: openspec/changes/add-call-journal/tasks.md (9051 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 7 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 9 task(s): red and green compared |
| test path freeze | ok | 9 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/index.ts, src/api/llm-call-routes.db.test.ts, src/api/llm-call-routes.ts, src/api/people-openapi.test.ts, src/db/prepare.test.ts (+17 more) |
| tdd history | ok | 9 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3790 of 3790 base tests pass on the unit's code with its 16 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@708104d9e3400d25)
- src.db.prepare.test.ts::C-58e0ebf0 prepareDatabase migrates first and then creates the partition window (named by the task text, plan:m9@708104d9e3400d25)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@708104d9e3400d25)
- src.main.runs.test.ts::C-6b84132d main defines the run routes and documents them (named by the task text, plan:m9@708104d9e3400d25)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@708104d9e3400d25)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@708104d9e3400d25)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@708104d9e3400d25)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-39e178fc | llm-journal › An llm_call row is stored per tenant, partitioned by month and changed only in narrow ways › Migration 0660 stores calls, constrains them and keeps identity | covered | src.llm.journal-schema.db.test.ts::C-39e178fc migration 0660 stores calls constrains them and keeps identity (passed, red_assertion) | - | 0.91 |
| C-25dbe244 | llm-journal › Only eight state transitions are allowed, in every partition › The trigger refuses seventeen of the twenty-five pairs and partitions carry it | covered | src.llm.journal-schema.db.test.ts::C-25dbe244 the trigger refuses seventeen of the twenty-five pairs and partitions carry it (passed, red_assertion) | - | 0.85 |
| C-125b6a74 | llm-journal › A call id is the six-part key and is validated › A key gives one id and a bad part gives a field name | covered | src.llm.call-id.test.ts::C-125b6a74 I1 and I2 give the six-part id (passed, red_assertion); src.llm.call-id.test.ts::C-125b6a74 I12 and I13 a bad generation names generation (passed, red_assertion); src.llm.call-id.test.ts::C-125b6a74 I14 JournalError keeps name code message and details (passed, red... | - | 0.91 |
| C-856b5f05 | llm-journal › begin commits a sent row before any call and records the labels of the call › A new key is committed at once, with extracted among its labels | covered | src.llm.journal-begin.db.test.ts::C-856b5f05 B1 begin commits a sent row with extracted among its labels (passed, red_assertion); src.llm.journal-begin.db.test.ts::C-856b5f05 B2 two concurrent begins for one new key leave one reissued row (passed, red_assertion); src.llm.journal-begin.db.test.ts::C-... | - | 0.94 |
| C-bb936701 | llm-journal › begin on a received row reuses it, refuses a mismatch or supersedes it › Reuse, mismatch and the live path keep one row per call id | covered | src.llm.journal-received.db.test.ts::C-bb936701 B3 concurrent live and generation begins keep one row per call id (passed, red_assertion); src.llm.journal-received.db.test.ts::C-bb936701 B4 and B5 reuse a received row and refuse another digest (passed, red_assertion); src.llm.journal-received.db.tes... | - | 0.94 |
| C-dd51ecfe | llm-journal › begin on a sent or reissued row issues again and keeps every issue › A second issue keeps both attempts and a mismatched model is refused | covered | src.llm.journal-begin.db.test.ts::C-dd51ecfe B11 a mismatched model provider or snapshot is refused (passed, red_assertion); src.llm.journal-begin.db.test.ts::C-dd51ecfe B8 and B9 a second issue keeps both attempts (passed, red_assertion) | - | 0.84 |
| C-b9556e24 | llm-journal › complete and fail close a call, the row sums what the attempts reported and a failed key can be tried again › Usage, cost and sums are stored and a repeat is a no-op | covered | src.llm.journal-end.db.test.ts::C-b9556e24 B10 begin retries a failed row as sent with a new pending attempt (passed, red_assertion); src.llm.journal-end.db.test.ts::C-b9556e24 B12 a failed retry keeps the failed attempt and completes the new digest (passed, red_assertion); src.llm.journal-end.db.te... | - | - |
| C-72407bf1 | llm-journal › priceOf is exact integer arithmetic that rounds up › Cost is exact, rounded up and refused when it cannot be stored | covered | src.llm.price.test.ts::C-72407bf1 P1 exact cost of 11 and 18 tokens is 303 USD (passed, red_assertion); src.llm.price.test.ts::C-72407bf1 P2 rounds up rather than down (passed, red_assertion); src.llm.price.test.ts::C-72407bf1 P3 rounds 666.000666 up to 667 (passed, red_assertion); src.llm.price.tes... | - | 0.93 |
| C-4f954e5c | llm-journal › A database failure is unavailable, a bad context stays a TenancyError and tenants never meet › A closed database is unavailable, a bad context is not wrapped and tenants stay apart | covered | src.llm.journal-read.db.test.ts::C-4f954e5c X3 every method reports an unavailable database with a reason (passed, red_assertion); src.llm.journal-read.db.test.ts::C-4f954e5c X4 get keeps an invalid tenant context a TenancyError (passed, red_assertion); src.llm.journal-read.db.test.ts::C-4f954e5c X5... | - | 0.93 |
| C-d0e10ae5 | llm-journal › get and listForRun read one call or a run's calls in a fixed order › A run's calls are ordered and paged, and a bad page names its field | covered | src.llm.journal-read.db.test.ts::C-d0e10ae5 L1 and L2 listForRun orders a run's calls and pages them (passed, red_assertion); src.llm.journal-read.db.test.ts::C-d0e10ae5 L3 listForRun scopes a run to its tenant (passed, red_assertion); src.llm.journal-read.db.test.ts::C-d0e10ae5 L4 get and listForRu... | - | 0.90 |
| C-b7dcde45 | llm-journal › The llm-calls route lists a run's calls for a reader of the run › Alice reads the calls of her run, page by page, with exact views | covered | src.api.llm-call-routes.db.test.ts::C-b7dcde45 H1 to H4 Alice reads the calls of her run page by page with exact views (passed, red_assertion) | - | 0.94 |
| C-085c3fae | llm-journal › The llm-calls route lists a run's calls for a reader of the run › The route refuses a stranger, a bad cursor and a missing key or pool | covered | src.api.llm-call-routes.db.test.ts::C-085c3fae H5 and H6 the route refuses a bad cursor a stranger and bad input (passed, red_assertion); src.api.llm-call-routes.db.test.ts::C-085c3fae H7 to H9 the route needs the engine key and the pool (passed, red_assertion) | - | 0.94 |
| C-28f96270 | llm-journal › Main registers the route and the OpenAPI document lists it › The public server defines one llm-calls route and the document lists it | covered | src.main.llm-calls.test.ts::C-28f96270 main defines exactly the llm-calls route (passed, red_assertion); src.main.llm-calls.test.ts::C-28f96270 main registers the llm-calls route after the decision routes (passed, red_assertion); src.main.llm-calls.test.ts::C-28f96270 the OpenAPI document lists the ... | - | 0.91 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-call-journal/.l4/ledger/r-20261208T0716Z-4fcb.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-call-journal/.l4/ledger/r-20261208T0843Z-ef83.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-call-journal/.l4/ledger/r-20261208T1110Z-1a2e.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-call-journal/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/llm-call-routes.db.test.ts` |  | relevant | new test file |
| `src/api/llm-call-routes.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/db/migrations/0660_llm_call.sql` | db | relevant | named in the spec |
| `src/db/prepare.test.ts` |  | relevant | named in the spec |
| `src/llm/call-id.test.ts` |  | relevant | new test file |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/journal-begin.db.test.ts` |  | relevant | new test file |
| `src/llm/journal-end.db.test.ts` |  | relevant | new test file |
| `src/llm/journal-read.db.test.ts` |  | relevant | new test file |
| `src/llm/journal-received.db.test.ts` |  | relevant | new test file |
| `src/llm/journal-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/journal.ts` | llm | relevant | named in the spec |
| `src/llm/price.test.ts` |  | relevant | new test file |
| `src/llm/price.ts` | llm | relevant | named in the spec |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.llm-calls.test.ts` |  | relevant | new test file |
| `src/main.runs.test.ts` |  | relevant | named in the spec |
| `src/main.ts` | main | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-call-routes.ts, src/llm/index.ts, src/llm/journal.ts, src/llm/price.ts and 1 more

### Tests

4001 of 4001 passed, 0 failed, 0 errored, 0 skipped.
52 of 52 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-39e178fc | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-25dbe244 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-125b6a74 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-856b5f05 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bb936701 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dd51ecfe | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b9556e24 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-72407bf1 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4f954e5c | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d0e10ae5 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b7dcde45 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-085c3fae | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-28f96270 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-39e178fc | llm-journal › An llm_call row is stored per tenant, partitioned by month and changed only in narrow ways › Migration 0660 stores calls, constrains them and keeps identity | pass | pass | the judge passed it and a discriminating test passes |
| C-25dbe244 | llm-journal › Only eight state transitions are allowed, in every partition › The trigger refuses seventeen of the twenty-five pairs and partitions carry it | pass | pass | the judge passed it and a discriminating test passes |
| C-125b6a74 | llm-journal › A call id is the six-part key and is validated › A key gives one id and a bad part gives a field name | pass | pass | the judge passed it and a discriminating test passes |
| C-856b5f05 | llm-journal › begin commits a sent row before any call and records the labels of the call › A new key is committed at once, with extracted among its labels | pass | pass | the judge passed it and a discriminating test passes |
| C-bb936701 | llm-journal › begin on a received row reuses it, refuses a mismatch or supersedes it › Reuse, mismatch and the live path keep one row per call id | pass | pass | the judge passed it and a discriminating test passes |
| C-dd51ecfe | llm-journal › begin on a sent or reissued row issues again and keeps every issue › A second issue keeps both attempts and a mismatched model is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-b9556e24 | llm-journal › complete and fail close a call, the row sums what the attempts reported and a failed key can be tried again › Usage, cost and sums are stored and a repeat is a no-op | pass | pass | the judge passed it and a discriminating test passes |
| C-72407bf1 | llm-journal › priceOf is exact integer arithmetic that rounds up › Cost is exact, rounded up and refused when it cannot be stored | pass | pass | the judge passed it and a discriminating test passes |
| C-4f954e5c | llm-journal › A database failure is unavailable, a bad context stays a TenancyError and tenants never meet › A closed database is unavailable, a bad context is not wrapped and tenants stay apart | pass | pass | the judge passed it and a discriminating test passes |
| C-d0e10ae5 | llm-journal › get and listForRun read one call or a run's calls in a fixed order › A run's calls are ordered and paged, and a bad page names its field | pass | pass | the judge passed it and a discriminating test passes |
| C-b7dcde45 | llm-journal › The llm-calls route lists a run's calls for a reader of the run › Alice reads the calls of her run, page by page, with exact views | pass | pass | the judge passed it and a discriminating test passes |
| C-085c3fae | llm-journal › The llm-calls route lists a run's calls for a reader of the run › The route refuses a stranger, a bad cursor and a missing key or pool | pass | pass | the judge passed it and a discriminating test passes |
| C-28f96270 | llm-journal › Main registers the route and the OpenAPI document lists it › The public server defines one llm-calls route and the document lists it | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] live begin generation when the named generation exceeds the family's greatest (spec gap) (criterion C-bb936701): The spec pins the live-supersede generation to one above the greatest recorded generation of the lineage/node/effect/turn/attempt family, but beginCall computes Math.max(input.key.generation, greatest + 1). When a live begin names a generation above the greatest recorded (e.g. key generation 5 with greatest 0), the committed code stores the row under the named generation (5) rather than greatest+1 (1); no scenario in test-plan.md § Received rows pins this input.
- [minor, judge] route page limit maximum is unpinned by any criterion (spec gap) (criterion C-b7dcde45): The route's CALLS_QUERY schema caps limit at maximum 100 while the journal's listForRun allows limit 1 to 201. No route criterion pins the route's limit maximum, so an input such as limit=150 is unpinned: one reasonable implementation allows it (up to 201), while the committed code refuses it with 400 VALIDATION_FAILED. No gate test covers a route limit above 100.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.llm-call-routes.db.test.ts::C-085c3fae H5 and H6 the route refuses a bad cursor a stranger and bad input` (task 8.1): passed
- `src.api.llm-call-routes.db.test.ts::C-085c3fae H7 to H9 the route needs the engine key and the pool` (task 8.1): passed
- `src.api.llm-call-routes.db.test.ts::C-b7dcde45 H1 to H4 Alice reads the calls of her run page by page with exact views` (task 8.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I1 and I2 give the six-part id` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I12 and I13 a bad generation names generation` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I14 JournalError keeps name code message and details` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I3 the longest key gives 301 characters inside the id pattern` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I4 to I6 a bad lineage id names lineageId` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I7 and I8 a bad node id names nodeId` (task 2.1): passed
- `src.llm.call-id.test.ts::C-125b6a74 I9 to I11 a bad integer names its member` (task 2.1): passed
- `src.llm.journal-begin.db.test.ts::C-856b5f05 B1 begin commits a sent row with extracted among its labels` (task 4.1): passed
- `src.llm.journal-begin.db.test.ts::C-856b5f05 B2 two concurrent begins for one new key leave one reissued row` (task 4.1): passed
- `src.llm.journal-begin.db.test.ts::C-856b5f05 E1 to E4 begin stores the sorted union of taint and extracted` (task 4.1): passed
- `src.llm.journal-begin.db.test.ts::C-856b5f05 X1 begin refuses eighteen invalid inputs and writes nothing` (task 4.1): passed
- `src.llm.journal-begin.db.test.ts::C-dd51ecfe B11 a mismatched model provider or snapshot is refused` (task 4.1): passed
- `src.llm.journal-begin.db.test.ts::C-dd51ecfe B8 and B9 a second issue keeps both attempts` (task 4.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 B10 begin retries a failed row as sent with a new pending attempt` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 B12 a failed retry keeps the failed attempt and completes the new digest` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C1 complete stores the whole record with usage and cost` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C2 a re-issue keeps both attempts and one complete sums them` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C3 usage and cost are stored per reported field` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C4 a repeat complete is a no-op and another digest is a mismatch` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C5 a repeated fail changes no column` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C6 closed, superseded and unknown rows are refused` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C7 the row stores digests and never the prompt or answer marker` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 C8 an answer for another issue is refused then stored for the right one` (task 5.1): passed
- `src.llm.journal-end.db.test.ts::C-b9556e24 X2 complete and fail refuse invalid input by field` (task 5.1): passed
- `src.llm.journal-read.db.test.ts::C-4f954e5c X3 every method reports an unavailable database with a reason` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-4f954e5c X4 get keeps an invalid tenant context a TenancyError` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-4f954e5c X5 one tenant's call is invisible to another` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-d0e10ae5 L1 and L2 listForRun orders a run's calls and pages them` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-d0e10ae5 L3 listForRun scopes a run to its tenant` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-d0e10ae5 L4 get and listForRun name the bad field` (task 7.1): passed
- `src.llm.journal-read.db.test.ts::C-d0e10ae5 L5 get reads a stored call or null` (task 7.1): passed
- `src.llm.journal-received.db.test.ts::C-bb936701 B3 concurrent live and generation begins keep one row per call id` (task 6.1): passed
- `src.llm.journal-received.db.test.ts::C-bb936701 B4 and B5 reuse a received row and refuse another digest` (task 6.1): passed
- `src.llm.journal-received.db.test.ts::C-bb936701 B6 a live begin supersedes a received row with the next generation` (task 6.1): passed
- `src.llm.journal-received.db.test.ts::C-bb936701 B7 reuse mismatch and supersede across generations` (task 6.1): passed
- `src.llm.journal-schema.db.test.ts::C-25dbe244 the trigger refuses seventeen of the twenty-five pairs and partitions carry it` (task 3.1): passed
- `src.llm.journal-schema.db.test.ts::C-39e178fc migration 0660 stores calls constrains them and keeps identity` (task 3.1): passed
- `src.llm.price.test.ts::C-72407bf1 P1 exact cost of 11 and 18 tokens is 303 USD` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P2 rounds up rather than down` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P3 rounds 666.000666 up to 667` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P4 is exact where floats round down` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P5 and P6 zero usage or zero rates cost zero` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P7 a null count or price gives null cost and currency` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P8 refuses a bad price or usage before any arithmetic` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P8 refuses a cost above the safe integer range` (task 1.1): passed
- `src.llm.price.test.ts::C-72407bf1 P9 is exact at the micro boundary` (task 1.1): passed
- `src.main.llm-calls.test.ts::C-28f96270 main defines exactly the llm-calls route` (task 9.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 4.1 green attempt 1)
- test.support.e2e-stack.internal-part.test.ts::C-cf9e4239 the internal part binds the fake's tokens and turns nothing on (task 9.1 red attempt 1)
