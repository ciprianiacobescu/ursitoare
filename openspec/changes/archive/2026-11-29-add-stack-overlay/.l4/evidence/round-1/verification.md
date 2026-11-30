# Verification: openspec:add-stack-overlay: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `b934fe01c5bf34995f8e7c0f744347e5d47d56ca`
- Head: `651a9d51871e1ec7712e6c46125938900190d1f8`
- Implementer profiles: deepseek-free, beam, claude-sonnet
- Judge: hy4-judge, 2 call(s), judged in 2 parts, prompt sha256 `ac979ce38b378e19b8ed09a70b26296a31781d5031f35f8d56851db7e5bad429`
  - part 1: 19 file(s), 116746 characters, profile hy4-judge, reply valid
  - part 2: 6 file(s), 25756 characters, profile hy4-judge, reply valid
- Judge replies of hy4-judge (this unit, all rounds): valid 2, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): hy4-judge tencent (declared), deepseek-free deepseek (declared), beam reflection (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@b934fe01c5 as 651a9d5187 (3 commits) |
| 1 | integrity | ok | 301.8 | 11 sub-checks; scope: 30 changed file(s) |
| 2 | build | ok | 36.9 |  |
| 3 | tests | ok | 516.1 |  |
| 4 | traceability | ok | 0.2 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/30-proxy-smoke.sh, scripts/stack-e2e.sh, test/support/fake-egress/vault-client.ts, test/support/stack/fakes-main.ts, test/support/stack/forward.ts and 4 more |
| 8 | s1 judge | ok | 0.6 | 13/13 criteria judged by jev |
| 9 | judge | ok | 169.5 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261129T1405Z-bdd9/023-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261129T1405Z-bdd9/024-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261129T1405Z-bdd9/025-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261129T1405Z-bdd9/026-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261129T1405Z-bdd9/027-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261129T1405Z-bdd9/028-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261129T1405Z-bdd9/029-e2e.log |

## Files by part

- part 1: scripts/stack-e2e.d/30-proxy-smoke.sh (640 characters)
- part 1: deploy/compose.e2e.yaml (2998 characters)
- part 1: test/support/stack/docs.test.ts (2742 characters)
- part 1: test/support/stack/fakes-main.test.ts (9400 characters)
- part 1: test/support/stack/fakes-main.ts (5839 characters)
- part 1: test/support/stack/forward.test.ts (6603 characters)
- part 1: test/support/stack/forward.ts (3511 characters)
- part 1: test/support/stack/overlay.test.ts (8098 characters)
- part 1: test/support/stack/project.ts (29655 characters)
- part 1: test/support/README.md (1032 characters)
- part 1: deploy/e2e/runner.Dockerfile (1000 characters)
- part 1: deploy/e2e/runner.Dockerfile.dockerignore (446 characters)
- part 1: test/support/stack/runner-image.test.ts (3227 characters)
- part 1: test/support/stack/runner-main.ts (1866 characters)
- part 1: test/support/stack/script.test.ts (13951 characters)
- part 1: test/support/stack/smoke.test.ts (5236 characters)
- part 1: test/support/stack/smoke.ts (4206 characters)
- part 1: scripts/stack-e2e.sh (3870 characters)
- part 1: test/support/stack/state.test.ts (12426 characters)
- part 2: openspec/changes/add-stack-overlay/tasks.md (8924 characters)
- part 2: docs/testing.md (1781 characters)
- part 2: test/support/stack/tls.test.ts (3971 characters)
- part 2: test/support/stack/tls.ts (7771 characters)
- part 2: test/support/fake-egress/vault-client.ts (620 characters)
- part 2: test/support/fake-egress/vault-client-pairs.test.ts (2689 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 10 task(s): red and green compared |
| test path freeze | ok | 10 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/30-proxy-smoke.sh, scripts/stack-e2e.sh, test/support/fake-egress/vault-client-pairs.test.ts, test/support/fake-egress/vault-client.ts, test/support/stack/docs.test.ts (+14 more) |
| tdd history | ok | 10 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3281 of 3281 base tests pass on the unit's code with its 10 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | covered | test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (passed, red_assertion) | - | 0.94 |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | covered | test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken (passed, red_assertion) | - | 0.90 |
| C-355519d4 | stack-overlay › The runner image carries pytest, Chromium and the Node steps, and its build context holds no state › The committed Dockerfile and ignore file | covered | test.support.stack.runner-image.test.ts::C-355519d4 the committed runner Dockerfile and ignore file (passed, red_assertion) | - | 0.91 |
| C-5b8e7067 | stack-overlay › stack-e2e.sh acts on one project, publishes nothing and writes no secret › The committed script and step are clean | covered | test.support.stack.script.test.ts::C-5b8e7067 the committed script and step are clean (passed, red_assertion) | - | 0.92 |
| C-b94918a8 | stack-overlay › stack-e2e.sh acts on one project, publishes nothing and writes no secret › Each rule names its problem | covered | test.support.stack.script.test.ts::C-b94918a8 projectMain steps reads a directory of steps (passed, red_assertion); test.support.stack.script.test.ts::C-b94918a8 scriptProblems accepts the carded steps and the status idiom (passed, red_assertion); test.support.stack.script.test.ts::C-b94918a8 script... | - | 0.91 |
| C-5faa0a1f | stack-overlay › The state guard stops a run whose state or volumes are missing › stateProblems and projectMain on the table | covered | test.support.stack.state.test.ts::C-5faa0a1f stateProblems and projectMain answer (passed, red_assertion) | - | 0.92 |
| C-6565e7eb | stack-overlay › The state guard stops a run whose state or volumes are missing › prepareState writes the files, and the users are the table | covered | test.support.stack.state.test.ts::C-6565e7eb prepareState writes the files (passed, red_assertion) | - | 0.81 |
| C-12a1d6fa | stack-overlay › The test certificates verify as a chain for the fake hosts › Chain, host names and a real handshake | covered | test.support.stack.tls.test.ts::C-12a1d6fa the test certificates verify (passed, red_assertion) | - | 0.84 |
| C-4a0ba6fa | stack-overlay › Forwarders carry the hobbyist URLs and the runner closes them after its command › Pass-through, a closed target, a busy port and the exit code | covered | test.support.stack.forward.test.ts::C-4a0ba6fa forwarders carry bytes and (passed, red_assertion) | - | 0.93 |
| C-82c6f077 | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close | covered | test.support.stack.fakes-main.test.ts::C-82c6f077 the fakes sit behind one TLS front (passed, red_assertion) | - | 0.91 |
| C-a3c06214 | stack-overlay › The proxy smoke proves the injected header, and the vault client sends both header pairs › proxySmoke against the fake egress | covered | test.support.stack.smoke.test.ts::C-a3c06214 proxySmoke answers ok only when the echo saw the injected header (passed, red_assertion); test.support.stack.smoke.test.ts::C-a3c06214 proxySmoke fails when the echo does not see the header (passed, red_assertion); test.support.stack.smoke.test.ts::C-a3c0... | - | 0.91 |
| C-e6174b1e | stack-overlay › The proxy smoke proves the injected header, and the vault client sends both header pairs › The vault client sends both pairs and the fake still accepts | covered | test.support.fake-egress.vault-client-pairs.test.ts::C-e6174b1e callVault sends both header pairs and putCredential still succeeds (passed, red_assertion) | - | 0.95 |
| C-7dc9fe91 | stack-overlay › docs/testing.md and the README describe the stack run › The documents | covered | test.support.stack.docs.test.ts::C-7dc9fe91 The documents (passed, red_assertion) | - | 0.95 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `deploy/compose.e2e.yaml` | deploy | relevant | named in the spec |
| `deploy/e2e/runner.Dockerfile` | deploy | relevant | named in the spec |
| `deploy/e2e/runner.Dockerfile.dockerignore` | deploy | relevant | named in the spec |
| `docs/testing.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/.l4/ledger/r-20261129T0447Z-ca79.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/.l4/ledger/r-20261129T0718Z-fbcb.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/.l4/ledger/r-20261129T0947Z-dcb6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/.l4/ledger/r-20261129T1216Z-fef7.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/.l4/ledger/r-20261129T1405Z-bdd9.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-overlay/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/30-proxy-smoke.sh` | scripts | relevant | named in the spec |
| `scripts/stack-e2e.sh` | scripts | relevant | named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/fake-egress/vault-client-pairs.test.ts` |  | relevant | new test file |
| `test/support/fake-egress/vault-client.ts` | test | relevant | named in the spec |
| `test/support/stack/docs.test.ts` |  | relevant | new test file |
| `test/support/stack/fakes-main.test.ts` |  | relevant | new test file |
| `test/support/stack/fakes-main.ts` | test | relevant | named in the spec |
| `test/support/stack/forward.test.ts` |  | relevant | new test file |
| `test/support/stack/forward.ts` | test | relevant | named in the spec |
| `test/support/stack/overlay.test.ts` |  | relevant | new test file |
| `test/support/stack/project.ts` | test | relevant | named in the spec |
| `test/support/stack/runner-image.test.ts` |  | relevant | new test file |
| `test/support/stack/runner-main.ts` | test | relevant | named in the spec |
| `test/support/stack/script.test.ts` |  | relevant | new test file |
| `test/support/stack/smoke.test.ts` |  | relevant | new test file |
| `test/support/stack/smoke.ts` | test | relevant | named in the spec |
| `test/support/stack/state.test.ts` |  | relevant | new test file |
| `test/support/stack/tls.test.ts` |  | relevant | new test file |
| `test/support/stack/tls.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/30-proxy-smoke.sh, scripts/stack-e2e.sh, test/support/fake-egress/vault-client.ts, test/support/stack/fakes-main.ts, test/support/stack/forward.ts and 4 more

### Tests

3451 of 3451 passed, 0 failed, 0 errored, 0 skipped.
19 of 19 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-5e7430ac | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6f4f3ca | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-355519d4 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5b8e7067 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b94918a8 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5faa0a1f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6565e7eb | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-12a1d6fa | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4a0ba6fa | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-82c6f077 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a3c06214 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e6174b1e | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7dc9fe91 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-5e7430ac | stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean | pass | pass | the judge passed it and a discriminating test passes |
| C-f6f4f3ca | stack-overlay › The e2e overlay changes only what the stack run needs › Each broken rule names its problem and no value | pass | pass | the judge passed it and a discriminating test passes |
| C-355519d4 | stack-overlay › The runner image carries pytest, Chromium and the Node steps, and its build context holds no state › The committed Dockerfile and ignore file | pass | pass | the judge passed it and a discriminating test passes |
| C-5b8e7067 | stack-overlay › stack-e2e.sh acts on one project, publishes nothing and writes no secret › The committed script and step are clean | pass | pass | the judge passed it and a discriminating test passes |
| C-b94918a8 | stack-overlay › stack-e2e.sh acts on one project, publishes nothing and writes no secret › Each rule names its problem | pass | pass | the judge passed it and a discriminating test passes |
| C-5faa0a1f | stack-overlay › The state guard stops a run whose state or volumes are missing › stateProblems and projectMain on the table | pass | pass | the judge passed it and a discriminating test passes |
| C-6565e7eb | stack-overlay › The state guard stops a run whose state or volumes are missing › prepareState writes the files, and the users are the table | pass | pass | the judge passed it and a discriminating test passes |
| C-12a1d6fa | stack-overlay › The test certificates verify as a chain for the fake hosts › Chain, host names and a real handshake | pass | pass | the judge passed it and a discriminating test passes |
| C-4a0ba6fa | stack-overlay › Forwarders carry the hobbyist URLs and the runner closes them after its command › Pass-through, a closed target, a busy port and the exit code | pass | pass | the judge passed it and a discriminating test passes |
| C-82c6f077 | stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close | pass | pass | the judge passed it and a discriminating test passes |
| C-a3c06214 | stack-overlay › The proxy smoke proves the injected header, and the vault client sends both header pairs › proxySmoke against the fake egress | pass | pass | the judge passed it and a discriminating test passes |
| C-e6174b1e | stack-overlay › The proxy smoke proves the injected header, and the vault client sends both header pairs › The vault client sends both pairs and the fake still accepts | pass | pass | the judge passed it and a discriminating test passes |
| C-7dc9fe91 | stack-overlay › docs/testing.md and the README describe the stack run › The documents | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] signal-terminated child exit code is not pinned by any scenario (spec gap) (criterion C-4a0ba6fa): runnerMain settles with code ?? 1, so a child killed by a signal (whose exit event gives null) yields 1; another reasonable implementation could yield 128 plus the signal or null itself, and no scenario covers this input.
- [minor, judge] accepted absolute secret path prefix is not pinned (spec gap) (criterion C-f6f4f3ca): overlayProblems accepts any string whose suffix is /.stack-e2e/secrets/<name>, so an unrelated absolute prefix passes; no scenario fixes which absolute prefix is legitimate beyond the /repo example.
- [minor, judge] echo header encoded as a JSON array is not pinned (spec gap) (criterion C-a3c06214): proxySmoke compares the echoed header with strict equality to a string, so a one-element array carrying the same value is treated as absent; no scenario pins the header's JSON shape.
- [minor, judge] Certificate validity is always encoded as UTCTime, so dates from 2050 are read back a century early (spec gap) (criterion C-12a1d6fa): utcTime writes `date.getUTCFullYear() % 100` into a tag 0x17 (UTCTime) value for both CA and leaf, and no scenario pins a `now` at or past 2050. RFC 5280 readers interpret UTCTime years 50-99 as 1950-1999, so createTestCa(date(2050, ...)) and issueServerCertificate(..., date(2050, ...)) produce certificates whose validFrom is 1950 rather than 2050; a GeneralizedTime-based implementation would differ. The committed behaviour is observable in the shown source.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.fake-egress.vault-client-pairs.test.ts::C-e6174b1e callVault sends both header pairs and putCredential still succeeds` (task 5.1): passed
- `test.support.stack.docs.test.ts::C-7dc9fe91 The documents` (task 8.1): passed
- `test.support.stack.fakes-main.test.ts::C-82c6f077 the fakes sit behind one TLS front` (task 4.1): passed
- `test.support.stack.forward.test.ts::C-4a0ba6fa forwarders carry bytes and` (task 3.1): passed
- `test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged` (task 2.1): passed
- `test.support.stack.overlay.test.ts::C-f6f4f3ca overlayProblems names the broken` (task 2.1): passed
- `test.support.stack.runner-image.test.ts::C-355519d4 the committed runner Dockerfile and ignore file` (task 6.1): passed
- `test.support.stack.script.test.ts::C-5b8e7067 the committed script and step are clean` (task 7.1): passed
- `test.support.stack.script.test.ts::C-b94918a8 projectMain steps reads a directory of steps` (task 7.1): passed
- `test.support.stack.script.test.ts::C-b94918a8 scriptProblems accepts the carded steps and the status idiom` (task 7.1): passed
- `test.support.stack.script.test.ts::C-b94918a8 scriptProblems names the broken script rules` (task 7.1): passed
- `test.support.stack.script.test.ts::C-b94918a8 scriptProblems names the broken step rules` (task 7.1): passed
- `test.support.stack.smoke.test.ts::C-a3c06214 proxySmoke answers ok only when the echo saw the injected header` (task 5.2): passed
- `test.support.stack.smoke.test.ts::C-a3c06214 proxySmoke fails when the echo does not see the header` (task 5.2): passed
- `test.support.stack.smoke.test.ts::C-a3c06214 proxySmoke reports an unreachable vault and a denied identity` (task 5.2): passed
- `test.support.stack.smoke.test.ts::C-a3c06214 smokeTarget builds the target from the secret files` (task 5.2): passed
- `test.support.stack.state.test.ts::C-5faa0a1f stateProblems and projectMain answer` (task 2.2): passed
- `test.support.stack.state.test.ts::C-6565e7eb prepareState writes the files` (task 2.2): passed
- `test.support.stack.tls.test.ts::C-12a1d6fa the test certificates verify` (task 1.1): passed

## Guard events

- guard.violation: test/support/fake-egress/vault-client.ts
- guard.violation: test/support/stack/smoke.ts
- guard.violation: docs/testing.md
- guard.violation: test/support/README.md
