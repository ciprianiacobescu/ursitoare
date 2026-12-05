# Test plan: add-gateway-streaming (part 1: helpers, call ids, limits, config)

Part 2 is `test-plan-streams.md`. Every value was run against a reference version of this unit in a scratch copy of main@65a542e3 (`design.md` § Verification). The tests of the restated scenarios are the existing frozen ones. Every test file starts with an `assert.equal(typeof <function under test>, "function")` line per function it calls, wraps each call to code this unit adds so that a stub's throw or a missing member becomes a value (`attempt` sync, `settle` async), closes servers, fakes and the mock timers in `finally`, and has no `.`, `[` or `::` in test names. Run with `pnpm run test <path>`.

## Constants and helpers (local to each test file; no `test/support/` file is new)

- `clock = fixedClock("2026-11-06T10:00:00.000Z")` (second 1793959200). `S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e01"`, `S2` ends `02`. `TA = "d7f4eeba-9f57-8892-b4bb-591d220496d4"`. `TAG = { tenantId: "tenant_a", runId: "r_1", nodeId: "lookup", attempt: 1 }`. `LIN = "lin_1:classify:0:0:1:0"`. `BODY = utf8('{"vendor_name":"ACME"}')`, `D_EMPTY = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`. `REQ = { method: "POST", origin: "https://tools.fake.test", path: "/v1/lookup?id=7", headers: { "x-caller": "2" }, body: BODY }`. `BT = "bt-secret-4d2a"`, `JWT = "jwt-secret-8a1c"`. `CFG = { brokerUrl: "http://broker.internal:8081", proxyUrl: "http://kong.internal:8000/v1/call", brokerToken: new Secret(BT), agentId: "ursitoare-engine", vault: null }`; `CFG2 = { ...CFG, streamMaxBytes: 2097152 }`.
- From `test/support/gateway-kit.ts` (merged): `issuedPermit(over)`, `recordingFetch(answers)` (`{ fetch, calls }`; an answer is a `Response` or an `Error`), `captureLogger()`. Local: `tokenAnswer()` = a 200 `Response` of `{"token": JWT, "expires_at": 1793959260}`; `flush()` = `new Promise((r) => setImmediate(r))`; `outcome(p)` = `Promise.race([p.then((value) => ({ value }), (error) => ({ error })), flush().then(flush).then(() => "pending")])`; `silentLogger()`; `make(answers, config = CFG, logger = silentLogger())` = `createGateway(config, { clock, logger, fetch })` over `recordingFetch(answers)`; `scripted(answers)` = `recordingFetch` whose answer may also be `(init) => Promise<Response>`; `source()` = `{ body, push(bytes | string), end(), fail(error), cancelled() }` over a `ReadableStream<Uint8Array>` whose `cancel` callback sets `cancelled()`; `streamAnswer(src, status = 200, headers = {})` = `new Response(src.body, { status, headers })`. A `Response` built from a string adds a `content-type` header; build bodies from `Uint8Array` or `null` so a row's headers are exactly its own.
- Error legend: `INVALID <reason>`, `UNAVAILABLE <stage>`, `TOO_LARGE`, `PERMIT_FOREIGN`, `PERMIT_MISMATCH <field>` mean a `GatewayError` with code `GATEWAY_INVALID` `{ reason }`, `GATEWAY_UNAVAILABLE` `{ stage }`, `GATEWAY_RESPONSE_TOO_LARGE` `{ limit }`, `GATEWAY_PERMIT_FOREIGN` `{}`, `GATEWAY_PERMIT_MISMATCH` `{ field }`; `errorIs(code, details)` asserts class, code and whole `details`.
- Mock timers: `mock.timers.enable({ apis: ["setTimeout"] })`, a stub `fetch` that keeps each `signal`, and `flush()` after every `tick`, as `src/gateway/send-limits.test.ts` does.
- The two restated gateway scenarios keep their base text. Their rows (`test-plan.md` § Helpers M1 to M16, `test-plan-edges.md` § Limits Z1 to Z5 and Y1 to Y6) are those of the archived change `2026-11-09-add-gateway-client`, and their frozen tests carry them.

## Call ids (task 2: `src/gateway/call-id.test.ts`, scenario "A call id is the call header and an invalid one is refused before the network")

Part A. `callHeader({ ...TAG, callId: LIN })` = `lin_1:classify:0:0:1:0`; with `callId: "a"`, `a`; `TAG` and `{ ...TAG, callId: undefined }`, `r_1:lookup:1`; `{ ...TAG, attempt: 12 }`, `r_1:lookup:12`. One gateway over `[tokenAnswer(), new Response("ok", { status: 200 })]`: `requestToken(p, { ...TAG, callId: LIN })` then `send(p, REQ, token, { ...TAG, callId: LIN })` make two `fetch` calls; the second's `x-ursitoare-call` is `lin_1:classify:0:0:1:0` and the first's body holds no `lin_1`. The same without `callId` sends `r_1:lookup:1`.

Part B. For each row, `tag = { ...TAG, callId: <value> }` and two gateways: one over `[tokenAnswer()]` (or `[]` for a refused row) for `requestToken(p, tag)`, one over `[tokenAnswer(), new Response("ok", { status: 200 })]` where the token is requested with plain `TAG` and then `send(p, REQ, token, tag)`.

| # | `callId` | `requestToken` | `send` |
|---|---|---|---|
| I1 | `a:b.c_d-e` | a token, one `fetch` call | 200, header `a:b.c_d-e` |
| I2 | 512 × `x` | a token | 200, header of 512 characters |
| I3 | 513 × `x` | `INVALID tag`, `calls` `[]` | `INVALID tag`, `calls` length 1 |
| I4-I10 | `a b`; `""`; `a/b`; `é`; `5`; `null`; `a` LF `b` | `INVALID tag`, `calls` `[]` | `INVALID tag`, `calls` length 1 |

## Limits (task 1: `src/gateway/limits-beside.test.ts`)

Row W1, `CFG2`, `p = issuedPermit()`: `{ ...GATEWAY_LIMITS }` deep-equals `{ maxResponseBytes: 1048576, timeoutMs: 30000, selfCheckTimeoutMs: 5000 }`; `{ ...STREAM_LIMITS }` deep-equals `{ headerTimeoutMs: 45000, streamBudgetMs: 150000, idleTimeoutMs: 30000, maxBytes: 8388608 }`; `await import("./index.ts")` gives the same two records. `send` over `[tokenAnswer(), <1048576 bytes of 0x61>]` returns a body of 1048576 bytes; over `[tokenAnswer(), <1048577 bytes>]` it is `TOO_LARGE` `{ limit: "1048576" }`. `send` over `[tokenAnswer(), never]` (the stub's promise rejects with `signal.reason` on abort): signal unaborted after `tick(29999)`, aborted after `tick(1)`, `UNAVAILABLE send`.

## Config (task 3: `src/config/egress-stream.test.ts`)

`BASE_ENV`: `URSITOARE_EGRESS_BROKER_URL=http://broker.internal:8081/`, `…PROXY_URL=http://kong.internal:8000/v1/call`, `…BROKER_TOKEN_FILE=/s/broker`. The `SecretReader` records its paths and serves `/s/broker` = `bt-secret-4d2a` and a newline; any other path throws. The two restated engine-config scenarios keep their base text. Their rows L1 to L6 and E1 to E19 are those of the archived change `2026-11-09-add-gateway-client` (`test-plan.md` § Config there), and their frozen tests in `src/config/egress.test.ts` carry them.

New rows. `CAP` = `URSITOARE_EGRESS_STREAM_MAX_BYTES`. V rows run `BASE_ENV` plus `CAP`:

| # | `CAP` | `config.egress.streamMaxBytes` |
|---|---|---|
| V1-V4 | `2097152`; `1048576`; `67108864`; `8388608` | 2097152; 1048576; 67108864; 8388608 |
| V5 | `01048576` | 1048576 (digits only; leading zeros are read as decimal) |
| V6, V7 | unset; `""` | no own key (`Object.hasOwn` false); keys exactly `agentId, brokerToken, brokerUrl, proxyUrl, vault` |

For V1 to V5 the keys are exactly `agentId, brokerToken, brokerUrl, proxyUrl, streamMaxBytes, vault`, and `loadEgressConfig({ ...BASE_ENV, [CAP]: "2097152" }, reader).streamMaxBytes` is 2097152.

| # | `CAP` (with `BASE_ENV`) | Result |
|---|---|---|
| R1-R13 | `1048575`; `67108865`; `8e6`; `abc`; ` 2097152`; `2097152 `; `+2097152`; `2097152.0`; `-1`; `0`; `99999999999999999999`; `0x200000`; `2_097_152` | `CONFIG_INVALID`, `variable` `CAP`, message `CAP: must be an integer from 1048576 to 67108864` (the name spelled out) |
| O1, O2 | `{ [CAP]: "2097152" }`; `{ [CAP]: "abc" }` alone | `loadConfig` gives no `egress` key, `reader` calls `[]`; `loadEgressConfig` `undefined` |
| O3 | `BASE_ENV` with PROXY_URL `ftp://p`, `CAP` `abc` | `…PROXY_URL` (the existing check wins) |
| O4 | `BASE_ENV` with BROKER_TOKEN_FILE `/s/none`, `CAP` `abc` | `CONFIG_SECRET_EMPTY`, `…BROKER_TOKEN_FILE` |
| O5 | `BASE_ENV` with AGENT_ID `eng:1`, `CAP` `abc` | `CONFIG_INVALID`, `CAP` |
