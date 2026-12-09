# Verification: openspec:add-llm-port: PASS (round 1)

traceability: 11/11 criteria covered by a discriminating test

- Base: `828dd42f53b5d6fd72dbfcb1c74fb7ba66ec622c`
- Head: `e1af63dab2f0967aebfb0d3869d315f9388a6036`
- Implementer profiles: hy4, claude-sonnet
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `b1762d401b451415819a02a5b8cda6b559f14a021728f3ca2aaa7860580b2668`
  - part 1: 20 file(s), 113656 characters, profile nemotron-judge-oc2, reply valid
  - part 2: 1 file(s), 9933 characters, profile nemotron-judge-oc2, reply valid
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 2, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@828dd42f53 contained |
| 1 | integrity | ok | 382.8 | 11 sub-checks (+2 unfrozen by human answers); scope: 25 changed file(s) |
| 2 | build | ok | 40.3 |  |
| 3 | tests | ok | 613.2 |  |
| 4 | traceability | ok | 0.2 | 11/11 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/main.ts, src/runs/store/memory-store.ts, src/runs/store/run-store.ts, src/runtimes/index.ts, src/runtimes/llm/pins.ts and 3 more |
| 8 | s1 judge | ok | 0.4 | 9/11 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 585.3 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261209T2200Z-3dc6/073-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261209T2200Z-3dc6/074-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261209T2200Z-3dc6/075-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261209T2200Z-3dc6/076-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261209T2200Z-3dc6/077-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261209T2200Z-3dc6/078-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261209T2200Z-3dc6/079-e2e.log |

## Files by part

- part 1: src/interpreter/authorize-rows.test.ts (875 characters)
- part 1: src/runtimes/llm/crash.test.ts (10579 characters)
- part 1: src/runtimes/index.ts (429 characters)
- part 1: test/support/crash/llm-scenario.ts (6334 characters)
- part 1: src/main.llmport.test.ts (8425 characters)
- part 1: src/main.ts (3798 characters)
- part 1: src/runs/store/memory-store.ts (485 characters)
- part 1: src/runtimes/llm/pins.db.test.ts (5570 characters)
- part 1: src/runtimes/llm/pins.ts (1320 characters)
- part 1: src/runtimes/llm/port.db.test.ts (7982 characters)
- part 1: src/runtimes/llm/port.ts (9273 characters)
- part 1: src/runtimes/llm/port-errors.db.test.ts (18861 characters)
- part 1: src/runtimes/llm/port-refusals.db.test.ts (5885 characters)
- part 1: src/runtimes/llm/port-reuse.db.test.ts (10448 characters)
- part 1: src/runs/store/put-payload.db.test.ts (4807 characters)
- part 1: test/support/llm-port/rig.ts (9948 characters)
- part 1: src/runs/store/run-store.ts (1137 characters)
- part 1: src/runtimes/llm/stub-run.db.test.ts (5608 characters)
- part 1: src/interpreter/hooks/taint.test.ts (951 characters)
- part 1: src/interpreter/taint-rows.test.ts (941 characters)
- part 2: openspec/changes/add-llm-port/tasks.md (9933 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 3 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 8 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 8 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/interpreter/authorize-rows.test.ts, src/interpreter/hooks/taint.test.ts, src/interpreter/taint-rows.test.ts, src/main.llmport.test.ts, src/main.ts (+15 more) |
| tdd history | ok | 8 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4016 of 4016 base tests pass on the unit's code with its 10 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/runs/store/put-payload.db.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)
- src/runtimes/llm/port-errors.db.test.ts kept at head for the run (task 5.1: unfrozen by Q-002)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/runs/store/put-payload.db.test.ts (task 1.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- src/runtimes/llm/port-errors.db.test.ts (task 5.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-baa07558 | node-llm › The real port decides before it journals, sends the prepared bytes once and answers by reference › A permitted call is decided, journaled before it is sent and answered by reference | covered | src.runtimes.llm.port.db.test.ts::C-baa07558 A permitted call is decided, journaled before it is sent and answered by reference (passed, red_assertion) | - | - |
| C-a57b6888 | node-llm › A call refused before the policy answers writes nothing and a denial writes its decision row only › Unknown principals, missing pins and denials leave no journal row | covered | src.runtimes.llm.port-refusals.db.test.ts::C-a57b6888 Unknown principals, missing pins and denials leave no journal row (passed, red_assertion) | - | 0.92 |
| C-63860f56 | node-llm › A repeated call is reused and a changed request follows the pin's mismatch rule › A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts | covered | src.runtimes.llm.port-reuse.db.test.ts::C-63860f56 A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts (passed, red_assertion) | - | 0.93 |
| C-70229305 | node-llm › Every failure is an interpreter error with codes only, and a call that began is closed as failed › Each provider, call-path, journal and payload failure maps to one reason | covered | src.runtimes.llm.port-errors.db.test.ts::C-70229305 a failing complete closes the row as failed and a failing fail keeps the error (F16 F17) (passed, red_assertion); src.runtimes.llm.port-errors.db.test.ts::C-70229305 a failing send, an error event and an unstorable answer fail the row (F4 to F6) (p... | - | - |
| C-43b99045 | node-llm › createPinsFor pins what the owner-confirmation reader allows › A held flow keeps its version, another follows the head and an unknown profile names its node | covered | src.runtimes.llm.pins.db.test.ts::C-43b99045 a held flow keeps its version, another follows the head and an unknown profile names its node (passed, red_assertion) | - | 0.93 |
| C-261eaeb9 | node-llm › main wires the real port and the pins when egress and a policy runtime exist › With egress stub and live runs reach the real port and without it they stay refused | covered | src.main.llmport.test.ts::C-261eaeb9 with egress pinsFor is bound and names the node of an unknown profile (passed, red_assertion); src.main.llmport.test.ts::C-261eaeb9 with egress stub and live reach the real port and mock keeps the mock factory (passed, red_assertion); src.main.llmport.test.ts::C-... | - | 0.91 |
| C-39ce983b | node-llm › A stub run through the engine keeps the journal's alias, snapshots and cost on its step row › A stub run of a one-node extract flow completes with one journal row and equal step columns | covered | src.runtimes.llm.stub-run.db.test.ts::C-39ce983b A stub run of a one-node extract flow completes with one journal row and equal step columns (passed, red_assertion) | - | 0.92 |
| C-f2b383bf | node-llm › A kill after the answer is a reuse and a kill after the send is a re-issue with both attempts › Killed after the answer, the call is reused on restart | covered | src.runtimes.llm.crash.test.ts::C-f2b383bf killed after the answer the call is reused on restart (passed, red_assertion) | - | 0.92 |
| C-91804536 | node-llm › A kill after the answer is a reuse and a kill after the send is a re-issue with both attempts › Killed after the send, the call is issued again with both attempts kept | covered | src.runtimes.llm.crash.test.ts::C-91804536 killed after the send the call is issued again with both attempts kept (passed, red_assertion) | - | 0.92 |
| C-24627d9a | run-data › putPayload stores a value by its canonical digest in both stores › One value gives one digest and one row, and the same digest in the memory store | covered | src.runs.store.put-payload.db.test.ts::C-24627d9a One value gives one digest and one row, and the same digest in the memory store (passed, red_assertion) | - | 0.89 |
| C-5cae2f54 | run-data › putPayload stores a value by its canonical digest in both stores › An oversized or unstorable value is refused and stores nothing | covered | src.runs.store.put-payload.db.test.ts::C-5cae2f54 An oversized or unstorable value is refused and stores nothing (passed, red_assertion) | - | 0.92 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-llm-port/.l4/ledger/r-20261209T1948Z-ffd5.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-port/.l4/ledger/r-20261209T2016Z-9dbe.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-port/.l4/ledger/r-20261209T2200Z-3dc6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-port/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-port/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/interpreter/authorize-rows.test.ts` |  | relevant | named in the spec |
| `src/interpreter/hooks/taint.test.ts` |  | relevant | named in the spec |
| `src/interpreter/taint-rows.test.ts` |  | relevant | named in the spec |
| `src/main.llmport.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `src/runs/store/memory-store.ts` | runs | relevant | named in the spec |
| `src/runs/store/put-payload.db.test.ts` |  | relevant | new test file |
| `src/runs/store/run-store.ts` | runs | relevant | named in the spec |
| `src/runtimes/index.ts` | runtimes | relevant | named in the spec |
| `src/runtimes/llm/crash.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/pins.db.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/pins.ts` | runtimes | relevant | named in the spec |
| `src/runtimes/llm/port-errors.db.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/port-refusals.db.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/port-reuse.db.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/port.db.test.ts` |  | relevant | new test file |
| `src/runtimes/llm/port.ts` | runtimes | relevant | named in the spec |
| `src/runtimes/llm/stub-run.db.test.ts` |  | relevant | new test file |
| `test/support/crash/llm-scenario.ts` | test | relevant | named in the spec |
| `test/support/llm-port/rig.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/main.ts, src/runs/store/memory-store.ts, src/runs/store/run-store.ts, src/runtimes/index.ts, src/runtimes/llm/pins.ts and 3 more

### Tests

4185 of 4185 passed, 0 failed, 0 errored, 0 skipped.
23 of 23 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-baa07558 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-a57b6888 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-63860f56 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-70229305 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-43b99045 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-261eaeb9 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-39ce983b | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f2b383bf | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-91804536 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-24627d9a | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5cae2f54 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-baa07558 | node-llm › The real port decides before it journals, sends the prepared bytes once and answers by reference › A permitted call is decided, journaled before it is sent and answered by reference | pass | pass | the judge passed it and a discriminating test passes |
| C-a57b6888 | node-llm › A call refused before the policy answers writes nothing and a denial writes its decision row only › Unknown principals, missing pins and denials leave no journal row | pass | pass | the judge passed it and a discriminating test passes |
| C-63860f56 | node-llm › A repeated call is reused and a changed request follows the pin's mismatch rule › A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts | pass | pass | the judge passed it and a discriminating test passes |
| C-70229305 | node-llm › Every failure is an interpreter error with codes only, and a call that began is closed as failed › Each provider, call-path, journal and payload failure maps to one reason | pass | pass | the judge passed it and a discriminating test passes |
| C-43b99045 | node-llm › createPinsFor pins what the owner-confirmation reader allows › A held flow keeps its version, another follows the head and an unknown profile names its node | pass | pass | the judge passed it and a discriminating test passes |
| C-261eaeb9 | node-llm › main wires the real port and the pins when egress and a policy runtime exist › With egress stub and live runs reach the real port and without it they stay refused | pass | pass | the judge passed it and a discriminating test passes |
| C-39ce983b | node-llm › A stub run through the engine keeps the journal's alias, snapshots and cost on its step row › A stub run of a one-node extract flow completes with one journal row and equal step columns | pass | pass | the judge passed it and a discriminating test passes |
| C-f2b383bf | node-llm › A kill after the answer is a reuse and a kill after the send is a re-issue with both attempts › Killed after the answer, the call is reused on restart | pass | pass | the judge passed it and a discriminating test passes |
| C-91804536 | node-llm › A kill after the answer is a reuse and a kill after the send is a re-issue with both attempts › Killed after the send, the call is issued again with both attempts kept | pass | pass | the judge passed it and a discriminating test passes |
| C-24627d9a | run-data › putPayload stores a value by its canonical digest in both stores › One value gives one digest and one row, and the same digest in the memory store | pass | pass | the judge passed it and a discriminating test passes |
| C-5cae2f54 | run-data › putPayload stores a value by its canonical digest in both stores › An oversized or unstorable value is refused and stores nothing | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] pin and principal refusal order unspecified when both are absent (spec gap) (criterion C-a57b6888): No scenario covers a call whose `pin` is null while `principals` answers null. The committed code checks the pin first (src/runtimes/llm/port.ts, before the `principals` lookup), so it answers `INTERPRETER_NO_LLM` { reason: "pin_missing" }; checking the principal first would answer `INTERPRETER_LLM_DENIED` { reason: "principal_unknown" }. Each individual scenario (D2, D3) still passes.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.main.llmport.test.ts::C-261eaeb9 with egress pinsFor is bound and names the node of an unknown profile` (task 7.1): passed
- `src.main.llmport.test.ts::C-261eaeb9 with egress stub and live reach the real port and mock keeps the mock factory` (task 7.1): passed
- `src.main.llmport.test.ts::C-261eaeb9 without egress pinsFor is unset and stub stays refused while egress reaches the port` (task 7.1): passed
- `src.runs.store.put-payload.db.test.ts::C-24627d9a One value gives one digest and one row, and the same digest in the memory store` (task 1.1): passed
- `src.runs.store.put-payload.db.test.ts::C-5cae2f54 An oversized or unstorable value is refused and stores nothing` (task 1.1): passed
- `src.runtimes.llm.crash.test.ts::C-91804536 killed after the send the call is issued again with both attempts kept` (task 8.1): passed
- `src.runtimes.llm.crash.test.ts::C-f2b383bf killed after the answer the call is reused on restart` (task 8.1): passed
- `src.runtimes.llm.pins.db.test.ts::C-43b99045 a held flow keeps its version, another follows the head and an unknown profile names its node` (task 6.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 a failing complete closes the row as failed and a failing fail keeps the error (F16 F17)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 a failing send, an error event and an unstorable answer fail the row (F4 to F6)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 a missing or textless payload for text is response_missing (F20)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 a plain error and an unstorable request map to port_failed and payload_store (F18 F19)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 an attempt or generation below its minimum is journal_invalid (F21)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 an expired permit between begin and send closes the row as failed (F13)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 each JournalError from begin maps without a fail call (F15)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 every LlmError code maps to its lower-cased reason with codes only (F14)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 lookup, adapter and request failures leave no row (F8 to F12)` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 no journal or decision row holds the secret marker` (task 5.1): passed
- `src.runtimes.llm.port-errors.db.test.ts::C-70229305 provider statuses fail the row with their code (F1 to F3 F7)` (task 5.1): passed
- `src.runtimes.llm.port-refusals.db.test.ts::C-a57b6888 Unknown principals, missing pins and denials leave no journal row` (task 3.1): passed
- `src.runtimes.llm.port-reuse.db.test.ts::C-63860f56 A repeat is a reuse, a changed request is refused or sent again, and the key follows the attempts` (task 4.1): passed
- `src.runtimes.llm.port.db.test.ts::C-baa07558 A permitted call is decided, journaled before it is sent and answered by reference` (task 2.1): passed
- `src.runtimes.llm.stub-run.db.test.ts::C-39ce983b A stub run of a one-node extract flow completes with one journal row and equal step columns` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 3.1 green attempt 1)
- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 7.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 7.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 7.1 green attempt 1)
