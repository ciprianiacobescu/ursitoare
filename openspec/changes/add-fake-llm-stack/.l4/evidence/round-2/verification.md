# Verification: openspec:add-fake-llm-stack: PASS (round 2)

traceability: 14/17 criteria covered by a discriminating test

- Base: `21108e4f1c5c549837c3fd15334c5583ad6f9c28`
- Head: `3a8347fdc8d339281505525f5dfacd08c439bcb0`
- Implementer profiles: hy4, claude-sonnet, deepseek-free
- Judge: nemotron-judge, 1 call(s), prompt sha256 `4542a9e43fc08ea213118b0e63dbc4c3262cf66d1458a1d4125f5780aa1a8db2`
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), hy4 tencent (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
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
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261206T0427Z-2bb8/018-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261206T0427Z-2bb8/019-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261206T0427Z-2bb8/020-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261206T0427Z-2bb8/021-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261206T0427Z-2bb8/022-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261206T0427Z-2bb8/023-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261206T0427Z-2bb8/024-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 5 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/support/e2e-stack/llm-part.test.ts, test/support/e2e-stack/llm-part.ts, test/support/e2e-stack/parts/65-llm.ts, test/support/e2e-stack/tool-servers-llm.test.ts, test/support/e2e-stack/tool-servers-part.test.ts (+17 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3593 of 3593 base tests pass on the unit's code with its 13 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT2 to PT4 the part seeds acme once and survives a reset (named by the task text, plan:m9@8d5a7be0f06bcf6b)
- test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT5 the crash cluster seeds acme and its credential (named by the task text, plan:m9@8d5a7be0f06bcf6b)
- test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (named by the task text, plan:m9@8d5a7be0f06bcf6b)
- test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps (named by the task text, plan:m9@8d5a7be0f06bcf6b)
- test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (named by the task text, plan:m9@8d5a7be0f06bcf6b)
- test.support.stack.tls.test.ts::C-12a1d6fa the test certificates verify (named by the task text, plan:m9@8d5a7be0f06bcf6b)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-5e7feae0 | credentials › The tool-servers part seeds the journey's pending acme server and its credential › The part seeds once, re-seeds idempotently, survives a reset and runs in the crash cluster | covered | test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT2 to PT4 the part seeds acme once and survives a reset (passed, red_assertion); test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT5 the crash cluster seeds acme and its credential (passed, red_assertion) | test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT1 the part refuses to start without database egress and tools (no proof that it discriminates (no red, audit or generated record)); test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT6 discovery lists tool-servers after tools... | 0.53 |
| C-2d6cf2d6 | credentials › The tool-servers part seeds the journey's pending acme server and its credential › The part seeds the two servers that bind the refs of rf-1-core | covered | test.support.e2e-stack.tool-servers-llm.test.ts::C-2d6cf2d6 PT7 SEED_LLM_TOOL_SERVERS holds the invoices and erp entries (passed, red_assertion); test.support.e2e-stack.tool-servers-llm.test.ts::C-2d6cf2d6 PT8 the surfaces built from the entries publish the refs of rf-1-core (passed, red_assertion);... | - | 0.95 |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | covered | test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps (passed, red_assertion) | - | 0.53 |
| C-5ced3221 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The plan ends with the register and credential steps of invoices and erp | covered | test.support.stack.seed-llm.test.ts::C-5ced3221 the plan ends with the register and credential steps of invoices and erp (passed, red_assertion) | - | 0.89 |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | covered | test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (passed, red_assertion) | - | 0.90 |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | uncovered | - | test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (no proof that it discriminates (no red, audit or generated record)) | 0.10 |
| C-d8fca0bb | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › The seed leaves invoices and erp with their credentials in the E2E tenant only | covered | test.support.stack.seed-stack.test.ts::C-d8fca0bb The seed leaves invoices and erp with their credentials in the E2E tenant only (passed, red_assertion) | - | 0.94 |
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | uncovered | - | test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (no proof that it discriminates (no red, audit or generated record)) | 0.08 |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | covered | test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (passed, red_assertion) | - | 0.87 |
| C-9936ce11 | stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named | covered | test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18 (passed, red_assertion); test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17 (passed, red_assertion); test.support.stack.overlay-llm.test.ts::C-9936ce11 the f... | - | 0.92 |
| C-12a1d6fa | stack-overlay › The test certificates verify as a chain for the fake hosts › Chain, host names and a real handshake | covered | test.support.stack.tls.test.ts::C-12a1d6fa the test certificates verify (passed, red_assertion) | - | 0.82 |
| C-335107e7 | stack-overlay › The test certificates verify as a chain for the fake hosts › The certificate for FAKE_HOSTS verifies each of its four names | covered | test.support.stack.tls-llm.test.ts::C-335107e7 the certificate for FAKE_HOSTS verifies each of its four names (passed, red_assertion) | - | 0.88 |
| C-82c6f077 | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close | uncovered | - | test.support.stack.fakes-main.test.ts::C-82c6f077 the fakes sit behind one TLS front (no proof that it discriminates (no red, audit or generated record)) | 0.14 |
| C-262ca3fb | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › llm.fake.test reaches the fake LLM by Host or by server name and its stream arrives as written | covered | test.support.stack.fakes-llm.test.ts::C-262ca3fb F7 the stream arrives as written by Host llm.fake.test (passed, red_assertion); test.support.stack.fakes-llm.test.ts::C-262ca3fb F8 the server name routes when the Host header does not (passed, red_assertion); test.support.stack.fakes-llm.test.ts::C-2... | - | 0.91 |
| C-572bcbdd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake | covered | test.support.fake-llm.stack-rules.test.ts::C-572bcbdd row L8 streams twelve events and six cadenced deltas (passed, red_assertion); test.support.fake-llm.stack-rules.test.ts::C-572bcbdd rows L1 to L7 answer each text and ruleId (passed, red_assertion); test.support.fake-llm.stack-rules.test.ts::C-57... | - | 0.92 |
| C-8cc5d7ff | test-fake-llm › The llm part starts the stack's fake LLM behind the fake egress › The part registers the fake behind the fake egress, resets it and refuses to run without the egress | covered | test.support.e2e-stack.llm-part.test.ts::C-8cc5d7ff P1 P2 the llm part needs the egress part and llmApi needs the llm part (passed, red_assertion); test.support.e2e-stack.llm-part.test.ts::C-8cc5d7ff P3 P4 P5 the llm part serves an extraction through the egress, resets and closes (passed, red_assert... | - | 0.96 |
| C-14be1fc3 | test-fake-llm › The documents name the stack LLM host › The documents name the stack LLM host | covered | test.support.stack.llm-docs.test.ts::C-14be1fc3 The documents name the stack LLM host (passed, red_assertion) | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `deploy/compose.e2e.yaml` | deploy | relevant | named in the spec |
| `docs/testing.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-stack/.l4/ledger/r-20261205T2340Z-dcba.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-stack/.l4/ledger/r-20261206T0026Z-c4df.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-stack/.l4/ledger/r-20261206T0253Z-eb2d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-stack/.l4/ledger/r-20261206T0427Z-2bb8.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-stack/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/e2e-stack/llm-part.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/llm-part.ts` | test | relevant | named in the spec |
| `test/support/e2e-stack/parts/65-llm.ts` | test | relevant | named in the spec |
| `test/support/e2e-stack/tool-servers-llm.test.ts` |  | relevant | new test file |
| `test/support/e2e-stack/tool-servers-part.test.ts` |  | relevant | named in the spec |
| `test/support/e2e-stack/tool-servers-part.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/server.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/stack-rules.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/stack-rules.ts` | test | relevant | named in the spec |
| `test/support/stack/fakes-llm.test.ts` |  | relevant | new test file |
| `test/support/stack/fakes-main.ts` | test | relevant | named in the spec |
| `test/support/stack/llm-docs.test.ts` |  | relevant | new test file |
| `test/support/stack/overlay-llm.test.ts` |  | relevant | new test file |
| `test/support/stack/overlay.test.ts` |  | relevant | named in the spec |
| `test/support/stack/project.ts` | test | relevant | named in the spec |
| `test/support/stack/seed-llm.test.ts` |  | relevant | new test file |
| `test/support/stack/seed-plan.test.ts` |  | relevant | named in the spec |
| `test/support/stack/seed-stack.test.ts` |  | relevant | named in the spec |
| `test/support/stack/seed.ts` | test | relevant | named in the spec |
| `test/support/stack/tls-llm.test.ts` |  | relevant | new test file |
| `test/support/stack/tls.test.ts` |  | relevant | named in the spec |
| `test/support/stack/tls.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/e2e-stack/llm-part.ts, test/support/e2e-stack/parts/65-llm.ts, test/support/e2e-stack/tool-servers-part.ts, test/support/fake-llm/server.ts, test/support/fake-llm/stack-rules.ts and 4 more

### Tests

3773 of 3773 passed, 0 failed, 0 errored, 0 skipped.
20 of 20 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-5e7feae0 | ok | 0.530 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2d6cf2d6 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5c2cb89 | ok | 0.530 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5ced3221 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-dac2edea | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5f0e0f91 | ok | 0.100 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d8fca0bb | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5e7430ac | ok | 0.080 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6f4f3ca | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9936ce11 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-12a1d6fa | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-335107e7 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-82c6f077 | ok | 0.140 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-262ca3fb | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-572bcbdd | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8cc5d7ff | ok | 0.960 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-14be1fc3 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-001 accept C-5f0e0f91 by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-seeding and is held by the frozen test C-5f0e0f91 seedStack failures name steps, which the gate ran and passed. That test runs seedStack over the ten rows E1 to E10 with one dependency changed each time, asserts that each attempt ...
- Q-002 accept C-5e7430ac by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-5e7430ac the committed overlay merged, which the gate ran and passed. That test merges the committed overlay over the committed base, asserts that overlayProblems answers an empty list, tha...
- Q-003 accept C-82c6f077 by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-82c6f077 the fakes sit behind one TLS front, which the gate ran and passed. That test runs fakeRoute on the nine rows, starts startStackFakes with a leaf for FAKE_HOSTS on port 0 and checks...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-5e7feae0 | credentials › The tool-servers part seeds the journey's pending acme server and its credential › The part seeds once, re-seeds idempotently, survives a reset and runs in the crash cluster | pass | pass | the judge passed it and a discriminating test passes |
| C-2d6cf2d6 | credentials › The tool-servers part seeds the journey's pending acme server and its credential › The part seeds the two servers that bind the refs of rf-1-core | pass | pass | the judge passed it and a discriminating test passes |
| C-b5c2cb89 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order | pass | pass | the judge passed it and a discriminating test passes |
| C-5ced3221 | e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The plan ends with the register and credential steps of invoices and erp | pass | pass | the judge passed it and a discriminating test passes |
| C-dac2edea | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants | pass | pass | the judge passed it and a discriminating test passes |
| C-5f0e0f91 | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-seeding and is held by the frozen test C-5f0e0f91 seedStack failures name steps, which the gate ran and passed. That test runs seedStack over the ten rows E1 to E10 with... |
| C-d8fca0bb | e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › The seed leaves invoices and erp with their credentials in the E2E tenant only | pass | pass | the judge passed it and a discriminating test passes |
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-5e7430ac the committed overlay merged, which the gate ran and passed. That test merges the committed overlay over the committed ... |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | pass | pass | the judge passed it and a discriminating test passes |
| C-9936ce11 | stack-overlay › The e2e overlay changes only what the stack run needs › The fakes service carries the four aliases and each missing one is named | pass | pass | the judge passed it and a discriminating test passes |
| C-12a1d6fa | stack-overlay › The test certificates verify as a chain for the fake hosts › Chain, host names and a real handshake | pass | pass | the judge passed it and a discriminating test passes |
| C-335107e7 | stack-overlay › The test certificates verify as a chain for the fake hosts › The certificate for FAKE_HOSTS verifies each of its four names | pass | pass | the judge passed it and a discriminating test passes |
| C-82c6f077 | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close | pass | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-82c6f077 the fakes sit behind one TLS front, which the gate ran and passed. That test runs fakeRoute on the nine rows, starts st... |
| C-262ca3fb | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › llm.fake.test reaches the fake LLM by Host or by server name and its stream arrives as written | pass | pass | the judge passed it and a discriminating test passes |
| C-572bcbdd | test-fake-llm › The stack rules answer the four invoices and the decision, and the fallback streams six chunks › The rules and the fallback answer through a started fake | pass | pass | the judge passed it and a discriminating test passes |
| C-8cc5d7ff | test-fake-llm › The llm part starts the stack's fake LLM behind the fake egress › The part registers the fake behind the fake egress, resets it and refuses to run without the egress | pass | pass | the judge passed it and a discriminating test passes |
| C-14be1fc3 | test-fake-llm › The documents name the stack LLM host › The documents name the stack LLM host | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-5e7feae0): test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT1 the part refuses to start without database egress and tools: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5e7feae0): test.support.e2e-stack.tool-servers-part.test.ts::C-5e7feae0 PT6 discovery lists tool-servers after tools with its file and constants: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5f0e0f91): test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5e7430ac): test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-82c6f077): test.support.stack.fakes-main.test.ts::C-82c6f077 the fakes sit behind one TLS front: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] undeclared edit to shared fake-llm server content-type outside any task: test/support/fake-llm/server.ts line 458 changes the SSE content-type from 'text/event-stream; charset=utf-8' to 'text/event-stream'. This is a shared U62 support file and the edit is not listed in any task (task 2.2 names only fakes-main.ts and fakes-llm.test.ts). It is needed for F7's exact 'text/event-stream' header assertion; other U62 tests match by regex/startsWith so the gate still passes.
- [minor, judge] traceability matrix marks three criteria uncovered although their gate tests passed: The traceability block lists C-5f0e0f91, C-5e7430ac and C-82c6f077 as 'uncovered - no discriminating test', yet the gate report shows test.support.stack.seed-stack.test.ts::C-5f0e0f91, test.support.stack.overlay.test.ts::C-5e7430ac and test.support.stack.fakes-main.test.ts::C-82c6f077 all passing. This is a traceability metadata discrepancy, not a criterion failure; verdicts are based on the gate report.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.e2e-stack.llm-part.test.ts::C-8cc5d7ff P1 P2 the llm part needs the egress part and llmApi needs the llm part` (task 3.1): passed
- `test.support.e2e-stack.llm-part.test.ts::C-8cc5d7ff P3 P4 P5 the llm part serves an extraction through the egress, resets and closes` (task 3.1): passed
- `test.support.e2e-stack.llm-part.test.ts::C-8cc5d7ff P6 the llm part is discovered after egress and mcp with its one-line file` (task 3.1): passed
- `test.support.e2e-stack.tool-servers-llm.test.ts::C-2d6cf2d6 PT7 SEED_LLM_TOOL_SERVERS holds the invoices and erp entries` (task 4.1): passed
- `test.support.e2e-stack.tool-servers-llm.test.ts::C-2d6cf2d6 PT8 the surfaces built from the entries publish the refs of rf-1-core` (task 4.1): passed
- `test.support.e2e-stack.tool-servers-llm.test.ts::C-2d6cf2d6 PT9 a seed registers invoices and erp with their credentials` (task 4.1): passed
- `test.support.fake-llm.stack-rules.test.ts::C-572bcbdd row L8 streams twelve events and six cadenced deltas` (task 1.1): passed
- `test.support.fake-llm.stack-rules.test.ts::C-572bcbdd rows L1 to L7 answer each text and ruleId` (task 1.1): passed
- `test.support.fake-llm.stack-rules.test.ts::C-572bcbdd the five rules and the six chunk fallback are built in` (task 1.1): passed
- `test.support.stack.fakes-llm.test.ts::C-262ca3fb F7 the stream arrives as written by Host llm.fake.test` (task 2.2): passed
- `test.support.stack.fakes-llm.test.ts::C-262ca3fb F8 the server name routes when the Host header does not` (task 2.2): passed
- `test.support.stack.fakes-llm.test.ts::C-262ca3fb F9 a dead llm upstream answers bad_gateway` (task 2.2): passed
- `test.support.stack.fakes-llm.test.ts::C-262ca3fb fakeRoute answers llm for llm.fake.test` (task 2.2): passed
- `test.support.stack.llm-docs.test.ts::C-14be1fc3 The documents name the stack LLM host` (task 6.1): passed
- `test.support.stack.overlay-llm.test.ts::C-9936ce11 a copy without any alias names the four in order O18` (task 2.1): passed
- `test.support.stack.overlay-llm.test.ts::C-9936ce11 each missing alias is named O14 to O17` (task 2.1): passed
- `test.support.stack.overlay-llm.test.ts::C-9936ce11 the fakes service carries the four aliases` (task 2.1): passed
- `test.support.stack.seed-llm.test.ts::C-5ced3221 the plan ends with the register and credential steps of invoices and erp` (task 5.1): passed
- `test.support.stack.seed-stack.test.ts::C-d8fca0bb The seed leaves invoices and erp with their credentials in the E2E tenant only` (task 5.1): passed
- `test.support.stack.tls-llm.test.ts::C-335107e7 the certificate for FAKE_HOSTS verifies each of its four names` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.stack.db.test.ts::C-fe09bf7e closing the stack stops Postgres and removes its cluster directory (task 1.1 green attempt 1)
- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 2.2 green attempt 1)
