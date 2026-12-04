# Test plan for add-fake-llm-provider (part 1: constants, refusals, records, egress)

Every row ran on 2026-12-01 against a scratch implementation of `design.md` on Node 24.22.2 (main@65a542e3 with only openspec files changed since 96332d54), sent with `node:http` (`fetch` ignores `Host`); digests were computed with `node:crypto` from the texts below. Part 2 is `test-plan-wire.md`. Answers are compared as parsed JSON unless a row says text.

## Constants and builders

- `K_A` = headers `x-api-key: k-a-4f2c` and `anthropic-version: 2023-06-01`; `K_B` = `authorization: Bearer k-b-91d7`. `H(extra)` = `host: llm.fake.test`, `content-type: application/json` and `extra`. A shape's credential: `anthropic_messages` `K_A`, `openai_responses` and `openai_chat` `K_B`, `ollama_chat` none.
- `post(origin, path, headers, body)` answers `{ status, headers, text }`; a stream test also reads events as they arrive (an event ends at its blank line, or at `\n` for NDJSON) and records the arrival time of each.
- `F0` = `startFakeLlm({ fallback: { text: "hello world", usage: { input: 11, output: 2 } } })`. `F1` = `startFakeLlm()`; on F1 a request that passes every check answers 404 `{"error":"fake_llm_no_rule"}`, written **pass** below, so the first task's file stays green when later tasks add answers.
- Bodies, as exact texts (`S` is `{"type":"object","properties":{"vendor":{"type":"string"},"amount":{"type":"number"}},"required":["vendor"]}`):

| Name | Text | sha-256 (used by Q1) |
|---|---|---|
| `RQ_A` | `{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}` | |
| `RQ_A0` | `RQ_A` with `"stream":false` | |
| `RQ_C` | `{"model":"gpt-x","messages":[{"role":"system","content":"S-C"},{"role":"user","content":"U-C"}],"max_tokens":64,"stream":true,"stream_options":{"include_usage":true}}` | |
| `RQ_C1` | `RQ_C` without `,"stream_options":{"include_usage":true}` | |
| `RQ_C0` | `RQ_C1` with `"stream":false` | |
| `RQ_R` | `{"model":"gpt-r","instructions":"S-R","input":[{"role":"user","content":"U-R"}],"max_output_tokens":64,"stream":true}` | |
| `RQ_R0` | `RQ_R` with `"stream":false` | |
| `RQ_O` | `{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}]}` | |
| `RQ_O0` | `RQ_O` with `,"stream":false` before the last `}` | |
| `RB_A` | `RQ_A` with `,"temperature":0` before the last `}` | `3dd3c93aef596ceee6cd332ec77992a55e7af58677a1c678c3fb078e47ec7de6` |
| `RB_C` | `RQ_C` with `,"response_format":{"type":"json_schema","json_schema":{"name":"output","schema":S,"strict":true}}` before the last `}` | `3f16f68b3ab7166c0311a6b338463225079bb845e2a0fe9d37e8925b984f0d5a` |
| `RB_R` | `RQ_R` with `,"text":{"format":{"type":"json_schema","name":"output","schema":S,"strict":true}}` before the last `}` | `b96bc42285458cbd6649ef98b34a280827515d0ae29b0cf60c001f1d077532dc` |
| `RB_O` | `{"model":"qwen3:0.6b","messages":[{"role":"system","content":"S-O"},{"role":"user","content":"U-O"}],"stream":true,"options":{"num_predict":64,"temperature":0},"format":S,"think":false}` | `e9f09055f0c3a372217d8f10003f929bcfb282bcc1887aeadff016fa01d8427c` |

- `pad(n)` = `{"model":"m","max_tokens":1,"messages":[{"role":"user","content":"` + `x` repeated + `"}]}` with exactly `n` bytes. The empty-body digest is `e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855`.

## Refusal rows (F1 unless stated; `/v1/messages` carries `K_A`, otherwise the shape's credential)

| # | Request | Answer |
|---|---|---|
| T1 | `RQ_A0` with host `evil.test` | 421 `{"error":"misdirected_request"}`, `x-fake-llm-auth` `x-api-key`, `calls()` `[]` |
| T2 | host `127.0.0.1:1`; then host `127.0.0.1:<port>`; then `LLM.FAKE.TEST` | 421; pass; pass |
| T3 | `/v1/nope`; `/v1/messages?x=1` with `RQ_A0` | 404 `{"error":"not_found"}`; pass |
| T4 | GET `/v1/messages`; GET `/v1/nope`; GET `/v1/messages` with host `evil.test` | 405 `{"error":"method_not_allowed"}` with `allow: POST`; 404; 421 |
| T5 | `K_A` plus `authorization: Bearer x` and `x-ursitoare-call: run1:n1:1:1`, `RQ_A0` | 400 `{"error":"two_credentials"}`, `x-fake-llm-auth` `x-api-key`, `x-fake-llm-call` `run1:n1:1:1`; record: `seq` 1, `authSeen` `x-api-key`, `status` 400, `model` `""`, `stream` false, `system` `""`, `user` `""`, `schemaKeys` `[]`, `ruleId` null |
| T6 | `/v1/messages` with `anthropic-version` and `authorization: Bearer x` only; with `x-api-key: ""` and the version; with `x-api-key: k-a-4f2c` and no version | 401 `{"error":"missing_credential"}` (auth `authorization`); 401 `missing_credential` (auth `x-api-key`); 400 `{"error":"missing_anthropic_version"}` |
| T7 | `/v1/chat/completions` (`RQ_C0`) and `/v1/responses` (`RQ_R0`) with no credential; with `authorization: Bearer ` ; with `authorization: Basic abc`; with `authorization: bearer lower-1` | 401 `missing_credential`, `x-fake-llm-auth` `none`; 401; 401; pass |
| T8 | `/api/chat` `RQ_O0` with no credential; with `x-fake-llm-key: PH-7e3a`; with `authorization: Bearer zz`; with `x-api-key: zz` | pass with `x-fake-llm-auth` `none`; pass `none`; pass `authorization`; pass `x-api-key` |
| T9 | with the shape's credential, bodies `{`; `[]`; `{"model":"m"}` on all four paths; and on `/v1/messages` `{"model":"m","messages":[{"role":"user","content":"hi"}]}`, the same with `"max_tokens":0` and with `"max_tokens":1,"messages":[]`; on `/v1/chat/completions` `{"model":"m","messages":[{"role":"user","content":"hi"}],"stream":"yes"}`; on `/v1/responses` `{"model":"m","input":7}`; on `/api/chat` `{"messages":[{"role":"user","content":"hi"}]}` | each 400 `{"error":"invalid_body"}` |
| T10 | `startFakeLlm({ strict: false })`: the T9 body without `max_tokens`; `{`; `[]` | pass (its record, in task 4.1, has `model` `m`); 400 `invalid_body`; 400 `invalid_body` |
| T11 | `pad(1048576)`; `pad(1048577)`; a non-JSON body of 1,048,577 `x` bytes | pass; 413 `{"error":"body_too_large"}` with record `bodySha256` the empty-body digest; 413 |
| T12 | F1: `RQ_A`; `startFakeLlm({ fallback: null })`: `RQ_A` | 404 `{"error":"fake_llm_no_rule"}` each, record `status` 404, `ruleId` null, `model` `claude-x`, `x-fake-llm-call` absent |
| T13 | host `evil.test`, both credentials, body `{`; both credentials, body `{`; chat with no credential, body `{`; `K_A`, a non-JSON body of 1,048,577 bytes | 421; 400 `two_credentials`; 401 `missing_credential`; 413 |
| T14 | `FAKE_LLM_HOST`, `FAKE_LLM_ORIGIN`, `FAKE_LLM_KEY_HEADER`, `SHAPE_PATHS`, `origin` | `llm.fake.test`; `https://llm.fake.test`; `x-fake-llm-key`; `{anthropic_messages:"/v1/messages", openai_responses:"/v1/responses", openai_chat:"/v1/chat/completions", ollama_chat:"/api/chat"}`; matches `^http://127\.0\.0\.1:[0-9]+$` |
| T15 | a request with no `x-ursitoare-call` (any row above) | `x-fake-llm-call` absent from the answer; `x-fake-llm-auth` present |

## Record rows

- **Q1** (F0): `RB_A`, `RB_C`, `RB_R`, `RB_O` with their credentials and `x-ursitoare-call` `run1:n1:1:1` to `run1:n1:1:4`. `calls()` equals four records, each with `path` the shape's, `host` `llm.fake.test`, `stream` true, `ruleId` null, `status` 200, and: (1) `anthropic_messages`, `claude-x`, `x-api-key`, digest of `RB_A`, `S-A`, `U-A`, `[]`; (2) `openai_chat`, `gpt-x`, `authorization`, digest of `RB_C`, `S-C`, `U-C`, `["amount","vendor"]`; (3) `openai_responses`, `gpt-r`, `authorization`, digest of `RB_R`, `S-R`, `U-R`, `["amount","vendor"]`; (4) `ollama_chat`, `qwen3:0.6b`, `none`, digest of `RB_O`, `S-O`, `U-O`, `["amount","vendor"]`.
- **Q2** (F0, `stream: false`, shape order): `/v1/messages` with `"system":[{"type":"text","text":"S1"},{"type":"text","text":"S2"}]` and messages user `[{"type":"text","text":"a"},{"type":"text","text":"b"}]`, assistant `skip`, user `c`, model `m1`, `max_tokens` 5: `system` `S1S2`, `user` `ab\nc`. `/v1/chat/completions` model `m2`, messages `developer` `D1`, `system` `S1`, user `[{"type":"text","text":"u1"}]`, assistant `skip`, `tool` `t`: `D1\nS1`, `u1`. `/v1/responses` model `m3`, `instructions` `I1`, `input` `plain user`: `I1`, `plain user`; and with no `instructions` and `input` `[{"role":"developer","content":"D2"},{"role":"user","content":[{"type":"input_text","text":"x"},{"type":"input_text","text":"y"}]},{"type":"function_call_output","output":"z"}]`: `D2`, `xy`. `/api/chat` model `m4`, one user message `U-O`, `"format":"json"`: `""`, `U-O`, `schemaKeys` `[]`.
- **Q3** (F0): `RQ_A0` with call id `c1`, `RQ_C0` with `c2`, `RQ_A0` with `c1`. `calls({shape:"anthropic_messages"})` has `seq` `[1,3]`; `calls({callHeader:"c1"})` `[1,3]`; `calls({shape:"openai_chat",callHeader:"c1"})` `[]`; `calls({callHeader:"c2"})` `[2]`; `calls()` `[1,2,3]`.
- **Q4** (F0): after one `RB_C` call, set `calls()[0].model` to `x` and push `z` into its `schemaKeys`; the next `calls()[0]` has `model` `gpt-x` and `schemaKeys` `["amount","vendor"]`.
- **Q5** (F0): one call per shape, each with `x-forged: FORGED-1`; the Ollama call also `x-fake-llm-key: PH-7e3a`. `JSON.stringify(calls())` holds none of `k-a-4f2c`, `k-b-91d7`, `PH-7e3a`, `FORGED-1`, and no answer header value holds them.
- **Q6**: after `close()`, `calls()` still returns the Q5 records.
- **Q7** (F0): `RQ_A0` to `/v1/messages?x=1` with host `LLM.FAKE.TEST`: the record has `path` `/v1/messages` and `host` `llm.fake.test`.

## Fake egress rows (X)

A started `startFakeEgress()` and F0 with `egress.addUpstream("llm.fake.test", fake.origin)`. Tenant `4b8a2c1e-0000-8000-8000-000000000001`; services `S1` `0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11`, `S2` `...1e12`, `S3` `...1e13`, `S4` `...1e14` (never provisioned). `putCredential(egress.vaultUrl, egress.vaultAdmin, { tenantId, serviceId, authScheme, value, headerName, callerActorId: "carol", targetUrl: "https://llm.fake.test" })`: `S1` `authScheme` 1, `headerName` `x-api-key`, value `kv-anthropic-7c1d`; `S2` `authScheme` 3, `headerName` `""`, `kv-chat-9e2f`; `S3` `authScheme` 1, `headerName` `x-fake-llm-key`, `kv-placeholder-3b8a`; each `grpcStatus` 0. A token: POST `egress.brokerUrl + "/v1/issue"` with `x-mintkey-service-token: egress.brokerServiceToken` and `{"agent_id":"alice","service_id":<id>,"tenant_id":<tenant>,"scope":"call","ttl_seconds":60}`. A call: POST `egress.proxyUrl + "/<id><path>"` with `authorization: Bearer <token>`.

| # | Call | Answer |
|---|---|---|
| X1 | `S1` `/v1/messages`, `anthropic-version: 2023-06-01`, `x-ursitoare-call: run1:n1:1:1`, `RQ_A` | 200 `text/event-stream`, `x-fake-llm-auth` `x-api-key`, `x-fake-llm-call` `run1:n1:1:1`, nine events, the last `message_stop` |
| X2 | `S2` `/v1/chat/completions`, call id `run1:n1:1:2`, `RQ_C` | 200, auth `authorization`, call id as sent, seven events, the last `data: [DONE]` |
| X3 | `S3` `/api/chat`, call id `run1:n1:1:3`, `RQ_O` | 200 `application/x-ndjson`, auth `none`, four lines |
| X4 | `S4` `/v1/messages`, `RQ_A` | 502, text `bad gateway: vault error\n` |

After X1 to X4: `fake.calls()` holds `[seq 1 anthropic_messages, 2 openai_chat, 3 ollama_chat]`, each `host` `llm.fake.test`, `stream` true, `status` 200, `authSeen` `x-api-key`, `authorization`, `none`, `callHeader` `run1:n1:1:1`, `:2`, `:3`. `egress.requests()` holds four records: `S1` with `headers["x-api-key"]` `[credential]`, `S2` with `headers.authorization` `[credential]`, `S3` with `headers["x-fake-llm-key"]` `[credential]`, all `allowed`, and `S4` `rejected` with status 502. The strings `kv-anthropic-7c1d`, `kv-chat-9e2f`, `kv-placeholder-3b8a` are in no answer text and not in `JSON.stringify(fake.calls())`.

## STACK-ONLY

None. The unit adds no step script, stack check, fake route, compose or TLS change and no Python stack test; the route, the TLS name and the fakes container belong to U62b. The fake egress rows above are Node tests.
