# Test plan: add-exit11-ladder

Every test file opens with an `assert.equal(typeof <function under test>, "function")` line per function it calls, wraps each call to code this unit adds in `attempt` (sync) or `settle` (async) so that a stub's throw becomes a value, closes servers, fakes and temp directories in `finally`, and has no `.`, `[` or `::` in its test names; a test is named with the C-id of its scenario, then the scenario name. Run with `pnpm run test <path>`. Every value was run against a reference version of this unit in a scratch copy of main@65a542e3 with the wave-1 reference code of U62 and U63a and the stack wiring of U62b (`design.md` § Verification).

## Constants (local to each test file; no `test/support/` file is new beyond Interfaces given)

- `expect` = `{ deltas: 6, cadenceMs: 250 }` (a span of at least 625 ms). `call(n, rung, over?, deltaAt?, stops?)` builds a `StreamCall` with `callId` `exit11:<rung>:<n>`, `status` 200, `headers` `{ "x-fake-llm-auth": "x-api-key", "x-fake-llm-call": <callId> }`, `firstByteMs` 5 and `events` `message_start`, `content_block_start`, `ping` at 5 ms, six `content_block_delta` at `deltaAt` (default 300, 550, 800, 1050, 1300, 1550), `content_block_stop` and `message_delta` at 1550 and `stops` (default 1) `message_stop` at 1550. `RR(rung)` = `{ rung, calls: rung, complete: rung, http5xx: 0, firstByteMs: [], spreadMs: [], authSeen: [], problems: [] }`.
- The request body of a rung call is `JSON.stringify({ model: "exit11-model", max_tokens: 16, stream: true, messages: [{ role: "user", content: "exit11 ping" }] })`, with the headers `content-type: application/json` and `anthropic-version: 2023-06-01`.
- Fakes for the R rows: `startFakeEgress()`, `startFakeLlm({ fallback: { text: "fake reply from the stack", chunks: 6, cadenceMs: 40 } })`, `egress.addUpstream("llm.fake.test", llm.origin)`, `target` = `{ brokerUrl, proxyUrl, vaultUrl, brokerServiceToken, vaultAdmin: egress.vaultAdmin, targetUrl: "http://llm.fake.test" }` of the egress, `deps` = `{ target, expect: { deltas: 6, cadenceMs: 40 } }` (a span of at least 100 ms), `env` = `{ STACK_OUT: <mkdtemp>, STACK_RUN: "r1" }` with the directory `<STACK_OUT>/r1` made.
- `snap(over?)` = for each of `STACK_SERVICES`: `{ service, running: true, memoryBytes: 1, oomKilled: false, restartCount: over?.[service] ?? 0, env: {} }`. `put(dir, name, value)` writes JSON (a string as it is).

## callProblems and rungRow (task 1: `test/support/stack/exit11.test.ts`)

`callProblems(call(1, 4, over, deltaAt, stops), expect)`:

| # | Call | Answer |
|---|---|---|
| K1 | clean | `[]` |
| K2 | `status: 502` | `["call 1: status 502"]` |
| K3 | `x-fake-llm-auth` `authorization` | `["call 1: credential header was authorization"]` |
| K4 | no `x-fake-llm-auth` | `["call 1: credential header was none"]` |
| K5 | `x-fake-llm-call` `exit11:4:2` | `["call 1: call header was exit11:4:2"]` |
| K6 | deltas at 300, 304, 308, 312, 316, 320 | `["call 1: span 20 ms under 625 ms"]` |
| K7 | `stops` 0; `stops` 2 | `["call 1: message_stop seen 0 times"]`; `["call 1: message_stop seen 2 times"]` |
| K8 | deltas 300, 400, 500, 600, 700, 925; the last at 924 | `[]`; `["call 1: span 624 ms under 625 ms"]` |
| K9 | `status: 400` (both credentials arrived) | `["call 1: status 400"]` |
| K10 | `status: 0`, `headers: {}`, `events: []`, `error: "GATEWAY_UNAVAILABLE header"` | `["call 1: GATEWAY_UNAVAILABLE header"]` |
| K11 | `authorization` and `x-fake-llm-call` `exit11:4:2` | `["call 1: credential header was authorization", "call 1: call header was exit11:4:2"]` |
| K12 | K6 and K11 together | `["call 1: span 20 ms under 625 ms", "call 1: credential header was authorization", "call 1: call header was exit11:4:2"]` |

`rungRow` and `rungOk`:

| # | Call | Answer |
|---|---|---|
| Q1 | `rungRow(2, [call(1, 2), call(2, 2, { status: 502, headers: {}, events: [], firstByteMs: 0 })], expect, [])` | `{ rung: 2, calls: 2, complete: 1, http5xx: 1, firstByteMs: [5, 0], spreadMs: [1250, 0], authSeen: ["x-api-key", "none"], problems: ["call 2: status 502"] }`; `rungOk` false |
| Q2 | `rungRow(1, [], expect, ["setup: vault put answered grpc status 7"])` | `{ rung: 1, calls: 1, complete: 0, http5xx: 0, firstByteMs: [], spreadMs: [], authSeen: [], problems: ["setup: vault put answered grpc status 7"] }`; `rungOk` false |
| Q3 | `rungOk(RR(4))` | true |
| Q4 | `rungOk` of `{ ...RR(4), complete: 3 }`, `{ ...RR(4), http5xx: 1 }`, `{ ...RR(4), problems: ["x"] }` | false, false, false |

## rungVerdict (task 1, same file)

| # | `rows`, `deltas` | `highest`, `pass`, `lines` |
|---|---|---|
| V1 | `RR(1)`, `RR(2)`, `RR(4)`, `RR(8)`, `RR(16)`, `{}` | 16, true; `exit11 rung 1: ok` … `exit11 rung 16: ok`, `exit11: ok; rung 16` |
| V2 | as V1, `{ 8: ["mintkey-proxy: restarted 1 time(s)"] }` | 4, true; rungs 1, 2, 4 ok, `exit11 rung 8: mintkey-proxy: restarted 1 time(s)`, `exit11: ok; rung 4` |
| V3 | as V1 but rung 4 `{ ...RR(4), complete: 3, http5xx: 1, problems: ["call 2: status 502"] }` | 2, false; rungs 1, 2 ok, `exit11 rung 4: call 2: status 502`, `exit11: below rung 4; rung 2` |
| V4 | no rows | 0, false; `exit11 rung 1: not run`, `exit11: below rung 4; rung 0` |
| V5 | `RR(1)`, `RR(2)`, `RR(4)` | 4, true; rungs 1, 2, 4 ok, `exit11 rung 8: not run`, `exit11: ok; rung 4` |
| V6 | `RR(1)`, `{ 1: ["ursitoare: OOM killed"] }` | 0, false; `exit11 rung 1: ursitoare: OOM killed`, `exit11: below rung 4; rung 0` |
| V7 | `RR(1)`, `{ ...RR(2), complete: 1 }` | 1, false; `exit11 rung 1: ok`, `exit11 rung 2: incomplete`, `exit11: below rung 4; rung 1` |

## The rung and the verdict over files (task 2: `test/support/stack/exit11-run.test.ts`)

`exit11Main(["run", "<rung>"], env, io, deps)` over the fakes of § Constants; `io` collects both streams.

| # | Setup | Exit, stdout, row and records |
|---|---|---|
| R1 | `run 1` | 0; `exit11 rung 1: ok\n`; `exit11-1.json` (read back) has `rung` 1, `calls` 1, `complete` 1, `http5xx` 0, `authSeen` `["x-api-key"]`, `problems` `[]`, one number in `firstByteMs`, `spreadMs[0]` at least 100; the fake LLM holds one call (`shape` `anthropic_messages`, `path` `/v1/messages`, `host` `llm.fake.test`, `model` `exit11-model`, `stream` true, `callHeader` `exit11:1:1`, `authSeen` `x-api-key`, `system` `""`, `user` `exit11 ping`, `ruleId` `null`, `status` 200); the egress forwarded one request (`host` `llm.fake.test`, `path` `/v1/messages`, `status` 200, `outcome` `allowed`, `headers["x-api-key"]` `[credential]`, `headers["x-ursitoare-call"]` `exit11:1:1`), stores one credential (`authScheme` `API_KEY_HEADER`, `headerName` `x-api-key`, `targetUrl` `http://llm.fake.test`, `callerActorId` `exit11`, `tenantId` `mintkeyTenantId("exit11")`) and issued one token (`agentId` `exit11`, `ttlSeconds` 120); the file mode is 0600 |
| R2 | `run 4` | 0; `complete` 4, `authSeen` four times `x-api-key`; the fake's `callHeader`s sorted are `exit11:4:1` to `exit11:4:4`; four tokens issued, one credential stored |
| R3 | `vaultAdmin: egress.vaultDenied` | 1; `exit11 rung 1: setup: vault put answered grpc status 7\n`; the row of Q2; no fake call, no token |
| R4 | fallback `{ status: 503 }` | 1; `exit11 rung 1: call 1: status 503\n`; `complete` 0, `http5xx` 1, `authSeen` `["x-api-key"]`, `problems` `["call 1: status 503"]` |
| R5 | fallback of § Constants with `cadenceMs: 0` | 1; one problem matching `^call 1: span \d+ ms under 100 ms$` (a stream that arrives at once) |
| R6 | no `addUpstream` for `llm.fake.test` | 1; `exit11 rung 1: call 1: status 502\n`; `http5xx` 1, `authSeen` `["none"]` |
| R7 | `run 3`; `run`; `run 1 2`; `verdict extra`; `nothing` | 64; stderr `usage: exit11.ts run <rung>, verdict\n`; no file |
| R8 | `run 1` with `env` `{}`; `run 1` with `STACK_DIR` an empty temp directory and no `deps.target` | 1 and stderr `run: STACK_OUT and STACK_RUN are not set\n`; 1 and `run: the state directory is unreadable\n` |

`exit11Main(["verdict"], env, io)` over `<STACK_OUT>/r1`, with `base(dir, rungs)` writing `exit11-<r>.json` = `RR(r)` and `exit11-<r>-before.json` and `-after.json` = `snap()`:

| # | Files | Exit, stdout |
|---|---|---|
| W1 | `base(dir, [1, 2, 4])` | 0; V5's five lines |
| W2 | W1 with `exit11-4-after.json` = `snap({ ursitoare: 1 })` | 1; rungs 1, 2 ok, `exit11 rung 4: ursitoare: restarted 1 time(s)`, `exit11: below rung 4; rung 2` |
| W3 | `base(dir, [1, 2])` without `exit11-2-after.json` | 1; `exit11 rung 1: ok`, a line starting `exit11 rung 2: snapshot: ` and ending `/r1/exit11-2-after.json: not a readable snapshot`, `exit11: below rung 4; rung 1` |
| W4 | `base(dir, [1])` with `exit11-1.json` the text `not json` | 1; `exit11 rung 1: the rung file is unreadable`, `exit11: below rung 4; rung 0` |
| W5 | `env` `{}` | 1; stdout empty, stderr `verdict: STACK_OUT and STACK_RUN are not set\n` |

## The entry, the step and the Python test (task 3: `test/support/stack/exit11-entry.test.ts`)

- **E1 to E4:** `spawnSync(process.execPath, ["test/support/stack/exit11.ts", …])` with a 60 s timeout: no argument (E1), `run 3` (E2), `verdict extra` (E3) exit 64 with `usage: exit11.ts run <rung>, verdict` in stderr; `verdict` with `STACK_OUT` and `STACK_RUN` removed from the environment (E4) exits 1 with `STACK_OUT and STACK_RUN are not set` in stderr. `entry-points.test.ts` also lists the file (§ Frozen tests of the proposal).
- **T1:** `scriptProblems(script, steps)` over `scripts/stack-e2e.sh` and every `scripts/stack-e2e.d/*.sh` is `[]`, and `45-exit11.sh` exists. **T2:** the same with `45-exit11.sh` altered, each answering exactly its list: (a) without its `set -euo pipefail` line, `["step 45-exit11.sh: first command is not set -euo pipefail"]`; (b) with a line `RUN_OUT=x`, `["step 45-exit11.sh: S18 assigns a script variable"]`; (c) with a line `eval true`, `["step 45-exit11.sh: S18 shell escape (eval, source, exec, xargs, unset, trap)"]`; (d) its second snapshot using `$COMPOSE exec -T runner`, `["step 45-exit11.sh: S5 docker inspect is not allowed outside a pipe into the runner"]`; (e) its `run` line as `docker compose run --rm runner node test/support/stack/exit11.ts run "$rung" || status=$?`, `["step 45-exit11.sh: S3 docker compose outside $COMPOSE: <that line>"]`.
- **T3:** the line `for rung in <list>; do` has `<list>` equal to `EXIT11_RUNGS.join(" ")`; inside the loop, in order, a line piping `docker inspect` into `conformance.ts snapshot > "$RUN_OUT/exit11-$rung-before.json"`, the `run "$rung"` line, the same pipe into `exit11-$rung-after.json`, and an `if [ "$status" != 0 ]` block holding `break`; the last command line of the file is `$COMPOSE run --rm runner node test/support/stack/exit11.ts verdict`.
- **T4:** `e2e/test_stack_conformance.py` holds `@pytest.mark.stack`, `@pytest.mark.milestone("M9")` and `@pytest.mark.l4("C-7df7325c")` above a `def test_exit_11_` function whose body is `ok(node("test/support/stack/exit11.ts", "verdict"), "exit11")`.

## Docs (task 3.2: `test/support/stack/exit11-docs.test.ts`)

**D1:** `docs/testing.md` has exactly one line `## Stack profile` and, as a whole line, "Step `45-exit11.sh` runs the exit-11 ladder: 1, 2, 4, 8 and 16 concurrent streaming calls through the real broker, vault and proxy to the fake LLM `llm.fake.test`, and records the highest rung that ends with no restart, no OOM kill and no 5xx answer; the run needs rung 4 or higher."; the six sentences of `docs.test.ts` still. **D2:** `test/support/README.md` has one line starting `` | `stack/exit11.ts` | `add-exit11-ladder` | `` and exactly one line equal to `| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |`.

## STACK-ONLY (not a scenario; the delegate's stack run at this unit's head proves it)

Each row's gate half is the Node tests of tasks 1 to 3 (the same functions over the fakes); no row is in any task's `criteria_ids`, and the delegate records the highest rung in the run notes.

| Criterion | Step or Python test | Asserts | Ok line |
|---|---|---|---|
| Exit 11: 1, 2, 4, 8 and 16 concurrent streaming calls through the real broker, vault and proxy to the fake LLM; M9 needs rung 4 | `scripts/stack-e2e.d/45-exit11.sh`, then `test_exit_11_streaming_ladder` of `e2e/test_stack_conformance.py` | per call: status 200, one `message_stop`, six deltas at least 625 ms apart, `x-fake-llm-auth` `x-api-key`, `x-fake-llm-call` equal to the call id; per rung: no restart and no OOM kill between its two snapshots, no 5xx; the verdict is the highest passing rung | `exit11 rung <n>: ok` per rung, then `exit11: ok; rung <n>` with `n` of 4 or more |
| Rung 1 streams the six-chunk, 250 ms reply through the real proxy to its end (the STACK-ONLY row of `add-gateway-streaming`) | the same step, rung 1 | `exit11 rung 1: ok` | `exit11 rung 1: ok` |
| `llm.fake.test` resolves on the `egress` network to the fakes container and verifies against the state directory's CA | the same step, every rung (a name or TLS failure shows as `call <n>: status 502` or a gateway error text) | rung 1 is ok | `exit11 rung 1: ok` |
| The real proxy passes `x-ursitoare-call` to the fake and injects the one `x-api-key` | the same step | `credential header was x-api-key` and `call header was <id>` problems are absent | `exit11 rung <n>: ok` |
