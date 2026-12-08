# Test plan: add-llm-openai-ollama (part 1: reader, adapters, table)

Part 2 is `test-plan-stack.md`. Every row ran on 2026-12-02 against a scratch implementation of `design.md` (§ Verification); stream texts are the fake LLM's answers or hand-built from the documented shapes. Tests follow the conventions of `tasks.md`. Run with `pnpm run test <path>`.

## Constants and helpers (local to each test file)

- `bytesStream(text, size = 7)` = a `ReadableStream<Uint8Array>` of the UTF-8 bytes in chunks of `size`; `drain(it)` = all yielded values; `evs(p, text)` = `drain(p.events(bytesStream(text)))`; `collect(p, text)` = `collectEvents(p.events(bytesStream(text)))`, both settled; a thrown `LlmError` is compared as `{ code, details }`.
- `RQ(model, over?)` = `{ model, system: "S-A", messages: [{ role: "user", content: "U-A" }], maxTokens: 64, ...over }`; `FREE` = `free-model-x`; `SCHEMA_S` = `{"type":"object","properties":{"vendor":{"type":"string"},"amount":{"type":"number"}},"required":["vendor"]}`; `PARA` = `Reply with one JSON object and no other text. The object must match this JSON Schema: `; `SYS_S` = `"S-A\n\n" + PARA + JSON.stringify(SCHEMA_S)`.
- A build row names the object whose `JSON.stringify` is the expected body (members in the order written); the test compares the bytes and the byte count given. `HC` = headers `{ "content-type": "application/json", accept: "text/event-stream" }` (two keys); `HO` = the same with `accept: "application/x-ndjson"`.
- Chat `ch(delta, finish?, extra?)` = a `data:` record of `{ id: "c1", object: "chat.completion.chunk", created: 1, model: "gpt-x", choices: [{ index: 0, delta, finish_reason: finish ?? null }], usage: null, ...extra }`; `USAGE` = such a record with `choices: []` and `usage` `{ prompt_tokens: 11, completion_tokens: 2, total_tokens: 13 }`; `DONE` = `data: [DONE]`. Responses `ev(type, o)` = `event: <type>` and a `data:` record of `{ type, ...o }`; `RESP(status, over?)` = `{ id: "r1", object: "response", status, model: "gpt-r", output: [], usage: { input_tokens: 11, output_tokens: 2, total_tokens: 13 }, ...over }`. Ollama `ol(o)` = a line of `{ model: "qwen3:0.6b", created_at: "2026-01-01T00:00:00Z", ...o }`. Each record ends with a blank line (SSE) or `\n` (NDJSON).

## Stream reader (task 1)

| # | Input | Result |
|---|---|---|
| N1 | `{"a":1}\n\n[2]\n"s"\nnull\n5\n` (24 bytes) cut in two at each offset 0 to 24 (25 runs), and one byte per chunk | each run `[{ a: 1 }, [2], "s", null, 5]` |
| N2 | `{"a":1}\r\n\r\n{"b":2}\r\n` one byte per chunk; `{"h":"héllo €"}\n` one byte per chunk | `[{ a: 1 }, { b: 2 }]`; `[{ h: "héllo €" }]` |
| N3 | `{"a":1}\n{"b":2}` (no final line end), 3-byte chunks; `""`; `"\n\n"` | `[{ a: 1 }, { b: 2 }]`; `[]`; `[]` |
| N4 | `{"a":1}\n{nope\n{"c":3}\n`; `{"a":` | yields `{ a: 1 }`, then throws `LLM_STREAM_INVALID` `{ reason: "bad_json" }` and never yields `{ c: 3 }`; `{"a":` throws `bad_json` |
| N5 | a line of 1,048,576 characters (`"` + 1,048,574 `x` + `"`) and `\n`, in 65,536-byte chunks; the same with `\r\n`; a line of 1,048,577 characters and `\n`; 1,048,577 `x` with no line end | `[ "x" × 1,048,574 ]` (one value); the same; `LLM_STREAM_INVALID` `{ reason: "line_too_large" }`; the same code |
| N6 | an endless source of `{"a":1}\n{"a":2}\n` that counts `cancel`; `break` after the first value | `[{ a: 1 }]` and `cancel` count 1 |
| N7 | a source that gives `{"a":1}\n` and then throws `boom` | yields `{ a: 1 }`, then rejects with that same object (`===`) |

## Chat adapter (task 3)

Build rows (`method` `POST`, `path` `/v1/chat/completions`, headers `HC`):

| # | Request | Body object, bytes |
|---|---|---|
| CB1 | `RQ(FREE)` | `{ model: "free-model-x", messages: [{ role: "system", content: "S-A" }, { role: "user", content: "U-A" }], max_tokens: 64, stream: true, stream_options: { include_usage: true } }`, 173 |
| CB2 | `RQ(FREE, { temperature: 0 })` | CB1 plus `temperature: 0` last, 189 |
| CB3 | `RQ("gpt-4o-mini", { jsonSchema: SCHEMA_S })` | CB1 with that model and, last, `response_format: { type: "json_schema", json_schema: { name: "output", schema: SCHEMA_S, strict: true } }`; system `S-A` only, 377. The CB3 bytes with `gpt-4o-mini`, `S-A`, `U-A` replaced by `gpt-x`, `S-C`, `U-C` are `RB_C` of `add-fake-llm-provider`, sha256 `3f16f68b3ab7166c0311a6b338463225079bb845e2a0fe9d37e8925b984f0d5a` |
| CB4 | `RQ(FREE, { jsonSchema: SCHEMA_S })` | CB1 with system content `SYS_S` and no `response_format`, 393. `SYS_S` equals the `system` of `anthropicProvider.build` of the same request |
| CB5 | `RQ(FREE, { system: "" })`; `RQ(FREE, { system: "", jsonSchema: { type: "object" } })` | CB1 with no system message, 139; the system message holds `PARA` + `{"type":"object"}` only, 277 |
| CB6 | `RQ("gpt-4o-mini", { temperature: 0.5, jsonSchema: SCHEMA_S })`; `RQ(FREE, { temperature: 0.5, messages: [U1, A1, U2] })` (user `U1`, assistant `A1`, user `U2`) | the keys of the first body end `stream_options, temperature, response_format`; the second keeps the three messages in order after the system message (257) |

Stream rows (fed 7 bytes at a time; `evs` then `collect`):

| # | Text | Events, then `collect` |
|---|---|---|
| CV1 | `ch({ role: "assistant", content: "" })`, `ch({ content: "hell" })`, `ch({ content: "o wo" })`, `ch({ content: "rld" })`, `ch({}, "stop")`, `USAGE`, `DONE` | `snapshot gpt-x`, `text hell`, `text o wo`, `text rld`, `stop stop`, `usage 11 2`; `{ text: "hello world", snapshotReported: "gpt-x", usage: { inputTokens: 11, outputTokens: 2 }, stopReason: "stop" }` |
| CV2 | `ch(role chunk)`, `ch({ content: "a" })`, `ch({}, "stop")`, `DONE` (no usage chunk) | `snapshot gpt-x`, `text a`, `stop stop`; `usage` `null` |
| CV3 | `ch({ content: "t" })`, `ch({}, "length")`, `DONE`; `ch({ content: "a" }, "stop", { usage: { prompt_tokens: 5, completion_tokens: 1 } })`, `DONE` | `stop length`; `text a`, `usage 5 1`, `stop stop` in that order |
| CV4 | `data: {"error":{"message":"m SECRET-PROMPT","type":"rate_limit_error","param":null,"code":null}}`; `data: {"error":"boom"}`; `data: {"error":{"message":"x"}}` | `error rate_limit_error "m SECRET-PROMPT"`; `error unknown "boom"`; `error unknown "x"`; each `collect` throws `LLM_STREAM_INVALID` `{ reason: "error_event" }` and its `message` and `JSON.stringify(details)` lack `SECRET-PROMPT` |
| CV5 | `: keepalive`, a role chunk with no `model`, `ch({ reasoning_content: "think" })`, `ch({ content: "" })`, `{"id":"c","choices":[]}`, `data: 5`, `ch({ content: "ok" })`, `ch({}, "stop")`, `DONE` | `snapshot gpt-x`, `text ok`, `stop stop` only |
| CV6 | `ch({ content: "a" })`, `ch({}, "stop")`, `DONE`, `ch({ content: "LATE" })`; a source that gives `ch({ content: "a" })` twice, then `DONE`, counts `cancel` and would give more | no `LATE` event; the second: `snapshot`, `text a`, `text a` and `cancel` count 1 |
| CV7 | `ch({ content: "a" })` then `data: {nope`; `ch({ content: "a" })`, `ch({}, "stop")` and no `DONE`; `ch({ content: "a" })`, `DONE` | `evs` throws `bad_json`; `collect` gives text `a`, `stopReason` `stop`; `collect` throws `no_stop` |
| CV8 | `ch({ content: "a" })`, `ch({}, "stop")`, a `choices: []` record with `usage` `{ prompt_tokens: -1, completion_tokens: 1.5 }`, `DONE`; `{"model":"m1","choices":[{"delta":{"content":"a"}}]}` then `{"model":"m2","choices":[{"delta":{},"finish_reason":"stop"}]}` | `usage null null` last, `collect` `usage` `null`; one `snapshot m1` only |

## Responses adapter (task 4)

Build rows (`method` `POST`, `path` `/v1/responses`, headers `HC`):

| # | Request | Body object, bytes |
|---|---|---|
| RB1 | `RQ(FREE)` | `{ model: "free-model-x", instructions: "S-A", input: [{ role: "user", content: "U-A" }], max_output_tokens: 64, stream: true }`, 124 |
| RB2 | `RQ(FREE, { temperature: 0 })` | RB1 plus `temperature: 0` last, 140 |
| RB3 | `RQ("gpt-4o-mini", { jsonSchema: SCHEMA_S })` | RB1 with that model and, last, `text: { format: { type: "json_schema", name: "output", schema: SCHEMA_S, strict: true } }`, 312. The RB3 bytes with `gpt-4o-mini`, `S-A`, `U-A` replaced by `gpt-r`, `S-R`, `U-R` are `RB_R` of `add-fake-llm-provider`, sha256 `b96bc42285458cbd6649ef98b34a280827515d0ae29b0cf60c001f1d077532dc` |
| RB4 | `RQ(FREE, { jsonSchema: SCHEMA_S })` | RB1 with `instructions` `SYS_S` and no `text` member, 344 |
| RB5 | `RQ(FREE, { system: "" })`; the same with `jsonSchema: { type: "object" }`; `RQ(FREE, { temperature: 0.5, messages: [U1, A1, U2] })` | no `instructions`, 103; `instructions` is `PARA` + `{"type":"object"}`, 228; three `input` items in order, `temperature` last, 208 |

Stream rows:

| # | Text | Events, then `collect` |
|---|---|---|
| RV1 | `response.created` (`RESP("in_progress", { usage: null })`), `response.in_progress`, `response.output_item.added`, `response.content_part.added`, three `response.output_text.delta` (`hell`, `o wo`, `rld`), `response.output_text.done`, `response.content_part.done`, `response.output_item.done`, `ev("response.completed", { response: RESP("completed") })` | `snapshot gpt-r`, three `text`, `usage 11 2`, `stop completed`; `{ text: "hello world", snapshotReported: "gpt-r", usage: { inputTokens: 11, outputTokens: 2 }, stopReason: "completed" }` |
| RV2 | `response.created`, a delta `t`, `ev("response.incomplete", { response: RESP("incomplete", { usage: { input_tokens: 2, output_tokens: 1 }, incomplete_details: { reason: "length" } }) })`; only `ev("response.incomplete", { response: RESP("incomplete") })` | `snapshot gpt-r`, `text t`, `usage 2 1`, `stop length`, `stopReason` `length`; `usage 11 2`, `stop incomplete` |
| RV3 | `response.failed` with `RESP("failed", { error: { code: "server_error", message: "m SECRET-PROMPT" } })`; `ev("error", { code: null, message: "m", param: null })`; `response.failed` with `RESP("failed")` | `error server_error "m SECRET-PROMPT"`; `error unknown "m"`; `error unknown ""`; each `collect` throws `error_event` and the marker is in no message or detail |
| RV4 | `response.reasoning_text.delta`, `response.refusal.delta`, `response.queued`, `ev("zzz")`, `data: 5`, a delta with `delta: ""` | no event; `collect` throws `no_stop` |
| RV5 | `response.created` and a delta `a` only; `response.completed` with `usage` `{ input_tokens: -1, output_tokens: "3" }`; `response.completed` with `{ status: "completed" }`; `event: x` with `data: {nope` | `snapshot gpt-r`, `text a` and `collect` throws `no_stop`; `usage null null`, `stop completed`, `collect` `usage` `null`; `stop completed` only; `bad_json` |

## Ollama adapter (task 5.1)

Build rows (`method` `POST`, `path` `/api/chat`, headers `HO`; `TINY` = `tinyllama`, `QW` = `qwen3:0.6b`):

| # | Request | Body object, bytes |
|---|---|---|
| OB1 | `RQ(TINY)` | `{ model: "tinyllama", messages: [{ role: "system", content: "S-A" }, { role: "user", content: "U-A" }], stream: true, options: { num_predict: 64 } }`, 143 |
| OB2 | `RQ(TINY, { temperature: 0 })` | OB1 with `options: { num_predict: 64, temperature: 0 }`, 159 |
| OB3 | `RQ(QW)` | OB1 with the model `qwen3:0.6b` and, last, `think: false` |
| OB4 | `RQ(QW, { temperature: 0, jsonSchema: SCHEMA_S })` | OB3 with `options` of OB2 and `format: SCHEMA_S` before `think: false`; system `S-A` only. With these members and the system `S-O` and user `U-O`, the bytes are `RB_O` of `add-fake-llm-provider`, sha256 `e9f09055f0c3a372217d8f10003f929bcfb282bcc1887aeadff016fa01d8427c` |
| OB5 | `RQ(TINY, { jsonSchema: SCHEMA_S })` | OB1 plus `format: SCHEMA_S` (the table says `strictSchema` true for every Ollama model), no `think`, 261 |
| OB6 | `RQ(TINY, { system: "" })`; `RQ(TINY, { temperature: 0.5, messages: [U1, A1, U2] })` | no system message, 109; three messages in order and `temperature` in `options`, 227 |

Stream rows:

| # | Text | Events, then `collect` |
|---|---|---|
| OV1 | `ol({ message: { role: "assistant", content: <d> }, done: false })` for `hell`, `o wo`, `rld`, then `ol({ message: { role: "assistant", content: "" }, done: true, done_reason: "stop", total_duration: 1, prompt_eval_count: 11, eval_count: 2 })` | `snapshot qwen3:0.6b`, three `text`, `usage 11 2`, `stop stop`; `{ text: "hello world", snapshotReported: "qwen3:0.6b", usage: { inputTokens: 11, outputTokens: 2 }, stopReason: "stop" }` |
| OV2 | `ol({ message: { content: "t" }, done: false })` and `ol({ message: { content: "" }, done: true, done_reason: "length", prompt_eval_count: 11, eval_count: 18 })` | `usage 11 18`, `stop length` |
| OV3 | `{"error":"model not found SECRET-PROMPT"}` and `\n` | `error unknown "model not found SECRET-PROMPT"`; `collect` throws `error_event`, marker in no message or detail |
| OV4 | a text line and `ol({ message: { content: "" }, done: true })`; the same final object with `prompt_eval_count: -1, eval_count: 1.5` and no final `\n`, after a text line, `5`, `[1]` | `usage null null`, `stop stop` (also for the second text, where `5` and `[1]` are skipped); `collect` `usage` `null` |
| OV5 | a text line only; a text line then `{nope` and `\n`; `ol({ done: true, done_reason: "stop", prompt_eval_count: 1, eval_count: 1 })` then `ol({ message: { content: "LATE" }, done: false })` | `collect` throws `no_stop`; `evs` throws `bad_json`; no `LATE` event |

## Validation rows (tasks 3 to 5, each build file)

`build` of each of the three adapters on `RQ("m", over)`:

| # | `over` | Result |
|---|---|---|
| V1 | `{ messages: [] }` | `LLM_REQUEST_INVALID` `{ field: "messages", reason: "empty" }` |
| V2 | `{ maxTokens: 0 }`, `{ maxTokens: 1.5 }`, `{ maxTokens: -1 }` | `{ field: "maxTokens", reason: "bad_value" }` each |
| V3 | `{ temperature: 2.5 }`, `{ temperature: NaN }`, `{ temperature: -0.1 }`; `{ temperature: 2 }` | `{ field: "temperature", reason: "bad_value" }` each; the last builds |
| V4 | every build row of the file | no body text holds `tools`, `tool_choice`, `functions`, `mcp_servers`, `web_search` or `file_search`; no header is `authorization`, `x-api-key`, `x-ursitoare-placeholder` or `cookie`; the headers object is frozen |

## Capability table and adapter table (tasks 2 and 5.2)

`src/llm/capabilities.test.ts`, scenario "The table answers by longest prefix and a missing capability is refused". `{ f, t, ... }` lists `strictSchema, tools, reasoning, caching, toolChoice` (t true, f false).

| # | Call | Result |
|---|---|---|
| K1 | `capabilitiesOf("anthropic", "claude-x")` | `{ f, t, t, t, t }` |
| K2 | `openai_chat` with `unknown-model`, `gpt-4o`; with `gpt-4o-mini`, `gpt-4o-mini-2024-07-18`, `gpt-4o-2024-08-06` | `{ f, t, f, f, t }` twice; `{ t, t, f, f, t }` three times |
| K3 | `openai_responses` with `x`; with `gpt-4o-mini` | `{ f, t, t, t, t }`; `{ t, t, t, t, t }` |
| K4 | `ollama` with `tinyllama`, `qwen3:8b`; with `qwen3:0.6b`, `qwen3:0.6b-q4` | `{ t, f, f, f, f }` twice; `{ t, t, t, f, f }` twice |
| K5 | kind `__proto__`, `constructor`; an answer mutated (`tools = true`), then the same call | `LLM_REQUEST_INVALID` `{ field: "kind", reason: "bad_value" }` twice; the second answer is unchanged |
| K6 | `assertCapabilities` of `("ollama", "tinyllama", { tools: true })`; `("ollama", "tinyllama", { strictSchema: true, tools: true })`; `("anthropic", "c", { strictSchema: true, tools: true })`; `("ollama", "qwen3:0.6b", { toolChoice: true, caching: true })` | `LLM_CAPABILITY_MISSING` with `capability` `tools`; `tools`; `strictSchema`; `caching` |
| K7 | `("ollama", "qwen3:0.6b", { tools: true, reasoning: true })`; `("ollama", "tinyllama", {})`; `("ollama", "tinyllama", { tools: false })` | no throw each |

`src/llm/adapters-table.test.ts`, scenario "The adapter table holds the four kinds and the index exports the names":

| # | Step | Result |
|---|---|---|
| T1 | `defaultAdapters()` twice | sorted keys `anthropic, ollama, openai_chat, openai_responses`; each value is `anthropicProvider`, `ollamaProvider`, `openaiChatProvider`, `openaiResponsesProvider` with `kind` equal to its key; two distinct tables |
| T2 | `await import("./index.ts")` | `parseNdjson`, `capabilitiesOf`, `assertCapabilities` are functions; the three providers have `build` and `events` functions; the names of `add-llm-call-path` are still exported |
