# Verification: openspec:add-stack-conformance: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `d3bbb5456f75de1c2a1a9b04735a20901a1651f5`
- Head: `a27dfedfb45a8ba6ef049a98a375b6ff1ad4489e`
- Implementer profiles: beam, claude-sonnet, deepseek-free
- Judge: nemotron-judge, 4 call(s), judged in 2 parts, prompt sha256 `949b98349f1320ab8de56466232522e2ceb3626ef04fadcd638b5d2cfa438d62`
  - part 1: 16 file(s), 117896 characters, profile nemotron-judge, reply valid
  - part 2: 9 file(s), 94789 characters, profile nemotron-judge, reply repaired
- Judge replies of nemotron-judge (this unit, all rounds): valid 2, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), beam reflection (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base merged: main@d3bbb5456f as a27dfedfb4 (9 commits); frozen test files changed by the base: e2e/conftest.py |
| 1 | integrity | ok | 337.9 | 11 sub-checks (+1 unfrozen by human answers); scope: 37 changed file(s) |
| 2 | build | ok | 35.5 |  |
| 3 | tests | ok | 569.5 |  |
| 4 | traceability | ok | 0.3 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_stack_conformance.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/05-snapshot.sh, scripts/stack-e2e.d/40-contracts.sh, scripts/stack-e2e.d/60-conformance.sh, scripts/stack-e2e.d/90-checks.sh, test/support/fake-oidc/contract.ts and 4 more |
| 8 | s1 judge | ok | 1.1 | 10/13 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 936.6 | 4 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261201T1642Z-8a94/017-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261201T1642Z-8a94/018-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261201T1642Z-8a94/019-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261201T1642Z-8a94/020-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261201T1642Z-8a94/021-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261201T1642Z-8a94/022-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261201T1642Z-8a94/023-e2e.log |

## Files by part

- part 1: scripts/stack-e2e.d/05-snapshot.sh (546 characters)
- part 1: scripts/stack-e2e.d/40-contracts.sh (941 characters)
- part 1: scripts/stack-e2e.d/60-conformance.sh (535 characters)
- part 1: scripts/stack-e2e.d/90-checks.sh (573 characters)
- part 1: test/support/stack/canary.test.ts (10940 characters)
- part 1: test/support/stack/conformance.ts (11144 characters)
- part 1: test/support/stack/conformance-steps.test.ts (11021 characters)
- part 1: test/support/fake-oidc/contract.ts (1168 characters)
- part 1: test/support/fake-oidc/contract-form.test.ts (4074 characters)
- part 1: test/support/stack/contracts.ts (29780 characters)
- part 1: test/support/stack/contracts-failure.test.ts (9149 characters)
- part 1: test/support/stack/contracts-target.test.ts (11961 characters)
- part 1: test/support/stack/contracts-verdict.test.ts (7412 characters)
- part 1: test/support/stack/credential-probe.test.ts (6909 characters)
- part 1: test/support/stack/credential-probe.ts (4719 characters)
- part 1: test/support/stack/exit10.test.ts (7024 characters)
- part 2: test/support/stack/exit12.test.ts (15447 characters)
- part 2: test/support/stack/exit19.test.ts (10680 characters)
- part 2: test/support/README.md (1233 characters)
- part 2: test/support/stack/restart.test.ts (23473 characters)
- part 2: test/support/stack/sink-probe.test.ts (13948 characters)
- part 2: test/support/stack/sink-probe.ts (8316 characters)
- part 2: test/support/stack/snapshot.test.ts (9025 characters)
- part 2: e2e/test_stack_conformance.py (2719 characters)
- part 2: openspec/changes/add-stack-conformance/tasks.md (9948 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base |
| red-green freeze | ok | 13 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 13 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/05-snapshot.sh, scripts/stack-e2e.d/40-contracts.sh, scripts/stack-e2e.d/60-conformance.sh, scripts/stack-e2e.d/90-checks.sh, test/support/fake-oidc/contract-form.test.ts (+17 more) |
| tdd history | ok | 13 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3343 of 3343 base tests pass on the unit's code with its 12 test and support files at the base (base: not needed) |

## Test changes made by humans (allowed, L4-SEC-004)

- e2e/test_stack_conformance.py kept at head for the run (only people's commits changed it (2ffdc8d233))

## Pre-existing tests changed with an allowance (L4-VER-031)

- test/support/stack/contracts-target.test.ts kept at head for the run (task 3.1: unfrozen by Q-002)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- test/support/stack/contracts-target.test.ts (task 3.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-7c2383bc | stack-conformance › The contract runner reads its target and records one row per check › A target from files and every row on the in-process stack | covered | test.support.stack.contracts-target.test.ts::C-7c2383bc a target from files and every row (passed, red_assertion) | - | 0.92 |
| C-1a1ac1b7 | stack-conformance › The contract runner reads its target and records one row per check › A failing check, a check that hangs and a secret in a detail | covered | test.support.stack.contracts-failure.test.ts::C-1a1ac1b7 a failing check never throws (passed, red_assertion) | - | 0.84 |
| C-33519c13 | stack-conformance › The OIDC suite finds Keycloak's login form in any attribute order › A Keycloak-shaped form, a form without an action and another id | covered | test.support.fake-oidc.contract-form.test.ts::C-33519c13 the form step reads any attribute order (passed, red_assertion) | - | 0.74 |
| C-cbde6ea3 | stack-conformance › The OIDC and egress suites are judged row by row › Missing and failing rows, and the real services on the stack | covered | test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 contractProblems judges the verdict rows (passed, red_assertion); test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 verdict mode judges the report (passed, red_assertion); test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 verdict... | - | 0.92 |
| C-55fe75c6 | stack-conformance › Exit 19: the caller clients get the right token audiences › The three rows on a stub Keycloak, and the stack | covered | test.support.stack.exit19.test.ts::C-55fe75c6 the exit 19 rows on a stub (passed, red_assertion); test.support.stack.exit19.test.ts::C-55fe75c6 verdict exit19 judges the report (passed, red_assertion) | - | 0.89 |
| C-61cbee8d | stack-conformance › Exit 12: Path B runs in production mode › The environment table, the refusal row and the stack | covered | test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: conformance exit12 mode (passed, red_assertion); test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: environment table (passed, red_assertion); test.support.stack.exit12.test.ts::C-61c... | - | 0.92 |
| C-919bd381 | stack-conformance › The egress refuses a call to a loopback name, and the run asserts it › Refused and reached on the fake, the verdict and the stack | covered | test.support.stack.canary.test.ts::C-919bd381 the egress refuses a loopback name (passed, red_assertion); test.support.stack.canary.test.ts::C-919bd381 the egress refuses a loopback name: verdict c4 (passed, red_assertion) | - | 0.91 |
| C-fc6a3269 | stack-conformance › A snapshot keeps six fields and no secret; run files are 0600 › Six fields, redaction, the secret files and the file mode | covered | test.support.stack.snapshot.test.ts::C-fc6a3269 a snapshot keeps six fields (passed, red_assertion); test.support.stack.snapshot.test.ts::C-fc6a3269 a snapshot with a wider keep list redacts a secret name (passed, red_assertion); test.support.stack.snapshot.test.ts::C-fc6a3269 conformance snapshot p... | - | - |
| C-573d23d6 | stack-conformance › Exit 10: six containers run within their limits › The clean snapshot, each broken rule and the stack | covered | test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: OOM kill row (passed, red_assertion); test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: clean snapshot (passed, red_assertion); test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six con... | - | - |
| C-b208781f | stack-conformance › No restart or OOM kill, and the vault serves after a flood › Restarts, OOM kills, the flood row and the summary | covered | test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the flood and bracket modes (passed, red_assertion); test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the flood health rows (passed, red_assertion); test.support.stack.restart.test.ts::... | - | - |
| C-640a7f33 | stack-conformance › Mintkey's real events reach the audit sink › Two broker events and one proxy event, a silent sink and the stack | covered | test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: a silent sink (passed, red_assertion); test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: countSinkRows and sinkProblems (passed, red_assertion); test.support.stack.sink-probe.test.ts... | - | 0.90 |
| C-b5b4cac0 | stack-conformance › The engine writes a credential through the real vault › A credential written through the engine's vault client | covered | test.support.stack.credential-probe.test.ts::C-b5b4cac0 the credential probe writes through: carol, carol again and bob (passed, red_assertion); test.support.stack.credential-probe.test.ts::C-b5b4cac0 the credential probe writes through: the entry file (passed, red_assertion); test.support.stack.cre... | - | 0.92 |
| C-538f6b35 | stack-conformance › The four steps, the Python file and the README row are pinned › The committed steps, an altered copy, the Python file and the README row | covered | test.support.stack.conformance-steps.test.ts::C-538f6b35 the Python file defines the eight stack tests and obeys its rules (passed, red_assertion); test.support.stack.conformance-steps.test.ts::C-538f6b35 the README names the four stack helpers once (passed, red_assertion); test.support.stack.confor... | - | 0.92 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `e2e/test_stack_conformance.py` |  | none | changed by human commit 2ffdc8d233 |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261130T2251Z-0e01.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T0109Z-83d4.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T0247Z-327d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T0322Z-c41c.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T0541Z-9b0a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T0834Z-afd5.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T1100Z-a907.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T1452Z-35d8.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T1456Z-359a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T1640Z-bae9.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/.l4/ledger/r-20261201T1642Z-8a94.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-stack-conformance/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/05-snapshot.sh` | scripts | relevant | named in the spec |
| `scripts/stack-e2e.d/40-contracts.sh` | scripts | relevant | module `scripts` is named in the spec |
| `scripts/stack-e2e.d/60-conformance.sh` | scripts | relevant | module `scripts` is named in the spec |
| `scripts/stack-e2e.d/90-checks.sh` | scripts | relevant | module `scripts` is named in the spec |
| `test/support/README.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/fake-oidc/contract-form.test.ts` |  | relevant | new test file |
| `test/support/fake-oidc/contract.ts` | test | relevant | named in the spec |
| `test/support/stack/canary.test.ts` |  | relevant | new test file |
| `test/support/stack/conformance-steps.test.ts` |  | relevant | new test file |
| `test/support/stack/conformance.ts` | test | relevant | named in the spec |
| `test/support/stack/contracts-failure.test.ts` |  | relevant | new test file |
| `test/support/stack/contracts-target.test.ts` |  | relevant | new test file |
| `test/support/stack/contracts-verdict.test.ts` |  | relevant | new test file |
| `test/support/stack/contracts.ts` | test | relevant | named in the spec |
| `test/support/stack/credential-probe.test.ts` |  | relevant | new test file |
| `test/support/stack/credential-probe.ts` | test | relevant | named in the spec |
| `test/support/stack/exit10.test.ts` |  | relevant | new test file |
| `test/support/stack/exit12.test.ts` |  | relevant | new test file |
| `test/support/stack/exit19.test.ts` |  | relevant | new test file |
| `test/support/stack/restart.test.ts` |  | relevant | new test file |
| `test/support/stack/sink-probe.test.ts` |  | relevant | new test file |
| `test/support/stack/sink-probe.ts` | test | relevant | named in the spec |
| `test/support/stack/snapshot.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/05-snapshot.sh, scripts/stack-e2e.d/40-contracts.sh, scripts/stack-e2e.d/60-conformance.sh, scripts/stack-e2e.d/90-checks.sh, test/support/fake-oidc/contract.ts and 4 more

### Tests

3553 of 3553 passed, 0 failed, 0 errored, 0 skipped.
52 of 52 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-7c2383bc | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1a1ac1b7 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-33519c13 | ok | 0.740 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-cbde6ea3 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-55fe75c6 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-61cbee8d | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-919bd381 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fc6a3269 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-573d23d6 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-b208781f | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-640a7f33 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5b4cac0 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-538f6b35 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-7c2383bc | stack-conformance › The contract runner reads its target and records one row per check › A target from files and every row on the in-process stack | pass | pass | the judge passed it and a discriminating test passes |
| C-1a1ac1b7 | stack-conformance › The contract runner reads its target and records one row per check › A failing check, a check that hangs and a secret in a detail | pass | pass | the judge passed it and a discriminating test passes |
| C-33519c13 | stack-conformance › The OIDC suite finds Keycloak's login form in any attribute order › A Keycloak-shaped form, a form without an action and another id | pass | pass | the judge passed it and a discriminating test passes |
| C-cbde6ea3 | stack-conformance › The OIDC and egress suites are judged row by row › Missing and failing rows, and the real services on the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-55fe75c6 | stack-conformance › Exit 19: the caller clients get the right token audiences › The three rows on a stub Keycloak, and the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-61cbee8d | stack-conformance › Exit 12: Path B runs in production mode › The environment table, the refusal row and the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-919bd381 | stack-conformance › The egress refuses a call to a loopback name, and the run asserts it › Refused and reached on the fake, the verdict and the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-fc6a3269 | stack-conformance › A snapshot keeps six fields and no secret; run files are 0600 › Six fields, redaction, the secret files and the file mode | pass | pass | the judge passed it and a discriminating test passes |
| C-573d23d6 | stack-conformance › Exit 10: six containers run within their limits › The clean snapshot, each broken rule and the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-b208781f | stack-conformance › No restart or OOM kill, and the vault serves after a flood › Restarts, OOM kills, the flood row and the summary | pass | pass | the judge passed it and a discriminating test passes |
| C-640a7f33 | stack-conformance › Mintkey's real events reach the audit sink › Two broker events and one proxy event, a silent sink and the stack | pass | pass | the judge passed it and a discriminating test passes |
| C-b5b4cac0 | stack-conformance › The engine writes a credential through the real vault › A credential written through the engine's vault client | pass | pass | the judge passed it and a discriminating test passes |
| C-538f6b35 | stack-conformance › The four steps, the Python file and the README row are pinned › The committed steps, an altered copy, the Python file and the README row | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.fake-oidc.contract-form.test.ts::C-33519c13 the form step reads any attribute order` (task 2.1): passed
- `test.support.stack.canary.test.ts::C-919bd381 the egress refuses a loopback name` (task 3.6): passed
- `test.support.stack.canary.test.ts::C-919bd381 the egress refuses a loopback name: verdict c4` (task 3.6): passed
- `test.support.stack.conformance-steps.test.ts::C-538f6b35 the Python file defines the eight stack tests and obeys its rules` (task 6.1): passed
- `test.support.stack.conformance-steps.test.ts::C-538f6b35 the README names the four stack helpers once` (task 6.1): passed
- `test.support.stack.conformance-steps.test.ts::C-538f6b35 the committed steps pass and altered copies name their rows` (task 6.1): passed
- `test.support.stack.conformance-steps.test.ts::C-538f6b35 the four steps hold the commands of the data file` (task 6.1): passed
- `test.support.stack.conformance-steps.test.ts::C-538f6b35 the steps bracket the flood and run pytest with a short traceback` (task 6.1): passed
- `test.support.stack.contracts-failure.test.ts::C-1a1ac1b7 a failing check never throws` (task 3.2): passed
- `test.support.stack.contracts-target.test.ts::C-7c2383bc a target from files and every row` (task 3.1): passed
- `test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 contractProblems judges the verdict rows` (task 3.3): passed
- `test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 verdict mode judges the report` (task 3.3): passed
- `test.support.stack.contracts-verdict.test.ts::C-cbde6ea3 verdict mode reports usage and unreadable reports` (task 3.3): passed
- `test.support.stack.credential-probe.test.ts::C-b5b4cac0 the credential probe writes through: carol, carol again and bob` (task 5.2): passed
- `test.support.stack.credential-probe.test.ts::C-b5b4cac0 the credential probe writes through: the entry file` (task 5.2): passed
- `test.support.stack.credential-probe.test.ts::C-b5b4cac0 the credential probe writes through: the problems of each result` (task 5.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: OOM kill row` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: clean snapshot` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: conformance mode clean` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: conformance mode no file` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: conformance mode no variables` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: conformance mode problem` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: duplicate running row` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: empty snapshot` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: ignored services` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: memory limit row` (task 1.2): passed
- `test.support.stack.exit10.test.ts::C-573d23d6 exit 10 counts six containers: unknown running service` (task 1.2): passed
- `test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: conformance exit12 mode` (task 3.5): passed
- `test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: environment table` (task 3.5): passed
- `test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: exit rows and the refusal` (task 3.5): passed
- `test.support.stack.exit12.test.ts::C-61cbee8d exit 12 environment and refusal rows: verdict exit12 mode` (task 3.5): passed
- `test.support.stack.exit19.test.ts::C-55fe75c6 the exit 19 rows on a stub` (task 3.4): passed
- `test.support.stack.exit19.test.ts::C-55fe75c6 verdict exit19 judges the report` (task 3.4): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the flood and bracket modes` (task 4.1): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the flood health rows` (task 4.1): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the flood run adds its row` (task 4.1): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the restart rows` (task 4.1): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the run mode records the target` (task 4.1): passed
- `test.support.stack.restart.test.ts::C-b208781f restarts, OOM kills and the flood: the summary and checks modes` (task 4.1): passed
- `test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: a silent sink` (task 5.1): passed
- `test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: countSinkRows and sinkProblems` (task 5.1): passed
- `test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: the entry file` (task 5.1): passed
- `test.support.stack.sink-probe.test.ts::C-640a7f33 the sink probe counts three rows: two broker events and one proxy event` (task 5.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 a snapshot keeps six fields` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 a snapshot with a wider keep list redacts a secret name` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 conformance snapshot prints the records as JSON` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 conformance snapshot refuses empty and broken input` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 conformance with another mode prints the usage` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 odd inputs give no record` (task 1.1): passed
- `test.support.stack.snapshot.test.ts::C-fc6a3269 readSnapshot names the file it cannot read` (task 1.1): passed

## Guard events

- guard.test_tamper: e2e/test_stack_conformance.py
- guard.test_tamper: e2e/test_stack_conformance.py
- guard.test_tamper: e2e/test_stack_conformance.py
- guard.test_tamper: e2e/test_stack_conformance.py
- guard.test_tamper: e2e/test_stack_conformance.py

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.main.test.ts::C-4e750e4e a bad E2E_PORT and a busy engine port exit 1 with the failure line (task 1.2 green attempt 1)
- test.journeys.m6-grants.test.ts::C-6d6e45b6 alice and carol take acme from pending to a stubbed payment (task 3.2 red attempt 1)
