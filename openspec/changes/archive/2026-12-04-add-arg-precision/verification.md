# Verification: openspec:add-arg-precision: PASS (round 2)

traceability: 13/17 criteria covered by a discriminating test

- Base: `bcaa041ad0d0eef514b93b945cabb1c6ec366cd1`
- Head: `76a7a3ecaa64d1a658c1220caf86c3661abf7068`
- Implementer profiles: hy4, claude-sonnet
- Judge: nemotron-judge, 1 call(s), prompt sha256 `dcb58db281c702a533c2f6d25114587ebff85c103b16ba514c683ddd4146d761`
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261204T0524Z-8b05/008-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261204T0524Z-8b05/009-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261204T0524Z-8b05/010-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261204T0524Z-8b05/011-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261204T0524Z-8b05/012-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261204T0524Z-8b05/013-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261204T0524Z-8b05/014-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 4 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/policy-routes-extra.test.ts, src/api/policy-routes.ts, src/grants/args-names.test.ts, src/grants/args.ts, src/grants/index.ts (+11 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3404 of 3404 base tests pass on the unit's code with its 10 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.runtimes.invoke.authorize.db.test.ts::C-c28f570f each refusal reason in order, rows R1 to R10 R13 and R14 (named by the task text, plan:m9@167d98d20ebb5703)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-2266555d | policy-deploy › Policy text is read for the argument names it uses › Tokens and narrowing | covered | src.grants.args-names.test.ts::C-2266555d Tokens and narrowing (passed, red_assertion) | - | 0.94 |
| C-3d0d917a | policy-deploy › Policy text is read for the argument names it uses › Reads the names do not show | covered | src.grants.args-names.test.ts::C-3d0d917a Reads the names do not show (passed, red_assertion) | - | 0.83 |
| C-66dcef25 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Extra sources are stored, loaded and reserved | covered | src.grants.policy-extra.test.ts::C-66dcef25 extra sources are stored, loaded and reserved (passed, red_assertion) | - | 0.94 |
| C-9493b344 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Too many, bad, duplicate and unparsable extra sources are refused | covered | src.grants.policy-extra.test.ts::C-9493b344 too many, bad, duplicate and unparsable extra sources are refused (passed, red_assertion) | - | 0.93 |
| C-6cd4d580 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › A failing provider stores nothing | covered | src.grants.policy-extra.test.ts::C-6cd4d580 a failing provider stores nothing (passed, red_assertion) | - | 0.92 |
| C-16a1929f | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Without a provider nothing changes | covered | src.grants.policy-extra.test.ts::C-16a1929f without a provider nothing changes (passed, red_assertion) | - | 0.73 |
| C-e141164f | policy-deploy › currentExtraSources lists the extra sources of the current set › The extra sources of the current set | covered | src.grants.policy-pending.test.ts::C-e141164f The extra sources of the current set (passed, red_assertion) | - | 0.85 |
| C-69aa2085 | policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine | uncovered | - | src.grants.policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine (no proof that it discriminates (no red, audit or generated record)) | 0.03 |
| C-651b4b97 | policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › The audit payload names the extra sources only when there are some | covered | src.grants.policy-extra.test.ts::C-651b4b97 the audit payload names the extra sources only when there are some (passed, red_assertion) | - | 0.92 |
| C-c43f4f58 | policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached | uncovered | - | src.grants.policy-runtime.test.ts::C-c43f4f58: load failures deny with an error and are not cached (no proof that it discriminates (no red, audit or generated record)) | 0.03 |
| C-76e24d18 | policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › toolArgs leaves out a decimal no policy names | covered | src.grants.policy-narrow.test.ts::C-76e24d18 toolArgs leaves out a decimal no policy names (passed, red_assertion) | - | 0.84 |
| C-7d079efc | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes | uncovered | - | src.api.policy-routes.test.ts::C-7d079efc: a failing reload, store or grant read answers INTERNAL and the retry deploys (no proof that it discriminates (no red, audit or generated record)); src.api.policy-routes.test.ts::C-7d079efc: a null pool or runtime answers AUTHZ_UNAVAILABLE (no proof that it ... | 0.03 |
| C-c10bb497 | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The pending count includes the extra sources | covered | src.grants.policy-pending.test.ts::C-c10bb497 The pending count includes the extra sources (passed, red_assertion) | - | 0.69 |
| C-0f4a3213 | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The list counts extra sources and a failing provider is a 500 | covered | src.api.policy-routes-extra.test.ts::C-0f4a3213 The list counts extra sources and a failing provider is a 500 (passed, red_assertion) | - | 0.94 |
| C-c28f570f | tool-invocation › A refusal before the policy point records and sends nothing › Each refusal reason, in order | covered | src.runtimes.invoke.authorize.db.test.ts::C-c28f570f each refusal reason in order, rows R1 to R10 R13 and R14 (passed, red_assertion) | src.runtimes.invoke.authorize.db.test.ts::C-c28f570f a dependency that rejects before the check is a failed call, row R11 (no proof that it discriminates (no red, audit or generated record)); src.runtimes.invoke.authorize.db.test.ts::C-c28f570f the approver of a rejected or null approval is not load... | 0.89 |
| C-40162b00 | tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing | uncovered | - | src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a call binding without its adapter is refused before the check, rows Q1 to Q3 (no proof that it discriminates (no red, audit or generated record)); src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a code call skips the service lookup... | 0.07 |
| C-cec72ed8 | tool-invocation › A refusal before the policy point records and sends nothing › An unconvertible argument is named and an unnamed decimal is not checked | covered | src.runtimes.invoke.arg-precision.db.test.ts::C-cec72ed8 An unconvertible argument is named and an unnamed decimal is not checked (passed, red_assertion) | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-arg-precision/.l4/ledger/r-20261204T0029Z-9bef.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-arg-precision/.l4/ledger/r-20261204T0259Z-5955.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-arg-precision/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/policy-routes-extra.test.ts` |  | relevant | new test file |
| `src/api/policy-routes.ts` | api | relevant | named in the spec |
| `src/grants/args-names.test.ts` |  | relevant | new test file |
| `src/grants/args.ts` | grants | relevant | named in the spec |
| `src/grants/index.ts` | grants | relevant | named in the spec |
| `src/grants/policy-deploy-stays.test.ts` |  | relevant | named in the spec |
| `src/grants/policy-deploy.test.ts` |  | relevant | named in the spec |
| `src/grants/policy-extra.test.ts` |  | relevant | new test file |
| `src/grants/policy-narrow.test.ts` |  | relevant | new test file |
| `src/grants/policy-pending.test.ts` |  | relevant | new test file |
| `src/grants/policy-runtime.test.ts` |  | relevant | named in the spec |
| `src/grants/policy-runtime.ts` | grants | relevant | named in the spec |
| `src/grants/policy-sets.ts` | grants | relevant | named in the spec |
| `src/runtimes/invoke/arg-precision.db.test.ts` |  | relevant | new test file |
| `src/runtimes/invoke/authorize.db.test.ts` |  | relevant | named in the spec |
| `src/runtimes/invoke/path.ts` | runtimes | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/policy-routes.ts, src/grants/args.ts, src/grants/index.ts, src/grants/policy-runtime.ts, src/grants/policy-sets.ts and 1 more

### Tests

3575 of 3575 passed, 0 failed, 0 errored, 0 skipped.
12 of 12 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-2266555d | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3d0d917a | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-66dcef25 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9493b344 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6cd4d580 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-16a1929f | ok | 0.730 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e141164f | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-69aa2085 | ok | 0.030 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-651b4b97 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c43f4f58 | ok | 0.030 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-76e24d18 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7d079efc | ok | 0.030 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c10bb497 | ok | 0.690 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0f4a3213 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c28f570f | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-40162b00 | ok | 0.070 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cec72ed8 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-001 accept C-69aa2085 by the delegate (claude-fable-5-1 via claude-code): The scenario is explicitly held by the frozen test src/grants/policy-deploy.test.ts::C-69aa2085, which this unit only edited in place to compute VBASE with policySetVersionOf (task 1.2), so no red record exists by design. The test asserts everything the scenario lists: the record R1 deep-equals the ...
- Q-002 accept C-c43f4f58 by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the frozen test src/grants/policy-runtime.test.ts::C-c43f4f58, edited in place by task 1.2 only to compute VBASE and VA, so no red record exists by design. The test runs the five steps over a counting pool (reads asserted once per tenant and not for cached checks), a store th...
- Q-003 accept C-7d079efc by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the four frozen tests src/api/policy-routes.test.ts::C-7d079efc, which the proposal lists as held and not edited by this unit, so no red record exists by design. Together the four tests assert every row: alice 403 on the three routes, the list's pendingGrants 2 then 0 after a...
- Q-004 accept C-40162b00 by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the three frozen tests src/runtimes/invoke/adapter-authorize.test.ts::C-40162b00, which this unit does not edit, so no red record exists by design. They assert rows Q1 to Q3 throw INTERPRETER_TOOL_DENIED adapter_unavailable with check 0 and gateway 0 for an http, mcp and code...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-2266555d | policy-deploy › Policy text is read for the argument names it uses › Tokens and narrowing | pass | pass | the judge passed it and a discriminating test passes |
| C-3d0d917a | policy-deploy › Policy text is read for the argument names it uses › Reads the names do not show | pass | pass | the judge passed it and a discriminating test passes |
| C-66dcef25 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Extra sources are stored, loaded and reserved | pass | pass | the judge passed it and a discriminating test passes |
| C-9493b344 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Too many, bad, duplicate and unparsable extra sources are refused | pass | pass | the judge passed it and a discriminating test passes |
| C-6cd4d580 | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › A failing provider stores nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-16a1929f | policy-deploy › A runtime and a deploy take extra tenant sources from an optional provider › Without a provider nothing changes | pass | pass | the judge passed it and a discriminating test passes |
| C-e141164f | policy-deploy › currentExtraSources lists the extra sources of the current set › The extra sources of the current set | pass | pass | the judge passed it and a discriminating test passes |
| C-69aa2085 | policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › A deploy stores, audits and swaps the tenant's engine | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The scenario is explicitly held by the frozen test src/grants/policy-deploy.test.ts::C-69aa2085, which this unit only edited in place to compute VBASE with policySetVersionOf (task 1.2), so no red record exists by design. The test asserts ... |
| C-651b4b97 | policy-deploy › deployPolicySet stores the set, audits it and swaps the tenant's engine › The audit payload names the extra sources only when there are some | pass | pass | the judge passed it and a discriminating test passes |
| C-c43f4f58 | policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › Load failures deny with an error and are not cached | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the frozen test src/grants/policy-runtime.test.ts::C-c43f4f58, edited in place by task 1.2 only to compute VBASE and VA, so no red record exists by design. The test runs the five steps over a counting pool (reads as... |
| C-76e24d18 | policy-deploy › A tenant's set loads lazily and a failed load denies with an error without being cached › toolArgs leaves out a decimal no policy names | pass | pass | the judge passed it and a discriminating test passes |
| C-7d079efc | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The policy routes | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the four frozen tests src/api/policy-routes.test.ts::C-7d079efc, which the proposal lists as held and not edited by this unit, so no red record exists by design. Together the four tests assert every row: alice 403 o... |
| C-c10bb497 | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The pending count includes the extra sources | pass | pass | the judge passed it and a discriminating test passes |
| C-0f4a3213 | policy-deploy › The policy routes require deploy_policy and answer with the module's results › The list counts extra sources and a failing provider is a 500 | pass | pass | the judge passed it and a discriminating test passes |
| C-c28f570f | tool-invocation › A refusal before the policy point records and sends nothing › Each refusal reason, in order | pass | pass | the judge passed it and a discriminating test passes |
| C-40162b00 | tool-invocation › A refusal before the policy point records and sends nothing › A call binding without its adapter is refused and a build failure sends nothing | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The scenario is held by the three frozen tests src/runtimes/invoke/adapter-authorize.test.ts::C-40162b00, which this unit does not edit, so no red record exists by design. They assert rows Q1 to Q3 throw INTERPRETER_TOOL_DENIED adapter_una... |
| C-cec72ed8 | tool-invocation › A refusal before the policy point records and sends nothing › An unconvertible argument is named and an unnamed decimal is not checked | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-69aa2085): src.grants.policy-deploy.test.ts::C-69aa2085: a deploy stores, audits and swaps the tenant's engine: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-c43f4f58): src.grants.policy-runtime.test.ts::C-c43f4f58: load failures deny with an error and are not cached: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7d079efc): src.api.policy-routes.test.ts::C-7d079efc: a failing reload, store or grant read answers INTERNAL and the retry deploys: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7d079efc): src.api.policy-routes.test.ts::C-7d079efc: a null pool or runtime answers AUTHZ_UNAVAILABLE: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7d079efc): src.api.policy-routes.test.ts::C-7d079efc: the policy routes require deploy_policy and store an idempotent deploy: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7d079efc): src.api.policy-routes.test.ts::C-7d079efc: the policy routes validate bodies and scope each tenant's list: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-c28f570f): src.runtimes.invoke.authorize.db.test.ts::C-c28f570f a dependency that rejects before the check is a failed call, row R11: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-c28f570f): src.runtimes.invoke.authorize.db.test.ts::C-c28f570f the approver of a rejected or null approval is not loaded, row R15: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-c28f570f): src.runtimes.invoke.authorize.db.test.ts::C-c28f570f the initiator is loaded on each authorize and the version once, row R12: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-40162b00): src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a call binding without its adapter is refused before the check, rows Q1 to Q3: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-40162b00): src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a code call skips the service lookup and reaches the check, row Q4: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-40162b00): src.runtimes.invoke.adapter-authorize.test.ts::C-40162b00 a refused build is a request failure that sends nothing, rows Q5 and Q6: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] extra-id validation runs after the tenant-source parse guard (spec gap) (criterion C-9493b344): The spec orders extra-id problems "before the parse step", but in buildCandidate the tenant-source well-formedness/NUL check (stage "parse", ids [SOURCE_ID]) runs before the extra-id format/duplicate validation. When a tenant source is unparsable and extra sources carry bad or duplicate ids, the committed code reports the tenant-source parse problem and never reports the extra problem; no scenario pins this combination, so two reasonable implementations differ.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.policy-routes-extra.test.ts::C-0f4a3213 The list counts extra sources and a failing provider is a 500` (task 3.1): passed
- `src.grants.args-names.test.ts::C-2266555d Tokens and narrowing` (task 1.1): passed
- `src.grants.args-names.test.ts::C-3d0d917a Reads the names do not show` (task 1.1): passed
- `src.grants.policy-extra.test.ts::C-16a1929f without a provider nothing changes` (task 2.1): passed
- `src.grants.policy-extra.test.ts::C-651b4b97 the audit payload names the extra sources only when there are some` (task 2.1): passed
- `src.grants.policy-extra.test.ts::C-66dcef25 extra sources are stored, loaded and reserved` (task 2.1): passed
- `src.grants.policy-extra.test.ts::C-6cd4d580 a failing provider stores nothing` (task 2.1): passed
- `src.grants.policy-extra.test.ts::C-9493b344 too many, bad, duplicate and unparsable extra sources are refused` (task 2.1): passed
- `src.grants.policy-narrow.test.ts::C-76e24d18 toolArgs leaves out a decimal no policy names` (task 1.2): passed
- `src.grants.policy-pending.test.ts::C-c10bb497 The pending count includes the extra sources` (task 2.2): passed
- `src.grants.policy-pending.test.ts::C-e141164f The extra sources of the current set` (task 2.2): passed
- `src.runtimes.invoke.arg-precision.db.test.ts::C-cec72ed8 An unconvertible argument is named and an unnamed decimal is not checked` (task 4.1): passed

## Guard events

- guard.violation: src/grants/policy-sets.ts

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.journeys.m3-flow-editor.test.ts::C-6b221b86 alice, bob, carol and mallory work against the real engine (task 1.2 green attempt 1)
