# Test plan for add-fake-llm-provider (part 2: wire shapes, rules, knobs, errors, lifecycle)

Constants, `H`, `post`, `F0`, `F1`, the `RQ_*` bodies and the credentials are in `test-plan.md` § Constants. Every call is the first on a fresh fake, so `seq` is 1 and ids are `msg_fake_1`, `chatcmpl-fake-1`, `resp_fake_1`. Event data is compared as parsed JSON; an event's `event:` line equals its `type` where the shape has one. `D3` = the three deltas `hell`, `o wo`, `rld`. A request carries its shape's credential.

## Anthropic (`/v1/messages`)

- **A1** `RQ_A0` on F0: 200 `application/json`: `{"id":"msg_fake_1","type":"message","role":"assistant","model":"claude-x","content":[{"type":"text","text":"hello world"}],"stop_reason":"end_turn","stop_sequence":null,"usage":{"input_tokens":11,"output_tokens":2}}`.
- **A2** `RQ_A` on F0: 200 `text/event-stream`, `cache-control: no-cache`, nine events: (1) `message_start` `{"type":"message_start","message":{"id":"msg_fake_1","type":"message","role":"assistant","content":[],"model":"claude-x","stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":11,"output_tokens":1}}}`; (2) `content_block_start` `{"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}`; (3) `ping` `{"type":"ping"}`; (4 to 6) `content_block_delta` `{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":<d>}}` for `D3`; (7) `content_block_stop` `{"type":"content_block_stop","index":0}`; (8) `message_delta` `{"type":"message_delta","delta":{"stop_reason":"end_turn","stop_sequence":null},"usage":{"output_tokens":2}}`; (9) `message_stop` `{"type":"message_stop"}`. The assembled delta text is `hello world`.
- **A3** `RQ_A` on a fake whose fallback is `{ text: "" }`, and on one whose fallback is `{}` (neither `text` nor `json`): seven events each, one delta with `text` `""`, `message_start` usage `{"input_tokens":2,"output_tokens":0}` (default input `ceil(6 / 4)`), `message_delta` usage `{"output_tokens":0}`.

## Chat (`/v1/chat/completions`)

- **C1** `RQ_C0` on F0: 200 `application/json`: `{"id":"chatcmpl-fake-1","object":"chat.completion","created":1700000000,"model":"gpt-x","choices":[{"index":0,"message":{"role":"assistant","content":"hello world","refusal":null},"finish_reason":"stop"}],"usage":{"prompt_tokens":11,"completion_tokens":2,"total_tokens":13}}`.
- **C2** `RQ_C` on F0: 200 `text/event-stream`, seven `data:` records, no `event:` line; every JSON record has `id` `chatcmpl-fake-1`, `object` `chat.completion.chunk`, `created` 1700000000, `model` `gpt-x`. (1) `choices` `[{"index":0,"delta":{"role":"assistant","content":""},"finish_reason":null}]`; (2 to 4) `delta` `{"content":<d>}` for `D3`; (5) `delta` `{}`, `finish_reason` `stop`; records 1 to 5 hold `usage: null`; (6) `choices` `[]`, `usage` `{"prompt_tokens":11,"completion_tokens":2,"total_tokens":13}`; (7) `data: [DONE]`.
- **C3** `RQ_C1` on F0: six records, the five of C2 with no `usage` member and `[DONE]`; the whole answer text holds no `usage`.
- **C4** `RQ_C0` on a fake whose fallback is `{ text: "t", stop: "length" }`: `finish_reason` `length`.

## Responses (`/v1/responses`)

- **R1** `RQ_R0` on F0: 200 `application/json`: `{"id":"resp_fake_1","object":"response","created_at":1700000000,"status":"completed","model":"gpt-r","output":[{"type":"message","id":"msg_fake_1","status":"completed","role":"assistant","content":[{"type":"output_text","text":"hello world","annotations":[],"logprobs":[]}]}],"usage":{"input_tokens":11,"output_tokens":2,"total_tokens":13}}`.
- **R2** `RQ_R` on F0: 200 `text/event-stream`, eleven events with `sequence_number` 1 to 11 in the order of the spec; `response` of events 1 and 2 is `{"id":"resp_fake_1","object":"response","created_at":1700000000,"status":"in_progress","model":"gpt-r","output":[],"usage":null}`; event 3 `output_index` 0 and `item` `{"type":"message","id":"msg_fake_1","status":"in_progress","role":"assistant","content":[]}`; event 4 `item_id` `msg_fake_1`, `content_index` 0, `part` `{"type":"output_text","text":"","annotations":[]}`; events 5 to 7 `delta` per `D3`, `logprobs` `[]`; event 8 `text` `hello world`; event 9 `part` with that text; event 10 `item` with `status` `completed` and the `output_text` content of R1; event 11 `response` equal to the R1 body.
- **R3** `RQ_R` and `RQ_R0` on a fake whose fallback is `{ text: "t", stop: "length" }`: the stream has nine events and ends `response.incomplete` with `response.status` `incomplete`, `incomplete_details` `{"reason":"length"}`, `usage` `{"input_tokens":2,"output_tokens":1,"total_tokens":3}`; the buffered answer has `status` `incomplete` and the same `incomplete_details`.

## Ollama (`/api/chat`)

- **O1** `RQ_O` (no `stream`) on F0: 200 `application/x-ndjson`, four lines: three `{"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":<d>},"done":false}` for `D3` and `{"model":"qwen3:0.6b","created_at":"2026-01-01T00:00:00Z","message":{"role":"assistant","content":""},"done":true,"done_reason":"stop","total_duration":1,"load_duration":1,"prompt_eval_count":11,"prompt_eval_duration":1,"eval_count":2,"eval_duration":1}`.
- **O2** `RQ_O` with `,"stream":true` before the last `}`: the answer of O1. **O3** `RQ_O0`: 200 `application/json`, the last object of O1 with `content` `hello world`.

## Rules and replies (S)

- **S1** start rules `r1` `{ when: { userIncludes: "U-A" }, reply: { text: "first" } }`, `r2` `{ when: {}, reply: { text: "second" } }`: `RQ_A0` answers text `first` (`ruleId` `r1`), `RQ_C0` text `second` (`ruleId` `r2`).
- **S2** rule `lst` `{ when: {}, reply: [{ text: "one" }, { text: "two" }] }`: three `RQ_A0` answer `one`, `two`, `two`.
- **S3** rules `once` `{ when: {}, reply: { text: "first-only" }, times: 1 }` and `rest` `{ when: {}, reply: { text: "rest" } }`: two `RQ_A0` answer `first-only` (`ruleId` `once`) and `rest` (`ruleId` `rest`).
- **S4** `fallback: null`; rules `by-schema` `{ schemaHasKey: "vendor" }` text `S-vendor`, `by-model` `{ model: "gpt-x" }` `S-model`, `by-system` `{ systemIncludes: "S-R" }` `S-sys`. `RB_C` answers `S-vendor`; `RQ_C0` `S-model`; `RQ_R0` `S-sys`; `RQ_A0` is 404 `fake_llm_no_rule`. Then `addRule({ id: "late", when: {}, reply: { text: "late" } })`: `RQ_A0` answers `late`, `RQ_C0` still `S-model`. `addRule` with id `late` again, `Bad Id`, `1x` and `a` repeated 65 times throws `RangeError`; `a` repeated 64 times is accepted.
- **S5** reply `{ json: { vendor: "Acme", amount: 12.5 } }`, `RQ_A0`: content text `{"vendor":"Acme","amount":12.5}` (31 characters), usage `{"input_tokens":2,"output_tokens":8}`.
- **S6** `fallback: { text: "hello world" }`, each shape buffered (`RQ_A0`, `RQ_C0`, `RQ_R0`, `RQ_O0`): usage 2 and 3 (`input_tokens`/`output_tokens`; `prompt_tokens`/`completion_tokens` with `total_tokens` 5; `input_tokens`/`output_tokens` with `total_tokens` 5; `prompt_eval_count`/`eval_count`).
- **S7** `fallback: { text: "hi", usage: { input: 5, output: 1 }, model: "snap-2" }`, the same four requests: the answer's `model` is `snap-2` and usage is 5 and 1 in each shape's fields.
- **S8** the same four requests with `fallback: { text: "t" }`: `stop_reason` `end_turn`, `finish_reason` `stop`, `status` `completed`, `done_reason` `stop`; with `{ text: "t", stop: "max_tokens" }`: `stop_reason` `max_tokens` (Anthropic), and with `stop: "length"` `finish_reason` `length` (Chat) and `done_reason` `length` (Ollama).

## Chunks, cadence, header delay, drop (K)

- **K1** a streaming request per reply `{ text, chunks }`; the delta texts and the event counts of `RQ_A`, `RQ_C`, `RQ_R`, `RQ_O` (`n + 6`, `n + 4`, `n + 8`, `n + 1` for `n` deltas): `hello world` with 3 chunks: `hell`, `o wo`, `rld` and 9, 7, 11, 4 events; `hello world` with 1: one delta; `ab` with 5: `a`, `b`; `""` with 3: one delta `""`; `a😀b` with 3: `a`, `😀`, `b`; `abcdefg` with 4: `ab`, `cd`, `ef`, `g`.
- **K2** reply `{ text: "abcdefg", chunks: 4, cadenceMs: 60 }`, `RQ_A`: ten events; the span from the arrival of the first event to the arrival of the last is at least 270 ms (half of `9 * 60`; a loose bound, since one stalled read can bring two events together).
- **K3** reply `{ text: "x", headerDelayMs: 150 }`, `RQ_A` and `RQ_A0`: the status line arrives at least 75 ms after the request was sent; the same with `setDefaults({ headerDelayMs: 150 })` and a reply without the member.
- **K4** reply `{ text: "abcdefg", dropAfterEvents: 2 }`, `RQ_A`: status 200, exactly the events `message_start` and `content_block_start`, then an aborted connection and no `message_stop`; `dropAfterEvents: 0`: no status line (the connection ends with an error) and no event; `dropAfterEvents: 3` with `RQ_C`: three `data:` records, aborted.
- **K5** `dropAfterEvents: 9` with `RQ_A` and three deltas (the stream has nine events), and `dropAfterEvents: 100`: all nine events and a clean end; `dropAfterEvents: 2` with `RQ_A0`: the complete JSON body.
- **K6** `fallback: { text: "abcdefg" }` (nine events), `setDefaults({ cadenceMs: 60 })`, `RQ_A`: span at least 240 ms (half of `8 * 60`); with a reply `cadenceMs: 200` and the same default: span at least 800 ms (half of `8 * 200`).
- **K7** `setDefaults({ cadenceMs: 60 })` and then `setDefaults({ headerDelayMs: 150 })` (two calls), `RQ_A`: both apply, the status line at least 75 ms after the request and a span of at least 240 ms.

## Errors (E)

Each request (E6 apart) carries the user text `SECRET-PROMPT` and `stream` true; the answer is `application/json`, never an event stream.

- **E1** `RQ_A` shape, reply `{ status: 529 }`: `{"type":"error","error":{"type":"overloaded_error","message":"fake llm error 529"}}`. **E2** Chat, `{ status: 429 }`: `{"error":{"message":"fake llm error 429","type":"rate_limit_error","param":null,"code":null}}`. **E3** Responses, `{ status: 401 }`: the same shape with `type` `invalid_request_error` and `401` in the message. **E4** Ollama, `{ status: 500 }`: `{"error":"fake llm error 500"}`.
- **E6** `RQ_A0` (buffered) with reply `{ status: 529, headerDelayMs: 150 }`: the answer is the E1 body with status 529 and the status line arrives at least 75 ms after the request.
- **E5** the `type` per status on Anthropic for 400, 401, 403, 404, 429, 500, 529: `invalid_request_error`, `authentication_error`, `permission_error`, `not_found_error`, `rate_limit_error`, `api_error`, `overloaded_error`; on Chat for 400, 401, 403, 404, 429, 500: `invalid_request_error` four times, `rate_limit_error`, `server_error`.

## Lifecycle (L)

- **L1** start rule `s` `{ when: {}, reply: { text: "start" }, times: 1 }`, `fallback: null`; `addRule` `added` `{ when: { userIncludes: "ADDED" }, reply: { text: "added" } }`; one `RQ_A0` answers `start`; `setDefaults({ cadenceMs: 400 })`; `reset()`; then `calls()` is `[]`; a streaming `RQ_A` answers `start` in nine events within 1500 ms (the cleared default would take 3200 ms), recorded with `seq` 1 and `ruleId` `s`; a second `RQ_A0` is 404 `fake_llm_no_rule` (`s` retired again); a request whose user text holds `ADDED` is 404 `fake_llm_no_rule`.
- **L2** `close()` called twice resolves both; a new connection to the port is refused (`ECONNREFUSED`); a request pending with `headerDelayMs: 60000` ends with no status line when `close()` runs; `calls()` answers after.
- **L3** a failed `addRule` and a failed `setDefaults` leave the answers of the next request unchanged (the S1 answers).
- **L4** each throws `RangeError` whose message holds the named member: reply members `usage` (`{input:-1,output:0}`, `{input:1.5,output:0}`, `{input:0,output:10000001}`), `chunks` (0, 1001), `cadenceMs` (10001), `headerDelayMs` (120001), `dropAfterEvents` (-1, 100001), `status` (399, 600), `text` with `json`, `model` `""`, `stop` `""`; rule members `times` (0, 1000001), `when` (`{ foo: "x" }`, `{ shape: "nope" }`), `reply` (`[]`), `id`; `setDefaults({ cadenceMs: 10001 })`, `({ headerDelayMs: -1 })`; `startFakeLlm({ rules: [bad] })` and `startFakeLlm({ fallback: { chunks: 0 } })` reject. Accepted: `chunks` 1000, `cadenceMs` 10000, `headerDelayMs` 120000, `status` 400 and 599, `times` 1.

## Contract suite (M)

- **M1** the fake of the scenario (`fallback: { text: "pong" }`) with `credential` (`K_A` headers for Anthropic, `authorization: Bearer kc` for the OpenAI shapes, `{}` for Ollama): the twelve names in order are `anthropic_messages buffered`, `anthropic_messages stream`, `openai_responses buffered`, `openai_responses stream`, `openai_chat buffered`, `openai_chat stream`, `ollama_chat buffered`, `ollama_chat stream`, `two credentials are refused`, `a missing credential is refused`, `a body that does not parse is refused`, `a foreign Host is refused`, all `ok` true.
- **M2** a port that was closed: all twelve `ok` false, `detail` `unreachable: ECONNREFUSED`. **M3** a loopback server answering 200 `{}` to every request: all twelve `ok` false, each `detail` not empty. **M4** a forwarder to the fake (target `host` `llm.fake.test`, forwarded as sent) that buffers each upstream answer and, for `text/event-stream` answers, drops every record that holds `"usage"` and not `"usage":null`: exactly `anthropic_messages stream`, `openai_responses stream`, `openai_chat stream` are `ok` false.
