# test-fake-llm Specification

## Purpose
A loopback fake of four LLM provider wire shapes (Anthropic Messages, OpenAI Responses, OpenAI Chat Completions, Ollama chat), buffered and streaming, for the engine's provider tests and, through the fake egress, the stack's fakes container.

## Requirements

### Requirement: The fake refuses a request before it answers, in a fixed order
`startFakeLlm` SHALL listen on `127.0.0.1` port 0 (`origin` is `http://127.0.0.1:<port>`). `FAKE_LLM_HOST` SHALL be `llm.fake.test`, `FAKE_LLM_ORIGIN` `https://llm.fake.test`, `FAKE_LLM_KEY_HEADER` `x-fake-llm-key` and `SHAPE_PATHS` the four paths of the interface. The first failing check SHALL answer, in this order: (1) a `Host` (lower-cased) other than `llm.fake.test` and `127.0.0.1:<port>`: 421 `{"error":"misdirected_request"}`; (2) a path (query removed) outside `SHAPE_PATHS`: 404 `{"error":"not_found"}`; (3) a method but POST: 405 `{"error":"method_not_allowed"}` with `allow: POST`; (4) credentials: `x-api-key` and `authorization` together: 400 `{"error":"two_credentials"}`; `anthropic_messages` needs a non-empty `x-api-key` (else 401 `{"error":"missing_credential"}`), then a non-empty `anthropic-version` (else 400 `{"error":"missing_anthropic_version"}`); `openai_responses` and `openai_chat` need `authorization: Bearer <token>` (scheme case-insensitive; else 401 `missing_credential`); `ollama_chat` needs none and ignores other headers, `FAKE_LLM_KEY_HEADER` included; (5) a body over 1,048,576 bytes: 413 `{"error":"body_too_large"}`; (6) a body that is not a JSON object, or, with `strict` (default true), lacks what its shape needs: 400 `{"error":"invalid_body"}`. A shape needs a non-empty string `model`, a boolean `stream` when present, and: `anthropic_messages` an integer `max_tokens` of at least 1 and a non-empty `messages` array; `openai_chat` and `ollama_chat` a non-empty `messages` array; `openai_responses` an `input` string or array; each message an object with a string `role`. A request that passes and matches no rule, with `fallback` absent or `null`, SHALL be 404 `{"error":"fake_llm_no_rule"}`. Every answer SHALL carry `x-fake-llm-auth` (the credential header name seen: `x-api-key`, `authorization` or `none`; `x-api-key` when both arrived) and, when the request had `x-ursitoare-call`, `x-fake-llm-call` with its value verbatim.

#### Scenario: Refusals come in the fixed order and each has its own body
- **WHEN** rows T1 to T15 of test-plan.md are sent: foreign hosts, unknown path, GET, both, missing or empty credentials, the Ollama placeholder, bodies that do not parse, `strict: false`, bodies of 1,048,576 and 1,048,577 bytes, requests failing two checks
- **THEN** each answer equals its row (status, body, `allow`, `x-fake-llm-auth`, `x-fake-llm-call`); a request that passes every check, with no rule, is 404 `fake_llm_no_rule`; one failing two checks gets the earlier; the constants, `SHAPE_PATHS` and `origin` equal their values

### Requirement: Every request past the method check is recorded and no secret is
The fake SHALL record each request that passes checks (1) to (3), refused ones included, before it answers: `seq` from 1, `shape`, `path` without its query, the lower-cased `host`, `model`, `stream`, `system`, `user` and `schemaKeys` (`""`, `false`, `""`, `""`, `[]` when the request was refused at check (4), (5) or (6)), `callHeader` (`x-ursitoare-call`, else `null`), `authSeen` (`x-api-key` when that header is present, else `authorization`, else `none`), `bodySha256` (SHA-256 hex of the body bytes; of an empty body when over the limit), `ruleId` (`null` for the fallback, a refusal or no rule) and `status`. `system` SHALL join with `\n` the system text (`anthropic_messages` `system`, `openai_responses` `instructions`, every `system` or `developer` message or input item); `user` every `user` message or input item (a string `input` is one); a content array contributes its `text` strings concatenated; other roles and items are left out. `schemaKeys` SHALL be the sorted top-level `properties` names of `response_format.json_schema.schema` (`openai_chat`), `text.format.schema` (`openai_responses`) or an object `format` (`ollama_chat`), else `[]` (always for `anthropic_messages`). No credential, placeholder or other header value SHALL be recorded. `calls(filter)` SHALL return copies in `seq` order, filtered by `shape` and `callHeader` when given, and work after `close()`.

#### Scenario: Records hold the facts, the flattened prompts and none of the secrets
- **WHEN** rows Q1 to Q7 of test-plan.md are sent: the four adapter-shaped bodies, content arrays and left-out roles, three call ids, a mutated copy, a placeholder, a query and an upper-case host
- **THEN** the records equal the rows, the filters give the rows' `seq` lists, the mutation does not reach the next `calls()`, and the JSON text of `calls()` holds no credential, placeholder or forged value

### Requirement: Rules answer by prompt, and the fallback answers the rest
A rule SHALL match when every member of its `when` holds: `shape` and `model` equal; `systemIncludes` and `userIncludes` are substrings of the flattened `system` and `user`; `schemaHasKey` is in `schemaKeys`; an empty `when` matches everything. The first rule in list order that matches and has not retired answers; `times` retires a rule after that many matches; no match answers `fallback`. Rules given at start come first, `addRule` appends. A rule `id` SHALL match `^[a-z][a-z0-9_-]{0,63}$` and be unique among live rules. A `reply` list gives entry `min(matches so far, length - 1)`: the last repeats.

#### Scenario: Rule order, lists, retirement and added rules
- **WHEN** rows S1 to S4 of test-plan-wire.md are sent: two rules that both match, a reply list of two, `times: 1`, `schemaHasKey`, `model` and `systemIncludes`, an added rule, a duplicate and a malformed id
- **THEN** the first matching rule answers and `ruleId` names it; the list gives `one`, `two`, `two`; the retired rule is skipped; `schemaHasKey` `vendor` matches only the request whose schema has `vendor`; an added rule answers after the start rules; the duplicate and malformed ids throw `RangeError`

### Requirement: A reply resolves its text, usage, model and stop reason
The text SHALL be `text`, or `JSON.stringify(json)` when `json` is given, else `""`. `usage` SHALL default to `input = ceil((system.length + user.length) / 4)` and `output = ceil(text.length / 4)` (UTF-16 code units). `model` SHALL default to the request's `model` and is the reported snapshot of the answer. `stop` SHALL default by shape name to `anthropic_messages` `end_turn`, `openai_responses` `completed`, `openai_chat` `stop`, `ollama_chat` `stop`.

#### Scenario: Structured replies, default and explicit usage, model and stop
- **WHEN** rows S5 to S8 of test-plan-wire.md are sent
- **THEN** `json` answers the text `{"vendor":"Acme","amount":12.5}`; the default usage is `input` 2 and `output` 3 on all four shapes for the rows' prompts; the explicit usage, the reported model `snap-2` and each `stop` appear where the shape carries them, as the rows say

### Requirement: The fake's Anthropic Messages answers follow the provider's documented events
`POST /v1/messages` buffered (`stream` absent or false) SHALL answer `application/json`: `{id: "msg_fake_<seq>", type: "message", role: "assistant", model, content: [{type: "text", text}], stop_reason, stop_sequence: null, usage: {input_tokens, output_tokens}}`. With `stream: true` it SHALL answer `text/event-stream` with `cache-control: no-cache`, each event `event: <type>` and `data: <json>`, in this order: `message_start` (`message`: `id`, `type`, `role`, empty `content`, `model`, `stop_reason` null, `stop_sequence` null, `usage` `{input_tokens, output_tokens: min(1, output)}`), `content_block_start` (`index` 0, `content_block` `{type: "text", text: ""}`), `ping`, one `content_block_delta` per delta (`delta` `{type: "text_delta", text}`), `content_block_stop`, `message_delta` (`delta` `{stop_reason, stop_sequence: null}`, `usage` `{output_tokens}` with the full output), `message_stop`: `n + 6` events for `n` deltas.

#### Scenario: Buffered and streaming Anthropic answers
- **WHEN** rows A1 to A3 of test-plan-wire.md are sent
- **THEN** the buffered answer, the nine events of the stream (deltas `hell`, `o wo`, `rld`) and the empty-text answer equal the rows

### Requirement: The fake's Chat Completions answers follow the provider's documented chunks
`POST /v1/chat/completions` buffered SHALL answer `{id: "chatcmpl-fake-<seq>", object: "chat.completion", created: 1700000000, model, choices: [{index: 0, message: {role: "assistant", content: text, refusal: null}, finish_reason}], usage: {prompt_tokens, completion_tokens, total_tokens}}`. With `stream: true` each event SHALL be a `data: <json>` record with no `event:` line (`chat.completion.chunk` objects with the same `id`, `created` and `model`), in this order: a role chunk (`delta` `{role: "assistant", content: ""}`), one content chunk per delta (`delta` `{content}`), a finish chunk (`delta` `{}`, `finish_reason`), then only when the request holds `stream_options.include_usage: true` a chunk with `choices: []` and `usage`, and last `data: [DONE]`. With `include_usage` every other chunk SHALL carry `usage: null`; without it no chunk has a `usage` member: `n + 4` events with usage, `n + 3` without.

#### Scenario: Chat answers with and without the usage chunk
- **WHEN** rows C1 to C4 of test-plan-wire.md are sent
- **THEN** the buffered answer, the seven events with usage, the six without it (no `usage` text anywhere) and `finish_reason` `length` equal the rows

### Requirement: The fake's Responses answers follow the provider's documented events
`POST /v1/responses` buffered SHALL answer `{id: "resp_fake_<seq>", object: "response", created_at: 1700000000, status, model, output: [{type: "message", id: "msg_fake_<seq>", status: "completed", role: "assistant", content: [{type: "output_text", text, annotations: [], logprobs: []}]}], usage: {input_tokens, output_tokens, total_tokens}}`, `status` `completed` when `stop` is `completed`, else `incomplete` with `incomplete_details: {reason: stop}`. With `stream: true` each event SHALL be `event: <type>` and `data: <json>` with `type` and `sequence_number` counting from 1, in this order: `response.created` and `response.in_progress` (the response with `status` `in_progress`, `output` `[]`, `usage` null), `response.output_item.added`, `response.content_part.added`, one `response.output_text.delta` per delta (`item_id`, `output_index` 0, `content_index` 0, `delta`, `logprobs` `[]`), `response.output_text.done`, `response.content_part.done`, `response.output_item.done`, and last `response.completed` (the buffered response) or, when `stop` is not `completed`, `response.incomplete`: `n + 8` events.

#### Scenario: Responses answers and their terminal event
- **WHEN** rows R1 to R3 of test-plan-wire.md are sent
- **THEN** the buffered answer, the eleven events (`sequence_number` 1 to 11, `response.completed` holding usage 11 and 2) and the `response.incomplete` stream for `stop` `length` equal the rows

### Requirement: The fake's Ollama answers are newline-delimited JSON, streaming unless told otherwise
`POST /api/chat` without `stream`, or with `stream: true`, SHALL answer `application/x-ndjson`, one JSON object and `\n` per event: one object per delta `{model, created_at: "2026-01-01T00:00:00Z", message: {role: "assistant", content}, done: false}` and a last object with `content` `""`, `done: true`, `done_reason`, `total_duration` 1, `load_duration` 1, `prompt_eval_count`, `prompt_eval_duration` 1, `eval_count`, `eval_duration` 1: `n + 1` events. With `stream: false` it SHALL answer that last object with the whole text as `content`, as `application/json`.

#### Scenario: Ollama streams by default
- **WHEN** rows O1 to O3 of test-plan-wire.md are sent
- **THEN** a request without `stream` and one with `stream: true` answer the four lines of the row, `stream: false` one object with the whole text; each final object holds `prompt_eval_count` 11, `eval_count` 2, `done_reason` `stop`

### Requirement: Stream knobs pace, split and cut a stream
For a streaming reply `chunks` (default 3) SHALL set the deltas to `n = max(1, min(chunks, code points in the text))`, split by code points, the first `length mod n` deltas one code point longer. `cadenceMs` (default 0) SHALL wait between every two consecutive events, `headerDelayMs` (default 0) before the status line; a member the reply lacks comes from `setDefaults`. `dropAfterEvents: k` SHALL write the first `k` events and then destroy the connection when the stream has more than `k` (`k` 0 destroys it before the status line), and does nothing otherwise. A buffered reply uses only `headerDelayMs`. An event is one SSE record (`[DONE]` included) or one NDJSON line.

#### Scenario: Chunks, cadence, header delay and a dropped connection
- **WHEN** rows K1 to K7 of test-plan-wire.md are sent
- **THEN** delta texts and event counts equal the rows; the first-to-last span is at least half of `(events - 1) * cadence`; `headerDelayMs` 150 delays the status line by at least 75 ms; `dropAfterEvents` 2 delivers exactly `message_start` and `content_block_start` then an aborted connection, 0 no status line and no event, 9, 100 and a buffered request everything; two `setDefaults` calls merge

### Requirement: A status in a reply answers a provider-shaped error
A reply with `status` (400 to 599) SHALL answer that status as `application/json`, stream or not, after `headerDelayMs`: `anthropic_messages` `{type: "error", error: {type, message}}` with `type` `invalid_request_error` (400), `authentication_error` (401), `permission_error` (403), `not_found_error` (404), `rate_limit_error` (429), `overloaded_error` (529), else `api_error`; `openai_responses` and `openai_chat` `{error: {message, type, param: null, code: null}}` with `type` `invalid_request_error` (400, 401, 403, 404), `rate_limit_error` (429), else `server_error`; `ollama_chat` `{error: message}`. `message` is `fake llm error <status>` and never holds prompt text.

#### Scenario: Errors in each shape
- **WHEN** rows E1 to E6 of test-plan-wire.md are sent
- **THEN** each answer equals its row (529 Anthropic, 429 Chat, 401 Responses, 500 Ollama, and the `type` of each status in E5) a buffered request with `status` and `headerDelayMs` is answered the same way after the delay, and `SECRET-PROMPT` is in none

### Requirement: Defaults, reset, close and argument checks are one lifecycle
`setDefaults` SHALL merge `headerDelayMs` and `cadenceMs` into the defaults. `reset()` SHALL empty the records, restart `seq` at 1, zero every rule's match count, clear the defaults and drop the rules added by `addRule`. `close()` SHALL be idempotent, release the port, wake every waiting delay and destroy open connections. A value out of range SHALL throw `RangeError` naming the member, from `addRule` and `setDefaults`, and reject `startFakeLlm`, and change nothing: `usage` members integers 0 to 10,000,000; `chunks` 1 to 1000; `cadenceMs` 0 to 10000; `headerDelayMs` 0 to 120000; `dropAfterEvents` 0 to 100000; `status` 400 to 599; `times` 1 to 1,000,000; a reply with both `text` and `json`, an empty `model` or `stop`, an empty reply list, an unknown `when` member and a bad rule id are `RangeError` too.

#### Scenario: Reset, close and bad arguments
- **WHEN** rows L1 to L4 of test-plan-wire.md are run
- **THEN** a reset restores the start rules, counters, `seq` 1 and defaults and drops the added rule; `close()` twice resolves, the port refuses a connection, a pending delayed request ends without an answer, `calls()` still answers; each bad value of L4 throws `RangeError` naming its member and leaves the next answer unchanged

### Requirement: The contract suite judges any target by rows and never throws
`fakeLlmContract(target)` SHALL send twelve requests to `target.origin`, with the headers of `target.credential(shape)` and `Host` `target.host` (else the origin's host), and answer one row `{ name, ok, detail }` each, in this order: `<shape> buffered` and `<shape> stream` for `anthropic_messages`, `openai_responses`, `openai_chat`, `ollama_chat`, then `two credentials are refused`, `a missing credential is refused`, `a body that does not parse is refused`, `a foreign Host is refused`. A happy row is `ok` when the status is 200, the content type and events are as the shape requirements say, usage fields are non-negative integers and `x-fake-llm-auth` names the credential header `credential(shape)` holds (`none` when none); a refusal row is `ok` on the status and `error` of its check. An unreachable target SHALL give `ok: false` rows whose `detail` starts `unreachable: `, never an exception. The target needs a rule or fallback that answers the prompt `contract ping`.

#### Scenario: The suite passes on the fake and fails on broken targets
- **WHEN** rows M1 to M4 of test-plan-wire.md run: the fake with `fallback: { text: "pong" }`, a closed port, a server answering 200 `{}` to everything, a forwarder that drops every stream record holding a non-null `usage`
- **THEN** all twelve rows are `ok` on the fake; all twelve are `ok: false` on the closed port (`unreachable: ECONNREFUSED`) and on the `{}` server; on the forwarder exactly the streaming rows of Anthropic, Responses and Chat are `ok: false`

### Requirement: The fake is reachable through the fake egress with one injected credential
Registered with `addUpstream("llm.fake.test", origin)` on the fake egress, the fake SHALL see the forwarded request with the proxy's header changes only: a credential stored under `x-api-key` arrives as `authSeen` `x-api-key`, a bearer one as `authorization`, one under `FAKE_LLM_KEY_HEADER` as `none`; `host` is `llm.fake.test`, `x-ursitoare-call` reaches `callHeader`, and the stream and `x-fake-llm-*` headers return to the caller.

#### Scenario: Three credentialed services reach the fake through the fake egress
- **WHEN** rows X1 to X4 of test-plan.md run through a started fake egress: an Anthropic stream, a Chat stream with usage, an Ollama call under the placeholder header, a service with no stored credential
- **THEN** each answer equals its row, `calls()` holds the three records, the egress records show the injected header as `[credential]`, the fourth call is 502 `bad gateway: vault error` with no fake record, and no stored value is in `calls()`
