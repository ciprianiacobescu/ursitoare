# Test plan: add-llm-call-path (part 2: prepareCall, sendCall, failures)

Part 1 is `test-plan.md`; its opening paragraph and constants hold here too. Every row ran on 2026-12-01 against the scratch implementation of `design.md` over embedded Postgres, the reference `sendStream` of `add-gateway-streaming` and the reference fake LLM of `add-fake-llm-provider`. Run with `pnpm run test <path>`.

## Constants and helpers (local to each test file)

- Database: `db = await withTestDatabase()`, `{ a } = await seedTwoTenants(db)`, pool `db.appPool`; rows are read through `withTenantTx(db.ownerPool, a, ...)` from `ursitoare.policy_decision` (`action`, `principal`, `resource`, `run_id`, `node_id`, `decision`, `decision_id`, `reasons`, `errors`, `permit`).
- `CLAUDE` = `{ id: "claude", kind: "anthropic", origin: "https://llm.fake.test", local: false, region: "eu", state: "active", noKeyNeeded: false, registeredBy: "u_carol", registeredAt: "2026-12-01T09:00:00.000000Z" }`. `S1` = `0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11`. `T0` = `2026-12-01T10:00:00.000Z`. `CAROL` is the principal of part 1 row `IN`.
- `input(over)` = `{ ctx: a, principal: CAROL, flow: { id: "rf-1-core", ownerTeam: "finance" }, nodeId: "extract", nodeKind: "llm.extract", providerId: "claude", modelAlias: "production", modelProfile: null, taint: ["untrusted"], runId: "r_1", request: RQ, ...over }` (`RQ` of part 1).
- `deps(over)` = `{ pool: db.appPool, policy, gateway, adapters: defaultAdapters(), services: { resolveProvider: async () => ({ serviceId: S1, origin: "https://llm.fake.test" }) }, providers: { get: async (_c, id) => (id === "claude" ? CLAUDE : null) }, clock: fixedClock(T0), ...over }`; `policy` = `createPolicyEngine({ srcDir: defaultSrcDir(), tenantPolicies, clock: fixedClock(T0), ids: sequentialIds(start), logger })`, each engine of a file with its own `start` (1, 101, ...), as a repeated decision id is not recorded.
- `recordingGateway()` = a `Gateway` whose `requestToken`, `send` and `sendStream` push their name to `calls` and reject `Error("offline")`.
- `rig`: `egress` = `startFakeEgress({ now: () => new Date(T0) })` with `addUpstream("llm.fake.test", fake.origin)`; `fake` = `await startFakeLlm({ fallback: { text: "hello world", usage: { input: 11, output: 2 } } })`; the credential put through `createVaultWriter({ url: egress.vaultUrl, identity: egress.vaultAdmin.identity, token: new Secret(egress.vaultAdmin.token) }, { logger }).putCredential({ tenantId: mintkeyTenantId("tenant_a"), serviceId: S1, authScheme: "API_KEY_HEADER", value: utf8("kv-anthropic-7c1d"), headerName: "x-api-key", callerActorId: "u_carol", targetUrl: "https://llm.fake.test" })`; `gateway` = `createGateway({ brokerUrl: egress.brokerUrl, proxyUrl: egress.proxyUrl, brokerToken: new Secret(egress.brokerServiceToken), agentId: "ursitoare-engine", vault: null }, { clock, logger })`.
- `E(code, details)` asserts `instanceof LlmError`, the `code`, the whole `details` (strict equality), and that no `message` or `details` holds `SECRET` or `MARKER-7f3a`.

## Policies

Tenant policies (no shipped layer holds an `invoke_llm` permit): `P_ALLOW` `@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);` `P_EU` `@id("t-eu-only") permit (principal, action == Action::"invoke_llm", resource) when { context.region == "eu" };` `P_NO_EXT` `@id("t-no-extracted") forbid (principal, action == Action::"invoke_llm", resource) when { context.taint.contains("extracted") };` `P_NO_UNT` the same with id `t-no-untrusted` and `"untrusted"`.

## Prepare rows (P: `src/llm/prepare.db.test.ts`, scenarios "A permitted call is decided, recorded and sealed with its digest and no network call" and "A call that cannot be prepared stops with a named code and sends nothing")

Every row uses a `recordingGateway` and asserts `calls` is `[]` afterwards; "row" means the run id's `policy_decision` rows.

| # | Setup (over `input` and `deps`) | Result |
|---|---|---|
| P1 | `P_ALLOW`, run `r_1`, a recording `policy.check`, counting `providers.get` and `resolveProvider` | returns `{ provider: CLAUDE, built, bodyDigest: D_A, decisionId }` (`built` of row B1; exactly these four keys); one row: action `invoke_llm`, principal `User::"tenant_a/u_carol"`, resource `Block::"tenant_a/rf-1-core/extract"`, run `r_1`, node `extract`, `allow`, reasons `["t-allow-llm"]`, errors `[]`, permit `EG` (`{ POST, llm.fake.test, /v1/messages, D_A, S1, 60 }` as an object), its `decision_id` equal to `decisionId`; the check ran once, with `context.provider` `claude`, `context.region` `eu` and `EG` as `egress`; each lookup ran once |
| P2 | no tenant policy, run `r_2` | `E("LLM_DENIED", { decisionId: <the row's decision_id>, reasons: "" })`; one row `deny`, reasons `[]`, permit null |
| P3 | `P_EU`, provider region `eu`, run `r_3` | returns; row `allow`, reasons `["t-eu-only"]` |
| P4 | `P_EU`, `providers.get` answers region `us`, run `r_4` | `LLM_DENIED`, reasons `""`; row `deny` (the region is the row's) |
| P5 | `P_ALLOW`, `P_NO_EXT`, `P_NO_UNT`, taint `["untrusted", "extracted"]`, run `r_5` | `LLM_DENIED`, `reasons` `t-no-extracted,t-no-untrusted`; the row's reasons are the array |
| P6 | `P_ALLOW`, principal `{ ...CAROL, tenantId: "tenant_b", userId: "u_mal" }`, run `r_6` | `LLM_DENIED`, reasons `platform-cross-tenant-forbid`; row `deny` |
| P7 | `providers.get` answers `null`, providerId `nope`; counting `check` and `resolveProvider` | `E("LLM_PROVIDER_NOT_FOUND", { id: "nope" })`; both counts 0; no row (none of P7 to P14 writes a row) |
| P8 | provider state `disabled` | `E("LLM_PROVIDER_REFUSED", { reason: "disabled" })` |
| P9 | `adapters: { anthropic: anthropicProvider }` and kind `ollama`; the same table and kind `constructor` | `E("LLM_ADAPTER_MISSING", { kind: "ollama" })`; `{ kind: "constructor" }` |
| P10 | `resolveProvider` answers `null` | `E("LLM_CREDENTIAL_MISSING", { id: "claude" })` |
| P11 | `providers.get` rejects `Error("db down SECRET")` | `E("LLM_UNAVAILABLE", { reason: "provider_lookup" })` |
| P12 | `resolveProvider` rejects `Error("db down SECRET")` | `E("LLM_UNAVAILABLE", { reason: "credential_lookup" })` |
| P13 | `request.messages` `[]`; a counting `check` | `E("LLM_REQUEST_INVALID", { field: "messages", reason: "empty" })`; the check ran 0 times |
| P14 | `check` rejects `Error("engine SECRET")` | `E("LLM_UNAVAILABLE", { reason: "policy_unavailable" })` |
| P15 | `check` answers `allow`, id `dec_x`, reasons `["t-allow-llm"]`, errors `["boom"]` and a permit, run `r_15` | `E("LLM_DENIED", { decisionId: "dec_x", reasons: "t-allow-llm" })`; row `deny`, errors `["boom"]`, reasons `["t-allow-llm"]`, permit null |
| P16 | `check` answers `allow`, id `dec_np`, no permit, run `r_16` | `E("LLM_UNAVAILABLE", { reason: "permit_missing" })`; the row stays: `allow`, permit null |
| P17 | the pool's `connect` rejects `Error("db down SECRET")` | `E("LLM_UNAVAILABLE", { reason: "decision_unrecorded" })` |
| P18 | `check` answers `allow`, id `dec_np` (already recorded by P16), a permit, run `r_18` | `E("LLM_UNAVAILABLE", { reason: "decision_unrecorded" })`; no row for `r_18` |

After P1 to P18 the table holds exactly 8 rows (`r_1` to `r_6`, `r_15`, `r_16`).

## Send rows (S: `src/llm/send.db.test.ts`, scenarios "A prepared call streams through the broker with its call id and its credential" and "A prepared call is sent once, unaltered and while fresh")

Real gateway over the `rig`. `D_A` is the digest of part 1.

| # | Call | Result |
|---|---|---|
| S1 | `callProvider(deps, input(), { callId: "run1:n1:1:1", attempt: 1 })` then `collectEvents(outcome.events)` | `status` 200, `decisionId` the `decision_id` of the row of `r_1`; the result of part 1 row C1; `fake.calls()` deep-equals `[{ seq: 1, shape: "anthropic_messages", path: "/v1/messages", host: "llm.fake.test", model: "claude-x", stream: true, callHeader: "run1:n1:1:1", authSeen: "x-api-key", bodySha256: D_A, system: "S-A", user: "U-A", schemaKeys: [], ruleId: null, status: 200 }]`; `egress.requests()` holds one record (`allowed`, status 200, `serviceId` `S1`, `bodySha256` `D_A`, header `x-api-key` `[credential]`, header `x-ursitoare-call` `run1:n1:1:1`, no `authorization`, no `cookie`); `egress.issued()` holds one token (`serviceId` `S1`, ttl 60); `kv-anthropic-7c1d` is in none of `JSON.stringify` of the fake's calls, the egress requests and the result |
| S2 | `prepareCall` (run `r_2`), then `sendCall(deps, { ...prepared }, { callId: "c9", attempt: 1 })` | `E("LLM_REQUEST_INVALID", { reason: "not_prepared" })`; the fake's call count and the issued-token count are unchanged |
| S3 | the prepared call of S2 after `prepared.built.body[0] = 0x58`; `sendCall(..., { callId: "c1", attempt: 1 })`; then `sendCall` again with `c2` | the first answers with `decisionId` equal to `prepared.decisionId` and the fake's new record has `callHeader` `c1` and `bodySha256` equal to `prepared.bodyDigest` (`D_A`); the second is `E("LLM_REQUEST_INVALID", { reason: "sent" })` with one fake record and one token more than before S2 |
| S4 | a prepared call (run `r_4`): `sendCall` with `{ callId: "a b", attempt: 1 }`, then with `{ callId: "fine", attempt: 1 }`; the same for run `r_5` with `{ callId: "ok", attempt: 0 }` | `E("LLM_REQUEST_INVALID", { reason: "tag" })`, then `{ reason: "sent" }` (a refused send marks the call sent), twice |
| S5 | `callProvider(deps, input({ runId: "r 6" }), { callId: "ok", attempt: 1 })` | `E("LLM_REQUEST_INVALID", { reason: "tag" })` (a space in the run id); S4 and S5 leave the fake's call count unchanged |
| S6 | `clock` is a variable: `prepareCall` (run `r_7`) at `T0`, `sendCall` at `T0` + 60,000 ms | `status` 200, events read |
| S7 | `prepareCall` (run `r_8`) at `T0` + 60,000 ms, `sendCall` at `T0` + 120,001 ms | `E("LLM_REQUEST_INVALID", { reason: "expired" })`; the fake's call count is unchanged |
| S8 | `callProvider` over a gateway double that records the options of `sendStream`, with no `signal` and no `limits`; then with `signal: ac.signal` and `limits: { maxBytes: 2048 }` | the options are `{}`; then `{ signal: ac.signal, limits: { maxBytes: 2048 } }` |
| S9 | `await import("./index.ts")`; `callProvider` on a call the policy denies | the values `collectEvents`, `parseSse`, `invokeLlmRequest`, `prepareCall`, `sendCall`, `callProvider`, `defaultAdapters` are functions and `anthropicProvider` an object; the denied call throws `LLM_DENIED` as in P2 and the double saw 0 calls |

## Failure rows (F: `src/llm/failures.db.test.ts`, scenario "Each status and each gateway or stream failure maps to its code and stage")

A gateway double: `requestToken` answers `{ serviceId: S1, expiresAt: 1 }`, `sendStream` answers `{ status, headers: {}, body, cancel }` with a counting `cancel` and a body that counts its pulls, or rejects as the row says. `MARKER` = `MARKER-7f3a` is in `request.system`, `request.messages[0].content`, every status row's error body and every `GatewayError` message of the double; `noText` asserts it is in no `message`, no `details` and no `JSON.stringify` of the error.

| # | Double | Result |
|---|---|---|
| F1 | status 199, 301, 302, 400, 404, 500, 503; 401, 403; 429 (each with the body `{"error":"MARKER-7f3a"}`) | `LLM_PROVIDER_ERROR`; `LLM_PROVIDER_REFUSED`; `LLM_RATE_LIMITED`; each with `details` `{ status: "<n>" }`, `cancel` called once, the body pulled 0 times |
| F2 | status 200 and 204 with an empty body | `callProvider` answers with that `status`; `collectEvents` of the 204 throws `no_stop` |
| F3 | `requestToken` rejects `GATEWAY_UNAVAILABLE` `{ stage: "token" }`; rejects `GATEWAY_TOKEN_REFUSED` | `E("LLM_UNAVAILABLE", { stage: "token" })` twice; `sendStream` is not called |
| F4 | `sendStream` rejects `GATEWAY_UNAVAILABLE` `{ stage: "header" }` and `{ stage: "send" }` | `{ stage: "header" }`, `{ stage: "send" }` |
| F5 | `sendStream` rejects `GATEWAY_PERMIT_MISMATCH` `{ field: "path" }` and `GATEWAY_PERMIT_FOREIGN` | `E("LLM_UNAVAILABLE", { stage: "permit" })` twice |
| F6 | `sendStream` rejects `GATEWAY_INVALID` `{ reason: "limits" }`; rejects `TypeError("boom MARKER-7f3a")` | `E("LLM_REQUEST_INVALID", { reason: "limits" })`; `E("LLM_UNAVAILABLE", { stage: "send" })` |
| F7 | status 200 and a body that yields the `message_start` event of `NINE` and then errors with `GATEWAY_UNAVAILABLE` `{ stage: "idle" }`; `{ stage: "budget" }`; `GATEWAY_RESPONSE_TOO_LARGE` `{ limit: "8" }`; `Error("x MARKER-7f3a")` | `collectEvents(outcome.events)` rejects `E("LLM_UNAVAILABLE", { stage: "idle" })`; `{ stage: "budget" }`; `E("LLM_STREAM_INVALID", { reason: "too_large" })`; `E("LLM_UNAVAILABLE", { stage: "body" })`; `cancel` called at least once in each |
| F8 | status 200 and a body of two `message_start` events (models `m1`, `m2`); the consumer `break`s after the first event | the one event is `{ type: "snapshot", model: "m1" }`; `cancel` count 1; then `outcome.cancel()` resolves and the count is 2 |
| F9 | the real gateway over the `rig`: read one event of a fresh call, `break`, `await outcome.cancel()` | the first event is `{ type: "snapshot", model: "claude-x" }`; `cancel()` resolves with no error |

Derived, not run on this disk: the exit-11 streaming rung and the real-provider legs (STACK-ONLY rows of `add-exit11-ladder` and `add-llm-openai-ollama`), and any run against the real Mintkey broker, vault and proxy.
