# Test plan: add-gateway-streaming (part 2: the stream)

Constants, helpers and the error legend: `test-plan.md`. Every row was run against the reference version (`design.md` § Verification). A "read" is `stream.body.getReader().read()`; `drain` reads to the end or the first error and returns `{ bytes, error }`. Each test starts with `assert.equal(typeof gateway.sendStream, "function")` and wraps `sendStream` and every read with `settle` or `outcome`.

## Refusals (task 4: `src/gateway/stream-send.test.ts`, scenario "sendStream refuses what send refuses, in the same order, and refuses bad limits")

Two gateways over `[tokenAnswer(), new Response(new Uint8Array([111, 107]), { status: 200 })]`, each with its own token from `requestToken(p, TAG)`, `p = issuedPermit()`. A row changes `permit`, `REQ` or `TAG` as stated and calls `send` on the first gateway and `sendStream` on the second with the same arguments; both reject as the row says, `calls` of the second has length 1 (the token request only), and then `sendStream(p, REQ, token, TAG)` with the second's token answers `status` 200 (the refusal left the token unspent).

| # | Change | Result |
|---|---|---|
| S1 | permit `{ ...p }` | `PERMIT_FOREIGN` |
| S2-S5 | method `PUT`; origin `https://tools.fake.test:8443`; path `/v1/lookup?id=8`; body `null` | `PERMIT_MISMATCH` `method`, `host`, `path`, `bodyDigest` |
| S6, S7 | tag `runId` `r 1`; tag `attempt` 0 | `INVALID tag` |
| S8, S9 | permit and request path `/a/../b`; `/a#x` | `INVALID path` |
| S10-S12 | one header: `Authorization: Bearer x`; `x-ursitoare-call: r:n:1`; `x-a: 1` CR LF `x-b: 2` | `INVALID header` |
| S13 | permit `issuedPermit({ serviceId: S2 })` | `INVALID token_service` |
| S14 | the token spent by `send` first, then `sendStream` | `INVALID token_used`, `calls` length 2 |
| S15 | gateway clock `2026-11-06T10:01:00.000Z`, token requested at T0 | `INVALID token_expired`, no `fetch` call |
| S16 | permit `issuedPermit({ serviceId: ".." })` | `INVALID service` |
| O1-O4 | foreign permit with method `PUT`; method `PUT` with `attempt` 0; `runId` `r 1` with path `/..`; path `/..` with header `cookie: a=b` | `PERMIT_FOREIGN`; `PERMIT_MISMATCH method`; `INVALID tag`; `INVALID path` |

`limits` rows (`sendStream(p, REQ, token, TAG, { limits })` on one gateway; after each, one `fetch` call has been made and `sendStream(p, REQ, token, TAG, { limits: {} })` answers 200):

| # | `limits` | Result |
|---|---|---|
| L1-L6 | `{ maxBytes: 0 }`; `{ idleTimeoutMs: 1.5 }`; `{ headerTimeoutMs: 2147483648 }`; `{ streamBudgetMs: -1 }`; `{ maxBytes: NaN }`; `{ idleTimeoutMs: Infinity }` | `INVALID limits` |
| L7 | `{ headerTimeoutMs: 2147483647, streamBudgetMs: 2147483647, idleTimeoutMs: 2147483647, maxBytes: 1 }` | accepted (status 200; `cancel()` after) |

## Forward (task 4, scenario "sendStream forwards the permitted request and returns any status as it is")

P1: `[tokenAnswer(), streamAnswer(src, 200, { "x-up": "1", "content-type": "text/event-stream" })]`; the token and the stream call use `{ ...TAG, callId: LIN }`; then `src.push([1,2,3])`, `src.push([4,5])`, `src.end()`. Result: `status` 200; `{ ...headers }` is `{ "content-type": "text/event-stream", "x-up": "1" }`; the chunks read are `[[1,2,3],[4,5]]`, then done. The second `fetch` call: `url` `http://kong.internal:8000/v1/call/0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01/v1/lookup?id=7`; `init` keys exactly `body, headers, method, redirect, signal`; `POST`; `headers` `{ "x-caller": "2", authorization: "Bearer jwt-secret-8a1c", "x-ursitoare-call": "lin_1:classify:0:0:1:0" }`; `body` is `BODY`; `redirect` `manual`; `signal` an unaborted `AbortSignal`; `REQ.headers` still `{ "x-caller": "2" }`.

P2, P3: with P1's token, `sendStream(p, REQ, token, TAG)` and `send(p, REQ, token, TAG)`: `INVALID token_used` each, `calls` still 2.

P4: `[tokenAnswer(), new Response(new Uint8Array([111, 107]), { status: 200 })]`, no `callId`: the second call's `x-ursitoare-call` is `r_1:lookup:1`; the chunks read are `[[111, 107]]`.

| # | Answer | Result (`status`, `{ ...headers }`, body text; `calls` length 2) |
|---|---|---|
| T1 | 302, `location: /landing?from=echo`, body `moved` | 302, `{ location: "/landing?from=echo" }`, `moved` |
| T2 | 429, `retry-after: 3`, body `{"error":"slow"}` | 429, `{ "retry-after": "3" }`, `{"error":"slow"}` |
| T3 | 204, no body (`null`) | 204, `{}`, empty; the first read is done |
| T4 | 500, body `boom` | 500, `{}`, `boom` |

## First chunk (task 4, scenario "A first chunk is readable before the upstream writes the next")

F1: `fake = startFakeEgress({ now: () => T0 })`; a `node:http` upstream on `127.0.0.1` port 0 answers every request with `writeHead(200, { "content-type": "text/event-stream" })`, `write("one")`, and after a latch `write("two")`, `end()`; `fake.addUpstream("sse.fake.test", origin)`, `fake.addCredentialless(S2, TA, "http://sse.fake.test")`; the gateway has `fake.brokerUrl`, `fake.proxyUrl`, `new Secret(fake.brokerServiceToken)`, the fixed clock and no `fetch`; permit `issuedPermit({ serviceId: S2, host: "sse.fake.test", method: "GET", path: "/sse", bodyDigest: D_EMPTY })` for `{ method: "GET", origin: "https://sse.fake.test", path: "/sse", headers: {}, body: null }`. Result: `status` 200; the first `read()` is `one` while the latch is closed; after it opens, `two`, then done. `finally` opens the latch, closes the upstream's connections and server, and `fake.close()`.

## Timers (task 5: `src/gateway/stream-timers.test.ts`)

Mock timers; the stub for the stream call is either "heeding" (its promise rejects with `signal.reason` on abort) or "deaf" (it ignores the signal); `p = issuedPermit()`.

| # | Setup and steps | Result |
|---|---|---|
| H1 | heeding stub held by the test; `flush()`, `tick(44999)`, `flush()`; then the test answers `streamAnswer(source(), 200)` | still pending and signal unaborted after 44999; then resolved, `status` 200 |
| H2 | deaf stub held; `tick(44999)`; `tick(1)`; then a second `sendStream` with the token; then the test answers `streamAnswer(src, 200)`; `flush()` | signal unaborted at 44999, aborted at 45000; `UNAVAILABLE header`; the second is `INVALID token_used`; `src.cancelled()` true |
| H3 | heeding stub, `limits: { headerTimeoutMs: 1000 }`; `tick(999)`; `tick(1)` | unaborted, then `UNAVAILABLE header` |
| H4 | the stream call answers `new TypeError("fetch failed")`; then the same token again | `UNAVAILABLE send`; `INVALID token_used` |
| D1 | `src = source()`, status 200; a read pending; `tick(29999)`; `src.push("A")`; the read; a second read; `tick(29999)`; `tick(1)` | signal unaborted at 29999; the read gives `A`; the second read still pending at 29999 more and unaborted; at the next ms it rejects `UNAVAILABLE idle`, the signal is aborted and `src.cancelled()` is true |
| D2 | a read pending on a silent body; `tick(30000)` | the read rejects `UNAVAILABLE idle` |
| B1 | a body with `tick(20000)` then `push("c<i>")` and a read, for i = 1 to 7; then `tick(9999)`; then a pending read and `tick(1)` | each `c<i>` is read; unaborted at 149999; the read rejects `UNAVAILABLE budget` at 150000 and the signal is aborted (the idle gap never reached 30000) |
| B2 | `push("x")`, `end()`, two reads, `tick(200000)` | `x`, then done; the signal stays unaborted |
| B3 | `limits: { streamBudgetMs: 5000 }`, a pending read, `tick(5000)` | the read rejects `UNAVAILABLE budget` |

## Cap (task 6: `src/gateway/stream-bounds.test.ts`, scenario "The byte cap is exact and the effective cap follows the option, the config, then the default")

The body of a row is a `ReadableStream` that yields `min(left, 65536)` bytes of `0x61` per pull until `size`; the answer is `new Response(body, { status: 200 })`; `drain` after `sendStream`.

| # | `size` | `limits.maxBytes` | `streamMaxBytes` | Result |
|---|---|---|---|---|
| Z1, Z2 | 8388608; 8388609 | none | none | 8388608 bytes and no error; `TOO_LARGE` `{ limit: "8388608" }`, `bytes` at most 8388608 |
| Z3, Z4 | 2097152; 2097153 | none | 2097152 | all bytes; `TOO_LARGE` `{ limit: "2097152" }` |
| Z5, Z6 | 1000; 1001 | 1000 | 2097152 | all bytes; `TOO_LARGE` `{ limit: "1000" }` |
| Z7 | 3000000 | 8388608 | 2097152 | all bytes (the option wins over a smaller config) |

X1: `src = source()`, `limits.maxBytes` 4, `push("abc")`, `push("de")`: `drain` ends `TOO_LARGE` `{ limit: "4" }` with `bytes` at most 3 (the crossing chunk is not delivered) and `src.cancelled()` true.

K1: header `content-length: 8388609`, a `source()` never written: `status` 200 and `headers["content-length"]` `8388609` are returned; the first read rejects `TOO_LARGE` `{ limit: "8388608" }`; `src.cancelled()` true and the signal aborted. K2: `content-length: 8388608` with a 3-byte body: no error. K3: `content-length: abc` with a 1-byte body: `{ bytes: 1, error: undefined }`.

## Cancel (task 6, scenario "Cancel, the caller's signal and a read error end the stream and leave nothing behind")

| # | Steps | Result |
|---|---|---|
| C1 | a read pending on a silent body; `cancel()` twice | both resolve `undefined`; the pending read is `{ done: true }`; the signal's `abort` event fired once; `src.cancelled()` true |
| C2 | `stream.body.cancel()` on an unlocked body; then `cancel()` | the signal is aborted; `cancel()` resolves `undefined` |
| C3 | `push("x")`, `end()`, `drain`, then `cancel()` | `{ bytes: 1, error: undefined }`; `cancel()` resolves `undefined`; the signal is unaborted |
| C4 | `options.signal` of an `AbortController`; a read pending; `controller.abort()` | the read rejects `UNAVAILABLE body`; the upstream signal is aborted; `cancel()` resolves `undefined` |
| C5 | a read pending; `src.fail(new Error("socket reset bt-secret-4d2a"))` | the read rejects `UNAVAILABLE body`; `util.inspect` of the error lacks `bt-secret-4d2a`; `error.cause` is `undefined` |
| C6 | heeding stub; `options.signal` aborted while the status line is pending | `sendStream` rejects `UNAVAILABLE send`; `calls` length 2 |
| C7 | `options.signal` already aborted; then the same token again | `UNAVAILABLE send` with `calls` length 1; `INVALID token_used` |

## Logs (task 7: `src/gateway/stream-logs.test.ts`, scenario "The stream logs one info line at the status line and one warn per failure, with no secret")

`captureLogger()`, `CFG`, mock timers, tag `{ ...TAG, callId: LIN }`, `REQ` with header `x-caller: hdr-value-3b7d`. Each step uses its own `scripted` answers and the shared logger, and starts with `requestToken`: (1) `sendStream` answered 200 with the bytes `resp-body-5f6e`, one read; (2) answered 429, no body; (3) answered by `streamAnswer(src)`, a read pending, `tick(30000)`; (4) method `PUT` (refused before the network); (5) `fetch` throws `new TypeError("fetch failed jwt-secret-8a1c")`; (6) a 5-byte body with `limits: { maxBytes: 4 }`, one read; (7) `streamAnswer(src)`, `cancel()`, `flush()`. With `time`, `service`, `pid`, `hostname` and `v` removed the 16 lines deep-equal, in order, with `TL` = `{ level: 30, stage: "token", serviceId: S1, status: 200, ms: 0, runId: "r_1", nodeId: "lookup", msg: "gateway token request" }`, `ST(n)` = `{ level: 30, stage: "stream", method: "POST", host: "tools.fake.test", path: "/v1/lookup", status: n, ms: 0, runId: "r_1", nodeId: "lookup", msg: "gateway stream" }` and `W(code, details)` = `{ level: 40, stage: "stream", code, details, runId: "r_1", nodeId: "lookup", msg: "gateway call failed" }`:

1. `TL`, `ST(200)`. 2. `TL`, `ST(429)`. 3. `TL`, `ST(200)`, `W(GATEWAY_UNAVAILABLE, { stage: "idle" })`. 4. `TL`, `W(GATEWAY_PERMIT_MISMATCH, { field: "method" })`. 5. `TL`, `W(GATEWAY_UNAVAILABLE, { stage: "send" })`. 6. `TL`, `ST(200)`, `W(GATEWAY_RESPONSE_TOO_LARGE, { limit: "4" })`. 7. `TL`, `ST(200)` (the cancel logs nothing).

The joined lines and `util.inspect` of the four errors (steps 3 to 6) hold none of `bt-secret-4d2a`, `jwt-secret-8a1c`, `vendor_name`, `resp-body-5f6e`, `hdr-value-3b7d`, `Bearer`, `id=7`, `lin_1:classify:0:0:1:0`.

## STACK-ONLY (not a scenario; the delegate's stack run proves it)

| Criterion | Step | What it asserts |
|---|---|---|
| Rung 1 of the exit-11 ladder streams through the real broker, vault and proxy and the stream completes with every event of the fake's six-chunk, 250 ms reply | `scripts/stack-e2e.d/45-exit11.sh`, a file of `add-exit11-ladder` (U62d), which runs after this unit | its rung line `exit11 rung 1: ok` and the final line `exit11: ok; rung <n>` with `n` of 4 or more |

The 45 s, 150 s and idle limits are decided only by the mock-timer rows above; no stack check streams for 150 s. This unit adds no step, no stack check and no Python stack test, so it adds no entry block.
