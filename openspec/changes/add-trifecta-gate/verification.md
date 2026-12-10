# Verification: openspec:add-trifecta-gate: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `c0200a2dd8db83c32fa4ed32d5af32c793fd71b4`
- Head: `5e559cd1c52793c6f6cfa5b7ef8123ec42ca625b`
- Implementer profiles: hy4, claude-sonnet
- Judge: mimo-go-judge-oc2, 5 call(s), prompt sha256 `c2e284449ee8f4753108db19f6bf7eed0375eed376ac59e8776f8dfc57907a40`
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 2, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@c0200a2dd8 contained |
| 1 | integrity | ok | 1191.0 | 11 sub-checks (+1 unfrozen by human answers); scope: 18 changed file(s) |
| 2 | build | ok | 41.5 |  |
| 3 | tests | ok | 630.4 |  |
| 4 | traceability | ok | 0.3 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/pdp/platform.ts, test/support/invoke-runs/dry-runs.ts, test/support/invoke-runs/harness.ts |
| 8 | s1 judge | ok | 0.8 | 13/13 criteria judged by jev |
| 9 | judge | ok | 2277.9 | 5 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T0604Z-b80f/036-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T0604Z-b80f/037-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T0604Z-b80f/038-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T0604Z-b80f/039-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T0604Z-b80f/040-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T0604Z-b80f/041-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T0604Z-b80f/042-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 4 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/pdp/platform-extracted.test.ts, src/pdp/platform-trifecta.test.ts, src/pdp/platform.test.ts, src/pdp/platform.ts, src/runtimes/invoke/policy-runs.db.test.ts (+5 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4047 of 4047 base tests pass on the unit's code with its 7 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.pdp.platform.test.ts::C-370a5607 the platform source holds the four sorted policy ids (named by the task text, plan:m9@3819caae85d82d58)
- src.runtimes.invoke.policy-runs.db.test.ts::C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook (named by the task text, plan:m9@3819caae85d82d58)
- test.support.invoke-runs.invoke-runs.test.ts::C-5f1d4a7d an unknown invoke run name is refused as unknown flow (named by the task text, plan:m9@3819caae85d82d58)
- test.support.invoke-runs.invoke-runs.test.ts::C-5f1d4a7d invoke run versions are validated and carry the fixed hash (named by the task text, plan:m9@3819caae85d82d58)
- test.support.invoke-runs.invoke-runs.test.ts::C-5f1d4a7d read-then-pay validates and untrusted-into-write is refused over the acme catalogue (named by the task text, plan:m9@3819caae85d82d58)
- test.support.invoke-runs.invoke-runs.test.ts::C-5f1d4a7d the invoke run fixtures list their three flows (named by the task text, plan:m9@3819caae85d82d58)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/runtimes/invoke/trifecta-runs.db.test.ts (task 2.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-28aa9a7d | policy-catalogue › Any principal may read itself › read_self without any role | covered | src.pdp.platform.test.ts::C-370a5607 C-28aa9a7d an empty engine lists the platform policies and read_self is allowed without any role (passed, pass_to_pass) | - | 0.75 |
| C-370a5607 | policy-catalogue › Any principal may read itself › The platform source | covered | src.pdp.platform-trifecta.test.ts::C-370a5607 the six platform ids are sorted and listed (passed, red_assertion); src.pdp.platform.test.ts::C-370a5607 the platform source holds the four sorted policy ids (passed, red_assertion) | src.pdp.platform.test.ts::C-370a5607 C-28aa9a7d an empty engine lists the platform policies and read_self is allowed without any role (no proof that it discriminates (no red, audit or generated record)) | 0.86 |
| C-3c621d5f | policy-catalogue › Any principal may read itself › The two new platform ids are reserved and every sample request stays allowed | covered | src.pdp.platform-trifecta.test.ts::C-3c621d5f the two new platform ids are reserved and every sample request stays allowed (passed, red_assertion) | - | 0.93 |
| C-e4c46247 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › An extracted pay with no approval is denied by the platform | covered | src.pdp.platform-extracted.test.ts::C-1d7a31a7 C-e4c46247 a tenant rule requires an approval for an extracted write or send (passed, red_assertion); src.pdp.platform-extracted.test.ts::C-e4c46247 an extracted pay with no approval is denied by the platform (passed, red_assertion) | - | 0.93 |
| C-3153efa8 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › An approval, a clean taint or another effect lets the platform stand aside | covered | src.pdp.platform-extracted.test.ts::C-3153efa8 an approval, a clean taint or another effect lets the platform stand aside (passed, red_assertion) | - | 0.90 |
| C-1d7a31a7 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › A tenant rule can require an approval for an extracted write or send | covered | src.pdp.platform-extracted.test.ts::C-1d7a31a7 C-e4c46247 a tenant rule requires an approval for an extracted write or send (passed, red_assertion) | - | 0.89 |
| C-dc44416a | policy-trifecta › The platform forbids activating an unreviewed flow that has all three trifecta capabilities › An unreviewed trifecta flow is denied activation | covered | src.pdp.platform-trifecta.test.ts::C-dc44416a an unreviewed trifecta flow is denied activation (passed, red_assertion) | - | 0.84 |
| C-f7f2f9a0 | policy-trifecta › An extracted or generated amount stops at pay in a run › A clean and an injected invoice both stop at pay with the same reason | covered | src.runtimes.invoke.trifecta-runs.db.test.ts::C-f7f2f9a0 a clean and an injected invoice both stop at pay with the same reason (passed, red_assertion) | - | 0.95 |
| C-fa42530f | policy-trifecta › An extracted or generated amount stops at pay in a run › An amount a model generated from clean input stops at pay | covered | src.runtimes.invoke.trifecta-runs.db.test.ts::C-fa42530f an amount a model generated from clean input stops at pay (passed, red_assertion) | - | 0.92 |
| C-24874fd0 | policy-trifecta › An extracted or generated amount stops at pay in a run › A dry run is denied at pay before it is stubbed and shows the reason | covered | src.runtimes.invoke.trifecta-runs.db.test.ts::C-24874fd0 a dry run is denied at pay before it is stubbed and shows the reason (passed, red_assertion) | - | 0.94 |
| C-ec352b35 | policy-trifecta › The platform text uses no whole-argument form › The platform text uses no whole-argument form | covered | src.pdp.platform-trifecta.test.ts::C-ec352b35 the platform text uses no whole-argument form (passed, red_assertion) | - | 0.82 |
| C-068f45cf | tool-invocation › Untrusted data reaches the policy as untrusted › A missing taint, an untrusted read and a rewriting pre-hook | covered | src.runtimes.invoke.policy-runs.db.test.ts::C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook (passed, red_assertion); src.runtimes.invoke.trifecta-approval.db.test.ts::C-068f45cf the third authorization of a missing taint, an untrusted read and a rewriting pre-hook denies (pass... | - | 0.92 |
| C-19e30267 | tool-invocation › Untrusted data reaches the policy as untrusted › An extracted pay needs an approval on the path | covered | src.runtimes.invoke.trifecta-approval.db.test.ts::C-19e30267 an extracted pay needs an approval on the path (passed, red_assertion) | - | 0.92 |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-trifecta-gate/.l4/ledger/r-20261210T0452Z-0c05.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-trifecta-gate/.l4/ledger/r-20261210T0604Z-b80f.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-trifecta-gate/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-trifecta-gate/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/pdp/platform-extracted.test.ts` |  | relevant | new test file |
| `src/pdp/platform-trifecta.test.ts` |  | relevant | new test file |
| `src/pdp/platform.test.ts` |  | relevant | named in the spec |
| `src/pdp/platform.ts` | pdp | relevant | named in the spec |
| `src/runtimes/invoke/policy-runs.db.test.ts` |  | relevant | named in the spec |
| `src/runtimes/invoke/trifecta-approval.db.test.ts` |  | relevant | new test file |
| `src/runtimes/invoke/trifecta-runs.db.test.ts` |  | relevant | new test file |
| `test/support/invoke-runs/dry-runs.ts` | test | relevant | named in the spec |
| `test/support/invoke-runs/flows/decide-then-pay.yaml` | test | relevant | named in the spec |
| `test/support/invoke-runs/flows/extract-then-pay.yaml` | test | relevant | named in the spec |
| `test/support/invoke-runs/flows/generate-then-pay.yaml` | test | relevant | named in the spec |
| `test/support/invoke-runs/flows/outcome-then-pay.yaml` | test | relevant | named in the spec |
| `test/support/invoke-runs/harness.ts` | test | relevant | named in the spec |
| `test/support/invoke-runs/invoke-runs.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/pdp/platform.ts, test/support/invoke-runs/dry-runs.ts, test/support/invoke-runs/harness.ts

### Tests

4216 of 4218 passed, 2 failed, 0 errored, 0 skipped.
12 of 12 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-28aa9a7d | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-370a5607 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3c621d5f | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e4c46247 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3153efa8 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1d7a31a7 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dc44416a | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f7f2f9a0 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fa42530f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-24874fd0 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ec352b35 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-068f45cf | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-19e30267 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-28aa9a7d | policy-catalogue › Any principal may read itself › read_self without any role | pass | pass | the judge passed it and a discriminating test passes |
| C-370a5607 | policy-catalogue › Any principal may read itself › The platform source | pass | pass | the judge passed it and a discriminating test passes |
| C-3c621d5f | policy-catalogue › Any principal may read itself › The two new platform ids are reserved and every sample request stays allowed | pass | pass | the judge passed it and a discriminating test passes |
| C-e4c46247 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › An extracted pay with no approval is denied by the platform | pass | pass | the judge passed it and a discriminating test passes |
| C-3153efa8 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › An approval, a clean taint or another effect lets the platform stand aside | pass | pass | the judge passed it and a discriminating test passes |
| C-1d7a31a7 | policy-trifecta › The platform forbids an extracted pay unless an approval is on the path › A tenant rule can require an approval for an extracted write or send | pass | pass | the judge passed it and a discriminating test passes |
| C-dc44416a | policy-trifecta › The platform forbids activating an unreviewed flow that has all three trifecta capabilities › An unreviewed trifecta flow is denied activation | pass | pass | the judge passed it and a discriminating test passes |
| C-f7f2f9a0 | policy-trifecta › An extracted or generated amount stops at pay in a run › A clean and an injected invoice both stop at pay with the same reason | pass | pass | the judge passed it and a discriminating test passes |
| C-fa42530f | policy-trifecta › An extracted or generated amount stops at pay in a run › An amount a model generated from clean input stops at pay | pass | pass | the judge passed it and a discriminating test passes |
| C-24874fd0 | policy-trifecta › An extracted or generated amount stops at pay in a run › A dry run is denied at pay before it is stubbed and shows the reason | pass | pass | the judge passed it and a discriminating test passes |
| C-ec352b35 | policy-trifecta › The platform text uses no whole-argument form › The platform text uses no whole-argument form | pass | pass | the judge passed it and a discriminating test passes |
| C-068f45cf | tool-invocation › Untrusted data reaches the policy as untrusted › A missing taint, an untrusted read and a rewriting pre-hook | pass | pass | the judge passed it and a discriminating test passes |
| C-19e30267 | tool-invocation › Untrusted data reaches the policy as untrusted › An extracted pay needs an approval on the path | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-370a5607): src.pdp.platform.test.ts::C-370a5607 C-28aa9a7d an empty engine lists the platform policies and read_self is allowed without any role: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] test helpers cast past the types the harness declares: In src/runtimes/invoke/trifecta-runs.db.test.ts the helpers bypass type checking that the head already provides: openHarness wraps the wrap in `invokeHarness({ llm } as unknown as HarnessWrap)` so a ScriptedPort that does not match HarnessWrap.llm (LlmPort) would not be caught by typecheck, and key() returns `value as unknown as FlowKey` although FlowKey at head already includes "HX" | "HG" | "HD" | "HO", making the cast redundant.
- [minor, judge] spec gap: an approved approval of a tenant user who holds no role (spec gap) (criterion C-19e30267): Rows T1-T8 pin approvals of bob and alice (both holding roles), a rejected approval, and mallory who is not a user of the tenant (refused earlier as principal_unknown). No row pins an approved approval whose approver is a tenant user holding no role: pdpApprovals keeps only approvers that hold a role, so such an approval is dropped and platform-forbid-extracted-pay still denies, while another reasonable implementation could keep any approved approval of a known user and lift the forbid.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.pdp.platform-extracted.test.ts::C-1d7a31a7 C-e4c46247 a tenant rule requires an approval for an extracted write or send` (task 1.1): passed
- `src.pdp.platform-extracted.test.ts::C-3153efa8 an approval, a clean taint or another effect lets the platform stand aside` (task 1.1): passed
- `src.pdp.platform-extracted.test.ts::C-e4c46247 an extracted pay with no approval is denied by the platform` (task 1.1): passed
- `src.pdp.platform-trifecta.test.ts::C-370a5607 the six platform ids are sorted and listed` (task 1.2): passed
- `src.pdp.platform-trifecta.test.ts::C-3c621d5f the two new platform ids are reserved and every sample request stays allowed` (task 1.2): passed
- `src.pdp.platform-trifecta.test.ts::C-dc44416a an unreviewed trifecta flow is denied activation` (task 1.2): passed
- `src.pdp.platform-trifecta.test.ts::C-ec352b35 the platform text uses no whole-argument form` (task 1.2): passed
- `src.runtimes.invoke.trifecta-approval.db.test.ts::C-068f45cf the third authorization of a missing taint, an untrusted read and a rewriting pre-hook denies` (task 1.1): passed
- `src.runtimes.invoke.trifecta-approval.db.test.ts::C-19e30267 an extracted pay needs an approval on the path` (task 1.1): passed
- `src.runtimes.invoke.trifecta-runs.db.test.ts::C-24874fd0 a dry run is denied at pay before it is stubbed and shows the reason` (task 2.2): passed
- `src.runtimes.invoke.trifecta-runs.db.test.ts::C-f7f2f9a0 a clean and an injected invoice both stop at pay with the same reason` (task 2.1): passed
- `src.runtimes.invoke.trifecta-runs.db.test.ts::C-fa42530f an amount a model generated from clean input stops at pay` (task 2.1): passed
