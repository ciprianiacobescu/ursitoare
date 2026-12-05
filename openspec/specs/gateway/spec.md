# gateway Specification

## Purpose
The engine's only HTTP client for tools: a PDP permit becomes a one-service broker token and exactly the permitted request is forwarded through the proxy, with no redirect followed. The engine refuses to start against a broker that issues without a service token, and a frozen inventory lists the client's callers.

## Requirements

### Requirement: Digests, tenant ids, call headers and permit matches are fixed
`bodyDigest` SHALL be the lowercase hex sha256 of the body (`null` and empty hash the empty string); `mintkeyTenantId(t)` SHALL be the first 16 bytes of sha256 of `ursitoare-tenant:<t>` with byte 6 set to `(b & 0x0f) | 0x80` and byte 8 to `(b & 0x3f) | 0x80`, as `8-4-4-4-12` hex; `callHeader(tag)` SHALL be `tag.callId` when `tag.callId` is a string and otherwise `<runId>:<nodeId>:<attempt>`; a `callId` that is present SHALL be 1 to 512 characters of `[A-Za-z0-9._:-]`, and a tag whose `callId` is present and anything else (empty, longer, another character, not a string) SHALL be invalid, so `requestToken`, `send` and `sendStream` refuse it with `GATEWAY_INVALID` `{ reason: "tag" }` before any network call; `permitMatches` SHALL be true only when the method and path are equal, `new URL(origin).host` equals `permit.host` (an unparsable origin never matches) and `bodyDigest(body)` equals `permit.bodyDigest`. The header carries run and node ids or the caller's opaque id and no personal data.

#### Scenario: Vectors, call header and permit matching
- **WHEN** the helpers run on the vectors and rows M1 to M16 of test-plan.md § Helpers
- **THEN** the tenant ids are `d7f4eeba-9f57-8892-b4bb-591d220496d4` (`tenant_a`) and `93baa9da-a394-803d-800c-bf45c3375469` (`tenant_b`), the digests `e3b0c442…b855` (`null`) and `0e9900c9…1966` (`{"vendor_name":"ACME"}`), the call headers `r_1:lookup:1` and `r_1:lookup:12`; M1 to M4, M11 and M16 are true, every other row false

#### Scenario: A call id is the call header and an invalid one is refused before the network
- **WHEN** `callHeader`, `requestToken` and `send` run on rows I1 to I10 of test-plan.md § Call ids
- **THEN** `callHeader` gives `lin_1:classify:0:0:1:0` for that `callId` and `r_1:lookup:1` without one; the upstream sees `x-ursitoare-call: lin_1:classify:0:0:1:0` and the broker request body holds no call id; I1 and I2 (512 characters) are accepted; I3 to I10 (513 characters, `a b`, empty, `a/b`, `é`, `5`, `null`, a line break) give `GATEWAY_INVALID` `{ reason: "tag" }` from `requestToken` with no `fetch` call and from `send` with only the token request made

### Requirement: isIssuedPermit is true only for a permit this process's PDP returned
`isIssuedPermit(value)` SHALL be true only for the frozen permit object that `check` returned on an allow with `egress` in this process, and false for a copy, a clone, a JSON round trip and any other value.

#### Scenario: Only a permit issued by this process is accepted
- **WHEN** the rows of test-plan.md § Issued permit run on `p = await issuedPermit()`
- **THEN** the issued permit is accepted and deep-equals `BASE_EGRESS`; its copy, clone, JSON round trip, a frozen literal and seven other values are refused; a second engine's permit is accepted; a denied decision and an allow without `egress` carry no permit

### Requirement: requestToken issues a one-use token for an issued permit
`requestToken(permit, tag)` SHALL, without a network call, refuse a foreign permit (`GATEWAY_PERMIT_FOREIGN`), an invalid tag (`GATEWAY_INVALID` `tag`) and a permit whose `serviceId` is not a lower-case UUID `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$` (`GATEWAY_INVALID` `service`, refused the same way by `send`), since a `..` service id would leave the proxy's path prefix; otherwise `POST <brokerUrl>/v1/issue` with the service token header and the body of agent id, the permit's service id, `mintkeyTenantId(tag.tenantId)`, scope `call` and `permit.ttlSeconds`; map a 200 with a `token` of 1 to 8192 characters of `[A-Za-z0-9._-]` (a compact JWS, so it can never break the `authorization` header) and a safe-integer `expires_at` no later than the clock's second plus `permit.ttlSeconds` plus 30 to a frozen `{ serviceId, expiresAt }` whose JWT is held privately; map 401 and 403 to `GATEWAY_TOKEN_REFUSED` `{ status }` and anything else (other status, bad or oversized body, timeout, network error) to `GATEWAY_UNAVAILABLE` `{ stage: "token" }`. It SHALL never refresh a token.

#### Scenario: requestToken posts one issue request and holds the token privately
- **WHEN** `requestToken` runs on the success case and rows K1 to K9 of test-plan.md § Token
- **THEN** the one recorded call has the url, `init` keys, headers and body text there; the token is `{ serviceId, expiresAt: 1793959260 }`, frozen, with two keys and no JWT in `JSON.stringify` or `util.inspect`; K8 returns the token at the bounds (8192 characters, `expiresAt` 1793959290); K1 to K7 and K9 give the errors of the table, K6, K7 and K9 without a call

### Requirement: send refuses everything the permit does not cover before the network
`send` SHALL, before any network call and without spending the token, throw the first failure of: a foreign permit; `permitMatches` false (`GATEWAY_PERMIT_MISMATCH`, `field` the first of `method`, `host`, `path`, `bodyDigest` that differs); then `GATEWAY_INVALID` with `reason` `tag`, `service` (a permit `serviceId` that is not a lower-case UUID), `path` (`#`, `\` or a `.` or `..` segment), `header` (a name `authorization`, `x-ursitoare-call`, `host`, `cookie`, `proxy-authorization`, `connection`, `content-length`, `transfer-encoding`, `upgrade`, `te` or `trailer` in any case, a name not in lowercase token characters, or a value with a control character), `token_service`, `token_used` (not an unspent token of this gateway) or `token_expired` (`expiresAt` at or below the clock's second).

#### Scenario: send refuses before any network call
- **WHEN** `send` runs on rows S1 to S29 and O1 to O5 of test-plan.md § Send refusals
- **THEN** each throws the error of its row, the O rows showing the order foreign, mismatch, tag, service, path; after every row `fetch` has been called once only (the token)

### Requirement: send forwards through the proxy and returns the answer unchanged
After its checks `send` SHALL mark the token spent, then `fetch` `<proxyUrl>/<serviceId><path>` with the permit's method, the caller's headers plus `authorization: Bearer <JWT>` and `x-ursitoare-call: <callHeader>`, the body and `redirect: "manual"`, and return `{ status, headers, body }` with lowercase header names whatever the status; a 3xx SHALL be returned and never followed, and the destination SHALL never come from `request.origin`.

#### Scenario: send forwards through the proxy and passes redirects through
- **WHEN** rows F1 to F5 and X1 to X5 of test-plan.md § Send forward run, the X rows against the fake egress and an echo upstream
- **THEN** F2 records the url, `init` keys and three headers there; refused calls leave the token usable (F1) and a second use is `token_used` (F3, X3); the echo receives `POST /v1/lookup?id=7`, digest `0e9900c9…1966`, `x-ursitoare-call` `r_1:lookup:1`, no `authorization`; X4 returns 302 with `location` `/landing?from=echo` and the fake records only `/v1/lookup` and `/redirect`; X5 returns the proxy's 502 for tenant id `93baa9da-…`

### Requirement: Size and time are bounded
A response body over `GATEWAY_LIMITS.maxResponseBytes` (1048576) SHALL give `GATEWAY_RESPONSE_TOO_LARGE` `{ limit: "1048576" }`, with or without `content-length`; a call unfinished after `GATEWAY_LIMITS.timeoutMs` (30000), body included, a network error and a body stream error SHALL give `GATEWAY_UNAVAILABLE` with the stage; a send failed after its checks SHALL leave its token spent; a finished call SHALL leave no aborting timer. These limits belong to `requestToken` and `send` alone: `GATEWAY_LIMITS` keeps its three values, and neither `STREAM_LIMITS` nor `EgressConfig.streamMaxBytes` changes what `send` or `requestToken` does.

#### Scenario: Size and time are bounded and a failed send is final
- **WHEN** rows Z1 to Z5 and Y1 to Y6 of test-plan-edges.md § Limits run
- **THEN** 1048576 bytes pass and 1048577 are `TOO_LARGE`, chunked or not; the signal aborts at 30000 ms and not at 29999 (`UNAVAILABLE` with the row's stage); an oversized token answer is `UNAVAILABLE token`; a finished call's signal stays unaborted; a failed send's token is `token_used`

#### Scenario: The stream limits sit beside the buffered ones and the stream cap leaves send alone
- **WHEN** row W1 of test-plan.md § Limits runs with `streamMaxBytes` 2097152 in the config
- **THEN** `GATEWAY_LIMITS` deep-equals `{ maxResponseBytes: 1048576, timeoutMs: 30000, selfCheckTimeoutMs: 5000 }` and `STREAM_LIMITS` deep-equals `{ headerTimeoutMs: 45000, streamBudgetMs: 150000, idleTimeoutMs: 30000, maxBytes: 8388608 }`, both also from `src/gateway/index.ts`; `send` passes 1048576 bytes and refuses 1048577 with `{ limit: "1048576" }`, and its signal aborts at 30000 ms and not at 29999

### Requirement: Logs and errors carry no secret
The gateway SHALL log one `info` line per answered call and one `warn` line per failed call, a call refused before the network (a permit mismatch, a foreign permit, an invalid value) included, with only the fields of test-plan-edges.md § Logs, and no line, error `message`, `details`, `cause` or enumerable token member SHALL hold a broker service token, a JWT, a header value, a body or a query string.

#### Scenario: Logs and errors carry no secret
- **WHEN** the five steps of test-plan-edges.md § Logs run with a trace-level capturing logger and the secrets `bt-secret-4d2a` and `jwt-secret-8a1c`
- **THEN** the seven captured lines deep-equal those there (the `PUT` refused before the network adds the last, a `warn` with `GATEWAY_PERMIT_MISMATCH` and `{ field: "method" }`), and `bt-secret-4d2a`, `jwt-secret-8a1c`, `vendor_name`, `resp-body-5f6e`, `hdr-value-3b7d`, `Bearer` and `id=7` appear in no line, message, details or inspected error

### Requirement: The start-up self-check refuses an open issuer
`checkEgress(config, deps)` SHALL send `POST <brokerUrl>/v1/issue` and `POST <brokerUrl>/v1/api-keys/resolve` without a service token, in that order, with `redirect: "manual"` and a timeout of `GATEWAY_LIMITS.selfCheckTimeoutMs` (5000); throw `GATEWAY_INSECURE_BROKER` `{ probe }` at once for a 2xx answer; and otherwise return `{ broker: "closed" }` when both answered and `{ broker: "unreachable" }` when either failed to connect or timed out.

#### Scenario: checkEgress closes on refusal and refuses an open issuer
- **WHEN** rows C1 to C12 of test-plan-edges.md § Self-check run
- **THEN** each gives the result and call count of its row; C1's calls have the urls, headers and bodies there and no service token; C11's signals abort at 5000 ms, not 4999; the real fake answers `{ broker: "closed" }`

### Requirement: main refuses an open issuer and starts otherwise
When `config.egress` is set `main` SHALL call `(deps.checkEgress ?? checkEgress)(config.egress, { clock, logger })` after the logger exists and before the database opens; `GATEWAY_INSECURE_BROKER` SHALL end the start through the existing fatal path (exit 1); `unreachable` SHALL log a `warn` with code `EGRESS_BROKER_UNREACHABLE`, `brokerUrl` and the message `egress broker unreachable; tool calls fail until it answers` and start, and the self-check's `error` line before a fatal start SHALL carry `brokerUrl`, `probe` and the message `egress broker answered <probe> without a service token; give it its service tokens before starting`; no health check SHALL be registered; without `egress` the check SHALL not run.

#### Scenario: main refuses an open issuer and starts otherwise
- **WHEN** `main` runs on rows N1 to N5 of test-plan-edges.md § Main
- **THEN** N1 resolves `null` with `exit(1)` and the fatal line there; N2 and N3 start, N2 with `/health` `{"status":"ok","version":"0.0.0","checks":{}}` and N3 with the warning; N4 calls the seam once with the config's `egress`; N5 never calls it

### Requirement: Only inventoried files import the gateway
`checkEgressSites(s, allowed)` SHALL return, sorted by file and line, an `ARCH_EGRESS_SITE` violation for each value import, value re-export or literal dynamic import (not an `import type`) of `src/gateway/index.ts` in a non-test `src/` file outside `src/gateway/` that is not in `allowed`, and one at line 1 for each `allowed` path that no such file imports through; the frozen test `test/arch/egress-sites.test.ts` (`C-76ead8ea the engine's egress sites are exactly the inventory`) SHALL hold the inventory, `["src/main.ts"]` as this change leaves it; a later change that adds a value importer of the gateway adds its path there in a named task.

#### Scenario: Only inventoried files import the gateway
- **WHEN** `checkEgressSites` runs on the fixture of test-plan-edges.md § Arch and on `readSnapshot()` with the frozen inventory (`["src/main.ts"]` in this change)
- **THEN** the fixture gives exactly the five violations listed there in order and none for the type-only imports and the real snapshot gives `[]`

### Requirement: The egress part starts in the e2e stack and the crash cluster
`egressPart` (name `egress`, file `parts/45-egress.ts`) SHALL start `startFakeEgress()`, write the broker and vault tokens to 0600 files, return the six `URSITOARE_EGRESS_` variables and `api: { fake }`, clear the fake's records in `beforeReset`, seed nothing and release all three ports on `close()`; `egressApi(handles)` SHALL return the fake or throw `E2eStackError` `STACK_PART_MISSING`.

#### Scenario: The egress part starts in a crash cluster and closes completely
- **WHEN** the part runs as test-plan-edges.md § Part says, alone and inside `withDedicatedCluster`
- **THEN** the env keys, urls, file modes and contents, `egressApi` results, cleared `issued()`, refused ports, discovery order and file text are those stated there; in the cluster `checkEgress` is `{ broker: "closed" }`, and `{ broker: "unreachable" }` after it closes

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
