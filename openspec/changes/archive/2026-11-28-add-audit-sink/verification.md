# Verification: openspec:add-audit-sink: PASS (round 1)

traceability: 22/22 criteria covered by a discriminating test

- Base: `da3553207c8d6d1a8571ab2408735598f9692af0`
- Head: `cb4400f74df1f4ff93232aae54b8532c41005539`
- Implementer profiles: deepseek-free, beam
- Judge: nemotron-judge, 2 call(s), judged in 2 parts, prompt sha256 `3ff81ad40f95a036d636b8c67b11bea1c5a7d092ead595fadae3b1ea80a8a45b`
  - part 1: 24 file(s), 110109 characters, profile nemotron-judge, reply repaired
  - part 2: 1 file(s), 13424 characters, profile nemotron-judge, reply valid
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), beam reflection (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@da3553207c contained |
| 1 | integrity | ok | 873.5 | 11 sub-checks; scope: 28 changed file(s) |
| 2 | build | ok | 35.0 |  |
| 3 | tests | ok | 503.8 |  |
| 4 | traceability | ok | 0.3 | 22/22 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/audit-sink-routes.ts, src/api/index.ts, src/audit/index.ts, src/audit/sink-event.ts, src/config/audit-sink.ts and 6 more |
| 8 | s1 judge | ok | 1.2 | 22/22 criteria judged by jev |
| 9 | judge | ok | 209.5 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261128T1606Z-4812/048-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261128T1606Z-4812/049-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261128T1606Z-4812/050-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261128T1606Z-4812/051-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261128T1606Z-4812/052-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261128T1606Z-4812/053-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261128T1606Z-4812/054-e2e.log |

## Files by part

- part 1: test/support/e2e-stack/parts/70-internal.ts (288 characters)
- part 1: src/pdp/actions.test.ts (2065 characters)
- part 1: src/pdp/actions.ts (1065 characters)
- part 1: src/audit/policy/audit-sink.cedar (354 characters)
- part 1: src/config/audit-sink.test.ts (4847 characters)
- part 1: src/config/audit-sink.ts (1129 characters)
- part 1: src/api/audit-sink-faults.test.ts (11972 characters)
- part 1: src/audit/audit-sink-policy.test.ts (5504 characters)
- part 1: src/api/audit-sink-routes.test.ts (21055 characters)
- part 1: src/api/audit-sink-routes.ts (5439 characters)
- part 1: src/config/config.ts (1673 characters)
- part 1: src/pdp/emit-audit-catalogue.test.ts (4425 characters)
- part 1: src/api/index.ts (742 characters)
- part 1: src/audit/index.ts (772 characters)
- part 1: src/config/index.ts (619 characters)
- part 1: test/support/e2e-stack/internal-part.test.ts (9604 characters)
- part 1: test/support/e2e-stack/internal-part.ts (2973 characters)
- part 1: src/main.audit-sink.test.ts (13535 characters)
- part 1: src/main.ts (1438 characters)
- part 1: src/grants/policy-deploy.test.ts (682 characters)
- part 1: src/grants/policy-deploy-stays.test.ts (786 characters)
- part 1: src/grants/policy-runtime.test.ts (1980 characters)
- part 1: src/audit/sink-event.test.ts (11768 characters)
- part 1: src/audit/sink-event.ts (5394 characters)
- part 2: openspec/changes/add-audit-sink/tasks.md (13424 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 4 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/audit-sink-faults.test.ts, src/api/audit-sink-routes.test.ts, src/api/audit-sink-routes.ts, src/api/index.ts, src/audit/audit-sink-policy.test.ts (+18 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3246 of 3246 base tests pass on the unit's code with its 12 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.grants.policy-deploy-stays.test.ts::C-606aa711: a tenant's set can neither take deploying away nor give it away (named by the task text, plan:m8@7f5d0cc87be90573)
- src.grants.policy-deploy.test.ts::C-29fb3606: a repeat on a runtime holding an older engine reloads it (named by the task text, plan:m8@7f5d0cc87be90573)
- src.grants.policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine (named by the task text, plan:m8@7f5d0cc87be90573)
- src.grants.policy-runtime.test.ts::C-19bf37d2: a tenant's layer never decides another tenant's request (named by the task text, plan:m8@7f5d0cc87be90573)
- src.grants.policy-runtime.test.ts::C-c43f4f58: load failures deny with an error and are not cached (named by the task text, plan:m8@7f5d0cc87be90573)
- src.pdp.actions.test.ts::C-6b24d8a6 capability flags (named by the task text, plan:m8@7f5d0cc87be90573)
- src.pdp.actions.test.ts::C-6cc6bc38 C-f057eba6 the 25 actions and no Phase-2 actions (named by the task text, plan:m8@7f5d0cc87be90573)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-1ecd8eed | audit-sink › A sink token resolves to its tenant and the sink principal › Bound, unbound and malformed tokens | covered | src.api.audit-sink-routes.test.ts::C-1ecd8eed Bound, unbound and malformed tokens (passed, red_assertion) | - | 0.93 |
| C-a34b3a9b | audit-sink › Every wire event is mapped to an audit event or to a refusal › The mapping of wire events | covered | src.audit.sink-event.test.ts::C-a34b3a9b mapMintkeyEvent and refusalEvent rows (passed, red_assertion) | - | 0.91 |
| C-1a4d0235 | audit-sink › The emit route answers 202 only after the commit › Accepted events from both emitters | covered | src.api.audit-sink-routes.test.ts::C-1a4d0235 Accepted events from both emitters (passed, red_assertion) | - | 0.92 |
| C-bcfb29a1 | audit-sink › The emit route answers 202 only after the commit › Secret-like keys are redacted and the event is kept | covered | src.api.audit-sink-routes.test.ts::C-bcfb29a1 Secret-like keys are redacted and the event is kept (passed, red_assertion) | - | 0.95 |
| C-2e1e590c | audit-sink › The emit route answers 202 only after the commit › Refused events are recorded and answered 202 | covered | src.api.audit-sink-routes.test.ts::C-2e1e590c Refused events are recorded and answered 202 (passed, red_assertion) | - | 0.91 |
| C-1caab7b0 | audit-sink › The emit route answers 202 only after the commit › Schema failures answer 400 and write nothing | covered | src.api.audit-sink-routes.test.ts::C-1caab7b0 Schema failures answer 400 and write nothing (passed, red_assertion) | - | 0.92 |
| C-91d895cc | audit-sink › The emit route answers 202 only after the commit › A failing database answers 503 and a repeat is a second row | covered | src.api.audit-sink-faults.test.ts::C-91d895cc A failing database answers 503 and a repeat is a second row (passed, red_assertion) | - | 0.93 |
| C-4cbae683 | audit-sink › A refused request is recorded once › A tenant policy denial is one decision and one audit row | covered | src.api.audit-sink-faults.test.ts::C-4cbae683 A tenant policy denial is one decision and one audit row (passed, red_assertion) | - | 0.91 |
| C-3cfdcf72 | audit-sink › Only the sink principal may emit audit events › The fragment permits the sink principal alone | covered | src.audit.audit-sink-policy.test.ts::C-3cfdcf72 only the sink principal may emit (passed, red_assertion) | - | 0.86 |
| C-87ad9e96 | audit-sink › The sink is defined only where the role serves the API › Roles, configuration and the internal port | covered | src.main.audit-sink.test.ts::C-87ad9e96 roles configuration and the internal port (passed, red_assertion) | - | 0.94 |
| C-e5f9dd64 | audit-sink › The sink is defined only where the role serves the API › Events from the fake reach the engine before it answers | covered | src.main.audit-sink.test.ts::C-e5f9dd64 events from the fake reach the engine before it answers (passed, red_assertion) | - | 0.88 |
| C-cf9e4239 | audit-sink › Part 70 binds the fake's tokens and leaves the fake's sink off › Two stacks in turn | covered | test.support.e2e-stack.internal-part.test.ts::C-cf9e4239 the internal part binds the fake's tokens and turns nothing on (passed, red_assertion) | - | 0.74 |
| C-f7e5a5bd | engine-config › The audit sink is enabled by one variable and the engine holds no token › Enabled, unset and refused values | covered | src.config.audit-sink.test.ts::C-f7e5a5bd loadAuditSinkConfig enabled unset and refused (passed, red_assertion) | - | 0.88 |
| C-dcbe2479 | engine-config › The audit sink is enabled by one variable and the engine holds no token › The engine reads no token file | covered | src.config.audit-sink.test.ts::C-dcbe2479 the engine reads no token file (passed, red_assertion) | - | 0.88 |
| C-6cc6bc38 | policy-catalogue › The action catalogue lists the Phase-1 actions › The 25 actions | covered | src.pdp.actions.test.ts::C-6cc6bc38 C-f057eba6 the 25 actions and no Phase-2 actions (passed, red_assertion); src.pdp.emit-audit-catalogue.test.ts::C-6cc6bc38 C-6b24d8a6 the catalogue lists 26 actions and emit_audit is no capability (passed, red_assertion) | - | 0.77 |
| C-f057eba6 | policy-catalogue › The action catalogue lists the Phase-1 actions › Phase-2 actions are absent | covered | src.pdp.actions.test.ts::C-6cc6bc38 C-f057eba6 the 25 actions and no Phase-2 actions (passed, red_assertion) | - | 0.86 |
| C-f6a4aaaf | policy-catalogue › The action catalogue lists the Phase-1 actions › Entries | covered | src.pdp.actions.test.ts::C-f6a4aaaf entries (passed, pass_to_pass) | - | 0.90 |
| C-6b24d8a6 | policy-catalogue › The action catalogue lists the Phase-1 actions › Capability flags | covered | src.pdp.actions.test.ts::C-6b24d8a6 capability flags (passed, red_assertion); src.pdp.emit-audit-catalogue.test.ts::C-6cc6bc38 C-6b24d8a6 the catalogue lists 26 actions and emit_audit is no capability (passed, red_assertion) | - | 0.94 |
| C-b5a77550 | policy-catalogue › The Cedar schema is built from the catalogue › The default schema loads | covered | src.pdp.cedar-schema.test.ts::C-b5a77550 the default schema loads (passed, pass_to_pass) | - | 0.73 |
| C-7e0c5960 | policy-catalogue › The Cedar schema is built from the catalogue › One fragment per action, in order | covered | src.pdp.emit-audit-catalogue.test.ts::C-7e0c5960 the schema holds 26 action lines and loads (passed, red_assertion) | src.pdp.cedar-schema.test.ts::C-7e0c5960 one fragment per action in order (no proof that it discriminates (no red, audit or generated record)) | 0.88 |
| C-faeed384 | policy-catalogue › The Cedar schema is built from the catalogue › Extra tool arguments | covered | src.pdp.cedar-schema.test.ts::C-faeed384 extra tool arguments (passed, pass_to_pass) | - | 0.73 |
| C-fb092529 | policy-catalogue › The Cedar schema is built from the catalogue › Bad tool arguments | covered | src.pdp.cedar-schema.test.ts::C-fb092529 bad tool arguments are refused (passed, pass_to_pass) | - | 0.87 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-audit-sink/.l4/ledger/r-20261128T1123Z-9dbf.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-audit-sink/.l4/ledger/r-20261128T1342Z-b655.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-audit-sink/.l4/ledger/r-20261128T1606Z-4812.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-audit-sink/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/audit-sink-faults.test.ts` |  | relevant | new test file |
| `src/api/audit-sink-routes.test.ts` |  | relevant | new test file |
| `src/api/audit-sink-routes.ts` | api | relevant | named in the spec |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/audit/audit-sink-policy.test.ts` |  | relevant | new test file |
| `src/audit/index.ts` | audit | relevant | named in the spec |
| `src/audit/policy/audit-sink.cedar` | audit | relevant | named in the spec |
| `src/audit/sink-event.test.ts` |  | relevant | new test file |
| `src/audit/sink-event.ts` | audit | relevant | named in the spec |
| `src/config/audit-sink.test.ts` |  | relevant | new test file |
| `src/config/audit-sink.ts` | config | relevant | named in the spec |
| `src/config/config.ts` | config | relevant | named in the spec |
| `src/config/index.ts` | config | relevant | named in the spec |
| `src/grants/policy-deploy-stays.test.ts` |  | relevant | named in the spec |
| `src/grants/policy-deploy.test.ts` |  | relevant | named in the spec |
| `src/grants/policy-runtime.test.ts` |  | relevant | named in the spec |
| `src/main.audit-sink.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `src/pdp/actions.test.ts` |  | relevant | named in the spec |
| `src/pdp/actions.ts` | pdp | relevant | named in the spec |
| `src/pdp/emit-audit-catalogue.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/internal-part.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/internal-part.ts` | test | relevant | named in the spec |
| `test/support/e2e-stack/parts/70-internal.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/audit-sink-routes.ts, src/api/index.ts, src/audit/index.ts, src/audit/sink-event.ts, src/config/audit-sink.ts and 6 more

### Tests

3414 of 3414 passed, 0 failed, 0 errored, 0 skipped.
16 of 16 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-1ecd8eed | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a34b3a9b | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1a4d0235 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bcfb29a1 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2e1e590c | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1caab7b0 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-91d895cc | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4cbae683 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3cfdcf72 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-87ad9e96 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e5f9dd64 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cf9e4239 | ok | 0.740 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f7e5a5bd | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dcbe2479 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6cc6bc38 | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f057eba6 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6a4aaaf | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6b24d8a6 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5a77550 | ok | 0.730 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7e0c5960 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-faeed384 | ok | 0.730 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fb092529 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-1ecd8eed | audit-sink › A sink token resolves to its tenant and the sink principal › Bound, unbound and malformed tokens | pass | pass | the judge passed it and a discriminating test passes |
| C-a34b3a9b | audit-sink › Every wire event is mapped to an audit event or to a refusal › The mapping of wire events | pass | pass | the judge passed it and a discriminating test passes |
| C-1a4d0235 | audit-sink › The emit route answers 202 only after the commit › Accepted events from both emitters | pass | pass | the judge passed it and a discriminating test passes |
| C-bcfb29a1 | audit-sink › The emit route answers 202 only after the commit › Secret-like keys are redacted and the event is kept | pass | pass | the judge passed it and a discriminating test passes |
| C-2e1e590c | audit-sink › The emit route answers 202 only after the commit › Refused events are recorded and answered 202 | pass | pass | the judge passed it and a discriminating test passes |
| C-1caab7b0 | audit-sink › The emit route answers 202 only after the commit › Schema failures answer 400 and write nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-91d895cc | audit-sink › The emit route answers 202 only after the commit › A failing database answers 503 and a repeat is a second row | pass | pass | the judge passed it and a discriminating test passes |
| C-4cbae683 | audit-sink › A refused request is recorded once › A tenant policy denial is one decision and one audit row | pass | pass | the judge passed it and a discriminating test passes |
| C-3cfdcf72 | audit-sink › Only the sink principal may emit audit events › The fragment permits the sink principal alone | pass | pass | the judge passed it and a discriminating test passes |
| C-87ad9e96 | audit-sink › The sink is defined only where the role serves the API › Roles, configuration and the internal port | pass | pass | the judge passed it and a discriminating test passes |
| C-e5f9dd64 | audit-sink › The sink is defined only where the role serves the API › Events from the fake reach the engine before it answers | pass | pass | the judge passed it and a discriminating test passes |
| C-cf9e4239 | audit-sink › Part 70 binds the fake's tokens and leaves the fake's sink off › Two stacks in turn | pass | pass | the judge passed it and a discriminating test passes |
| C-f7e5a5bd | engine-config › The audit sink is enabled by one variable and the engine holds no token › Enabled, unset and refused values | pass | pass | the judge passed it and a discriminating test passes |
| C-dcbe2479 | engine-config › The audit sink is enabled by one variable and the engine holds no token › The engine reads no token file | pass | pass | the judge passed it and a discriminating test passes |
| C-6cc6bc38 | policy-catalogue › The action catalogue lists the Phase-1 actions › The 25 actions | pass | pass | the judge passed it and a discriminating test passes |
| C-f057eba6 | policy-catalogue › The action catalogue lists the Phase-1 actions › Phase-2 actions are absent | pass | pass | the judge passed it and a discriminating test passes |
| C-f6a4aaaf | policy-catalogue › The action catalogue lists the Phase-1 actions › Entries | pass | pass | the judge passed it and a discriminating test passes |
| C-6b24d8a6 | policy-catalogue › The action catalogue lists the Phase-1 actions › Capability flags | pass | pass | the judge passed it and a discriminating test passes |
| C-b5a77550 | policy-catalogue › The Cedar schema is built from the catalogue › The default schema loads | pass | pass | the judge passed it and a discriminating test passes |
| C-7e0c5960 | policy-catalogue › The Cedar schema is built from the catalogue › One fragment per action, in order | pass | pass | the judge passed it and a discriminating test passes |
| C-faeed384 | policy-catalogue › The Cedar schema is built from the catalogue › Extra tool arguments | pass | pass | the judge passed it and a discriminating test passes |
| C-fb092529 | policy-catalogue › The Cedar schema is built from the catalogue › Bad tool arguments | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-7e0c5960): src.pdp.cedar-schema.test.ts::C-7e0c5960 one fragment per action in order: no proof that it discriminates (no red, audit or generated record)

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.audit-sink-faults.test.ts::C-4cbae683 A tenant policy denial is one decision and one audit row` (task 5.1): passed
- `src.api.audit-sink-faults.test.ts::C-91d895cc A failing database answers 503 and a repeat is a second row` (task 5.1): passed
- `src.api.audit-sink-routes.test.ts::C-1a4d0235 Accepted events from both emitters` (task 5.1): passed
- `src.api.audit-sink-routes.test.ts::C-1caab7b0 Schema failures answer 400 and write nothing` (task 5.1): passed
- `src.api.audit-sink-routes.test.ts::C-1ecd8eed Bound, unbound and malformed tokens` (task 5.1): passed
- `src.api.audit-sink-routes.test.ts::C-2e1e590c Refused events are recorded and answered 202` (task 5.1): passed
- `src.api.audit-sink-routes.test.ts::C-bcfb29a1 Secret-like keys are redacted and the event is kept` (task 5.1): passed
- `src.audit.audit-sink-policy.test.ts::C-3cfdcf72 only the sink principal may emit` (task 4.1): passed
- `src.audit.sink-event.test.ts::C-a34b3a9b mapMintkeyEvent and refusalEvent rows` (task 3.1): passed
- `src.config.audit-sink.test.ts::C-dcbe2479 the engine reads no token file` (task 1.1): passed
- `src.config.audit-sink.test.ts::C-f7e5a5bd loadAuditSinkConfig enabled unset and refused` (task 1.1): passed
- `src.main.audit-sink.test.ts::C-87ad9e96 roles configuration and the internal port` (task 6.1): passed
- `src.main.audit-sink.test.ts::C-e5f9dd64 events from the fake reach the engine before it answers` (task 6.1): passed
- `src.pdp.emit-audit-catalogue.test.ts::C-6cc6bc38 C-6b24d8a6 the catalogue lists 26 actions and emit_audit is no capability` (task 2.1): passed
- `src.pdp.emit-audit-catalogue.test.ts::C-7e0c5960 the schema holds 26 action lines and loads` (task 2.1): passed
- `test.support.e2e-stack.internal-part.test.ts::C-cf9e4239 the internal part binds the fake's tokens and turns nothing on` (task 7.1): passed
