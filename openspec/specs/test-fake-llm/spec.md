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

### Requirement: A cassette key is the digest of the canonical request body
`cassetteKey(shape, body)` SHALL return the lowercase SHA-256 hex of the canonical JSON of the parsed `body`: keys sorted by code unit, no insignificant space, strings and numbers as `JSON.stringify` writes them, `-0` as `0`. The shape SHALL be one of the four `LlmShape` names (else `RangeError` `cassetteKey: unknown shape`) and is not hashed. A body that is not UTF-8 JSON SHALL throw `RangeError` `cassetteKey: body is not JSON`; a number that parses to a non-finite value `cassetteKey: a number is not finite`; containers nested more than 64 deep `cassetteKey: body is nested too deeply`. `replayCassette(c, shape, body)` SHALL return the first entry of `c.entries` with that shape and that key, else `null`, and SHALL never throw: a body with no key is a miss.

#### Scenario: Keys ignore layout and follow every value
- **WHEN** rows K1 to K4 of test-plan.md run: one body in two layouts, a model changed by one character, the vectors that `src/runs/store/canonical.test.ts` pins, bodies that cannot be keyed, a wrong shape
- **THEN** both layouts give `e713685545388bb77c1e508dc90a77f91b012bbe3ea7bb1aab838133722b4594`, the changed model another key, a lookup answers the entry or `null` as the rows say, and each refusal is a `RangeError` with the row's message

### Requirement: A cassette is built from transcripts, one entry each
`cassetteOf(transcripts)` SHALL return `{ version: 1, entries }`, one entry per transcript in order: `key` the `cassetteKey` of its `request.body`, its `shape` and `provenance`, `model` its `request.model` and `reply` from `replyOfTranscript`. Two transcripts with the same shape and key SHALL throw `RangeError` `cassetteOf: <name> and <name> have the same request`. `replyOfTranscript(t)` SHALL return `{ text, model, chunks }`, plus `usage` when `t.response.usage` is not null: `text` the transcript's, `model` the model its events report (design § Event reading) else `request.model`, `chunks` the number of events that carry a non-empty text piece, at least 1 and at most 1000. `chunks` sets the number of deltas of a replayed stream; the split of the text into deltas is the fake's.

#### Scenario: Entries carry the key, the reported model and the delta count
- **WHEN** rows O1 to O3 run: the five transcripts, none, a duplicate, a transcript with no text event and no model in its events, one with 1001 text events
- **THEN** keys and replies equal the rows (the no-usage reply has no `usage` member), the duplicate throws the row's message, and the edge replies are `{ text: "", model: "claude-sonnet-4-5", chunks: 1 }` and `chunks` 1000

### Requirement: A cassette hit answers the entry's reply in the request's own shape
`FakeLlmOptions.cassette` SHALL give the fake a cassette that it consults after the six refusal checks of `add-fake-llm-provider` and before its rules. A hit SHALL answer the entry's `reply` exactly as a rule's reply is answered (text, usage, reported model, stop reason, `chunks`, an error `status`, the knobs), in the shape and stream mode of the request; the key covers `stream`, so one prompt has one entry per stream value. A hit SHALL be recorded with `ruleId` `null` and the reply's status. The fake SHALL keep its own copy of the cassette as given at start and `reset()` SHALL keep it. A miss without `cassetteOnly` goes on to the rules and the fallback. With neither option every behaviour of `add-fake-llm-provider` holds.

#### Scenario: Hits in every shape, in both stream modes, ahead of the rules
- **WHEN** rows F1 to F3 and F7 run: the five transcripts' requests, one prompt buffered and streamed, an entry with `status` 529, a rule and a fallback beside the cassette, a `reset()`, an emptied caller array
- **THEN** the Anthropic answer has the deltas `Hell`, `o th`, `ere!`, the model `claude-sonnet-4-5-20250929` and usage 9 and 3, the no-usage Chat stream holds no `usage` text, the 529 entry answers the overloaded error body, a hit records `ruleId` null, a prompt outside the cassette answers `from-rule` (`ruleId` `r1`), and the entry answers after `reset()` and after the array is emptied

### Requirement: With cassetteOnly a miss is a 409 and no rule is tried
With `FakeLlmOptions.cassetteOnly` true, a request that passes the six checks and misses SHALL answer 409 `application/json` `{"error":"cassette_miss","key":<hex>}` with the fake's two diagnostic headers, `key` being the `cassetteKey` of the body, or `null` when the body cannot be keyed. It SHALL be recorded with status 409 and `ruleId` `null`, and no rule and no fallback SHALL be tried. A request that checks (1) to (6) refuse SHALL be answered as before. `cassetteOnly` without `cassette` behaves as an empty cassette. A changed prompt, model or parameter changes the key, so a stale entry shows itself as a miss.

#### Scenario: A changed request is a miss and nothing else answers
- **WHEN** rows F4 to F6 run: a transcript request with its model changed, its prompt changed or a parameter added; a request with no credential, an unparsable body, a foreign host; a body holding `1e999`; `cassetteOnly` with no cassette; neither option
- **THEN** the model change answers 409 `{"error":"cassette_miss","key":"831fcf18cd26ebe87490b333d7cbd64f23de66da775e1f6093c7be65c92f1e7c"}`, the `1e999` body 409 with `key` null, records show status 409 and `ruleId` null, `from-rule` and `fb` are in no answer, the refusals keep 401, 400 and 421, and a fake with neither option answers its fallback

### Requirement: Cassette options are checked when the fake starts
`startFakeLlm` SHALL reject with a `RangeError` whose message holds the member: `cassette` when it is not `{ version: 1, entries: [...] }`; `cassette.entries[i]` when an entry's `key` is not 64 lowercase hex digits, its `shape` is not an `LlmShape`, its `model` is empty, its `provenance` is neither `documented` nor `recorded`, or its shape and key repeat an earlier entry (`i` the later one); `cassette.entries[i].reply` when the reply fails the reply checks of `add-fake-llm-provider`; `cassetteOnly` when it is not a boolean. An empty cassette is accepted.

#### Scenario: Bad cassette options reject the start
- **WHEN** row F8 runs
- **THEN** each bad option rejects with a `RangeError` holding the row's text (`cassette`, `cassette.entries[0]`, `cassette.entries[1]`, `cassette.entries[0].reply`, `cassetteOnly`), and `{ cassette: { version: 1, entries: [] } }` starts

### Requirement: Five documented transcripts are committed and clean
`test/support/fake-llm/transcripts/` SHALL hold the five files of `test-plan-transcripts.md`, each with `"provenance": "documented"`: one stream answer with usage per shape (`anthropic_messages-hello`, `openai_responses-hello`, `openai_chat-hello`, `ollama_chat-hello`) and one Chat stream with no usage chunk (`openai_chat-no-usage`). Every id is the placeholder `REDACTED`, no file holds a key or a header, and `sanitise(<file text>, [])` equals the file text.

#### Scenario: The loader returns the five files in order
- **WHEN** row L1 runs
- **THEN** `loadTranscripts()` returns `anthropic_messages-hello`, `ollama_chat-hello`, `openai_chat-hello`, `openai_chat-no-usage`, `openai_responses-hello` with the models, bodies, event counts (9, 4, 7, 5, 11), texts and usage of `test-plan-transcripts.md`, and `sanitise` leaves each file text unchanged

### Requirement: The loader names the member it rejects
`loadTranscripts()` SHALL read the committed directory and `loadTranscriptsFrom(dir)` the directory given; each SHALL return the transcripts of the `*.json` files sorted by `name` in code-unit order and ignore other files. A file SHALL throw `RangeError` with the message `<file>: <member>` for the first failing member of this list: `json` (not a JSON object), `version` (not 1), `name` (not the file's stem, or not an `LlmShape` name, a dash and 1 to 40 characters of `a-z`, `0-9` and `-` that start with a letter or digit), `shape` (not the name's), `provenance`, `request.model` (not a non-empty string), `request.stream` (not true), `request.body` (not an object whose `model` is `request.model` and whose `stream` is true), `response.status` (not 200), `response.events` (not a non-empty array), `response.text` (not the concatenation of the events' text pieces), `response.usage` (not the usage the events carry, null when they carry none). A path that is not a directory SHALL throw `RangeError` `transcripts: directory not found`.

#### Scenario: A malformed file is rejected by member
- **WHEN** rows L2 and L3 run: sixteen edited copies of one file, an empty directory, one with a non-JSON file, a missing path, a file with provenance `recorded`
- **THEN** each copy throws its exact message (for example `anthropic_messages-hello.json: response.text`), the two directories give `[]`, the missing path throws `transcripts: directory not found`, and the recorded file loads and gives a `recorded` cassette entry

### Requirement: The sanitiser removes secrets, ids and id-shaped tokens
`sanitise(text, secrets)` SHALL return `text` with, in this order: each secret replaced by `REDACTED` everywhere, longest first, a secret of fewer than 8 characters or holding a quote, a backslash or a control character being left alone; every string value of a key named `id`, `request_id`, `organization` or `account` replaced by `"REDACTED"`; every word that starts with `msg_`, `chatcmpl-`, `resp_` or `req_` at a word boundary and has at least one more character of `A-Z`, `a-z`, `0-9`, `_` or `-` replaced by `REDACTED`. It SHALL never throw; for JSON text whose secrets are made of letters, digits and `-_.` and lie inside strings it SHALL return JSON text that a second application leaves unchanged.

#### Scenario: Secrets, ids and tokens go and the structure stays
- **WHEN** rows Z1 to Z5 run
- **THEN** each result equals its row: Z1 gives `{"id":"REDACTED",...,"note":"echo REDACTED",...}` and parses, `short-k` stays in Z3, and `sk-abcdefgh-extra and sk-abcdefgh` gives `REDACTED and REDACTED` for both orders of the secrets

### Requirement: The transcript contract replays each transcript through a target
`transcriptContract(target)` SHALL send the `request.body` of each transcript of `loadTranscripts()` to `target.origin` at the shape's path, with the headers of `target.credential(shape)` and `Host` `target.host` (else the origin's host), and answer one row `{ name, ok, detail }` per transcript, in order, named `replay <name>`. A row is `ok` when the status is 200, the content type is `text/event-stream` (`application/x-ndjson` for Ollama), the events parse, their outline, concatenated text and usage equal the transcript's (design § Event reading; delta boundaries do not matter). A passing `detail` is `<n> events`; a failing one starts with the first failed check and `: ` (`status`, `content-type`, `events`, `order`, `text`, `usage`); an unreachable target gives `unreachable: <code>`. It SHALL not throw for a target.

#### Scenario: The contract passes a cassette fake and fails by check elsewhere
- **WHEN** rows C1 to C6 run: a `cassetteOnly` fake with the five-entry cassette, an empty cassette, a foreign host, a closed port, a forwarder that drops usage records, cassettes whose text or usage differ
- **THEN** C1 gives five `ok` rows (`9 events`, `4 events`, `7 events`, `5 events`, `11 events`); the others fail with the table's details (`status: 409, not 200`, `unreachable: ECONNREFUSED`, `order: `, `text: `, `usage: `), and `replay openai_chat-no-usage` passes when only usage differs

### Requirement: The recorder refuses to start unsafely
`recordMain(argv, env, io)` SHALL check in this order: `argv` is `[<shape>, <name>]` with one of the four shapes and a name of 1 to 40 characters of `a-z`, `0-9` and `-` that start with a letter or digit, else `usage: record.ts <shape> <name>` on `io.stderr` and exit code 64; the file named by `env.RECORD_KEY_FILE` exists and holds a non-blank key, else `record: no key` and 64; `env.RECORD_ORIGIN` starts with `http://` or `https://` and a host, else `record: no origin` and 64; `env.RECORD_MODEL` is non-empty, else `record: no model` and 64. Each message is one line ending in a newline and `io.stdout` is not written. No request is sent before the checks pass. The key is never read from an argument or an environment variable, and `record.ts` has the entry block `process.argv[1] === fileURLToPath(import.meta.url)`.

#### Scenario: A bad start prints one line and sends nothing
- **WHEN** rows R1 to R3 run
- **THEN** each result is `{ code: 64, stdout: "", stderr: <the row's line> }` (`usage: record.ts <shape> <name>`, `record: no key`, `record: no origin`, `record: no model`), the loopback server holds no request, and the spawned entry exits 64 with the usage line and with `record: no key`

### Requirement: The recorder writes one sanitised transcript
After the checks `recordMain` SHALL send one streaming request with `fetch` to `RECORD_ORIGIN` and the shape's path: the prompt `Say hello.`, `RECORD_MODEL`, a limit of 16 output tokens (`max_tokens`; `max_output_tokens` for `openai_responses`; `options.num_predict` for `ollama_chat`), `stream` true, `stream_options.include_usage` true for `openai_chat`; the key as `x-api-key` with `anthropic-version` `2023-06-01` for `anthropic_messages` and as `authorization: Bearer` for the others. On status 200 it SHALL read the events (design § Event reading), build a Transcript named `<shape>-<name>` with provenance `recorded`, and, before anything is sanitised, refuse (exit 1, `record: key found in output`, no file) when the key is in the answer's body text, in any response header value or in the transcript's `JSON.stringify`; any echo of the key is an event for a person to read, never scrubbed. Otherwise it SHALL write that text, with two spaces and a trailing newline, through `sanitise` (so that ids and id-shaped tokens go) to `<shape>-<name>.json` with mode 0644 in `env.RECORD_OUT_DIR`, else in `test/support/fake-llm/transcripts/`, print `record: ok <shape>-<name>.json` on `io.stdout` and exit 0.

#### Scenario: A recording equals the transcript it replays
- **WHEN** rows R4, R5 and R9 run: four loopback servers that replay the committed events on the wire, one whose first event holds an id and no key
- **THEN** the request each server saw, exit 0, the line `record: ok anthropic_messages-roundtrip.json` (and three siblings), the file (mode 0644, parsed content equal to the transcript with `provenance` `recorded`) and the transcripts that `loadTranscriptsFrom` reads equal the rows, and neither the key nor the id is in any file or output

### Requirement: A refused recording writes nothing and prints no provider text
`recordMain` SHALL exit 1 and write no file when the answer's status is not 200 (`record: provider answered <status>`, the status only, never the body), the answer holds no readable event (`record: unreadable answer`), the request fails before an answer (`record: unreachable`), or the key is in the raw answer (body text or any header value) or in the transcript text before `sanitise` (`record: key found in output`), whatever the key's length.

#### Scenario: Each refusal exits 1 with an empty directory
- **WHEN** rows R6 to R8 run
- **THEN** each result is `{ code: 1, stdout: "", stderr: <line> }` with `record: key found in output`, `record: provider answered 401` (also 429 and 500), `record: unreadable answer` or `record: unreachable`, and the output directory is empty

### Requirement: No gate reads a key from the environment
None of `index.ts`, `server.ts`, `contract.ts`, `cassette.ts`, `transcripts.ts`, `events.ts` and `record.ts` in `test/support/fake-llm/` SHALL read `process.env`, except `record.ts`, once, on the line of its entry block that passes it to `recordMain`, and none SHALL hold the text `API_KEY`.

#### Scenario: A text scan finds no environment read
- **WHEN** rows N1 and N2 run
- **THEN** the problem list over the seven files is `[]`, and over the mutated copies `["cassette.ts: process.env", "cassette.ts: API_KEY"]` and `["record.ts: process.env"]`

### Requirement: The stack rules answer the four invoices and the decision, and the fallback streams six chunks
`STACK_LLM_RULES` (`test/support/fake-llm/stack-rules.ts`) SHALL begin with `extract-inv-1001` to `extract-inv-1004` (`when.userIncludes` `INV-1001` to `INV-1004`; `reply.json` `{ vendor_name, amount, currency, due_date }` of the four invoices of `test/support/fake-tools/fixtures.ts`, `amount` a number), then `author-repair-unknown-block`, `author-draft-ap-limits` and `extract-fact-ap-limit` (the author and fact rules below), and then `decide-default` (`when.systemIncludes` `outcome`; `reply.json` `{ outcome: "auto_approve", rationale: "within policy" }`); rules a later unit appends come after them. `STACK_LLM_FALLBACK` SHALL be `{ text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }`: 25 code points, six deltas, 12 Anthropic events.

#### Scenario: The rules and the fallback answer through a started fake
- **WHEN** rows L1 to L8 of test-plan.md are sent to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`: four extractions, the decision, a request that matches an extraction and the decision, an unknown invoice and a streaming ping
- **THEN** each answer text and `ruleId` equal its row (the first matching rule answers); the ping answers the 12 events with the deltas `fake `, `repl`, `y fr`, `om t`, `he s`, `tack`, the first delta to the last at least 625 ms apart

#### Scenario: The nine rules keep the invoices and the decision where they answer
- **WHEN** `m10-order.test.ts` reads `STACK_LLM_RULES.map((r) => r.id)` and sends rows L1 and L5 of test-plan.md § Rules to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`, closing the fake in `finally`
- **THEN** the ids are `extract-inv-1001`, `extract-inv-1002`, `extract-inv-1003`, `extract-inv-1004`, `author-repair-unknown-block`, `author-draft-ap-limits`, `extract-fact-ap-limit`, `decide-default`, `extract-inv-1005` (nine); L1 answers the text of its row with `ruleId` `extract-inv-1001` and L5 answers `{"outcome":"auto_approve","rationale":"within policy"}` with `decide-default`

### Requirement: The llm part starts the stack's fake LLM behind the fake egress
`parts/65-llm.ts` SHALL be the line `export { llmPart as part } from "../llm-part.ts";`. `llmPart` (name `llm`) SHALL, on `start`, require the egress part (else `E2eStackError` `STACK_PART_MISSING` `{ part: "egress" }`), start `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`, register `llm.fake.test` to its origin with `addUpstream` (a throw closes the fake and rethrows), and return `env` `{}`, `api` `{ llm }` and an idempotent `close`; `beforeReset` SHALL call `llm.reset()`; there is no `seed`. `llmApi(handles)` SHALL answer `{ llm }` from the part's handle or from the map it started in, else throw `STACK_PART_MISSING` `{ part: "llm" }`.

#### Scenario: The part registers the fake behind the fake egress, resets it and refuses to run without the egress
- **WHEN** rows P1 to P6 of test-plan.md run: a start without the egress part, `llmApi` on an empty map, a start with it and an extraction sent through the fake egress's proxy, a reset, two closes, and the discovery of parts
- **THEN** P1 rejects `STACK_PART_MISSING` `{ part: "egress" }` and P2 throws `{ part: "llm" }`; P3 answers 200 with the text of row L1, one fake record (`ruleId` `extract-inv-1001`, `authSeen` `x-api-key`, host `llm.fake.test`) and one forwarded request; P4 leaves `calls()` empty; P5 resolves twice and refuses a connection; P6 lists `llm` after `mcp` and the part file equals the line above

### Requirement: The documents name the stack LLM host
`docs/testing.md` SHALL hold, as a line of its one `## Stack profile` section, the sentence of test-plan.md § Docs, and `test/support/README.md` SHALL hold one line starting `` | `fake-llm/stack-rules.ts`, `e2e-stack/llm-part.ts` | `add-fake-llm-stack` | ``. The existing sentences and rows stay.

#### Scenario: The documents name the stack LLM host
- **WHEN** a test reads the stack LLM host lines of `docs/testing.md` and `test/support/README.md`
- **THEN** `docs/testing.md` has one `## Stack profile` line, the sentence as a line, and the six sentences of `test/support/stack/docs.test.ts` still; the README has one line starting with the row's first cell and one equal to the `` | `stack/` | `` row pinned by `docs.test.ts`

### Requirement: A call is complete only when it streamed through the brokered path
`callProblems(call, expect)` SHALL answer `[]` for a call whose status is 200, that saw `message_stop` once, whose first and last `content_block_delta` events arrived at least `(expect.deltas - 1) * expect.cadenceMs / 2` ms apart, whose `x-fake-llm-auth` header is `x-api-key` and whose `x-fake-llm-call` equals its call id. Otherwise it SHALL answer one text per broken rule, in this order: `call <n>: status <s>` (alone, for a status other than 200), `call <n>: message_stop seen <k> times`, `call <n>: span <ms> ms under <need> ms`, `call <n>: credential header was <v>` (`none` when absent), `call <n>: call header was <v>`; a call with `error` set failed before a status (its `status` is 0) and answers only `call <n>: <error>`. `rungRow(rung, calls, expect, extra)` SHALL answer the `RungRow` of `design.md` § Interfaces and `rungOk(row)` SHALL be true only when `complete` equals `calls`, `http5xx` is 0 and `problems` is empty.

#### Scenario: A call and a rung are judged by the rows
- **WHEN** rows K1 to K12 and Q1 to Q4 of test-plan.md run `callProblems`, `rungRow` and `rungOk` with `expect` `{ deltas: 6, cadenceMs: 250 }`
- **THEN** each answer equals its row: a clean call `[]`; a 502 `["call 1: status 502"]`; the credential header `authorization` or absent, a foreign call header, a buffered stream (span 20 ms), a second or no `message_stop`, a span of 624 ms against 625 and 625 against 625, and two broken rules in order; `rungRow` and `rungOk` equal rows Q1 to Q4

### Requirement: A rung makes its calls through the broker, the vault and the proxy and records one row
`runRung(rung, target, expect)` SHALL put one credential with `putCredential` (a fresh service id, tenant `mintkeyTenantId("exit11")`, scheme 1, header `x-api-key`, a random value, `callerActorId` `exit11`, `targetUrl` `target.targetUrl`); when the put does not answer grpc status 0 it SHALL answer the row with the one problem `setup: vault put answered grpc status <s>` and make no call. Otherwise it SHALL start `rung` calls together, each with `issuedPermit({ method: "POST", host: "llm.fake.test", path: "/v1/messages", bodyDigest: bodyDigest(<the UTF-8 bytes of the request body>), serviceId: <the service id of the put>, ttlSeconds: 120 })`, `requestToken` and `sendStream` of one gateway `createGateway({ brokerUrl: target.brokerUrl, proxyUrl: target.proxyUrl, brokerToken: new Secret(target.brokerServiceToken), agentId: "exit11", vault: null }, { clock: systemClock, logger: createLogger({ level: "silent", destination: { write() {} } }) })` (the gateway reads no vault; the credential is the one `putCredential` put), the tag `{ tenantId: "exit11", runId: "exit11", nodeId: "rung<rung>", attempt: <n>, callId: "exit11:<rung>:<n>" }` and the request body of test-plan.md § Constants, read to its end. `exit11Main(["run", "<rung>"], env, io, deps?)` SHALL write the row to `exit11-<rung>.json` (mode 0600) in `runDirectory(env)`, print `exit11 rung <rung>: ok` or the problems joined with `; `, and exit 0 or 1. Without `deps.target`, `exit11Main` SHALL take `brokerUrl`, `proxyUrl`, `vaultUrl`, `brokerServiceToken` and `vaultAdmin` from `stackContractTarget(env.STACK_DIR, readUsers(env.STACK_DIR)).egress` and use `targetUrl` `https://llm.fake.test`; a state directory it cannot read prints `run: the state directory is unreadable` to stderr and exits 1.

#### Scenario: A rung through the fake egress and each way it fails
- **WHEN** rows R1 to R8 of test-plan.md run `exit11Main` over a started fake egress and fake LLM (a 40 ms cadence)
- **THEN** R1 and R2 write rows for 1 and 4 complete calls with `authSeen` all `x-api-key`, the fake LLM records `callHeader` `exit11:<rung>:<n>`, host `llm.fake.test` and `user` `exit11 ping`, the fake egress forwards each with the credential shown `[credential]`, and the stdout is `exit11 rung <rung>: ok`; R3 to R6 give exit 1 with the stdout and row of the row (a refused put, a 503, an instant stream, a closed target); R7 and R8 give 64 and 1

### Requirement: The verdict names the highest rung with no problem, no restart and no OOM kill
`rungVerdict(rows, deltas)` SHALL walk `EXIT11_RUNGS` (1, 2, 4, 8, 16) in order and stop at the first rung that has no row (line `exit11 rung <n>: not run`) or whose row is not `rungOk` or whose `deltas[rung]` is not empty (line `exit11 rung <n>: <its problems and the delta texts joined with "; ">`, or `incomplete` when it has none); every rung before it gives `exit11 rung <n>: ok`. `highest` SHALL be the last rung that passed (0 when none), `pass` SHALL be `highest >= EXIT11_PASS_RUNG` (4), and the last line SHALL be `exit11: ok; rung <highest>` or `exit11: below rung 4; rung <highest>`. `exit11Main(["verdict"], env, io)` SHALL read `exit11-<rung>.json` for each rung in order until a file is missing (an unreadable one is a row with the problem `the rung file is unreadable`), take each rung's delta from `restartProblems(before, after, { exclude: [] })` over `exit11-<rung>-before.json` and `-after.json` (a snapshot that cannot be read gives the delta `snapshot: <the error message>`), print the lines and exit 0 on `pass`, else 1; without `STACK_OUT` and `STACK_RUN` it prints `verdict: STACK_OUT and STACK_RUN are not set` to stderr and exits 1.

#### Scenario: The verdict over rows, restarts and missing files
- **WHEN** rows V1 to V7 of test-plan.md run `rungVerdict`, and rows W1 to W5 run `exit11Main verdict` over a temp run directory
- **THEN** each answer equals its row: five clean rungs give highest 16; a restart at rung 8 gives 4 and pass; a failing rung 4 gives 2 and no pass; no rows give 0; W1 to W5 give the lines and exit codes of the rows (clean to rung 4 then `not run`, a restart in rung 4's snapshots, a missing snapshot, an unreadable rung file, no run directory)

### Requirement: The entry follows the entry rules and its step is a clean stack step
`test/support/stack/exit11.ts` SHALL run `exit11Main` when started as a script (the guard `process.argv[1] === fileURLToPath(import.meta.url)`) and exit with its code; any argument list but `run <rung>` for a rung of `EXIT11_RUNGS` or `verdict` SHALL print `usage: exit11.ts run <rung>, verdict` to stderr and exit 64. `scripts/stack-e2e.d/45-exit11.sh` SHALL be clean under `scriptProblems`, run for each rung of `EXIT11_RUNGS` in order a snapshot pipe into `exit11-<rung>-before.json`, `exit11.ts run "$rung"`, a second snapshot into `exit11-<rung>-after.json`, leave the loop after the first rung whose `run` exited non-zero, and end with `exit11.ts verdict`. `e2e/test_stack_conformance.py` SHALL hold a `stack` test that runs `exit11.ts verdict` and asserts the line `exit11: ok`, and `test/support/stack/entry-points.test.ts` SHALL list the file, its usage and its verdict without a run directory.

#### Scenario: The entry answers a bad mode, the step is clean and the tests assert the line
- **WHEN** rows E1 to E5 and T1 to T3 of test-plan.md run: the entry with no argument, `run 3`, `run 1 2`, and `verdict` without a run directory, the committed step with five mutated copies, and the Python file
- **THEN** E1 to E3 print the usage and exit 64, E4 prints its line and exits 1; the step answers `[]` under `scriptProblems` and each mutated copy answers its row's problem; the loop list equals `EXIT11_RUNGS`; the Python file holds the test with `@pytest.mark.stack` and `@pytest.mark.milestone("M9")` that asserts `exit11: ok`

### Requirement: The documents name the exit-11 step
`docs/testing.md` SHALL hold, as a line of its one `## Stack profile` section, the sentence of test-plan.md § Docs, and `test/support/README.md` SHALL hold one line starting `` | `stack/exit11.ts` | `add-exit11-ladder` | ``. The existing sentences and rows stay.

#### Scenario: The documents name the exit-11 step
- **WHEN** a test reads the exit-11 step lines of `docs/testing.md` and `test/support/README.md`
- **THEN** `docs/testing.md` has one `## Stack profile` line, the sentence as a line, and the six sentences of `test/support/stack/docs.test.ts` still; the README has one line starting with the row's first cell and one equal to the `` | `stack/` | `` row pinned by `docs.test.ts`

### Requirement: The author and fact rules answer by the author preamble, the finding code and the fact text
`test/support/fake-llm/m10-drafts.ts` SHALL export `AP_LIMIT_URI` (`resource://policies/ap-limits`), `AP_LIMIT_FACT_TEXT` (`AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.`), `AUTHOR_DESCRIPTION` (`M10-JOURNEY-ASSIST: check an amount against the approved limit`), `AUTHOR_FLOW_ID` (`ap-limit-check`), `AUTHOR_BAD_DRAFT` and `AUTHOR_CLEAN_DRAFT` (test-plan.md § Drafts). `STACK_LLM_RULES` SHALL hold, after the four invoice rules and before `decide-default`, `author-repair-unknown-block` (system includes the preamble `You draft one Ursitoare flow as YAML for the person who asked.`, user includes `L2_UNKNOWN_BLOCK`; replies the clean draft in a yaml fence), `author-draft-ap-limits` (system includes the preamble, user includes `M10-JOURNEY-ASSIST`; the bad draft in a yaml fence) and `extract-fact-ap-limit` (system includes `[resource://policies/ap-limits@1]`, a line break and `AP-LIMIT-7500`; replies `{"limit":7500}`). The repair rule comes before the draft rule because the fake joins every user message and round 2 holds both keys; all three come before `decide-default` because the author prompt holds `outcome`. The rules hold no state; the preamble equals `AUTHOR_PREAMBLE` of `src/assist`.

#### Scenario: Each call is answered by its own rule
- **WHEN** rows K1 to K6 of test-plan.md § Key rows are sent to a started `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`: round 1 and round 2 of the author, the dry run's extraction with and without the word `outcome` in its system text, an `INV-1001` extraction, and a preamble-only request
- **THEN** each answer is its row's: K1 by `author-draft-ap-limits` (`AUTHOR_BAD_DRAFT` in a yaml fence), K2 by `author-repair-unknown-block` (`AUTHOR_CLEAN_DRAFT`), K3 and K4 by `extract-fact-ap-limit` (`{"limit":7500}`), K5 by `extract-inv-1001`, K6 by no rule (`ruleId` null, `fake reply from the stack`); `AUTHOR_PREAMBLE` of `src/assist` equals the preamble above

#### Scenario: The drafts are what the journey needs
- **WHEN** `validateFlowText` runs on `AUTHOR_BAD_DRAFT` and `AUTHOR_CLEAN_DRAFT` (yaml) with `loadTestCatalogue()` extended by a `contextSource` that answers `{ uri: AP_LIMIT_URI, tier: "approved", dataClass: "private" }` for that uri only, and `flowCapabilities` runs on the parsed clean draft
- **THEN** the bad draft gives exactly one error `{ layer: "L2", code: "L2_UNKNOWN_BLOCK", node: "lookup", path: "/nodes/lookup/uses", message: "block \"crm.lookup_account@1\" is not in the catalogue" }`; the clean draft gives `ok: true` and no warning, and `{ reads_untrusted: false, reads_private: true, has_send_or_pay: false }`; neither text holds `outcome`; the flow name of both is `ap-limit-check`
