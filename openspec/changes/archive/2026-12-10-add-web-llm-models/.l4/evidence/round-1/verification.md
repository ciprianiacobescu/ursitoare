# Verification: openspec:add-web-llm-models: FAIL (round 1)

traceability: not checked (an earlier step failed)

- Base: `9e400a935af1f0718d98a8863d9f927f8bbb6152`
- Head: `6373d1ea746ac4466be4dc2e2c96849089aa074b`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 0 call(s), prompt sha256 `-`

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@9e400a935a contained |
| 1 | integrity | ok | 1244.5 | 11 sub-checks; scope: 17 changed file(s) |
| 2 | build | ok | 43.4 |  |
| 3 | tests | failed | 666.3 | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` failed: exit code 1; failing: test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] |
| 4 | traceability | not_run | 0.0 | an earlier step failed |
| 4a | audit sampling | not_run | 0.0 | an earlier step failed |
| 5 | ui test generation | not_run | 0.0 | an earlier step failed |
| 6 | quality | not_run | 0.0 | an earlier step failed |
| 8 | s1 judge | not_run | 0.0 | an earlier step failed |
| 9 | judge | not_run | 0.0 | an earlier step failed |
| 10 | aggregation | ok | 0.0 | FAIL |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T1755Z-ca55/085-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T1755Z-ca55/086-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T1755Z-ca55/087-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T1755Z-ca55/088-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T1755Z-ca55/089-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T1755Z-ca55/090-test.log |
| e2e | fail | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T1755Z-ca55/091-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: web/src/llm/AliasesSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/ProviderPanel.tsx, web/src/llm/alias-calls.test.ts, web/src/llm/alias-pages.test.ts (+7 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 4104 of 4104 base tests pass on the unit's code with its 6 test and support files at the base (base: base worktree) |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_m9_llm_aliases.py` |  | relevant | new test file |
| `openspec/changes/add-web-llm-models/.l4/ledger/r-20261210T1750Z-265a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/.l4/ledger/r-20261210T1755Z-ca55.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-web-llm-models/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `web/src/llm/AliasesSection.tsx` | web | relevant | named in the spec |
| `web/src/llm/ModelsPage.tsx` | web | relevant | named in the spec |
| `web/src/llm/ProviderPanel.tsx` | web | relevant | named in the spec |
| `web/src/llm/alias-calls.test.ts` |  | relevant | new test file |
| `web/src/llm/alias-pages.test.ts` |  | relevant | new test file |
| `web/src/llm/alias-sources.test.ts` |  | relevant | new test file |
| `web/src/llm/messages.ts` | web | relevant | named in the spec |
| `web/src/llm/models.test.ts` |  | relevant | new test file |
| `web/src/llm/models.ts` | web | relevant | named in the spec |
| `web/src/llm/pages.ts` | web | relevant | named in the spec |
| `web/src/llm/providers.ts` | web | relevant | named in the spec |
| `web/src/llm/region.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: web/src/llm/AliasesSection.tsx, web/src/llm/ModelsPage.tsx, web/src/llm/ProviderPanel.tsx, web/src/llm/messages.ts, web/src/llm/models.ts and 2 more

### Tests

4295 of 4296 passed, 1 failed, 0 errored, 0 skipped.
27 of 27 new tests passed.

## Criteria

None judged.

## Findings

- [minor, deterministic] a pre-existing test is flaky on the unit's code: test.support.e2e-stack.main.test.ts::C-4e750e4e a bad E2E_PORT and a busy engine port exit 1 with the failure line
- [blocker, deterministic] e2e gate failed: `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` failed: exit code 1; failing: test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] Log: `.l4-out/gates/r-20261210T1755Z-ca55/091-e2e.log`.

## Fix unit

Fix unit 1 is created for these tasks:
- F-22a9abae e2e gate failed

## New tests (red then green, `task.red_ok` in the ledger)

- `web.src.llm.alias-calls.test.ts::C-eded972b C1 to C3 the alias calls use their routes, bodies and keys` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b C4 and C5 the alias list is read page by page` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b E1 to E5 each alias refusal has its fixed text` (task 3.1): passed
- `web.src.llm.alias-calls.test.ts::C-eded972b X1 to X5 bad aliases, bodies and keys reject before the answer` (task 3.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N1 the aliases table holds its caption, columns and empty title` (task 4.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N2 the alias names are fixed and are no navigation label` (task 4.1): passed
- `web.src.llm.alias-pages.test.ts::C-2b2b3e6e N3 the first alias search value follows its rule` (task 4.1): passed
- `web.src.llm.alias-sources.test.ts::C-2b2b3e6e N4 no alias source holds a banned token or a rule hit` (task 4.1): passed
- `web.src.llm.alias-sources.test.ts::C-2b2b3e6e N4 the alias sources hold the required kit markup` (task 4.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A1 the view is read and the row is built` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A2 ten malformed aliases are refused` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A3 the body carries no region` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A4 twelve bad drafts name their field` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A5 a move body accepts a version of one or more` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A6 a move result is read and worded` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A6 eight malformed move results are refused` (task 1.1): passed
- `web.src.llm.models.test.ts::C-f2e88092 A7 the version draft starts from the head version without a retire date` (task 1.1): passed
- `web.src.llm.region.test.ts::C-28452763 G1 a region is trimmed and checked` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G2 the region change is one keyed PUT to its route` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G3 the region result is worded` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G4 a bad region rejects before the call and a bad answer after it` (task 2.1): passed
- `web.src.llm.region.test.ts::C-28452763 G5 a malformed region result is refused` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 3.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 3.1 green attempt 1)
