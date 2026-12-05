# Verification: openspec:add-gateway-streaming: PASS (round 1)

traceability: 17/17 criteria covered by a discriminating test

- Base: `9dbecc579dce140459b4491d834fdab04b959891`
- Head: `3a1970d3f1066d1b43157d44e2744953ae42d56e`
- Implementer profiles: claude-sonnet, deepseek-free, hy4
- Judge: nemotron-judge, 2 call(s), judged in 2 parts, prompt sha256 `50e565d5d4c65fa65626e38e17dad360bae17f0efaa2bcc74d40cbf577acb6b1`
  - part 1: 15 file(s), 108871 characters, profile nemotron-judge, reply repaired
  - part 2: 2 file(s), 11991 characters, profile nemotron-judge, reply repaired
- Judge replies of nemotron-judge (this unit, all rounds): valid 0, repaired 2, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge nvidia (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@9dbecc579d contained |
| 1 | integrity | ok | 321.7 | 11 sub-checks (+2 unfrozen by human answers); scope: 26 changed file(s) |
| 2 | build | ok | 37.7 |  |
| 3 | tests | ok | 537.1 |  |
| 4 | traceability | ok | 0.3 | 17/17 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/config/egress.ts, src/gateway/client.ts, src/gateway/index.ts, src/gateway/types.ts, test/support/invoke-runs/harness.ts |
| 8 | s1 judge | ok | 0.7 | 17/17 criteria judged by jev |
| 9 | judge | ok | 436.4 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261205T2234Z-b8cd/014-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261205T2234Z-b8cd/015-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261205T2234Z-b8cd/016-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261205T2234Z-b8cd/017-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261205T2234Z-b8cd/018-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261205T2234Z-b8cd/019-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261205T2234Z-b8cd/020-e2e.log |

## Files by part

- part 1: src/runtimes/invoke/adapter-invoke.db.test.ts (2148 characters)
- part 1: src/gateway/call-id.test.ts (6579 characters)
- part 1: src/gateway/client.ts (13312 characters)
- part 1: src/tools/mcp/discover.db.test.ts (2020 characters)
- part 1: src/config/egress.ts (2819 characters)
- part 1: src/config/egress-stream.test.ts (6428 characters)
- part 1: test/support/invoke-runs/harness.ts (676 characters)
- part 1: src/gateway/index.ts (635 characters)
- part 1: src/runtimes/invoke/invoke.db.test.ts (2001 characters)
- part 1: src/gateway/limits-beside.test.ts (6310 characters)
- part 1: src/api/mcp-discover-route.db.test.ts (597 characters)
- part 1: src/gateway/stream-bounds.test.ts (18006 characters)
- part 1: src/gateway/stream-logs.test.ts (10882 characters)
- part 1: src/gateway/stream-send.test.ts (23709 characters)
- part 1: src/gateway/stream-timers.test.ts (12749 characters)
- part 2: openspec/changes/add-gateway-streaming/tasks.md (10978 characters)
- part 2: src/gateway/types.ts (1013 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 4 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/mcp-discover-route.db.test.ts, src/config/egress-stream.test.ts, src/config/egress.ts, src/gateway/call-id.test.ts, src/gateway/client.ts (+11 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3579 of 3579 base tests pass on the unit's code with its 9 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/gateway/stream-logs.test.ts kept at head for the run (task 7.1: unfrozen by Q-003)
- src/gateway/stream-timers.test.ts kept at head for the run (task 5.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/gateway/stream-timers.test.ts (task 5.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- src/gateway/stream-logs.test.ts (task 7.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-58c9e6d3 | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › A complete egress configuration loads and an absent one leaves no key | covered | src.config.egress.test.ts::C-58c9e6d3 loadConfig leaves no own egress key when no URSITOARE egress variable has a value and loadEgressConfig is undefined with no read (passed, pass_to_pass); src.config.egress.test.ts::C-58c9e6d3 loadConfig reads the broker token once and the vault token when every e... | - | 0.83 |
| C-9a6e394a | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › An incomplete or malformed egress configuration is refused | covered | src.config.egress.test.ts::C-9a6e394a loadConfig refuses an incomplete egress configuration naming the missing variable (passed, pass_to_pass); src.config.egress.test.ts::C-9a6e394a loadConfig refuses egress token files holding a line break a NUL a space a non-ascii or an overlong token (passed, pas... | - | 0.91 |
| C-351b5bcd | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › The stream cap variable is read as a bounded integer and absent when unset | covered | src.config.egress-stream.test.ts::C-351b5bcd the stream cap variable is read as a bounded integer and absent when unset (passed, red_assertion) | - | 0.90 |
| C-ed970a29 | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › A stream cap outside the range is refused and the variable alone switches nothing on | covered | src.config.egress-stream.test.ts::C-ed970a29 a stream cap outside the range is refused and the variable alone switches nothing on (passed, red_assertion) | - | 0.80 |
| C-187a76ab | gateway › Digests, tenant ids, call headers and permit matches are fixed › Vectors, call header and permit matching | covered | src.gateway.helpers.test.ts::C-187a76ab bodyDigest hashes null and empty as the empty digest and a body as its sha256 (passed, pass_to_pass); src.gateway.helpers.test.ts::C-187a76ab callHeader joins run node and attempt (passed, pass_to_pass); src.gateway.helpers.test.ts::C-187a76ab mintkeyTenantId ... | - | 0.78 |
| C-e61d9e78 | gateway › Digests, tenant ids, call headers and permit matches are fixed › A call id is the call header and an invalid one is refused before the network | covered | src.gateway.call-id.test.ts::C-e61d9e78 an invalid call id is refused by requestToken and send before the network (passed, red_assertion); src.gateway.call-id.test.ts::C-e61d9e78 callHeader yields a string call id and the run node attempt otherwise (passed, red_assertion); src.gateway.call-id.test.t... | - | 0.93 |
| C-92bd4c96 | gateway › Size and time are bounded › Size and time are bounded and a failed send is final | covered | src.gateway.send-limits.test.ts::C-92bd4c96 a chunked response respects the same size limit (passed, pass_to_pass); src.gateway.send-limits.test.ts::C-92bd4c96 a network failure is unavailable and spends the token (passed, pass_to_pass); src.gateway.send-limits.test.ts::C-92bd4c96 a response at the ... | - | 0.93 |
| C-79fef437 | gateway › Size and time are bounded › The stream limits sit beside the buffered ones and the stream cap leaves send alone | covered | src.gateway.limits-beside.test.ts::C-79fef437 the stream limits sit beside the buffered ones and the stream cap leaves send alone (passed, red_assertion) | - | 0.90 |
| C-c2983c16 | gateway › sendStream refuses what send refuses before the network › sendStream refuses what send refuses, in the same order, and refuses bad limits | covered | src.gateway.stream-send.test.ts::C-c2983c16 sendStream refuses a spent or expired token as send does (passed, red_assertion); src.gateway.stream-send.test.ts::C-c2983c16 sendStream refuses bad limits before spending the token (passed, red_assertion); src.gateway.stream-send.test.ts::C-c2983c16 sendS... | - | 0.85 |
| C-91e6d93c | gateway › sendStream forwards the permitted request and returns the status line with a body stream › sendStream forwards the permitted request and returns any status as it is | covered | src.gateway.stream-send.test.ts::C-91e6d93c sendStream forwards the permitted request and spends the token (passed, red_assertion); src.gateway.stream-send.test.ts::C-91e6d93c sendStream returns any status with its headers and body (passed, red_assertion) | - | 0.84 |
| C-3db74269 | gateway › sendStream forwards the permitted request and returns the status line with a body stream › A first chunk is readable before the upstream writes the next | covered | src.gateway.stream-send.test.ts::C-3db74269 a first chunk is readable before the upstream writes the next (passed, red_assertion) | - | 0.90 |
| C-13a77ae9 | gateway › A stream is bounded by four limits of the engine › The status line is awaited for the header limit and not longer | covered | src.gateway.stream-timers.test.ts::C-13a77ae9 a deaf fetch is rejected at 45000 ms with the token spent and a late answer cancelled (passed, red_assertion); src.gateway.stream-timers.test.ts::C-13a77ae9 a status line before the header limit resolves and one at 1000 ms aborts a short limit (passed, r... | - | 0.92 |
| C-07d28d81 | gateway › A stream is bounded by four limits of the engine › A body silent for the idle limit errors and a chunk resets the gap | covered | src.gateway.stream-timers.test.ts::C-07d28d81 a body silent from the status line errors at 30000 ms (passed, red_assertion); src.gateway.stream-timers.test.ts::C-07d28d81 a chunk resets the idle gap and the next silence of 30000 ms errors (passed, red_assertion) | - | 0.81 |
| C-b571ab32 | gateway › A stream is bounded by four limits of the engine › The stream budget ends a body that never goes idle | covered | src.gateway.stream-timers.test.ts::C-b571ab32 a body that ended leaves no budget timer and a short budget errors at 5000 ms (passed, red_assertion); src.gateway.stream-timers.test.ts::C-b571ab32 a chunk every 20000 ms is intact until the budget ends at 150000 ms (passed, red_assertion) | - | 0.80 |
| C-c5f637f4 | gateway › A stream is bounded by four limits of the engine › The byte cap is exact and the effective cap follows the option, the config, then the default | covered | src.gateway.stream-bounds.test.ts::C-c5f637f4 the byte cap is exact and the effective cap follows the option the config then the default (passed, red_assertion) | - | 0.92 |
| C-a2aa6376 | gateway › cancel and the caller's signal end a stream and leave nothing behind › Cancel, the caller's signal and a read error end the stream and leave nothing behind | covered | src.gateway.stream-bounds.test.ts::C-a2aa6376 cancel and the caller signal end a stream and leave nothing behind (passed, red_assertion) | - | 0.83 |
| C-ada5ea25 | gateway › sendStream logs one line per answer and one per failure, without a secret › The stream logs one info line at the status line and one warn per failure, with no secret | covered | src.gateway.stream-logs.test.ts::C-ada5ea25 the stream logs one info line at the status line and one warn per failure, with no secret (passed, red_assertion) | - | 0.93 |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1331Z-341b.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1418Z-6206.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1420Z-e5c7.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1650Z-a841.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1831Z-8b14.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T1911Z-1ccf.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T2017Z-5192.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/.l4/ledger/r-20261205T2234Z-b8cd.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-gateway-streaming/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/mcp-discover-route.db.test.ts` |  | relevant | named in the spec |
| `src/config/egress-stream.test.ts` |  | relevant | new test file |
| `src/config/egress.ts` | config | relevant | named in the spec |
| `src/gateway/call-id.test.ts` |  | relevant | new test file |
| `src/gateway/client.ts` | gateway | relevant | named in the spec |
| `src/gateway/index.ts` | gateway | relevant | named in the spec |
| `src/gateway/limits-beside.test.ts` |  | relevant | new test file |
| `src/gateway/stream-bounds.test.ts` |  | relevant | new test file |
| `src/gateway/stream-logs.test.ts` |  | relevant | new test file |
| `src/gateway/stream-send.test.ts` |  | relevant | new test file |
| `src/gateway/stream-timers.test.ts` |  | relevant | new test file |
| `src/gateway/types.ts` | gateway | relevant | named in the spec |
| `src/runtimes/invoke/adapter-invoke.db.test.ts` |  | relevant | named in the spec |
| `src/runtimes/invoke/invoke.db.test.ts` |  | relevant | named in the spec |
| `src/tools/mcp/discover.db.test.ts` |  | relevant | named in the spec |
| `test/support/invoke-runs/harness.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/config/egress.ts, src/gateway/client.ts, src/gateway/index.ts, src/gateway/types.ts, test/support/invoke-runs/harness.ts

### Tests

3752 of 3753 passed, 1 failed, 0 errored, 0 skipped.
22 of 22 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-58c9e6d3 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9a6e394a | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-351b5bcd | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ed970a29 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-187a76ab | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e61d9e78 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-92bd4c96 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-79fef437 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c2983c16 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-91e6d93c | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3db74269 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-13a77ae9 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-07d28d81 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b571ab32 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c5f637f4 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a2aa6376 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ada5ea25 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-58c9e6d3 | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › A complete egress configuration loads and an absent one leaves no key | pass | pass | the judge passed it and a discriminating test passes |
| C-9a6e394a | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › An incomplete or malformed egress configuration is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-351b5bcd | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › The stream cap variable is read as a bounded integer and absent when unset | pass | pass | the judge passed it and a discriminating test passes |
| C-ed970a29 | engine-config › The egress configuration is optional and read from URSITOARE_EGRESS_ variables › A stream cap outside the range is refused and the variable alone switches nothing on | pass | pass | the judge passed it and a discriminating test passes |
| C-187a76ab | gateway › Digests, tenant ids, call headers and permit matches are fixed › Vectors, call header and permit matching | pass | pass | the judge passed it and a discriminating test passes |
| C-e61d9e78 | gateway › Digests, tenant ids, call headers and permit matches are fixed › A call id is the call header and an invalid one is refused before the network | pass | pass | the judge passed it and a discriminating test passes |
| C-92bd4c96 | gateway › Size and time are bounded › Size and time are bounded and a failed send is final | pass | pass | the judge passed it and a discriminating test passes |
| C-79fef437 | gateway › Size and time are bounded › The stream limits sit beside the buffered ones and the stream cap leaves send alone | pass | pass | the judge passed it and a discriminating test passes |
| C-c2983c16 | gateway › sendStream refuses what send refuses before the network › sendStream refuses what send refuses, in the same order, and refuses bad limits | pass | pass | the judge passed it and a discriminating test passes |
| C-91e6d93c | gateway › sendStream forwards the permitted request and returns the status line with a body stream › sendStream forwards the permitted request and returns any status as it is | pass | pass | the judge passed it and a discriminating test passes |
| C-3db74269 | gateway › sendStream forwards the permitted request and returns the status line with a body stream › A first chunk is readable before the upstream writes the next | pass | pass | the judge passed it and a discriminating test passes |
| C-13a77ae9 | gateway › A stream is bounded by four limits of the engine › The status line is awaited for the header limit and not longer | pass | pass | the judge passed it and a discriminating test passes |
| C-07d28d81 | gateway › A stream is bounded by four limits of the engine › A body silent for the idle limit errors and a chunk resets the gap | pass | pass | the judge passed it and a discriminating test passes |
| C-b571ab32 | gateway › A stream is bounded by four limits of the engine › The stream budget ends a body that never goes idle | pass | pass | the judge passed it and a discriminating test passes |
| C-c5f637f4 | gateway › A stream is bounded by four limits of the engine › The byte cap is exact and the effective cap follows the option, the config, then the default | pass | pass | the judge passed it and a discriminating test passes |
| C-a2aa6376 | gateway › cancel and the caller's signal end a stream and leave nothing behind › Cancel, the caller's signal and a read error end the stream and leave nothing behind | pass | pass | the judge passed it and a discriminating test passes |
| C-ada5ea25 | gateway › sendStream logs one line per answer and one per failure, without a secret › The stream logs one info line at the status line and one warn per failure, with no secret | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] options.limits member explicitly undefined is not pinned by any scenario (spec gap) (criterion C-c2983c16): src/gateway/client.ts skips a limits member whose value is undefined (`if (value !== undefined && ...)`), so `{limits: {maxBytes: undefined}}` is not refused. A strict reading of 'a present member that is not a whole number from 1 to ...' would refuse it. No scenario (L1-L7) passes an undefined member, so two reasonable implementations differ here.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.config.egress-stream.test.ts::C-351b5bcd the stream cap variable is read as a bounded integer and absent when unset` (task 3.1): passed
- `src.config.egress-stream.test.ts::C-ed970a29 a stream cap outside the range is refused and the variable alone switches nothing on` (task 3.1): passed
- `src.gateway.call-id.test.ts::C-e61d9e78 an invalid call id is refused by requestToken and send before the network` (task 2.1): passed
- `src.gateway.call-id.test.ts::C-e61d9e78 callHeader yields a string call id and the run node attempt otherwise` (task 2.1): passed
- `src.gateway.call-id.test.ts::C-e61d9e78 one to 512 allowed characters are accepted and forwarded as the call id` (task 2.1): passed
- `src.gateway.call-id.test.ts::C-e61d9e78 the call id is the upstream header and the broker body holds none` (task 2.1): passed
- `src.gateway.limits-beside.test.ts::C-79fef437 the stream limits sit beside the buffered ones and the stream cap leaves send alone` (task 1.1): passed
- `src.gateway.stream-bounds.test.ts::C-a2aa6376 cancel and the caller signal end a stream and leave nothing behind` (task 6.1): passed
- `src.gateway.stream-bounds.test.ts::C-c5f637f4 the byte cap is exact and the effective cap follows the option the config then the default` (task 6.1): passed
- `src.gateway.stream-logs.test.ts::C-ada5ea25 the stream logs one info line at the status line and one warn per failure, with no secret` (task 7.1): passed
- `src.gateway.stream-send.test.ts::C-3db74269 a first chunk is readable before the upstream writes the next` (task 4.1): passed
- `src.gateway.stream-send.test.ts::C-91e6d93c sendStream forwards the permitted request and spends the token` (task 4.1): passed
- `src.gateway.stream-send.test.ts::C-91e6d93c sendStream returns any status with its headers and body` (task 4.1): passed
- `src.gateway.stream-send.test.ts::C-c2983c16 sendStream refuses a spent or expired token as send does` (task 4.1): passed
- `src.gateway.stream-send.test.ts::C-c2983c16 sendStream refuses bad limits before spending the token` (task 4.1): passed
- `src.gateway.stream-send.test.ts::C-c2983c16 sendStream refuses what send refuses in the same order before the network` (task 4.1): passed
- `src.gateway.stream-timers.test.ts::C-07d28d81 a body silent from the status line errors at 30000 ms` (task 5.1): passed
- `src.gateway.stream-timers.test.ts::C-07d28d81 a chunk resets the idle gap and the next silence of 30000 ms errors` (task 5.1): passed
- `src.gateway.stream-timers.test.ts::C-13a77ae9 a deaf fetch is rejected at 45000 ms with the token spent and a late answer cancelled` (task 5.1): passed
- `src.gateway.stream-timers.test.ts::C-13a77ae9 a status line before the header limit resolves and one at 1000 ms aborts a short limit` (task 5.1): passed
- `src.gateway.stream-timers.test.ts::C-b571ab32 a body that ended leaves no budget timer and a short budget errors at 5000 ms` (task 5.1): passed
- `src.gateway.stream-timers.test.ts::C-b571ab32 a chunk every 20000 ms is intact until the budget ends at 150000 ms` (task 5.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.e2e-stack.stack.db.test.ts::C-f55456d0 reset restores the seeded tenant, drops probe state and clears faults (task 4.1 red attempt 1)
- test.support.e2e-stack.main.test.ts::C-4e750e4e a bad E2E_PORT and a busy engine port exit 1 with the failure line (task 5.1 red attempt 1)
- test.journeys.m3-authoring.test.ts::C-830797f7 alice, bob and mallory read graphs from the engine (task 5.1 green attempt 1)
- test.support.e2e-stack.stack.db.test.ts::C-f55456d0 reset restores the seeded tenant, drops probe state and clears faults (task 6.1 green attempt 1)
