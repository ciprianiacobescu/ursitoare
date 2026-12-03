# Verification: openspec:add-tool-invocation-followup-1: PASS (round 1)

traceability: 19/19 criteria covered by a discriminating test

- Base: `65a542e3cb300588fad9c2df822289d0f5c7fd16`
- Head: `e9bc0ebed79f360d829142966436e01def7348f9`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge, 1 call(s), prompt sha256 `6e3cc883f59638112be4b822ae894c902f549f4654a7536d30adb11186bd6076`
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.8 | base main@65a542e3cb contained |
| 1 | integrity | ok | 0.2 | 11 sub-checks (+1 unfrozen by human answers); scope: 12 changed file(s) |
| 2 | build | ok | 52.8 |  |
| 3 | tests | ok | 679.7 |  |
| 4 | traceability | ok | 0.4 | 19/19 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/interpreter/runtimes/block.ts |
| 8 | s1 judge | ok | 0.9 | 14/19 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 247.8 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261201T2354Z-6a09/001-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261201T2354Z-6a09/002-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261201T2354Z-6a09/003-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261201T2354Z-6a09/004-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261201T2354Z-6a09/005-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261201T2354Z-6a09/006-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261201T2354Z-6a09/007-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 1 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 1 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/interpreter/failed-decision-rows.test.ts, src/interpreter/runtimes/block.ts |
| tdd history | ok | 1 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | all 1 changed test and support file(s) are allowed and kept at head (listed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/interpreter/failed-decision-rows.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/interpreter/failed-decision-rows.test.ts (task 1.1, unfrozen by Q-001 (agent))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-197127ad | interpreter › A failed call keeps its allow decision on the step row — feedback FB-001 › A failed call keeps its allow decision on the step row | covered | src.interpreter.failed-decision-rows.test.ts::C-197127ad a hook decision never becomes the failed row's id (passed, red_assertion); src.interpreter.failed-decision-rows.test.ts::C-197127ad a replay of an allowed call that fails writes the same decision id (passed, red_assertion); src.interpreter.fai... | - | 0.94 |
| C-05285483 | interpreter › An invoker that authorizes is asked before the intent › Order, values, denial, replay and the unchanged M5 path | covered | src.interpreter.runtimes.authorize.test.ts::C-05285483 a replayed pay calls decided with its recorded decision id (passed, pass_to_pass); src.interpreter.runtimes.authorize.test.ts::C-05285483 an authorize denial ends the step before the gate and invoke (passed, pass_to_pass); src.interpreter.runtim... | - | - |
| C-6ebe4f56 | interpreter › A block hook is authorised as a hook call › Taint of a hook's arguments, the default and the denial | covered | src.interpreter.hooks.authorize.test.ts::C-6ebe4f56 a generic authorize failure is tool_failed under fail and continue (passed, pass_to_pass); src.interpreter.hooks.authorize.test.ts::C-6ebe4f56 a send hook authorizes before the gate and the M5 path is unchanged (passed, pass_to_pass); src.interpret... | - | - |
| C-f15c9753 | interpreter › Rows carry the decision id › Fresh, replayed, denied and mock rows | covered | src.interpreter.authorize-rows.test.ts::C-f15c9753 a denied call writes the denial's decision id, an unbound tool none (passed, pass_to_pass); src.interpreter.authorize-rows.test.ts::C-f15c9753 a fresh live run writes the decision ids and a mock run writes null (passed, pass_to_pass); src.interprete... | - | - |
| C-fa51d2ff | interpreter › executeRun hands the path's approvals to every call › A path through an approval node | covered | src.interpreter.approvals-path.test.ts::C-fa51d2ff a rejected approval node reaches pay as a rejected approval (passed, pass_to_pass); src.interpreter.approvals-path.test.ts::C-fa51d2ff an approved approval node reaches pay as an approval and an invoker without authorize sees none (passed, pass_to_p... | - | 0.90 |
| C-6bc36306 | tool-invocation › toolRequest and blockResourceId are pure and fixed › Request and resource vectors | covered | src.runtimes.invoke.request.test.ts::C-6bc36306 INVOKE_LIMITS fix the token ttl and the entity cap (passed, pass_to_pass); src.runtimes.invoke.request.test.ts::C-6bc36306 blockResourceId is tenant flow node and optional hook (passed, pass_to_pass); src.runtimes.invoke.request.test.ts::C-6bc36306 too... | - | 0.80 |
| C-2a04f1cb | tool-invocation › The gateway has one more inventoried caller › Only request.ts is an egress site of runtimes | covered | src.runtimes.invoke.request.test.ts::C-2a04f1cb only request ts is an egress site of runtimes (passed, pass_to_pass); src.tools.mcp.egress-site.test.ts::C-2a04f1cb the four path inventory keeps request ts the only runtimes site (passed, pass_to_pass) | - | 0.84 |
| C-19be51e3 | tool-invocation › The policy request carries the whole call context › Request vectors and approval vectors | covered | src.runtimes.invoke.policy-request.test.ts::C-19be51e3 invokeToolRequest I1 carries the whole call context (passed, pass_to_pass); src.runtimes.invoke.policy-request.test.ts::C-19be51e3 invokeToolRequest I2 checks a hook as a hook (passed, pass_to_pass); src.runtimes.invoke.policy-request.test.ts::C... | - | 0.89 |
| C-0834e2d4 | tool-invocation › Authorization is recorded before anything is sent › A decision is recorded in a transaction of its own | covered | src.pdp.log-own-tx.db.test.ts::C-0834e2d4 a decision is recorded in a transaction of its own (passed, pass_to_pass) | - | 0.84 |
| C-f287b385 | tool-invocation › Authorization is recorded before anything is sent › A granted read is authorised | covered | src.runtimes.invoke.authorize.db.test.ts::C-f287b385 a granted read is authorised (passed, pass_to_pass) | - | 0.85 |
| C-8b5cbc41 | tool-invocation › Authorization is recorded before anything is sent › Policy errors and an unrecorded decision deny with fixed reasons | covered | src.runtimes.invoke.authorize.db.test.ts::C-8b5cbc41 policy errors and an unrecorded decision deny with fixed reasons (passed, pass_to_pass) | - | 0.91 |
| C-c28f570f | tool-invocation › A refusal before the policy point records and sends nothing › Each refusal reason, in order | covered | src.runtimes.invoke.authorize.db.test.ts::C-c28f570f a dependency that rejects before the check is a failed call, row R11 (passed, pass_to_pass); src.runtimes.invoke.authorize.db.test.ts::C-c28f570f each refusal reason in order, rows R1 to R10 R13 and R14 (passed, pass_to_pass); src.runtimes.invoke.... | - | 0.85 |
| C-17a3e8b7 | tool-invocation › invoke sends only what was authorised › A call through the fakes, and each failure | covered | src.runtimes.invoke.invoke.db.test.ts::C-17a3e8b7 a granted read is sent as one brokered request, row C1 (passed, pass_to_pass); src.runtimes.invoke.invoke.db.test.ts::C-17a3e8b7 a missing or copied authorization is unauthorized, row C9 (passed, pass_to_pass); src.runtimes.invoke.invoke.db.test.ts::... | - | - |
| C-5f1d4a7d | tool-invocation › A live run sends exactly what each permit allows › Exit 13, read-then-pay live with a granted layer | covered | src.runtimes.invoke.exit13.db.test.ts::C-5f1d4a7d a live run sends exactly what each permit allows (passed, pass_to_pass); test.support.invoke-runs.invoke-runs.test.ts::C-5f1d4a7d an unknown invoke run name is refused as unknown flow (passed, pass_to_pass); test.support.invoke-runs.invoke-runs.test.... | - | - |
| C-9baab7e2 | tool-invocation › A live run stops at a denied call › An ungranted pay is denied in a run with nothing sent | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-9baab7e2 an ungranted pay is denied in a run with nothing sent (passed, pass_to_pass) | - | 0.92 |
| C-9b030af8 | tool-invocation › A live run stops at a denied call › A policy error at pay fails the run | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-9b030af8 a policy error at pay fails the run (passed, pass_to_pass) | - | 0.79 |
| C-068f45cf | tool-invocation › Untrusted data reaches the policy as untrusted › A missing taint, an untrusted read and a rewriting pre-hook | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook (passed, pass_to_pass) | - | 0.93 |
| C-6f15197c | tool-invocation › Grants bind to the confirmed node and rules see approvals › Exit 16 and 21, old fingerprint and payment above 1000 | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-6f15197c exit 16 and 21, old fingerprint and payment above 1000 (passed, pass_to_pass) | - | 0.88 |
| C-a6f9dbd3 | tool-invocation › A hook call is checked as a hook › hooked-pay with a node grant and then a hook rule | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-a6f9dbd3 hooked-pay with a node grant and then a hook rule (passed, pass_to_pass) | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

Scope not judged: the spec names no path or module in backticks: nothing to compare against

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/interpreter/runtimes/block.ts

### Tests

3563 of 3563 passed, 0 failed, 0 errored, 0 skipped.
5 of 5 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-197127ad | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05285483 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-6ebe4f56 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-f15c9753 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-fa51d2ff | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6bc36306 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2a04f1cb | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-19be51e3 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0834e2d4 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f287b385 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8b5cbc41 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c28f570f | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-17a3e8b7 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5f1d4a7d | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-9baab7e2 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9b030af8 | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-068f45cf | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6f15197c | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a6f9dbd3 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-197127ad | interpreter › A failed call keeps its allow decision on the step row — feedback FB-001 › A failed call keeps its allow decision on the step row | pass | pass | the judge passed it and a discriminating test passes |
| C-05285483 | interpreter › An invoker that authorizes is asked before the intent › Order, values, denial, replay and the unchanged M5 path | pass | pass | the judge passed it and a discriminating test passes |
| C-6ebe4f56 | interpreter › A block hook is authorised as a hook call › Taint of a hook's arguments, the default and the denial | pass | pass | the judge passed it and a discriminating test passes |
| C-f15c9753 | interpreter › Rows carry the decision id › Fresh, replayed, denied and mock rows | pass | pass | the judge passed it and a discriminating test passes |
| C-fa51d2ff | interpreter › executeRun hands the path's approvals to every call › A path through an approval node | pass | pass | the judge passed it and a discriminating test passes |
| C-6bc36306 | tool-invocation › toolRequest and blockResourceId are pure and fixed › Request and resource vectors | pass | pass | the judge passed it and a discriminating test passes |
| C-2a04f1cb | tool-invocation › The gateway has one more inventoried caller › Only request.ts is an egress site of runtimes | pass | pass | the judge passed it and a discriminating test passes |
| C-19be51e3 | tool-invocation › The policy request carries the whole call context › Request vectors and approval vectors | pass | pass | the judge passed it and a discriminating test passes |
| C-0834e2d4 | tool-invocation › Authorization is recorded before anything is sent › A decision is recorded in a transaction of its own | pass | pass | the judge passed it and a discriminating test passes |
| C-f287b385 | tool-invocation › Authorization is recorded before anything is sent › A granted read is authorised | pass | pass | the judge passed it and a discriminating test passes |
| C-8b5cbc41 | tool-invocation › Authorization is recorded before anything is sent › Policy errors and an unrecorded decision deny with fixed reasons | pass | pass | the judge passed it and a discriminating test passes |
| C-c28f570f | tool-invocation › A refusal before the policy point records and sends nothing › Each refusal reason, in order | pass | pass | the judge passed it and a discriminating test passes |
| C-17a3e8b7 | tool-invocation › invoke sends only what was authorised › A call through the fakes, and each failure | pass | pass | the judge passed it and a discriminating test passes |
| C-5f1d4a7d | tool-invocation › A live run sends exactly what each permit allows › Exit 13, read-then-pay live with a granted layer | pass | pass | the judge passed it and a discriminating test passes |
| C-9baab7e2 | tool-invocation › A live run stops at a denied call › An ungranted pay is denied in a run with nothing sent | pass | pass | the judge passed it and a discriminating test passes |
| C-9b030af8 | tool-invocation › A live run stops at a denied call › A policy error at pay fails the run | pass | pass | the judge passed it and a discriminating test passes |
| C-068f45cf | tool-invocation › Untrusted data reaches the policy as untrusted › A missing taint, an untrusted read and a rewriting pre-hook | pass | pass | the judge passed it and a discriminating test passes |
| C-6f15197c | tool-invocation › Grants bind to the confirmed node and rules see approvals › Exit 16 and 21, old fingerprint and payment above 1000 | pass | pass | the judge passed it and a discriminating test passes |
| C-a6f9dbd3 | tool-invocation › A hook call is checked as a hook › hooked-pay with a node grant and then a hook rule | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## Feedback

- FB-001: addressed at e9bc0ebed7: src/interpreter/runtimes/block.ts adds rememberDecision(answer?.decisionId) immediately after authorizeOf (readCall hunk + effect authorize hunk) so the decision is recorded before the call, and src.interpreter.failed-decision-rows.test.ts::C-197127ad tests all passed on the gate report.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.interpreter.failed-decision-rows.test.ts::C-197127ad a hook decision never becomes the failed row's id` (task 1.1): passed
- `src.interpreter.failed-decision-rows.test.ts::C-197127ad a replay of an allowed call that fails writes the same decision id` (task 1.1): passed
- `src.interpreter.failed-decision-rows.test.ts::C-197127ad an allowed effect call that fails keeps its decision id and error details` (task 1.1): passed
- `src.interpreter.failed-decision-rows.test.ts::C-197127ad an allowed read call that fails keeps its decision id` (task 1.1): passed
- `src.interpreter.failed-decision-rows.test.ts::C-197127ad an output that fails the block schema keeps its decision id` (task 1.1): passed
