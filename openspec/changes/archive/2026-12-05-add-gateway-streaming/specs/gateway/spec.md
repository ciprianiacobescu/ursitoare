## MODIFIED Requirements

### Requirement: Digests, tenant ids, call headers and permit matches are fixed
`bodyDigest` SHALL be the lowercase hex sha256 of the body (`null` and empty hash the empty string); `mintkeyTenantId(t)` SHALL be the first 16 bytes of sha256 of `ursitoare-tenant:<t>` with byte 6 set to `(b & 0x0f) | 0x80` and byte 8 to `(b & 0x3f) | 0x80`, as `8-4-4-4-12` hex; `callHeader(tag)` SHALL be `tag.callId` when `tag.callId` is a string and otherwise `<runId>:<nodeId>:<attempt>`; a `callId` that is present SHALL be 1 to 512 characters of `[A-Za-z0-9._:-]`, and a tag whose `callId` is present and anything else (empty, longer, another character, not a string) SHALL be invalid, so `requestToken`, `send` and `sendStream` refuse it with `GATEWAY_INVALID` `{ reason: "tag" }` before any network call; `permitMatches` SHALL be true only when the method and path are equal, `new URL(origin).host` equals `permit.host` (an unparsable origin never matches) and `bodyDigest(body)` equals `permit.bodyDigest`. The header carries run and node ids or the caller's opaque id and no personal data.

#### Scenario: Vectors, call header and permit matching
- **WHEN** the helpers run on the vectors and rows M1 to M16 of test-plan.md § Helpers
- **THEN** the tenant ids are `d7f4eeba-9f57-8892-b4bb-591d220496d4` (`tenant_a`) and `93baa9da-a394-803d-800c-bf45c3375469` (`tenant_b`), the digests `e3b0c442…b855` (`null`) and `0e9900c9…1966` (`{"vendor_name":"ACME"}`), the call headers `r_1:lookup:1` and `r_1:lookup:12`; M1 to M4, M11 and M16 are true, every other row false

#### Scenario: A call id is the call header and an invalid one is refused before the network
- **WHEN** `callHeader`, `requestToken` and `send` run on rows I1 to I10 of test-plan.md § Call ids
- **THEN** `callHeader` gives `lin_1:classify:0:0:1:0` for that `callId` and `r_1:lookup:1` without one; the upstream sees `x-ursitoare-call: lin_1:classify:0:0:1:0` and the broker request body holds no call id; I1 and I2 (512 characters) are accepted; I3 to I10 (513 characters, `a b`, empty, `a/b`, `é`, `5`, `null`, a line break) give `GATEWAY_INVALID` `{ reason: "tag" }` from `requestToken` with no `fetch` call and from `send` with only the token request made

### Requirement: Size and time are bounded
A response body over `GATEWAY_LIMITS.maxResponseBytes` (1048576) SHALL give `GATEWAY_RESPONSE_TOO_LARGE` `{ limit: "1048576" }`, with or without `content-length`; a call unfinished after `GATEWAY_LIMITS.timeoutMs` (30000), body included, a network error and a body stream error SHALL give `GATEWAY_UNAVAILABLE` with the stage; a send failed after its checks SHALL leave its token spent; a finished call SHALL leave no aborting timer. These limits belong to `requestToken` and `send` alone: `GATEWAY_LIMITS` keeps its three values, and neither `STREAM_LIMITS` nor `EgressConfig.streamMaxBytes` changes what `send` or `requestToken` does.

#### Scenario: Size and time are bounded and a failed send is final
- **WHEN** rows Z1 to Z5 and Y1 to Y6 of test-plan-edges.md § Limits run
- **THEN** 1048576 bytes pass and 1048577 are `TOO_LARGE`, chunked or not; the signal aborts at 30000 ms and not at 29999 (`UNAVAILABLE` with the row's stage); an oversized token answer is `UNAVAILABLE token`; a finished call's signal stays unaborted; a failed send's token is `token_used`

#### Scenario: The stream limits sit beside the buffered ones and the stream cap leaves send alone
- **WHEN** row W1 of test-plan.md § Limits runs with `streamMaxBytes` 2097152 in the config
- **THEN** `GATEWAY_LIMITS` deep-equals `{ maxResponseBytes: 1048576, timeoutMs: 30000, selfCheckTimeoutMs: 5000 }` and `STREAM_LIMITS` deep-equals `{ headerTimeoutMs: 45000, streamBudgetMs: 150000, idleTimeoutMs: 30000, maxBytes: 8388608 }`, both also from `src/gateway/index.ts`; `send` passes 1048576 bytes and refuses 1048577 with `{ limit: "1048576" }`, and its signal aborts at 30000 ms and not at 29999

## ADDED Requirements

### Requirement: sendStream refuses what send refuses before the network
`Gateway.sendStream(permit, request, token, tag, options?)` SHALL, before any network call and without spending the token, throw the first failure of the checks `send` makes, in the order `send` makes them (a foreign permit; `permitMatches` false with `field`; `GATEWAY_INVALID` with `reason` `tag`, `service`, `path`, `header`, `token_service`, `token_used`, `token_expired`), and then refuse an `options.limits` member that is present and not a whole number from 1 to 2147483647 (`maxBytes`: from 1 to 9007199254740991) with `GATEWAY_INVALID` `{ reason: "limits" }`.

#### Scenario: sendStream refuses what send refuses, in the same order, and refuses bad limits
- **WHEN** `send` and `sendStream` run on rows S1 to S16 and O1 to O4 of test-plan-streams.md § Refusals, and `sendStream` on rows L1 to L7 there
- **THEN** each S and O row gives `sendStream` the code and `details` of its row, equal to those of `send`, after the token request only (S15: no `fetch` call); after every row but S14 and S15 the same token still serves a valid `sendStream` (status 200); L1 to L6 give `GATEWAY_INVALID` `{ reason: "limits" }` with the token unspent and L7 (every member at its bound) is accepted

### Requirement: sendStream forwards the permitted request and returns the status line with a body stream
After its checks `sendStream` SHALL mark the token spent, then `fetch` `<proxyUrl>/<serviceId><path>` exactly as `send` does (the permit's method, the caller's headers plus `authorization: Bearer <JWT>` and `x-ursitoare-call: <callHeader(tag)>`, the body, `redirect: "manual"`) and resolve at the status line with `{ status, headers, body, cancel }` for any status: a 3xx SHALL be returned and never followed, header names are lowercase, and `body` is a `ReadableStream<Uint8Array>` that yields each chunk of the upstream body as it arrives, without waiting for the end (a response without a body gives a body that is done at once). The module `src/gateway/index.ts` SHALL export the types `GatewayStream` and `StreamLimits` and the value `STREAM_LIMITS`.

#### Scenario: sendStream forwards the permitted request and returns any status as it is
- **WHEN** rows P1 to P4 and T1 to T4 of test-plan-streams.md § Forward run
- **THEN** P1 records the url, `init` keys, headers and body there and reads the chunks `[1,2,3]` and `[4,5]`; P2 and P3 give `GATEWAY_INVALID` `token_used` from `sendStream` and from `send`; P4 sends `x-ursitoare-call: r_1:lookup:1`; T1 to T4 return the status, headers and body of 302, 429, 204 and 500 after two `fetch` calls

#### Scenario: A first chunk is readable before the upstream writes the next
- **WHEN** row F1 of test-plan-streams.md § First chunk runs against the fake egress and a loopback upstream that writes `one`, waits for the test's latch and then writes `two`
- **THEN** the first `read()` returns `one` while the latch is still closed; after the latch opens the next `read()` returns `two` and the one after is done

### Requirement: A stream is bounded by four limits of the engine
`sendStream` SHALL bound a stream by four limits, each overridable by the same member of `options.limits`: `headerTimeoutMs` (45000), one timer from the `fetch` call to the status line, at which the call aborts, a status line that arrives later is cancelled, and `sendStream` rejects `GATEWAY_UNAVAILABLE` `{ stage: "header" }` with the token spent; `streamBudgetMs` (150000), one timer from the status line, at which the body errors `GATEWAY_UNAVAILABLE` `{ stage: "budget" }`; `idleTimeoutMs` (30000), the gap between chunks arriving from the upstream, counted from the status line and restarted by every chunk, at which the body errors `{ stage: "idle" }`; and `maxBytes`, the cap on the body, which is `options.limits.maxBytes`, else `EgressConfig.streamMaxBytes`, else `STREAM_LIMITS.maxBytes` (8388608), and over which (a declared `content-length` above it, or a running total above it) the body errors `GATEWAY_RESPONSE_TOO_LARGE` `{ limit: String(cap) }` without delivering the chunk that crosses it. A `fetch` failure before the status line that is not the header wait SHALL reject `GATEWAY_UNAVAILABLE` `{ stage: "send" }`, and an error reading the upstream body SHALL error the body `{ stage: "body" }`. Each of these SHALL abort the upstream call, and no error `message`, `details` or `cause` SHALL hold upstream text. A body that finished, errored or was cancelled SHALL leave no timer.

#### Scenario: The status line is awaited for the header limit and not longer
- **WHEN** rows H1 to H4 of test-plan-streams.md § Timers run with mock timers
- **THEN** a status line at 44999 ms resolves `sendStream` with status 200; at 45000 ms the signal aborts and the call rejects `GATEWAY_UNAVAILABLE` `{ stage: "header" }`, the token is `token_used` and a late answer has its body cancelled; `headerTimeoutMs` 1000 aborts at 1000, not 999; a `TypeError("fetch failed")` is `{ stage: "send" }`

#### Scenario: A body silent for the idle limit errors and a chunk resets the gap
- **WHEN** rows D1 and D2 of test-plan-streams.md § Timers run with mock timers
- **THEN** a chunk at 29999 ms is delivered and a further silence of 29999 ms leaves the signal unaborted; the 30000th ms of silence errors the read `GATEWAY_UNAVAILABLE` `{ stage: "idle" }`, aborts the signal and cancels the upstream body; a body silent from the status line errors at 30000 ms

#### Scenario: The stream budget ends a body that never goes idle
- **WHEN** rows B1 to B3 of test-plan-streams.md § Timers run with mock timers
- **THEN** with a chunk every 20000 ms the body is intact at 149999 ms and errors `{ stage: "budget" }` at 150000 ms though the idle gap never reached 30000 ms; a body that ended leaves its signal unaborted after 200000 ms; `streamBudgetMs` 5000 errors at 5000 ms

#### Scenario: The byte cap is exact and the effective cap follows the option, the config, then the default
- **WHEN** rows Z1 to Z7, X1 and K1 to K3 of test-plan-streams.md § Cap run
- **THEN** 8388608 bytes complete and 8388609 error `GATEWAY_RESPONSE_TOO_LARGE` `{ limit: "8388608" }`; with `streamMaxBytes` 2097152 the limit is `"2097152"` and `options.limits.maxBytes` 1000 wins over it; no byte past the cap is delivered; a declared `content-length` of 8388609 returns the status and headers, errors the first read and cancels the upstream, while 8388608 and `abc` do not error

### Requirement: cancel and the caller's signal end a stream and leave nothing behind
`GatewayStream.cancel()` SHALL, on an unfinished stream, abort the upstream call once and end the body (a pending read resolves done), do nothing on a finished, errored or cancelled stream, and never throw; cancelling the body through its reader SHALL do the same. An `options.signal` that aborts after the status line SHALL error the body `GATEWAY_UNAVAILABLE` `{ stage: "body" }`; one that aborts before it, or is aborted on entry, SHALL reject `{ stage: "send" }` (on entry with no `fetch` call and the token spent). A finished, errored or cancelled stream SHALL hold no listener on `options.signal`.

#### Scenario: Cancel, the caller's signal and a read error end the stream and leave nothing behind
- **WHEN** rows C1 to C7 of test-plan-streams.md § Cancel run
- **THEN** two `cancel()` calls resolve `undefined`, the pending read is done and the signal aborted once; a reader's cancel aborts the upstream; `cancel()` after the end leaves the signal unaborted; `options.signal` aborting after the status line errors the body `{ stage: "body" }`, before it or on entry rejects `{ stage: "send" }` (on entry after the token request only); an upstream read error whose message holds `bt-secret-4d2a` errors the body `{ stage: "body" }` with no such text in `util.inspect` of the error

### Requirement: sendStream logs one line per answer and one per failure, without a secret
`sendStream` SHALL log one `info` line `gateway stream` at the status line and one `warn` line `gateway call failed` per failure (a refusal before the network included, a caller's `cancel()` not), with only the fields of test-plan-streams.md § Logs, and no line, error `message`, `details` or `cause` SHALL hold a broker service token, a JWT, a header value, a body, a query string or the call id. The `send` and `requestToken` lines are those of the existing logging requirement.

#### Scenario: The stream logs one info line at the status line and one warn per failure, with no secret
- **WHEN** the seven steps of test-plan-streams.md § Logs run with a trace-level capturing logger, `CFG` and the tag `lin_1:classify:0:0:1:0`
- **THEN** the 16 captured lines deep-equal those there (an `info` `gateway stream` for 200 and 429, a `warn` each for the idle error, the refused `PUT`, the failed `fetch` and the over-cap body, none for the cancel), and `bt-secret-4d2a`, `jwt-secret-8a1c`, `vendor_name`, `resp-body-5f6e`, `hdr-value-3b7d`, `Bearer`, `id=7` and `lin_1:classify:0:0:1:0` appear in no line or inspected error
