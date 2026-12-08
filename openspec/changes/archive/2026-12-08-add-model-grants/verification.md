# Verification: openspec:add-model-grants: PASS (round 1)

traceability: 11/11 criteria covered by a discriminating test

- Base: `5f6fa41c5da75156781ca5811b4560e11fedec41`
- Head: `5d8334d7214e8cec2d9d369a13d1ec75858ccf60`
- Implementer profiles: hy4, claude-sonnet
- Judge: mimo-go-judge-oc2, 6 call(s), judged in 2 parts, prompt sha256 `40b555590c1dde001048882933fa172447b2b5ef37589acc1c21897c43f297c6`
  - part 1: 13 file(s), 107460 characters, profile mimo-go-judge-oc2, reply repaired
  - part 2: 6 file(s), 29127 characters, profile mimo-go-judge-oc2, reply valid
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 3, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@5f6fa41c5d contained |
| 1 | integrity | ok | 1059.4 | 11 sub-checks; scope: 23 changed file(s) |
| 2 | build | ok | 40.9 |  |
| 3 | tests | ok | 596.2 |  |
| 4 | traceability | ok | 0.2 | 11/11 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/model-grant-routes.ts, src/llm/alias-grants.ts, src/llm/index.ts, src/main.ts |
| 8 | s1 judge | ok | 0.7 | 11/11 criteria judged by jev |
| 9 | judge | ok | 1988.3 | 6 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T1859Z-d8c1/108-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T1859Z-d8c1/109-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T1859Z-d8c1/110-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T1859Z-d8c1/111-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T1859Z-d8c1/112-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T1859Z-d8c1/113-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T1859Z-d8c1/114-e2e.log |

## Files by part

- part 1: src/db/migrations/0676_llm_alias_grant.sql (1650 characters)
- part 1: src/llm/alias-grant-schema.db.test.ts (10087 characters)
- part 1: src/llm/alias-grants.db.test.ts (15279 characters)
- part 1: src/llm/alias-grants.ts (9361 characters)
- part 1: src/llm/alias-grants-compile.test.ts (10186 characters)
- part 1: src/llm/alias-grants-policy.db.test.ts (7745 characters)
- part 1: src/api/index.ts (732 characters)
- part 1: src/llm/index.ts (645 characters)
- part 1: src/main.conventions.test.ts (664 characters)
- part 1: src/main.model-grants.test.ts (10912 characters)
- part 1: src/main.ts (1714 characters)
- part 1: src/api/model-grant-routes.db.test.ts (28419 characters)
- part 1: src/api/model-grant-routes.ts (10066 characters)
- part 2: docs/api/openapi.json (17274 characters)
- part 2: src/api/people-openapi.test.ts (649 characters)
- part 2: test/support/stack/reset-main.test.ts (857 characters)
- part 2: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: openspec/changes/add-model-grants/tasks.md (8058 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 5 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 5 task(s): red and green compared |
| test path freeze | ok | 5 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/index.ts, src/api/model-grant-routes.db.test.ts, src/api/model-grant-routes.ts, src/api/people-openapi.test.ts, src/llm/alias-grant-schema.db.test.ts (+11 more) |
| tdd history | ok | 5 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3883 of 3883 base tests pass on the unit's code with its 11 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@10823fafec091c08)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@10823fafec091c08)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@10823fafec091c08)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@10823fafec091c08)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@10823fafec091c08)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-f3e17c00 | model-grants › An alias grant is stored per tenant and constrained › Migration 0676 stores alias grants and constrains them | covered | src.llm.alias-grant-schema.db.test.ts::C-f3e17c00 Migration 0676 stores alias grants and constrains them (passed, red_assertion) | - | 0.94 |
| C-e8149bb9 | model-grants › compileAliasGrant turns an active grant into one invoke_llm permit › An active grant compiles to one permit and a revoked one to null | covered | src.llm.alias-grants-compile.test.ts::C-e8149bb9 C1 an active role grant compiles to the role permit (passed, red_assertion); src.llm.alias-grants-compile.test.ts::C-e8149bb9 C2 C3 a user grant compiles and a revoked grant compiles to null (passed, red_assertion) | - | 0.85 |
| C-be52fe1d | model-grants › compileAliasGrant turns an active grant into one invoke_llm permit › An unsafe identifier is refused and the compiled text loads and is read as written | covered | src.llm.alias-grants-compile.test.ts::C-be52fe1d C4 unsafe identifiers name their field and reason (passed, red_assertion); src.llm.alias-grants-compile.test.ts::C-be52fe1d C5 the two permits load and answer the eight requests (passed, red_assertion); src.llm.alias-grants-compile.test.ts::C-be52fe1d... | - | 0.94 |
| C-106acf09 | model-grants › A grant is stored with its audit event in the caller's transaction › A grant is created, revoked and read per tenant with its events | covered | src.llm.alias-grants.db.test.ts::C-106acf09 G1 to G9 a grant is created, revoked and read per tenant with its events (passed, red_assertion) | - | 0.93 |
| C-a62cfd2e | model-grants › A grant is stored with its audit event in the caller's transaction › A refused or rolled-back creation writes nothing and the cap holds under a race | covered | src.llm.alias-grants.db.test.ts::C-a62cfd2e R1 to R7 a refused creation leaves no grant and no event (passed, red_assertion); src.llm.alias-grants.db.test.ts::C-a62cfd2e R10 two creations at the cap are serialised (passed, red_assertion); src.llm.alias-grants.db.test.ts::C-a62cfd2e R8 R9 the 257th a... | - | 0.93 |
| C-79332429 | model-grants › A deployed alias grant permits invoke_llm and nothing else does › A grant permits invoke_llm after a deploy, a revocation after the next one, and a fresh tenant is denied | covered | src.llm.alias-grants-policy.db.test.ts::C-79332429 P1 to P5 a grant permits invoke_llm after a deploy and a revocation after the next (passed, red_assertion) | - | 0.84 |
| C-9ab4dd6d | model-grants › The deploy state shows a grant waiting for a deploy › A grant and its revocation wait for a deploy and the pending count shows it | covered | src.api.model-grant-routes.db.test.ts::C-9ab4dd6d V1 to V7 a grant and its revocation wait for a deploy (passed, red_assertion) | - | 0.87 |
| C-8b4fb305 | model-grants › The model-grant routes list, create and revoke grants › Carol creates, lists and revokes with exact answers | covered | src.api.model-grant-routes.db.test.ts::C-8b4fb305 H1 to H10 carol creates, lists and revokes with exact answers (passed, red_assertion) | - | 0.83 |
| C-7d288115 | model-grants › The model-grant routes list, create and revoke grants › Refusals answer their code, write nothing and a failing store is a 500 | covered | src.api.model-grant-routes.db.test.ts::C-7d288115 E1 to E7 refusals answer their code and write nothing (passed, red_assertion); src.api.model-grant-routes.db.test.ts::C-7d288115 K1 to K3 and F1 to F5 paging without a key and a failing store (passed, red_assertion) | - | 0.83 |
| C-81f2dd38 | model-grants › The composition root wires the provider and the routes › main defines the routes and gives the runtime and the policy routes the provider | covered | src.main.model-grants.test.ts::C-81f2dd38 A1 main without a database defines the model-grant routes and refuses them with AUTHZ_UNAVAILABLE (passed, red_assertion); src.main.model-grants.test.ts::C-81f2dd38 A3 main over the database creates, deploys and lists a grant with its pending count (passed, ... | - | 0.93 |
| C-7ac0e95a | model-grants › The composition root wires the provider and the routes › The committed OpenAPI document lists the model-grant operations | covered | src.main.model-grants.test.ts::C-7ac0e95a A2 the committed OpenAPI document lists the model-grant operations (passed, red_assertion) | - | 0.64 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-grants/.l4/ledger/r-20261208T1848Z-e4d6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-grants/.l4/ledger/r-20261208T1856Z-1aa9.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-grants/.l4/ledger/r-20261208T1859Z-d8c1.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-grants/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-model-grants/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/model-grant-routes.db.test.ts` |  | relevant | new test file |
| `src/api/model-grant-routes.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/db/migrations/0676_llm_alias_grant.sql` | db | relevant | named in the spec |
| `src/llm/alias-grant-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/alias-grants-compile.test.ts` |  | relevant | new test file |
| `src/llm/alias-grants-policy.db.test.ts` |  | relevant | new test file |
| `src/llm/alias-grants.db.test.ts` |  | relevant | new test file |
| `src/llm/alias-grants.ts` | llm | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.model-grants.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/model-grant-routes.ts, src/llm/alias-grants.ts, src/llm/index.ts, src/main.ts

### Tests

4061 of 4061 passed, 0 failed, 0 errored, 0 skipped.
19 of 19 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-f3e17c00 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e8149bb9 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-be52fe1d | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-106acf09 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a62cfd2e | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-79332429 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9ab4dd6d | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8b4fb305 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7d288115 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-81f2dd38 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7ac0e95a | ok | 0.640 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-f3e17c00 | model-grants › An alias grant is stored per tenant and constrained › Migration 0676 stores alias grants and constrains them | pass | pass | the judge passed it and a discriminating test passes |
| C-e8149bb9 | model-grants › compileAliasGrant turns an active grant into one invoke_llm permit › An active grant compiles to one permit and a revoked one to null | pass | pass | the judge passed it and a discriminating test passes |
| C-be52fe1d | model-grants › compileAliasGrant turns an active grant into one invoke_llm permit › An unsafe identifier is refused and the compiled text loads and is read as written | pass | pass | the judge passed it and a discriminating test passes |
| C-106acf09 | model-grants › A grant is stored with its audit event in the caller's transaction › A grant is created, revoked and read per tenant with its events | pass | pass | the judge passed it and a discriminating test passes |
| C-a62cfd2e | model-grants › A grant is stored with its audit event in the caller's transaction › A refused or rolled-back creation writes nothing and the cap holds under a race | pass | pass | the judge passed it and a discriminating test passes |
| C-79332429 | model-grants › A deployed alias grant permits invoke_llm and nothing else does › A grant permits invoke_llm after a deploy, a revocation after the next one, and a fresh tenant is denied | pass | pass | the judge passed it and a discriminating test passes |
| C-9ab4dd6d | model-grants › The deploy state shows a grant waiting for a deploy › A grant and its revocation wait for a deploy and the pending count shows it | pass | pass | the judge passed it and a discriminating test passes |
| C-8b4fb305 | model-grants › The model-grant routes list, create and revoke grants › Carol creates, lists and revokes with exact answers | pass | pass | the judge passed it and a discriminating test passes |
| C-7d288115 | model-grants › The model-grant routes list, create and revoke grants › Refusals answer their code, write nothing and a failing store is a 500 | pass | pass | the judge passed it and a discriminating test passes |
| C-81f2dd38 | model-grants › The composition root wires the provider and the routes › main defines the routes and gives the runtime and the policy routes the provider | pass | pass | the judge passed it and a discriminating test passes |
| C-7ac0e95a | model-grants › The composition root wires the provider and the routes › The committed OpenAPI document lists the model-grant operations | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] compileAliasGrant treats an unknown subject kind as a user (spec gap) (criterion C-e8149bb9): No scenario pins a record whose subject is an object whose kind is neither "role" nor "user" (or a role/user record missing its member). compileAliasGrant only branches on kind === "role" and otherwise interpolates grant.subject.userId; USER_ID_PATTERN.test(undefined) is true because it tests the string "undefined", so such a record compiles to User::"<tenant>/undefined" instead of throwing LLM_REQUEST_INVALID bad_value as the create-path checkSubject does.
- [minor, judge] create accepts a subject carrying an extra member (spec gap) (criterion C-7d288115): CREATE_BODY.subject has no additionalProperties:false and subjectOf only inspects kind, role and userId, so a body whose subject holds a further member (e.g. { kind: "role", role: "author", note: "x" }) is accepted and stored, although the specification gives the subject as exactly { kind: "role", role } | { kind: "user", userId }. No E-row pins this input, so two reasonable implementations differ.
- [minor, judge] frozen test message lost its space in main.conventions.test.ts: The head version of the edited assertion message reads `the document lists 64 paths:${JSON.stringify(paths)}` where the base had a space after the colon; the numeric edit (62 to 64) is correct, but the message text was changed beyond it and now runs the count into the JSON.
- [minor, judge] The create body's subject schema admits members other than kind, role and userId (spec gap) (criterion C-7d288115): In docs/api/openapi.json the top-level create body sets additionalProperties:false and the response view's subject sets additionalProperties:false, but the POST request's subject object declares only properties (kind, role, userId) and required [kind], with no additionalProperties:false. A body whose subject carries an extra member therefore passes schema validation; no criterion or shown scenario pins the answer for such a subject, and a strict handler (400 VALIDATION_FAILED) and a lenient one (201) differ here.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.model-grant-routes.db.test.ts::C-7d288115 E1 to E7 refusals answer their code and write nothing` (task 4.1): passed
- `src.api.model-grant-routes.db.test.ts::C-7d288115 K1 to K3 and F1 to F5 paging without a key and a failing store` (task 4.1): passed
- `src.api.model-grant-routes.db.test.ts::C-8b4fb305 H1 to H10 carol creates, lists and revokes with exact answers` (task 4.1): passed
- `src.api.model-grant-routes.db.test.ts::C-9ab4dd6d V1 to V7 a grant and its revocation wait for a deploy` (task 4.1): passed
- `src.llm.alias-grant-schema.db.test.ts::C-f3e17c00 Migration 0676 stores alias grants and constrains them` (task 1.1): passed
- `src.llm.alias-grants-compile.test.ts::C-be52fe1d C4 unsafe identifiers name their field and reason` (task 2.1): passed
- `src.llm.alias-grants-compile.test.ts::C-be52fe1d C5 the two permits load and answer the eight requests` (task 2.1): passed
- `src.llm.alias-grants-compile.test.ts::C-be52fe1d C6 compiled texts keep whole-argument narrowing off` (task 2.1): passed
- `src.llm.alias-grants-compile.test.ts::C-e8149bb9 C1 an active role grant compiles to the role permit` (task 2.1): passed
- `src.llm.alias-grants-compile.test.ts::C-e8149bb9 C2 C3 a user grant compiles and a revoked grant compiles to null` (task 2.1): passed
- `src.llm.alias-grants-policy.db.test.ts::C-79332429 P1 to P5 a grant permits invoke_llm after a deploy and a revocation after the next` (task 3.1): passed
- `src.llm.alias-grants.db.test.ts::C-106acf09 G1 to G9 a grant is created, revoked and read per tenant with its events` (task 3.1): passed
- `src.llm.alias-grants.db.test.ts::C-a62cfd2e R1 to R7 a refused creation leaves no grant and no event` (task 3.1): passed
- `src.llm.alias-grants.db.test.ts::C-a62cfd2e R10 two creations at the cap are serialised` (task 3.1): passed
- `src.llm.alias-grants.db.test.ts::C-a62cfd2e R8 R9 the 257th active grant is refused and a revocation frees a place` (task 3.1): passed
- `src.llm.alias-grants.db.test.ts::C-a62cfd2e X1 a rolled-back transaction leaves no grant and no event` (task 3.1): passed
- `src.main.model-grants.test.ts::C-7ac0e95a A2 the committed OpenAPI document lists the model-grant operations` (task 5.1): passed
- `src.main.model-grants.test.ts::C-81f2dd38 A1 main without a database defines the model-grant routes and refuses them with AUTHZ_UNAVAILABLE` (task 5.1): passed
- `src.main.model-grants.test.ts::C-81f2dd38 A3 main over the database creates, deploys and lists a grant with its pending count` (task 5.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 5.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 5.1 green attempt 1)
