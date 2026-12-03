# Test plan: prepareCall, the fake LLM and the send

Run with `pnpm run test <path>`. The helpers are local to each test file; no `test/support/` file is new (the fake's option is an edit, `tasks.md` task 4).

## Constants and helpers

- Database: `db = await withTestDatabase()`, `{ a } = await seedTwoTenants(db)`; decision rows are read through `withTenantTx(db.ownerPool, a, ...)` from `ursitoare.policy_decision` (`run_id`, `decision`, `permit`, `decision_id`).
- `RQ` `{ model: "claude-x", system: "S", messages: [{ role: "user", content: "contract ping" }], maxTokens: 16 }`; `S1` `0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11`; `T0` `2026-12-01T10:00:00.000Z`; `PRINCIPAL` `{ tenantId: "tenant_a", userId: "u_carol", kind: "human", roles: ["tenant_admin"], teams: ["finance"] }`.
- `CLAUDE` `{ id: "claude", kind: "anthropic", origin: "https://llm.fake.test", local: false, region: "eu", state: "active", noKeyNeeded: false, registeredBy: "u_carol", registeredAt: "2026-12-01T09:00:00.000000Z" }` (no `basePath`); `withPath(p)` is `{ ...CLAUDE, basePath: p }`; `OAI` is `{ ...CLAUDE, id: "oai", kind: "openai_chat", basePath: "/openai" }`.
- `input(over)` `{ ctx: a, principal: PRINCIPAL, flow: { id: "rf-1-core", ownerTeam: "finance" }, nodeId: "extract", nodeKind: "llm.extract", providerId: "claude", modelAlias: "production", modelProfile: null, taint: ["untrusted"], runId: "r_1", request: RQ, ...over }`.
- `deps(over)` is the `deps` of `src/llm/prepare.db.test.ts` of `add-llm-call-path`: `{ pool: db.appPool, policy, gateway, adapters: defaultAdapters(), services: { resolveProvider: async () => ({ serviceId: S1, origin: "https://llm.fake.test" }) }, providers: { get: async (_c, id) => PROVIDERS[id] ?? null }, clock: fixedClock(T0), ...over }` with `PROVIDERS` the doubles the row names. `policy` is a `createPolicyEngine` whose only tenant policy is `@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);` (no `context`, no `args` and no backslash: it passes the whole-argument rule of `add-arg-precision`), each engine of a file with its own id seed. A counting wrapper records the calls of `policy.check`, `providers.get` and `resolveProvider`.
- `argsGateway()` is a `Gateway` whose `requestToken` resolves `{ serviceId: S1, expiresAt: 1800000000 }` and whose `sendStream` pushes its `permit` and `request` to `sent` and rejects `Error("offline")`; `recordingGateway()` pushes the name of any call to `calls` and rejects `Error("offline")`.
- `E(code, details)` asserts `instanceof LlmError`, the `code` and the whole `details` by strict equality.
- `D(x)` is the lowercase hex sha256 of the bytes `x`.

## Prepare rows (`C`, `src/llm/base-path-prepare.db.test.ts`)

Every row uses `recordingGateway` except C4 and asserts `calls` is `[]`; "rows" means the `policy_decision` rows of the run id.

| Row | Setup | Result |
|---|---|---|
| C1 | provider `CLAUDE` (no base path), run `r_1` | returns `{ provider, built, bodyDigest, decisionId }`; `built.path` `/v1/messages`; the one check ran with `egress` `{ method: "POST", host: "llm.fake.test", path: "/v1/messages", bodyDigest: D(built.body), serviceId: S1, ttlSeconds: 60 }`; one row `allow` with that permit |
| C2 | `withPath("/zen")`, run `r_2` | `built.path` `/zen/v1/messages`; `built.method`, `built.headers` and `built.body` equal `anthropicProvider.build(RQ)`'s; `bodyDigest` equals C1's; the check's `egress` and the row's permit are `{ POST, llm.fake.test, /zen/v1/messages, <that digest>, S1, 60 }`; `anthropicProvider.build(RQ).path` is still `/v1/messages` |
| C3 | `OAI` with `input({ providerId: "oai", runId: "r_3" })` and `adapters: defaultAdapters()` | `built.path` `/openai/v1/chat/completions`; the check's `egress.path` the same; `bodyDigest` equals `D(built.body)` |
| C4 | `withPath("/zen")`, `argsGateway()`, `callProvider(deps, input({ runId: "r_4" }), { callId: "run1:n1:1:1", attempt: 1 })` | rejects `E("LLM_UNAVAILABLE", { stage: "send" })`; `sent` holds one entry: `permit.path` `/zen/v1/messages` and `request` `{ method: "POST", origin: "https://llm.fake.test", path: "/zen/v1/messages", headers: <the adapter's>, body: <its bytes> }`, so `request.path` equals `permit.path` |
| C5 | stored `basePath` `/a/../b`, `/..`, `/a//b`, `/a/`, the empty string, `"/" + "a".repeat(129)`, `/a b`, `7`; counting wrapper; run `r_5` each | `E("LLM_REQUEST_INVALID", { field: "basePath", reason: "bad_value" })` eight times; `policy.check` and `resolveProvider` called 0 times; no row for `r_5`; `calls` `[]` |
| C6 | `{ ...withPath("/a/../b"), state: "disabled" }` | `E("LLM_PROVIDER_REFUSED", { reason: "disabled" })` |
| C7 | `adapters: {}` with `withPath("/a/../b")` | `E("LLM_REQUEST_INVALID", { field: "basePath", reason: "bad_value" })` |
| C8 | `adapters: {}` with `withPath("/zen")` | `E("LLM_ADAPTER_MISSING", { kind: "anthropic" })`; no row |

## Fake rows (`F`, `src/llm/base-path-send.db.test.ts`; the fake alone, requests by `fetch`)

A request is `POST <origin><path>` with headers `x-api-key: k`, `anthropic-version: 2023-06-01`, `content-type: application/json` and the body `{"model":"m","max_tokens":8,"messages":[{"role":"user","content":"hi"}]}`. `FAKE` is `startFakeLlm({ basePath: "/zen", fallback: { text: "hi" } })`.

| Row | Step | Result |
|---|---|---|
| F1 | `FAKE`, path `/zen/v1/messages` | 200; `calls()` holds one entry with `shape` `anthropic_messages` and `path` `/zen/v1/messages` |
| F2 | `FAKE`, paths `/v1/messages`, `/zen/zen/v1/messages`, `/zenx/v1/messages`, `/zen`, `/ZEN/v1/messages`, `/zen//v1/messages` | each 404 with the body `{"error":"not_found"}`; `calls()` still holds one entry |
| F3 | `FAKE`, path `/zen/v1/messages?x=1` | 200 |
| F4 | `startFakeLlm({ fallback: { text: "hi" } })`: paths `/v1/messages`, `/zen/v1/messages` | 200; 404 `{"error":"not_found"}` |
| F5 | `startFakeLlm({ basePath })` for each of the eighteen `BAD_PATHS` of `test-plan.md` and for `7` | each start rejects with an `Error` whose `message` is `fake_llm_bad_base_path` (nineteen) |

## Send rows (`X`, the same file; the fake behind the fake egress and the real gateway)

Rig: `egress = startFakeEgress({ now: () => new Date(T0) })` with `addUpstream("llm.fake.test", fake.origin)`; `fake = startFakeLlm({ basePath: "/zen", fallback: { text: "hello world", usage: { input: 11, output: 2 } } })`; the key goes into the fake vault through `createVaultWriter({ url: egress.vaultUrl, identity: egress.vaultAdmin.identity, token: new Secret(egress.vaultAdmin.token) }, { logger }).putCredential({ tenantId: mintkeyTenantId("tenant_a"), serviceId: S1, authScheme: "API_KEY_HEADER", value: utf8("kv-anthropic-7c1d"), headerName: "x-api-key", callerActorId: "u_carol", targetUrl: "https://llm.fake.test" })`; `gateway = createGateway({ brokerUrl: egress.brokerUrl, proxyUrl: egress.proxyUrl, brokerToken: new Secret(egress.brokerServiceToken), agentId: "ursitoare-engine", vault: null }, { clock, logger })`. The fake's own origin is `http://127.0.0.1:<port>`; the call's origin is `https://llm.fake.test`, which the fake egress routes to it. Stack target of the same call: `https://llm.fake.test` behind the real proxy (no stack row here).

| Row | Step | Result |
|---|---|---|
| X1 | provider `withPath("/zen")`, `callProvider(deps, input({ runId: "r_6" }), { callId: "run1:n1:1:1", attempt: 1 })`, then `collectEvents(outcome.events)` | `status` 200; `text` `hello world`; `usage` `{ inputTokens: 11, outputTokens: 2 }`; `fake.calls().map((c) => [c.shape, c.path, c.host, c.callHeader, c.authSeen, c.status])` is `[["anthropic_messages", "/zen/v1/messages", "llm.fake.test", "run1:n1:1:1", "x-api-key", 200]]` |
| X2 | provider `withPath("/other")`, a new run `r_7` | rejects `E("LLM_PROVIDER_ERROR", { status: "404" })`; `fake.calls()` still holds the one call of X1 |

## Leg rows (`Y`, `test/support/stack/real-provider-base-path.test.ts`)

Fixtures as `add-llm-openai-ollama` § A leg over the fakes: `OC` `{ origin: "https://llm.fake.test", model: "free-model-x" }`; `egress = startFakeEgress()`; `egress.addUpstream("llm.fake.test", llm.origin)`; `deps` `{ target }` from the egress; a key file `K1` for `openai_chat`; `run(env, ["run"], deps)`. `llm` is `startFakeLlm({ basePath: "/zen", fallback: { text: "fake reply from the stack", usage: { input: 11, output: 6 } } })` except in Y4.

| Row | Setup | Result |
|---|---|---|
| Y1 | `legProblems({ openai_chat: { ...OC, basePath: "/zen" } })` | `[]` |
| Y2 | `basePath` `/a/../b`, `zen`, `/zen/`, `7`, the empty string | `["openai_chat: basePath refused"]` each |
| Y3 | `run` with `openai_chat: { ...OC, basePath: "/zen" }` | exit 0; stdout `real-provider openai_chat: ok; tokens 11/6`; `llm.calls()` one call: shape `openai_chat`, path `/zen/v1/chat/completions`, `callHeader` `real-provider:openai_chat`; one stored credential with `targetUrl` `https://llm.fake.test` |
| Y4 | the same config against `startFakeLlm({ fallback: ... })` (no base path) | exit 1; stdout `real-provider openai_chat: status 404`; no call recorded |
