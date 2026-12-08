# Verification: openspec:add-profile-validation: PASS (round 1)

traceability: 11/11 criteria covered by a discriminating test

- Base: `79ce49ba0283af9ca607fb02bdd1803d91308f61`
- Head: `79a039ca4e700fcba944c24d764406a0ee09e987`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `00185cfa9f8f7bc2b7fc52e8aae98deaaf78d45988c98dc308a662516403933b`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@79ce49ba02 contained |
| 1 | integrity | ok | 363.6 | 11 sub-checks; scope: 17 changed file(s) |
| 2 | build | ok | 40.8 |  |
| 3 | tests | ok | 591.8 |  |
| 4 | traceability | ok | 0.2 | 11/11 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/authoring/format/catalogue.ts, src/authoring/format/index.ts, src/authoring/validate/l2.ts, src/llm/index.ts, src/llm/profile-catalogue.ts and 2 more |
| 8 | s1 judge | ok | 0.7 | 11/11 criteria judged by jev |
| 9 | judge | ok | 211.7 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T1630Z-b668/115-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T1630Z-b668/116-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T1630Z-b668/117-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T1630Z-b668/118-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T1630Z-b668/119-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T1630Z-b668/120-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T1630Z-b668/121-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 6 task(s): red and green compared |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/authoring/format/catalogue.ts, src/authoring/format/format-doc-profile.test.ts, src/authoring/format/index.ts, src/authoring/format/profile-ref.test.ts, src/authoring/validate/l2-profile.test.ts (+9 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3864 of 3864 base tests pass on the unit's code with its 7 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-118137a2 | flow-format › The catalogue is an interface with a versioned-reference helper › Empty catalogue and versioned references | covered | src.authoring.format.catalogue.test.ts::C-118137a2 Empty catalogue and versioned references (passed, pass_to_pass) | - | 0.89 |
| C-72022d34 | flow-format › The catalogue is an interface with a versioned-reference helper › Profile references parse to one key on every vector | covered | src.authoring.format.profile-ref.test.ts::C-72022d34 a non-string text is undefined and the empty catalogue has no default profile (passed, red_assertion); src.authoring.format.profile-ref.test.ts::C-72022d34 every effective vector row gives its field text and key (passed, red_assertion); src.author... | - | 0.95 |
| C-69e1a698 | flow-validation › Catalogue lookups follow the Catalogue interface › The two delegate codes | covered | src.authoring.validate.cases-l2.test.ts::C-69e1a698 Delegate target and workflow are told apart from the catalogue (passed, pass_to_pass) | - | 0.92 |
| C-db5f6eb7 | flow-validation › Catalogue lookups follow the Catalogue interface › A profile reference is checked in L2 against name@alias | covered | src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L1 known profile is asked and L5 with neither field asks nothing (passed, red_assertion); src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L2 unknown profile is one error at profile (passed, red_assertion); src.authoring.validate.l2-profile.... | - | 0.93 |
| C-3e174b0f | profile-validation › The authoring rule and the llm copy agree on one vector table and on seeded probes › The llm copy and the authoring rule agree on the table and on seeded probes | covered | test.support.profile-ref-parity.test.ts::C-3e174b0f the llm copy and the authoring rule both equal the vector table (passed, red_assertion); test.support.profile-ref-parity.test.ts::C-3e174b0f the two rules agree on the seeded text and field probes (passed, red_assertion) | - | 0.93 |
| C-71475604 | profile-validation › A profile alias reaches the catalogue at once and only in its own tenant › A profile alias reaches the catalogue at once and only in its own tenant | covered | src.llm.profile-catalogue.db.test.ts::C-71475604 X1 a profile with a version and no alias is unknown to the catalogue (passed, red_assertion); src.llm.profile-catalogue.db.test.ts::C-71475604 X2 a committed profile alias reaches the catalogue at once (passed, red_assertion); src.llm.profile-catalogu... | - | 0.93 |
| C-ef6ebf5f | profile-validation › Both flow-validation sites and the interpreter resolve profiles through one extension › The validate route and the interpreter resolve a profile through the same extension | covered | src.main.profiles.test.ts::C-ef6ebf5f A1 A2 the validate route and the interpreter resolve a profile through the same extension (passed, red_assertion) | - | 0.90 |
| C-b698ec49 | profile-validation › The format document states the profile syntax › format.md states the name@alias syntax, the legacy field and the default | covered | src.authoring.format.format-doc-profile.test.ts::C-b698ec49 format md states the name@alias syntax, the legacy field and the default (passed, red_assertion) | - | 0.61 |
| C-94cec17b | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › Lookups answer exactly | covered | src.registry.catalogue.test.ts::C-94cec17b a returned definition is a copy and the other lookups are undefined (passed, pass_to_pass); src.registry.catalogue.test.ts::C-94cec17b block and role answer from the snapshot by exact key (passed, pass_to_pass) | - | 0.92 |
| C-845617bb | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › A load reads one tenant and stays fixed | covered | src.registry.catalogue.test.ts::C-845617bb a load reads one tenant's blocks and roles (passed, pass_to_pass); src.registry.catalogue.test.ts::C-845617bb a loaded catalogue stays fixed and a new tenant has no blocks (passed, pass_to_pass) | - | 0.86 |
| C-13d6546d | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › Fed profile references answer modelProfile and a failing extension rejects the load | covered | src.registry.catalogue-profiles.test.ts::C-13d6546d K1 K2 fed profile refs answer and absent extras answer undefined (passed, red_assertion); src.registry.catalogue-profiles.test.ts::C-13d6546d K3 a catalogue keeps its refs after the caller empties the array (passed, red_assertion); src.registry.cat... | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/authoring/format.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-validation/.l4/ledger/r-20261208T1630Z-b668.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-profile-validation/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/authoring/format/catalogue.ts` | authoring | relevant | named in the spec |
| `src/authoring/format/format-doc-profile.test.ts` |  | relevant | new test file |
| `src/authoring/format/index.ts` | authoring | relevant | named in the spec |
| `src/authoring/format/profile-ref.test.ts` |  | relevant | new test file |
| `src/authoring/validate/l2-profile.test.ts` |  | relevant | new test file |
| `src/authoring/validate/l2.ts` | authoring | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/profile-catalogue.db.test.ts` |  | relevant | new test file |
| `src/llm/profile-catalogue.ts` | llm | relevant | named in the spec |
| `src/main.profiles.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `src/registry/catalogue-profiles.test.ts` |  | relevant | new test file |
| `src/registry/catalogue.ts` | registry | relevant | named in the spec |
| `test/support/profile-ref-parity.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/authoring/format/catalogue.ts, src/authoring/format/index.ts, src/authoring/validate/l2.ts, src/llm/index.ts, src/llm/profile-catalogue.ts and 2 more

### Tests

4042 of 4042 passed, 0 failed, 0 errored, 0 skipped.
19 of 19 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-118137a2 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-72022d34 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-69e1a698 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-db5f6eb7 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3e174b0f | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-71475604 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ef6ebf5f | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b698ec49 | ok | 0.610 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-94cec17b | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-845617bb | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-13d6546d | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-118137a2 | flow-format › The catalogue is an interface with a versioned-reference helper › Empty catalogue and versioned references | pass | pass | the judge passed it and a discriminating test passes |
| C-72022d34 | flow-format › The catalogue is an interface with a versioned-reference helper › Profile references parse to one key on every vector | pass | pass | the judge passed it and a discriminating test passes |
| C-69e1a698 | flow-validation › Catalogue lookups follow the Catalogue interface › The two delegate codes | pass | pass | the judge passed it and a discriminating test passes |
| C-db5f6eb7 | flow-validation › Catalogue lookups follow the Catalogue interface › A profile reference is checked in L2 against name@alias | pass | pass | the judge passed it and a discriminating test passes |
| C-3e174b0f | profile-validation › The authoring rule and the llm copy agree on one vector table and on seeded probes › The llm copy and the authoring rule agree on the table and on seeded probes | pass | pass | the judge passed it and a discriminating test passes |
| C-71475604 | profile-validation › A profile alias reaches the catalogue at once and only in its own tenant › A profile alias reaches the catalogue at once and only in its own tenant | pass | pass | the judge passed it and a discriminating test passes |
| C-ef6ebf5f | profile-validation › Both flow-validation sites and the interpreter resolve profiles through one extension › The validate route and the interpreter resolve a profile through the same extension | pass | pass | the judge passed it and a discriminating test passes |
| C-b698ec49 | profile-validation › The format document states the profile syntax › format.md states the name@alias syntax, the legacy field and the default | pass | pass | the judge passed it and a discriminating test passes |
| C-94cec17b | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › Lookups answer exactly | pass | pass | the judge passed it and a discriminating test passes |
| C-845617bb | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › A load reads one tenant and stays fixed | pass | pass | the judge passed it and a discriminating test passes |
| C-13d6546d | registry-blocks › RegistryCatalogue answers the Catalogue interface from a snapshot › Fed profile references answer modelProfile and a failing extension rejects the load | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.authoring.format.format-doc-profile.test.ts::C-b698ec49 format md states the name@alias syntax, the legacy field and the default` (task 3.2): passed
- `src.authoring.format.profile-ref.test.ts::C-72022d34 a non-string text is undefined and the empty catalogue has no default profile` (task 1.1): passed
- `src.authoring.format.profile-ref.test.ts::C-72022d34 every effective vector row gives its field text and key` (task 1.1): passed
- `src.authoring.format.profile-ref.test.ts::C-72022d34 every profile vector row parses and keys as the table says` (task 1.1): passed
- `src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L1 known profile is asked and L5 with neither field asks nothing` (task 2.1): passed
- `src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L2 unknown profile is one error at profile` (task 2.1): passed
- `src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L3 and L4 malformed profile must be name alias and are not asked` (task 2.1): passed
- `src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L6 L7 model profile is asked and L8 asks both fields` (task 2.1): passed
- `src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L9 decide and agent report the same profile error` (task 2.1): passed
- `src.llm.profile-catalogue.db.test.ts::C-71475604 X1 a profile with a version and no alias is unknown to the catalogue` (task 2.3): passed
- `src.llm.profile-catalogue.db.test.ts::C-71475604 X2 a committed profile alias reaches the catalogue at once` (task 2.3): passed
- `src.llm.profile-catalogue.db.test.ts::C-71475604 X3 another tenant and a rolled back binding stay unknown` (task 2.3): passed
- `src.main.profiles.test.ts::C-ef6ebf5f A1 A2 the validate route and the interpreter resolve a profile through the same extension` (task 3.1): passed
- `src.registry.catalogue-profiles.test.ts::C-13d6546d K1 K2 fed profile refs answer and absent extras answer undefined` (task 2.2): passed
- `src.registry.catalogue-profiles.test.ts::C-13d6546d K3 a catalogue keeps its refs after the caller empties the array` (task 2.2): passed
- `src.registry.catalogue-profiles.test.ts::C-13d6546d K4 the extension runs in each tenant transaction` (task 2.2): passed
- `src.registry.catalogue-profiles.test.ts::C-13d6546d K5 a failing extension rejects the load` (task 2.2): passed
- `test.support.profile-ref-parity.test.ts::C-3e174b0f the llm copy and the authoring rule both equal the vector table` (task 1.1): passed
- `test.support.profile-ref-parity.test.ts::C-3e174b0f the two rules agree on the seeded text and field probes` (task 1.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 1.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 1.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 2.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 2.1 green attempt 1)
