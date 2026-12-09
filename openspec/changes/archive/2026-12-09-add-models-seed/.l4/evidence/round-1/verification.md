# Verification: openspec:add-models-seed: PASS (round 1)

traceability: 11/11 criteria covered by a discriminating test

- Base: `7373a1aac8c09eef566d1ec49d2faf2810ce18e8`
- Head: `20dd4ae081cc39989683fd5aaafbb34e6d9884d5`
- Implementer profiles: hy4, claude-sonnet
- Judge: mimo-go-judge-oc2, 1 call(s), prompt sha256 `45f037f35c9d52db98c3aa7603a5928245b8953d70a88d6951913ccef1f6c6c9`
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base main@7373a1aac8 contained |
| 1 | integrity | ok | 1662.9 | 11 sub-checks; scope: 14 changed file(s) |
| 2 | build | ok | 59.7 |  |
| 3 | tests | ok | 851.3 |  |
| 4 | traceability | ok | 0.4 | 11/11 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_m6_grants.py, e2e/test_m7_tools.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: test/support/e2e-stack/models-part.ts, test/support/e2e-stack/parts/66-models.ts |
| 8 | s1 judge | ok | 0.9 | 11/11 criteria judged by jev |
| 9 | judge | ok | 443.3 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T2209Z-e311/087-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T2209Z-e311/088-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T2209Z-e311/089-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T2209Z-e311/090-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T2209Z-e311/091-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T2209Z-e311/092-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T2209Z-e311/093-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 2 test file(s) compared with the base; 1 other test file(s) are checked by the run of pre-existing tests; changed in place, named by the task text: e2e.test_m6_grants::test_alice_is_denied_then_reads_and_stubs (named by the task text, plan:m9@54386e1a491bb36c), e2e.test_m7_tools::test_carol_sets_up_... |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/journeys/m6-grants.test.ts, test/support/e2e-stack/models-crash.test.ts, test/support/e2e-stack/models-docs.test.ts, test/support/e2e-stack/models-part.test.ts, test/support/e2e-stack/models-part.ts (+4 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 2 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3902 of 3902 base tests pass on the unit's code with its 9 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test.journeys.m6-grants.test.ts::C-6d6e45b6 alice and carol take acme from pending to a stubbed payment (named by the task text, plan:m9@54386e1a491bb36c)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-7f74b022 | e2e-models-part › The models part starts only with the database, egress, tools and llm parts and sorts between llm and internal › The part refuses to start without its four parts and names the missing one | covered | test.support.e2e-stack.models-part.test.ts::C-7f74b022 P1 P2 P3 P4 start refuses without database egress tools and llm in order (passed, red_assertion); test.support.e2e-stack.models-part.test.ts::C-7f74b022 P5 modelsApi names the missing part and returns the seed (passed, red_assertion); test.suppo... | - | 0.94 |
| C-e8010153 | e2e-models-part › The models part starts only with the database, egress, tools and llm parts and sorts between llm and internal › Discovery lists models between llm and internal and the part file is one line | covered | test.support.e2e-stack.models-part.test.ts::C-e8010153 D1 D2 D3 discovery puts models between llm and internal with its one line file (passed, red_assertion) | - | 0.93 |
| C-24677057 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing | covered | test.support.e2e-stack.models-seed.test.ts::C-24677057 A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing (passed, red_assertion) | - | 0.91 |
| C-8e3b016e | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › Each seeded profile resolves to the pin of the fake model | covered | test.support.e2e-stack.models-seed.test.ts::C-8e3b016e Each seeded profile resolves to the pin of the fake model (passed, red_assertion) | - | 0.94 |
| C-eb9b5292 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › The seed deploys no policy set and the grant waits for a deploy | covered | test.support.e2e-stack.models-seed.test.ts::C-eb9b5292 The seed deploys no policy set and the grant waits for a deploy (passed, red_assertion) | - | 0.91 |
| C-c95cf367 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key | covered | test.support.e2e-stack.models-seed.test.ts::C-c95cf367 A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key (passed, red_assertion) | - | 0.86 |
| C-0b195ba6 | e2e-models-part › A re-seed changes nothing and a seed after a database reset keeps the service id › A second seed changes nothing and a row already present is kept | covered | test.support.e2e-stack.models-seed-repeat.test.ts::C-0b195ba6 A second seed changes nothing (passed, red_assertion); test.support.e2e-stack.models-seed-repeat.test.ts::C-0b195ba6 A seed keeps a provider the tenant registered and writes the absent rows (passed, red_assertion) | - | 0.94 |
| C-d3e3d205 | e2e-models-part › A re-seed changes nothing and a seed after a database reset keeps the service id › A seed after a database reset keeps the service id and takes the next key version | covered | test.support.e2e-stack.models-seed-reset.test.ts::C-d3e3d205 A seed after a database reset keeps the service id and takes the next key version (passed, red_assertion) | - | 0.89 |
| C-f62581d2 | e2e-models-part › A tenant is seeded in one transaction › A failure at the last write leaves the tenant with no row and no event and a retry seeds it | covered | test.support.e2e-stack.models-seed-reset.test.ts::C-f62581d2 A failure at the last write leaves the tenant with no row and no event and a retry seeds it (passed, red_assertion) | - | 0.88 |
| C-03bfa7a5 | e2e-models-part › The crash cluster runs the part with no engine › The crash cluster seeds the part | covered | test.support.e2e-stack.models-crash.test.ts::C-03bfa7a5 The crash cluster seeds the part (passed, red_assertion) | - | 0.76 |
| C-75aa0414 | e2e-models-part › The test support README names the part › The README names the part | covered | test.support.e2e-stack.models-docs.test.ts::C-75aa0414 the README names the part in one row and keeps the e2e-stack row (passed, red_assertion) | - | 0.90 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m6_grants.py` |  | relevant | named in the spec |
| `e2e/test_m7_tools.py` |  | relevant | named in the spec |
| `openspec/changes/add-models-seed/.l4/ledger/r-20261208T2209Z-e311.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-models-seed/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/journeys/m6-grants.test.ts` |  | relevant | named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/e2e-stack/models-crash.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/models-docs.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/models-part.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/models-part.ts` | test | relevant | named in the spec |
| `test/support/e2e-stack/models-seed-repeat.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/models-seed-reset.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/models-seed.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/parts/66-models.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/e2e-stack/models-part.ts, test/support/e2e-stack/parts/66-models.ts

### Tests

4075 of 4075 passed, 0 failed, 0 errored, 0 skipped.
14 of 14 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-7f74b022 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e8010153 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-24677057 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8e3b016e | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eb9b5292 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c95cf367 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0b195ba6 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d3e3d205 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f62581d2 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-03bfa7a5 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-75aa0414 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-7f74b022 | e2e-models-part › The models part starts only with the database, egress, tools and llm parts and sorts between llm and internal › The part refuses to start without its four parts and names the missing one | pass | pass | the judge passed it and a discriminating test passes |
| C-e8010153 | e2e-models-part › The models part starts only with the database, egress, tools and llm parts and sorts between llm and internal › Discovery lists models between llm and internal and the part file is one line | pass | pass | the judge passed it and a discriminating test passes |
| C-24677057 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-8e3b016e | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › Each seeded profile resolves to the pin of the fake model | pass | pass | the judge passed it and a discriminating test passes |
| C-eb9b5292 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › The seed deploys no policy set and the grant waits for a deploy | pass | pass | the judge passed it and a discriminating test passes |
| C-c95cf367 | e2e-models-part › The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant › A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key | pass | pass | the judge passed it and a discriminating test passes |
| C-0b195ba6 | e2e-models-part › A re-seed changes nothing and a seed after a database reset keeps the service id › A second seed changes nothing and a row already present is kept | pass | pass | the judge passed it and a discriminating test passes |
| C-d3e3d205 | e2e-models-part › A re-seed changes nothing and a seed after a database reset keeps the service id › A seed after a database reset keeps the service id and takes the next key version | pass | pass | the judge passed it and a discriminating test passes |
| C-f62581d2 | e2e-models-part › A tenant is seeded in one transaction › A failure at the last write leaves the tenant with no row and no event and a retry seeds it | pass | pass | the judge passed it and a discriminating test passes |
| C-03bfa7a5 | e2e-models-part › The crash cluster runs the part with no engine › The crash cluster seeds the part | pass | pass | the judge passed it and a discriminating test passes |
| C-75aa0414 | e2e-models-part › The test support README names the part › The README names the part | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] seed aborts at the first failing tenant and leaves later routed tenants unseeded (spec gap) (criterion C-f62581d2): The tenant loop in seed has no per-tenant error handling: a rejection from withTenantTx (for any reason, e.g. a failing write for tenant A) propagates out of seed, so tenants later in `ORDER BY tenant_id COLLATE "C"` are never examined or written. The transaction requirement only states what a failure leaves for that tenant; no scenario says whether other routed tenants are still seeded, and two reasonable implementations (fail the whole seed vs. continue per tenant) differ here.
- [minor, judge] the seed depends on the oidc part although start's four checks do not include it (spec gap) (criterion C-7f74b022): modelsApi checks only database, egress, tools and llm, but seed begins by reading oidcApi(context.handles).fake to get the guard's issuer, so a seed without a started oidc part fails with whatever oidcApi throws rather than with STACK_PART_MISSING naming oidc. The specification fixes the four start checks and the guard's meaning but no scenario pins what a seed without the oidc part does.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.e2e-stack.models-crash.test.ts::C-03bfa7a5 The crash cluster seeds the part` (task 2.1): passed
- `test.support.e2e-stack.models-docs.test.ts::C-75aa0414 the README names the part in one row and keeps the e2e-stack row` (task 4.1): passed
- `test.support.e2e-stack.models-part.test.ts::C-7f74b022 P1 P2 P3 P4 start refuses without database egress tools and llm in order` (task 1.1): passed
- `test.support.e2e-stack.models-part.test.ts::C-7f74b022 P5 modelsApi names the missing part and returns the seed` (task 1.1): passed
- `test.support.e2e-stack.models-part.test.ts::C-7f74b022 P6 the models part starts with an empty env and closes` (task 1.1): passed
- `test.support.e2e-stack.models-part.test.ts::C-e8010153 D1 D2 D3 discovery puts models between llm and internal with its one line file` (task 1.1): passed
- `test.support.e2e-stack.models-seed-repeat.test.ts::C-0b195ba6 A second seed changes nothing` (task 3.1): passed
- `test.support.e2e-stack.models-seed-repeat.test.ts::C-0b195ba6 A seed keeps a provider the tenant registered and writes the absent rows` (task 3.1): passed
- `test.support.e2e-stack.models-seed-reset.test.ts::C-d3e3d205 A seed after a database reset keeps the service id and takes the next key version` (task 2.1): passed
- `test.support.e2e-stack.models-seed-reset.test.ts::C-f62581d2 A failure at the last write leaves the tenant with no row and no event and a retry seeds it` (task 2.1): passed
- `test.support.e2e-stack.models-seed.test.ts::C-24677057 A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing` (task 2.1): passed
- `test.support.e2e-stack.models-seed.test.ts::C-8e3b016e Each seeded profile resolves to the pin of the fake model` (task 2.1): passed
- `test.support.e2e-stack.models-seed.test.ts::C-c95cf367 A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key` (task 2.1): passed
- `test.support.e2e-stack.models-seed.test.ts::C-eb9b5292 The seed deploys no policy set and the grant waits for a deploy` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.grants.policy-memory.test.ts::C-5fed171a: repeated validations and deploys leave memory flat (task 4.1 green attempt 1)
