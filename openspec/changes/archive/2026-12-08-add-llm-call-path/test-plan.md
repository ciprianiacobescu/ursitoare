# Test plan: add-llm-call-path (part 1: stream, collector, adapter, request, schema, inventory)

Part 2 is `test-plan-call.md`. Every row ran on 2026-12-01 against a scratch implementation of `design.md`, except rows marked derived. Test shape and names are those of the `tasks.md` opening paragraph (`assert.equal(typeof <function under test>, "function")`, `attempt` sync, `settle` async, `finally`). Run with `pnpm run test <path>`.

## Constants and helpers (local to each test file; no `test/support/` file is new)

- `bytesStream(text, cuts?)` = a `ReadableStream<Uint8Array>` of the UTF-8 bytes of `text`, cut at the offsets `cuts` (one byte per chunk for `"all"`); `drain(it)` = everything `it` yields as an array.
- `TEXT_A` = `"event: a\ndata: x\n\n:comment\ndata: y\ndata: z\n\n"` (44 bytes). `ev(type, o)` = `"event: " + type + "\ndata: " + JSON.stringify(o) + "\n\n"`.
- `RQ` = `{ model: "claude-x", system: "S-A", messages: [{ role: "user", content: "U-A" }], maxTokens: 64 }`. `RQ_A` = `{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}` (110 bytes), the request body of the fake LLM's own fixture. `SCHEMA_S` = `{"type":"object","properties":{"vendor":{"type":"string"},"amount":{"type":"number"}},"required":["vendor"]}`.
- `NINE` = the nine events of the fake LLM's Anthropic answer for `hello world` (deltas `hell`, `o wo`, `rld`; usage 11 and 2): `message_start` (`message` `{ id: "msg_fake_1", type: "message", role: "assistant", content: [], model: "claude-x", stop_reason: null, stop_sequence: null, usage: { input_tokens: 11, output_tokens: 1 } }`), `content_block_start` (index 0, an empty text block), `ping`, three `content_block_delta` (`delta` `{ type: "text_delta", text }`), `content_block_stop`, `message_delta` (`delta` `{ stop_reason: "end_turn", stop_sequence: null }`, `usage` `{ output_tokens: 2 }`) and `message_stop`, each built with `ev`.
- `D_A` = sha256 of `RQ_A` = `4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06`.

## Stream rows (E: `src/llm/sse.test.ts`, scenario "Events split at any byte boundary and an oversized event is refused")

| # | Input | Result |
|---|---|---|
| E1 | `TEXT_A` whole; cut in two at each offset 0 to 44 (45 runs); one byte per chunk | each run `[{ event: "a", data: "x" }, { event: null, data: "y\nz" }]` |
| E2 | `"event: a\r\ndata: x\r\n\r\ndata: q\r\n\r\n"` and `"data: 1\r\rdata: 2\n\n"`, one byte per chunk (a CR and its LF are split) | `[{ a, x }, { null, q }]`; `[{ null, "1" }, { null, "2" }]` |
| E3 | `"data: h\u00e9llo \u20ac\n\n"`, one byte per chunk | `[{ event: null, data: "héllo €" }]` |
| E4 | `"data:v\n\n"`; `"data\n\n"`; `"data:  two\n\n"`; `"data: a\ndata:\ndata: c\n\n"`; `"\n\n\ndata: z\n\n"` | one event each, `event` null, data `v`; `""`; ` two`; `"a\n\nc"`; `z` |
| E5 | `"id: 7\nretry: 5\nevent: e\ndata: k\n\n"`; `"event: a\n\n"`; `"data: x\n"`; `""` | `[{ e, k }]`; `[]`; `[]`; `[]` |
| E6 | `"data: " + 1048569 × "x" + "\n\n"` in 65,536-byte chunks | one event of 1,048,569 characters |
| E7 | the same with 1,048,570 × `x`; and `"data: " + 1,048,576 × "x"` with no line end | `LLM_STREAM_INVALID` `{ reason: "event_too_large" }` each |
| E8 | a source that gives `"data: a\n\ndata: b\n\n"` forever and counts `cancel`; `break` after the first event | `[{ null, "a" }]`, `cancel` count 1 |
| E9 | a source that gives `"data: a\n\n"` and then errors with `boom` | yields `{ null, "a" }`, then rejects with that same object (`===`) |

## Collect rows (C: `src/llm/collect.test.ts`, scenario "Events fold into text, usage and a stop, and a bad stream is refused")

Events by hand: `S(m)` snapshot, `T(d)` text, `U(i, o)` usage, `P(r)` stop, `X` = `{ type: "error", code: "overloaded_error", message: "Overloaded SECRET-PROMPT" }`.

| # | Events | Result |
|---|---|---|
| C1 | `S("claude-x") U(11,1) T("hell") T("o wo") T("rld") U(null,2) P("end_turn")` | `{ text: "hello world", snapshotReported: "claude-x", usage: { inputTokens: 11, outputTokens: 2 }, stopReason: "end_turn" }` |
| C2 | `S("a") S("b") T("x") P("stop")` | `snapshotReported` `b`, `text` `x`, `usage` `null` |
| C3 | `T("a") P("end_turn")` | `{ text: "a", snapshotReported: null, usage: null, stopReason: "end_turn" }` |
| C4 | `U(null,9) P("max_tokens")` | `usage` `null`, `text` `""`, `stopReason` `max_tokens` |
| C5 | `S("m") U(3,1) X` | throws `LLM_STREAM_INVALID` `{ reason: "error_event" }`; `message` and `JSON.stringify(details)` lack `SECRET-PROMPT` and `overloaded_error` |
| C6 | `S("m") T("a")` | throws `LLM_STREAM_INVALID` `{ reason: "no_stop" }` |
| C7 | no events | throws `{ reason: "no_stop" }` |
| C8 | a source that yields `T("a")` and then throws `LlmError` `LLM_UNAVAILABLE` `{ stage: "idle" }` | the same object is rethrown |

## Build rows (B: `src/llm/anthropic-build.test.ts`, scenario "The request is exact, the table holds the adapter and a bad request is refused")

`HDR` = `{ "content-type": "application/json", accept: "text/event-stream", "anthropic-version": "2023-06-01" }` (deep-equal, three keys).

| # | `build(...)` | Result |
|---|---|---|
| B1 | `RQ` | `method` `POST`, `path` `/v1/messages`, headers `HDR`, body the UTF-8 of `RQ_A` (110 bytes), sha256 `D_A` |
| B2 | `RQ` and `temperature: 0` | body `RQ_A` with `,"temperature":0` before the last `}`, sha256 `3dd3c93aef596ceee6cd332ec77992a55e7af58677a1c678c3fb078e47ec7de6` |
| B3 | `RQ` and `jsonSchema: SCHEMA_S` | `system` is `S-A`, a blank line, `Reply with one JSON object and no other text. The object must match this JSON Schema: ` and `SCHEMA_S`; sha256 `b0efeb8d7fdf6f500f46acc97e906307f3aeed1f328b3b8150e00bdda76791d8` |
| B4 | `RQ` with `system: ""` and `jsonSchema: { type: "object" }` | `system` is the paragraph and `{"type":"object"}` only, with no leading line end; `jsonSchema: null` adds nothing |
| B5 | messages user `U1`, assistant `A1`, user `U2`, `system` `S-A`, `temperature` 0.5 | the three messages in order; sha256 `89e42a8ddb8d4be478911540907cec902779b74d1042449769b553d1bbf5619f` |
| B6 | the bodies of B1 to B5 | the keys of each parsed body are `model, max_tokens, system, messages, stream` (`temperature` last in B2 and B5); no body text holds `tools`, `tool_choice`, `mcp_servers`, `container` or `web_search`; no header name is `authorization`, `x-api-key` or `cookie` |
| B7 | `messages: []`; `maxTokens` 0, 1.5, `-1`; `temperature` 1.5, `NaN`, `-0.1` | `LLM_REQUEST_INVALID` `{ field: "messages", reason: "empty" }`; `{ field: "maxTokens", reason: "bad_value" }` three times; `{ field: "temperature", reason: "bad_value" }` three times |
| B8 | `defaultAdapters()` twice | `.anthropic === anthropicProvider`, whose `kind` is `anthropic`, in both; two distinct table objects |

## Event rows (V: `src/llm/anthropic-events.test.ts`, scenario "The documented stream events map to snapshot, text, usage and stop")

Each text is fed through `bytesStream` 7 bytes at a time to `anthropicProvider.events`.

| # | Text | Events |
|---|---|---|
| V1 | `NINE` | `{ snapshot, claude-x }`, `{ usage, 11, 1 }`, `{ text, hell }`, `{ text, o wo }`, `{ text, rld }`, `{ usage, null, 2 }`, `{ stop, end_turn }` (seven) |
| V2 | `ev("error", { type: "error", error: { type: "overloaded_error", message: "m" } })` then `ev("error", { type: "error" })` | `{ error, overloaded_error, "m" }`, `{ error, unknown, "" }` |
| V3 | `ping`, `content_block_start`, `content_block_stop`, `message_stop`, `ev("zzz", { type: "zzz" })`, a `content_block_delta` with `delta.type` `input_json_delta`, and `data: 5` | none |
| V4 | `"event: x\ndata: {nope\n\n"` | throws `LLM_STREAM_INVALID` `{ reason: "bad_json" }` |
| V5 | `message_start` (model `m`) with `usage` `{ input_tokens: -1, output_tokens: 1.5 }`, then `message_delta` with `usage.output_tokens` `"3"` and `stop_reason` `null`; `message_start` with no `message`, then `message_delta` with `stop_reason` `max_tokens` and no `usage` | `{ snapshot, m }`, `{ usage, null, null }`, `{ usage, null, null }`, no `stop`; then `{ stop, max_tokens }` only |
| V6 | `collectEvents` over V1 | the result of C1 |

## Request rows (Q: `src/llm/request.test.ts`, scenario "The request is exact for each input")

`IN` = ctx `tenant_a`, principal `{ tenantId: "tenant_a", userId: "u_carol", kind: "human", roles: ["author"], teams: ["finance"] }`, flow `{ id: "rf-1-core", ownerTeam: "finance" }`, `nodeId` `extract`, `nodeKind` `llm.extract`, `providerId` `claude`, `region` `eu`, `modelAlias` `production`, `modelProfile` `null`, `taint` `["untrusted"]`, `egress` `EG` = `{ method: "POST", host: "llm.fake.test", path: "/v1/messages", bodyDigest: D_A, serviceId: S1, ttlSeconds: 60 }` (`S1` = `0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11`).

| # | Call | Result |
|---|---|---|
| Q1 | `invokeLlmRequest(IN)` | `action` `invoke_llm`; `principal` `{ type: "User", id: "tenant_a/u_carol" }`; `resource` `{ type: "Block", id: "tenant_a/rf-1-core/extract" }`; `context` `{ args: { model_alias: "production" }, taint: ["untrusted"], provider: "claude", region: "eu", run_initiator: entityRef("User", "tenant_a/u_carol") }`; `egress` `EG`; `entities` in order: `userEntity(principal)`; the `Block` (attrs `{ tenant: "tenant_a", kind: "llm.extract", flow: entityRef("Flow", "tenant_a/rf-1-core") }`); the `Flow` `tenant_a/rf-1-core` (`{ tenant: "tenant_a", owner_team: entityRef("Team", "tenant_a/finance"), reviewed: false }`); the `Team` `tenant_a/finance` (`{ tenant: "tenant_a" }`); the last three with `parents` `[]` |
| Q2 | `IN` with `modelProfile: "careful@production"` | `context.args` `{ model_alias: "production", model_profile: "careful@production" }` |
| Q3 | `IN` with `egress: null` | no `egress` key; the rest equals Q1 |
| Q4 | `IN` with `taint: []`; `IN.taint` `["a"]` then mutated after the call | `[]`; the request keeps `["a"]` and is not the input array |
| Q5 | `IN` with `principal.tenantId` `tenant_b` | the user entity and `principal` carry `tenant_b/u_carol`; `resource` stays `tenant_a/...` |

## Schema rows (M: `src/pdp/cedar-schema-llm.test.ts`, scenario "The LlmArgs type names the model alias and a policy can read it")

`ALIAS_POLICY` = `@id("t-prod-alias") permit (principal, action == Action::"invoke_llm", resource) when { context.args has model_alias && context.args.model_alias == "production" };`. `createPolicyEngine({ srcDir: defaultSrcDir(), tenantPolicies: [{ id: "t-prod-alias", layer: "tenant", text: ALIAS_POLICY }], clock, ids, logger })` with `clock` `fixedClock("2026-12-01T10:00:00.000Z")`.

| # | Step | Result |
|---|---|---|
| M1 | `buildSchema().split("\n")` | exactly one line equals `type LlmArgs = { model_profile?: String, model_alias?: String, tools?: Set<String> };` |
| M2 | the engine checks the Q1 request; then with `modelAlias: "staging"` | `allow`, reasons `["t-prod-alias"]`, errors `[]`; `deny`, reasons `[]` |
| M3 | `ALIAS_POLICY` and the policy texts of `test-plan-call.md` § Policies | none holds a backslash (`/\\/`) or a `context` not followed by `.` (`/\bcontext\b(?!\.)/`) |
| M4 | `ACTIONS.invoke_llm.cedar` | `action invoke_llm appliesTo { principal: User, resource: [Tenant, Block], context: { args: LlmArgs, taint: Set<String>, provider: String, region: String, run_initiator?: User } };` (unchanged) |

## Arch rows (A: `src/llm/egress-site.test.ts`, scenario "src/llm/egress.ts is the one egress site of llm")

`THREE`, `FOUR`, `FIVE` are the inventories of three, four and five paths (sorted); `snap` = `readSnapshot()`.

| # | Step | Result |
|---|---|---|
| A1 | `checkEgressSites(snap, FIVE)`; `checkEgressSites(snap, FOUR)`; `checkEgressSites(snap, THREE)` filtered to files under `src/tools/` | `[]`; one violation `{ code: "ARCH_EGRESS_SITE", file: "src/llm/egress.ts", line, message: "src/llm/egress.ts imports the gateway; add it to the egress-site inventory in test/arch/egress-sites.test.ts with the policy check it follows" }`; one for `src/tools/mcp/discover.ts` (its message likewise) |
| A2 | the paths of the non-test files of `snap` under `src/llm/` that have an import (`!typeOnly`) which `resolveSpecifier` resolves to `src/gateway/index.ts` | `["src/llm/egress.ts"]` |
| A3 | `checkNetwork(snap)` and `checkModuleGraph(snap)`, each filtered to files under `src/llm/` | `[]` and `[]` |

Derived, not run: M2 and M3 at the base schema (they throw `PDP_POLICY_INVALID`, their red state).
