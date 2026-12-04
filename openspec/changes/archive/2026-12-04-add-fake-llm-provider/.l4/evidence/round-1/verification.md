# Verification: openspec:add-fake-llm-provider: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `8edda6e4da8120882d8b029b0d7659819a0b4a7e`
- Head: `180d0369c718a6218fbee6555b851805a6529d22`
- Implementer profiles: deepseek-free, hy4, claude-sonnet
- Judge: nemotron-judge, 2 call(s), judged in 2 parts, prompt sha256 `8a5c11122c57d21bfd014c8fb0bb0fccb57c12b70039d4a58406f3aa2bf9e872`
  - part 1: 10 file(s), 108654 characters, profile nemotron-judge, reply repaired
  - part 2: 7 file(s), 109763 characters, profile nemotron-judge, reply valid
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@8edda6e4da contained |
| 1 | integrity | ok | 329.3 | 11 sub-checks; scope: 23 changed file(s) |
| 2 | build | ok | 38.7 |  |
| 3 | tests | ok | 557.1 |  |
| 4 | traceability | ok | 0.2 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: test/support/fake-llm/contract.ts, test/support/fake-llm/index.ts, test/support/fake-llm/server.ts, test/support/fake-llm/shapes.ts |
| 8 | s1 judge | ok | 0.6 | 11/13 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 327.3 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261204T1819Z-878d/035-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261204T1819Z-878d/036-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261204T1819Z-878d/037-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261204T1819Z-878d/038-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261204T1819Z-878d/039-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261204T1819Z-878d/040-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261204T1819Z-878d/041-e2e.log |

## Files by part

- part 1: test/support/fake-llm/anthropic.test.ts (10509 characters)
- part 1: test/support/fake-llm/chat.test.ts (10866 characters)
- part 1: test/support/fake-llm/contract.test.ts (8113 characters)
- part 1: test/support/fake-llm/contract.ts (13135 characters)
- part 1: test/support/fake-llm/egress.test.ts (10471 characters)
- part 1: test/support/fake-llm/errors.test.ts (9830 characters)
- part 1: test/support/fake-llm/index.ts (1766 characters)
- part 1: test/support/fake-llm/knobs.test.ts (17240 characters)
- part 1: test/support/fake-llm/lifecycle.test.ts (19096 characters)
- part 1: test/support/fake-llm/ollama.test.ts (7628 characters)
- part 2: test/support/fake-llm/records.test.ts (16399 characters)
- part 2: test/support/fake-llm/responses.test.ts (15523 characters)
- part 2: test/support/fake-llm/rules.test.ts (11044 characters)
- part 2: test/support/fake-llm/server.ts (21752 characters)
- part 2: test/support/fake-llm/shapes.ts (16772 characters)
- part 2: openspec/changes/add-fake-llm-provider/tasks.md (10096 characters)
- part 2: test/support/fake-llm/transport.test.ts (18177 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 11 task(s): red and green compared |
| test path freeze | ok | 11 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: test/support/fake-llm/anthropic.test.ts, test/support/fake-llm/chat.test.ts, test/support/fake-llm/contract.test.ts, test/support/fake-llm/contract.ts, test/support/fake-llm/egress.test.ts (+11 more) |
| tdd history | ok | 11 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3416 of 3416 base tests pass on the unit's code with its 12 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-97461760 | test-fake-llm › The fake refuses a request before it answers, in a fixed order › Refusals come in the fixed order and each has its own body | covered | test.support.fake-llm.transport.test.ts::C-97461760 T1 to T4 host, path and method refusals come in the order (passed, red_assertion); test.support.fake-llm.transport.test.ts::C-97461760 T11 and T13 size, body and precedence refusals (passed, red_assertion); test.support.fake-llm.transport.test.ts::... | - | 0.94 |
| C-055aab85 | test-fake-llm › Every request past the method check is recorded and no secret is › Records hold the facts, the flattened prompts and none of the secrets | covered | test.support.fake-llm.records.test.ts::C-055aab85 Q1 the four adapter-shaped bodies are recorded (passed, red_assertion); test.support.fake-llm.records.test.ts::C-055aab85 Q2 content arrays, left-out roles and schemas flatten (passed, red_assertion); test.support.fake-llm.records.test.ts::C-055aab85... | - | - |
| C-c63f2eff | test-fake-llm › Rules answer by prompt, and the fallback answers the rest › Rule order, lists, retirement and added rules | covered | test.support.fake-llm.rules.test.ts::C-c63f2eff S1 the first matching rule answers and ruleId names it (passed, red_assertion); test.support.fake-llm.rules.test.ts::C-c63f2eff S2 a reply list answers one two two (passed, red_assertion); test.support.fake-llm.rules.test.ts::C-c63f2eff S3 times one re... | - | 0.90 |
| C-14b12c08 | test-fake-llm › A reply resolves its text, usage, model and stop reason › Structured replies, default and explicit usage, model and stop | covered | test.support.fake-llm.anthropic.test.ts::C-14b12c08 S6 Anthropic default usage is input 2 and output 3 (passed, red_assertion); test.support.fake-llm.anthropic.test.ts::C-14b12c08 S7 Anthropic explicit usage and model snap-2 (passed, red_assertion); test.support.fake-llm.anthropic.test.ts::C-14b12c0... | - | - |
| C-5ed9994b | test-fake-llm › The fake's Anthropic Messages answers follow the provider's documented events › Buffered and streaming Anthropic answers | covered | test.support.fake-llm.anthropic.test.ts::C-5ed9994b A1 buffered Anthropic answer is one message (passed, red_assertion); test.support.fake-llm.anthropic.test.ts::C-5ed9994b A2 streaming Anthropic answer is nine events (passed, red_assertion); test.support.fake-llm.anthropic.test.ts::C-5ed9994b A3 em... | - | 0.68 |
| C-ae11ba64 | test-fake-llm › The fake's Chat Completions answers follow the provider's documented chunks › Chat answers with and without the usage chunk | covered | test.support.fake-llm.chat.test.ts::C-ae11ba64 C1 buffered Chat answer is one completion (passed, red_assertion); test.support.fake-llm.chat.test.ts::C-ae11ba64 C2 streaming Chat with usage is seven records (passed, red_assertion); test.support.fake-llm.chat.test.ts::C-ae11ba64 C3 streaming Chat wit... | - | 0.92 |
| C-e811f759 | test-fake-llm › The fake's Responses answers follow the provider's documented events › Responses answers and their terminal event | covered | test.support.fake-llm.responses.test.ts::C-e811f759 R1 buffered Responses answer is one response (passed, red_assertion); test.support.fake-llm.responses.test.ts::C-e811f759 R2 streaming Responses answer is eleven events (passed, red_assertion); test.support.fake-llm.responses.test.ts::C-e811f759 R3... | - | 0.92 |
| C-32e01dd4 | test-fake-llm › The fake's Ollama answers are newline-delimited JSON, streaming unless told otherwise › Ollama streams by default | covered | test.support.fake-llm.ollama.test.ts::C-32e01dd4 O1 O2 Ollama streams four NDJSON lines without stream and with stream true (passed, red_assertion); test.support.fake-llm.ollama.test.ts::C-32e01dd4 O3 Ollama stream false answers one JSON object with the whole text (passed, red_assertion) | - | 0.93 |
| C-05f9b55f | test-fake-llm › Stream knobs pace, split and cut a stream › Chunks, cadence, header delay and a dropped connection | covered | test.support.fake-llm.knobs.test.ts::C-05f9b55f K1 chunks split text and set event counts on four shapes (passed, red_assertion); test.support.fake-llm.knobs.test.ts::C-05f9b55f K2 cadence paces the stream events (passed, red_assertion); test.support.fake-llm.knobs.test.ts::C-05f9b55f K3 headerDelay... | - | 0.92 |
| C-1c7aee84 | test-fake-llm › A status in a reply answers a provider-shaped error › Errors in each shape | covered | test.support.fake-llm.errors.test.ts::C-1c7aee84 E1 E4 status replies are JSON errors in four shapes (passed, red_assertion); test.support.fake-llm.errors.test.ts::C-1c7aee84 E5 Anthropic error type follows the status (passed, red_assertion); test.support.fake-llm.errors.test.ts::C-1c7aee84 E5 OpenA... | - | 0.89 |
| C-c905d1cc | test-fake-llm › Defaults, reset, close and argument checks are one lifecycle › Reset, close and bad arguments | covered | test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L1 reset restores start rules counters seq and defaults (passed, red_assertion); test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L2 close resolves twice frees the port and ends a delayed request (passed, red_assertion); test.support.fake-llm.li... | - | 0.94 |
| C-71bc01e5 | test-fake-llm › The contract suite judges any target by rows and never throws › The suite passes on the fake and fails on broken targets | covered | test.support.fake-llm.contract.test.ts::C-71bc01e5 M1 the fake passes all twelve contract rows in order (passed, red_assertion); test.support.fake-llm.contract.test.ts::C-71bc01e5 M2 a closed port produces unreachable rows (passed, red_assertion); test.support.fake-llm.contract.test.ts::C-71bc01e5 M... | - | 0.95 |
| C-09d4ee3a | test-fake-llm › The fake is reachable through the fake egress with one injected credential › Three credentialed services reach the fake through the fake egress | covered | test.support.fake-llm.egress.test.ts::C-09d4ee3a X1 to X4 three credentialed services reach the fake through the egress (passed, red_assertion) | - | 0.89 |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T0635Z-2a7f.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T0913Z-10e0.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T1114Z-b84a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T1336Z-ac12.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T1557Z-713b.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/.l4/ledger/r-20261204T1819Z-878d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-fake-llm-provider/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/support/fake-llm/anthropic.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/chat.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/contract.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/contract.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/egress.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/errors.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/index.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/knobs.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/lifecycle.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/ollama.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/records.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/responses.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/rules.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/server.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/shapes.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/transport.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: test/support/fake-llm/contract.ts, test/support/fake-llm/index.ts, test/support/fake-llm/server.ts, test/support/fake-llm/shapes.ts

### Tests

3644 of 3645 passed, 1 failed, 0 errored, 0 skipped.
70 of 70 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-97461760 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-055aab85 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-c63f2eff | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-14b12c08 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5ed9994b | ok | 0.680 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ae11ba64 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e811f759 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-32e01dd4 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05f9b55f | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1c7aee84 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c905d1cc | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-71bc01e5 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-09d4ee3a | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-97461760 | test-fake-llm › The fake refuses a request before it answers, in a fixed order › Refusals come in the fixed order and each has its own body | pass | pass | the judge passed it and a discriminating test passes |
| C-055aab85 | test-fake-llm › Every request past the method check is recorded and no secret is › Records hold the facts, the flattened prompts and none of the secrets | pass | pass | the judge passed it and a discriminating test passes |
| C-c63f2eff | test-fake-llm › Rules answer by prompt, and the fallback answers the rest › Rule order, lists, retirement and added rules | pass | pass | the judge passed it and a discriminating test passes |
| C-14b12c08 | test-fake-llm › A reply resolves its text, usage, model and stop reason › Structured replies, default and explicit usage, model and stop | pass | pass | the judge passed it and a discriminating test passes |
| C-5ed9994b | test-fake-llm › The fake's Anthropic Messages answers follow the provider's documented events › Buffered and streaming Anthropic answers | pass | pass | the judge passed it and a discriminating test passes |
| C-ae11ba64 | test-fake-llm › The fake's Chat Completions answers follow the provider's documented chunks › Chat answers with and without the usage chunk | pass | pass | the judge passed it and a discriminating test passes |
| C-e811f759 | test-fake-llm › The fake's Responses answers follow the provider's documented events › Responses answers and their terminal event | pass | pass | the judge passed it and a discriminating test passes |
| C-32e01dd4 | test-fake-llm › The fake's Ollama answers are newline-delimited JSON, streaming unless told otherwise › Ollama streams by default | pass | pass | the judge passed it and a discriminating test passes |
| C-05f9b55f | test-fake-llm › Stream knobs pace, split and cut a stream › Chunks, cadence, header delay and a dropped connection | pass | pass | the judge passed it and a discriminating test passes |
| C-1c7aee84 | test-fake-llm › A status in a reply answers a provider-shaped error › Errors in each shape | pass | pass | the judge passed it and a discriminating test passes |
| C-c905d1cc | test-fake-llm › Defaults, reset, close and argument checks are one lifecycle › Reset, close and bad arguments | pass | pass | the judge passed it and a discriminating test passes |
| C-71bc01e5 | test-fake-llm › The contract suite judges any target by rows and never throws › The suite passes on the fake and fails on broken targets | pass | pass | the judge passed it and a discriminating test passes |
| C-09d4ee3a | test-fake-llm › The fake is reachable through the fake egress with one injected credential › Three credentialed services reach the fake through the fake egress | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.support.fake-llm.anthropic.test.ts::C-14b12c08 S6 Anthropic default usage is input 2 and output 3` (task 2.1): passed
- `test.support.fake-llm.anthropic.test.ts::C-14b12c08 S7 Anthropic explicit usage and model snap-2` (task 2.1): passed
- `test.support.fake-llm.anthropic.test.ts::C-14b12c08 S8 Anthropic stop defaults and is overridden` (task 2.1): passed
- `test.support.fake-llm.anthropic.test.ts::C-5ed9994b A1 buffered Anthropic answer is one message` (task 2.1): passed
- `test.support.fake-llm.anthropic.test.ts::C-5ed9994b A2 streaming Anthropic answer is nine events` (task 2.1): passed
- `test.support.fake-llm.anthropic.test.ts::C-5ed9994b A3 empty-text Anthropic streams seven events` (task 2.1): passed
- `test.support.fake-llm.chat.test.ts::C-14b12c08 S6 Chat default usage is prompt 2 and completion 3` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-14b12c08 S7 Chat explicit usage and model snap-2` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-14b12c08 S8 Chat stop defaults and is overridden` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-ae11ba64 C1 buffered Chat answer is one completion` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-ae11ba64 C2 streaming Chat with usage is seven records` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-ae11ba64 C3 streaming Chat without usage is six records and no usage text` (task 3.1): passed
- `test.support.fake-llm.chat.test.ts::C-ae11ba64 C4 Chat finish_reason carries the reply stop` (task 3.1): passed
- `test.support.fake-llm.contract.test.ts::C-71bc01e5 M1 the fake passes all twelve contract rows in order` (task 7.2): passed
- `test.support.fake-llm.contract.test.ts::C-71bc01e5 M2 a closed port produces unreachable rows` (task 7.2): passed
- `test.support.fake-llm.contract.test.ts::C-71bc01e5 M3 an empty answer server fails all rows with details` (task 7.2): passed
- `test.support.fake-llm.contract.test.ts::C-71bc01e5 M4 the usage dropping forwarder fails only the three streaming rows` (task 7.2): passed
- `test.support.fake-llm.egress.test.ts::C-09d4ee3a X1 to X4 three credentialed services reach the fake through the egress` (task 4.1): passed
- `test.support.fake-llm.errors.test.ts::C-1c7aee84 E1 E4 status replies are JSON errors in four shapes` (task 6.2): passed
- `test.support.fake-llm.errors.test.ts::C-1c7aee84 E5 Anthropic error type follows the status` (task 6.2): passed
- `test.support.fake-llm.errors.test.ts::C-1c7aee84 E5 OpenAI error type follows the status` (task 6.2): passed
- `test.support.fake-llm.errors.test.ts::C-1c7aee84 E6 a buffered delayed error keeps its body after the delay` (task 6.2): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K1 chunks split text and set event counts on four shapes` (task 6.1): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K2 cadence paces the stream events` (task 6.1): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K3 headerDelayMs delays the status line` (task 6.1): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K4 K5 dropAfterEvents cuts at k and leaves whole answers at or past the end` (task 6.1): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K6 setDefaults cadence paces and a reply cadence overrides it` (task 6.1): passed
- `test.support.fake-llm.knobs.test.ts::C-05f9b55f K7 two setDefaults calls merge` (task 6.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L1 reset restores start rules counters seq and defaults` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L2 close resolves twice frees the port and ends a delayed request` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L3 failed addRule and setDefaults leave the S1 answers unchanged` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L4 bad reply members throw RangeError naming the member` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L4 bad rule members throw RangeError naming the member` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L4 bad setDefaults values throw and leave the next answer unchanged` (task 7.1): passed
- `test.support.fake-llm.lifecycle.test.ts::C-c905d1cc L4 startFakeLlm rejects bad options and accepts boundaries` (task 7.1): passed
- `test.support.fake-llm.ollama.test.ts::C-14b12c08 S6 Ollama default usage is prompt 2 and eval 3` (task 3.3): passed
- `test.support.fake-llm.ollama.test.ts::C-14b12c08 S7 Ollama explicit usage and model snap-2` (task 3.3): passed
- `test.support.fake-llm.ollama.test.ts::C-14b12c08 S8 Ollama done_reason defaults and follows stop` (task 3.3): passed
- `test.support.fake-llm.ollama.test.ts::C-32e01dd4 O1 O2 Ollama streams four NDJSON lines without stream and with stream true` (task 3.3): passed
- `test.support.fake-llm.ollama.test.ts::C-32e01dd4 O3 Ollama stream false answers one JSON object with the whole text` (task 3.3): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q1 the four adapter-shaped bodies are recorded` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q2 content arrays, left-out roles and schemas flatten` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q3 calls can be filtered by shape and call header` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q4 a mutated copy does not reach the next calls()` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q5 and Q6 no credential, placeholder or forged value is recorded` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 Q7 the record keeps the path without query and the lower-cased host` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 T1 a foreign host records nothing` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 T10 a non-strict body is still recorded` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 T11 a body over the cap records the empty-body digest` (task 4.1): passed
- `test.support.fake-llm.records.test.ts::C-055aab85 T12 a no-rule answer is recorded with ruleId null` (task 4.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.stack.durable.test.ts::C-7732f592 three resets under the live engine then the close (task 4.1 red attempt 1)
- src.durable.steps.test.ts::C-706487fb steps are observed retried only on request and need a workflow (task 7.1 red attempt 2)
