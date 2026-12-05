# Verification: openspec:add-fake-llm-cassettes: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `4f4be94ad6226bda4a0634c3617455726d81833e`
- Head: `6ec137873e39fa83b69f8c6cbe84d8503eefaef5`
- Implementer profiles: deepseek-free, hy4
- Judge: nemotron-judge, 3 call(s), judged in 2 parts, prompt sha256 `b5ac5670543792e168649de1a1ce5a36dff9d0238cfa507a0867d017983d1eed`
  - part 1: 19 file(s), 117347 characters, profile nemotron-judge, reply valid
  - part 2: 2 file(s), 19713 characters, profile nemotron-judge, reply retried
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 0, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.5 | base main@4f4be94ad6 contained |
| 1 | integrity | ok | 490.2 | 11 sub-checks (+2 unfrozen by human answers); scope: 28 changed file(s) |
| 2 | build | ok | 53.9 |  |
| 3 | tests | ok | 763.8 |  |
| 4 | traceability | ok | 0.4 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: test/support/fake-llm/cassette.ts, test/support/fake-llm/contract.ts, test/support/fake-llm/events.ts, test/support/fake-llm/index.ts, test/support/fake-llm/record.ts and 2 more |
| 8 | s1 judge | ok | 1.7 | 13/13 criteria judged by jev |
| 9 | judge | ok | 513.4 | 3 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261205T0636Z-b4d2/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261205T0636Z-b4d2/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261205T0636Z-b4d2/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261205T0636Z-b4d2/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261205T0636Z-b4d2/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261205T0636Z-b4d2/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261205T0636Z-b4d2/010-e2e.log |

## Files by part

- part 1: test/support/fake-llm/transcripts/anthropic_messages-hello.json (1550 characters)
- part 1: test/support/fake-llm/cassette.test.ts (5500 characters)
- part 1: test/support/fake-llm/cassette.ts (4272 characters)
- part 1: test/support/fake-llm/cassette-of.test.ts (4928 characters)
- part 1: test/support/fake-llm/contract.ts (3373 characters)
- part 1: test/support/fake-llm/events.ts (8166 characters)
- part 1: test/support/fake-llm/fake-cassette.test.ts (20655 characters)
- part 1: test/support/fake-llm/index.ts (579 characters)
- part 1: test/support/fake-llm/transcripts/ollama_chat-hello.json (1338 characters)
- part 1: test/support/fake-llm/transcripts/openai_chat-hello.json (1924 characters)
- part 1: test/support/fake-llm/transcripts/openai_chat-no-usage.json (1418 characters)
- part 1: test/support/fake-llm/transcripts/openai_responses-hello.json (2944 characters)
- part 1: test/support/fake-llm/record.ts (6139 characters)
- part 1: test/support/fake-llm/record-run.test.ts (17254 characters)
- part 1: test/support/fake-llm/record-start.test.ts (7991 characters)
- part 1: test/support/fake-llm/sanitise.test.ts (2687 characters)
- part 1: test/support/fake-llm/server.ts (5013 characters)
- part 1: openspec/changes/add-fake-llm-cassettes/tasks.md (8804 characters)
- part 1: test/support/fake-llm/transcript-contract.test.ts (12812 characters)
- part 2: test/support/fake-llm/transcripts.test.ts (14015 characters)
- part 2: test/support/fake-llm/transcripts.ts (5698 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 8 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 8 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/support/fake-llm/cassette-of.test.ts, test/support/fake-llm/cassette.test.ts, test/support/fake-llm/cassette.ts, test/support/fake-llm/contract.ts, test/support/fake-llm/events.ts (+10 more) |
| tdd history | ok | 8 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3497 of 3497 base tests pass on the unit's code with its 6 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- test/support/fake-llm/fake-cassette.test.ts kept at head for the run (task 4.1: unfrozen by Q-003)
- test/support/fake-llm/sanitise.test.ts kept at head for the run (task 2.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- test/support/fake-llm/sanitise.test.ts (task 2.1, unfrozen by Q-001 (agent))
- test/support/fake-llm/fake-cassette.test.ts (task 4.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-d7763ae2 | test-fake-llm › A cassette key is the digest of the canonical request body › Keys ignore layout and follow every value | covered | test.support.fake-llm.cassette.test.ts::C-d7763ae2 K1 the key ignores layout and follows the model (passed, red_assertion); test.support.fake-llm.cassette.test.ts::C-d7763ae2 K2 the key follows every value in canonical JSON (passed, red_assertion); test.support.fake-llm.cassette.test.ts::C-d7763ae2 ... | - | 0.92 |
| C-40178f58 | test-fake-llm › A cassette is built from transcripts, one entry each › Entries carry the key, the reported model and the delta count | covered | test.support.fake-llm.cassette-of.test.ts::C-40178f58 O1 cassetteOf builds one entry per transcript with its key shape model and reply (passed, red_assertion); test.support.fake-llm.cassette-of.test.ts::C-40178f58 O2 a duplicate request is refused with both transcript names (passed, red_assertion); ... | - | 0.90 |
| C-9d505c1f | test-fake-llm › A cassette hit answers the entry's reply in the request's own shape › Hits in every shape, in both stream modes, ahead of the rules | covered | test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F1 hits answer every shape in its own stream mode (passed, red_assertion); test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F2 a buffered hit and an error entry answer the request's shape (passed, red_assertion); test.support.fake-llm.fa... | - | 0.90 |
| C-576f5c3e | test-fake-llm › With cassetteOnly a miss is a 409 and no rule is tried › A changed request is a miss and nothing else answers | covered | test.support.fake-llm.fake-cassette.test.ts::C-576f5c3e F4 F5 a changed request is a 409 miss and the refusals keep their status (passed, red_assertion); test.support.fake-llm.fake-cassette.test.ts::C-576f5c3e F6 cassetteOnly without a cassette misses and an unkeyable body has a null key (passed, re... | - | 0.89 |
| C-d99d1d57 | test-fake-llm › Cassette options are checked when the fake starts › Bad cassette options reject the start | covered | test.support.fake-llm.fake-cassette.test.ts::C-d99d1d57 F8 bad cassette options reject the start with the failing member (passed, red_assertion) | - | 0.91 |
| C-1d5694c2 | test-fake-llm › Five documented transcripts are committed and clean › The loader returns the five files in order | covered | test.support.fake-llm.transcripts.test.ts::C-1d5694c2 L1 the loader returns the five committed transcripts in order (passed, red_assertion) | - | 0.85 |
| C-412aa765 | test-fake-llm › The loader names the member it rejects › A malformed file is rejected by member | covered | test.support.fake-llm.cassette-of.test.ts::C-412aa765 L3 a recorded transcript gives a recorded cassette entry (passed, red_assertion); test.support.fake-llm.transcripts.test.ts::C-412aa765 L2 each malformed file is refused by its member (passed, red_assertion); test.support.fake-llm.transcripts.tes... | - | 0.94 |
| C-46b88a40 | test-fake-llm › The sanitiser removes secrets, ids and id-shaped tokens › Secrets, ids and tokens go and the structure stays | covered | test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z1 secrets ids and tokens are replaced and the result is stable (passed, red_assertion); test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z2 only string values of the named keys are replaced (passed, red_assertion); test.support.fake-llm.sanitise.... | - | 0.94 |
| C-2d3e5b8d | test-fake-llm › The transcript contract replays each transcript through a target › The contract passes a cassette fake and fails by check elsewhere | covered | test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C1 a cassette-only fake passes all five transcript rows (passed, red_assertion); test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C2 an empty cassette and a foreign host fail every row (passed, red_assertion); test.support.fa... | - | 0.95 |
| C-9ae44e20 | test-fake-llm › The recorder refuses to start unsafely › A bad start prints one line and sends nothing | covered | test.support.fake-llm.record-start.test.ts::C-9ae44e20 R1 bad argv prints the usage line once and exits 64 (passed, red_assertion); test.support.fake-llm.record-start.test.ts::C-9ae44e20 R2 a missing key origin or model refuses with its line and sends nothing (passed, red_assertion); test.support.fa... | - | 0.94 |
| C-0e2f99cf | test-fake-llm › The recorder writes one sanitised transcript › A recording equals the transcript it replays | covered | test.support.fake-llm.record-run.test.ts::C-0e2f99cf R4 and R9 record each committed request and the loader reads the roundtrips (passed, red_assertion); test.support.fake-llm.record-run.test.ts::C-0e2f99cf R5 a recording sanitises the ids it sees (passed, red_assertion) | - | 0.91 |
| C-e192e002 | test-fake-llm › A refused recording writes nothing and prints no provider text › Each refusal exits 1 with an empty directory | covered | test.support.fake-llm.record-run.test.ts::C-e192e002 R6 an echoed key refuses the recording (passed, red_assertion); test.support.fake-llm.record-run.test.ts::C-e192e002 R7 a provider refusal prints its status only and writes nothing (passed, red_assertion); test.support.fake-llm.record-run.test.ts:... | - | 0.93 |
| C-ede0c325 | test-fake-llm › No gate reads a key from the environment › A text scan finds no environment read | covered | test.support.fake-llm.record-start.test.ts::C-ede0c325 N1 the fake files hold no environment read or API_KEY (passed, pre_satisfied, accepted by the delegate (claude-fable-5-1 via claude-code) through Q-004: the check was inconclusive); test.support.fake-llm.record-start.test.ts::C-ede0c325 N2 the s... | - | 0.89 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261204T2050Z-22ab.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261204T2206Z-a724.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261204T2254Z-e448.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261205T0038Z-3941.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261205T0223Z-8bdd.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/.l4/ledger/r-20261205T0409Z-4bd6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-cassettes/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/fake-llm/cassette-of.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/cassette.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/cassette.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/contract.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/events.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/fake-cassette.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/index.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/record-run.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/record-start.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/record.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/sanitise.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/server.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/transcript-contract.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/transcripts.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/transcripts.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/transcripts/anthropic_messages-hello.json` | test | relevant | named in the spec |
| `test/support/fake-llm/transcripts/ollama_chat-hello.json` | test | relevant | named in the spec |
| `test/support/fake-llm/transcripts/openai_chat-hello.json` | test | relevant | named in the spec |
| `test/support/fake-llm/transcripts/openai_chat-no-usage.json` | test | relevant | named in the spec |
| `test/support/fake-llm/transcripts/openai_responses-hello.json` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/fake-llm/cassette.ts, test/support/fake-llm/contract.ts, test/support/fake-llm/events.ts, test/support/fake-llm/index.ts, test/support/fake-llm/record.ts and 2 more

### Tests

3687 of 3687 passed, 0 failed, 0 errored, 0 skipped.
42 of 42 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-d7763ae2 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-40178f58 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9d505c1f | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-576f5c3e | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d99d1d57 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1d5694c2 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-412aa765 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-46b88a40 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2d3e5b8d | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9ae44e20 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0e2f99cf | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e192e002 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ede0c325 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-d7763ae2 | test-fake-llm › A cassette key is the digest of the canonical request body › Keys ignore layout and follow every value | pass | pass | the judge passed it and a discriminating test passes |
| C-40178f58 | test-fake-llm › A cassette is built from transcripts, one entry each › Entries carry the key, the reported model and the delta count | pass | pass | the judge passed it and a discriminating test passes |
| C-9d505c1f | test-fake-llm › A cassette hit answers the entry's reply in the request's own shape › Hits in every shape, in both stream modes, ahead of the rules | pass | pass | the judge passed it and a discriminating test passes |
| C-576f5c3e | test-fake-llm › With cassetteOnly a miss is a 409 and no rule is tried › A changed request is a miss and nothing else answers | pass | pass | the judge passed it and a discriminating test passes |
| C-d99d1d57 | test-fake-llm › Cassette options are checked when the fake starts › Bad cassette options reject the start | pass | pass | the judge passed it and a discriminating test passes |
| C-1d5694c2 | test-fake-llm › Five documented transcripts are committed and clean › The loader returns the five files in order | pass | pass | the judge passed it and a discriminating test passes |
| C-412aa765 | test-fake-llm › The loader names the member it rejects › A malformed file is rejected by member | pass | pass | the judge passed it and a discriminating test passes |
| C-46b88a40 | test-fake-llm › The sanitiser removes secrets, ids and id-shaped tokens › Secrets, ids and tokens go and the structure stays | pass | pass | the judge passed it and a discriminating test passes |
| C-2d3e5b8d | test-fake-llm › The transcript contract replays each transcript through a target › The contract passes a cassette fake and fails by check elsewhere | pass | pass | the judge passed it and a discriminating test passes |
| C-9ae44e20 | test-fake-llm › The recorder refuses to start unsafely › A bad start prints one line and sends nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-0e2f99cf | test-fake-llm › The recorder writes one sanitised transcript › A recording equals the transcript it replays | pass | pass | the judge passed it and a discriminating test passes |
| C-e192e002 | test-fake-llm › A refused recording writes nothing and prints no provider text › Each refusal exits 1 with an empty directory | pass | pass | the judge passed it and a discriminating test passes |
| C-ede0c325 | test-fake-llm › No gate reads a key from the environment › A text scan finds no environment read | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] recordMain trims RECORD_MODEL before the non-empty check (spec gap) (criterion C-9ae44e20): RECORD_MODEL is validated with model.trim() === "", so a whitespace-only value is rejected with record: no model and exit 64 although the spec only requires it to be non-empty. No scenario pins this input, so two reasonable implementations differ.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.fake-llm.cassette-of.test.ts::C-40178f58 O1 cassetteOf builds one entry per transcript with its key shape model and reply` (task 3.2): passed
- `test.support.fake-llm.cassette-of.test.ts::C-40178f58 O2 a duplicate request is refused with both transcript names` (task 3.2): passed
- `test.support.fake-llm.cassette-of.test.ts::C-412aa765 L3 a recorded transcript gives a recorded cassette entry` (task 3.2): passed
- `test.support.fake-llm.cassette.test.ts::C-d7763ae2 K1 the key ignores layout and follows the model` (task 1.1): passed
- `test.support.fake-llm.cassette.test.ts::C-d7763ae2 K2 the key follows every value in canonical JSON` (task 1.1): passed
- `test.support.fake-llm.cassette.test.ts::C-d7763ae2 K3 bodies that cannot be keyed are refused` (task 1.1): passed
- `test.support.fake-llm.cassette.test.ts::C-d7763ae2 K4 replay answers the entry by key and misses with null` (task 1.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-576f5c3e F4 F5 a changed request is a 409 miss and the refusals keep their status` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-576f5c3e F6 cassetteOnly without a cassette misses and an unkeyable body has a null key` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F1 hits answer every shape in its own stream mode` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F2 a buffered hit and an error entry answer the request's shape` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F3 a hit answers ahead of a matching rule` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-9d505c1f F7 reset keeps the cassette and the start copies the caller's entries` (task 4.1): passed
- `test.support.fake-llm.fake-cassette.test.ts::C-d99d1d57 F8 bad cassette options reject the start with the failing member` (task 4.1): passed
- `test.support.fake-llm.record-run.test.ts::C-0e2f99cf R4 and R9 record each committed request and the loader reads the roundtrips` (task 6.2): passed
- `test.support.fake-llm.record-run.test.ts::C-0e2f99cf R5 a recording sanitises the ids it sees` (task 6.2): passed
- `test.support.fake-llm.record-run.test.ts::C-e192e002 R6 an echoed key refuses the recording` (task 6.2): passed
- `test.support.fake-llm.record-run.test.ts::C-e192e002 R7 a provider refusal prints its status only and writes nothing` (task 6.2): passed
- `test.support.fake-llm.record-run.test.ts::C-e192e002 R8 unreadable answers and an unreachable origin refuse` (task 6.2): passed
- `test.support.fake-llm.record-start.test.ts::C-9ae44e20 R1 bad argv prints the usage line once and exits 64` (task 6.1): passed
- `test.support.fake-llm.record-start.test.ts::C-9ae44e20 R2 a missing key origin or model refuses with its line and sends nothing` (task 6.1): passed
- `test.support.fake-llm.record-start.test.ts::C-9ae44e20 R3 the spawned entry exits 64 with the usage line and with no key` (task 6.1): passed
- `test.support.fake-llm.record-start.test.ts::C-ede0c325 N1 the fake files hold no environment read or API_KEY` (task 6.1): passed
- `test.support.fake-llm.record-start.test.ts::C-ede0c325 N2 the scan names a process env read and an API_KEY` (task 6.1): passed
- `test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z1 secrets ids and tokens are replaced and the result is stable` (task 2.1): passed
- `test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z2 only string values of the named keys are replaced` (task 2.1): passed
- `test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z3 short or unsafe secrets and empty input are left alone` (task 2.1): passed
- `test.support.fake-llm.sanitise.test.ts::C-46b88a40 Z4 the longest secret is replaced first in both orders` (task 2.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C1 a cassette-only fake passes all five transcript rows` (task 5.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C2 an empty cassette and a foreign host fail every row` (task 5.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C3 a closed port gives unreachable rows` (task 5.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C4 a usage-dropping forwarder fails the three usage rows with order details` (task 5.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C5 a cassette whose text differs fails every row with a text detail` (task 5.1): passed
- `test.support.fake-llm.transcript-contract.test.ts::C-2d3e5b8d C6 a cassette whose usage differs fails the four usage rows and passes the no-usage row` (task 5.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-1d5694c2 L1 the loader returns the five committed transcripts in order` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-40178f58 O3 a transcript with 1001 text events caps the deltas` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-40178f58 O3 a transcript with no text event uses the request model` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-412aa765 L2 each malformed file is refused by its member` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-412aa765 L3 a missing directory is refused` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-412aa765 L3 a recorded file loads with recorded provenance` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-412aa765 L3 empty and non transcript directories load nothing` (task 3.1): passed
- `test.support.fake-llm.transcripts.test.ts::C-46b88a40 Z5 sanitise leaves the committed files unchanged` (task 3.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.journeys.m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine (task 3.1 red attempt 1)
