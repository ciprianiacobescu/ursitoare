# llm-openai-ollama Specification

## Purpose
The OpenAI Chat, OpenAI Responses and Ollama adapters, the NDJSON reader, the capability table and the stack run's real-provider legs.

## Requirements

### Requirement: The NDJSON reader yields one JSON value per line and bounds each line
`parseNdjson(body)` SHALL yield `JSON.parse` of each non-empty line, in order: lines end at LF or CRLF, an empty line is skipped, a last line with no line end is read, any JSON value is yielded. A line that is not JSON SHALL end the iteration with `LlmError` `LLM_STREAM_INVALID` `{ reason: "bad_json" }` after the earlier values; a line of more than 1,048,576 characters (terminator not counted, a partly received line included) with `{ reason: "line_too_large" }`. Where the chunks split SHALL not matter; the reader SHALL cancel its source when the consumer stops early and rethrow a source error as it is.

#### Scenario: Lines split at any byte boundary and an oversized line is refused
- **WHEN** rows N1 to N7 of `test-plan.md` § Stream reader run on a five-value text at each of its 25 cuts, CRLF and multi-byte text, a last line with no line end, bad JSON, lines of 1,048,576 and 1,048,577 characters, an early `break` and a failing source
- **THEN** each answer equals its row: every cut gives `[{ a: 1 }, [2], "s", null, 5]`; CRLF, multi-byte text and an unterminated last line are read; `{nope` and `{"a":` give `bad_json`; 1,048,577 characters give `line_too_large` (1,048,576 pass); a `break` cancels the source once; a source error is rethrown as the same object

### Requirement: The Chat Completions adapter builds one fixed request with no provider-side tool
`openaiChatProvider.build(req)` SHALL return `{ method: "POST", path: "/v1/chat/completions", headers, body }` with the headers exactly `content-type: application/json` and `accept: text/event-stream` and the body the UTF-8 `JSON.stringify` of `{ model, messages, max_tokens, stream: true, stream_options: { include_usage: true } }` in that order, then `temperature` when given, then `response_format` `{ type: "json_schema", json_schema: { name: "output", schema, strict: true } }` only when `jsonSchema` is set and `capabilitiesOf("openai_chat", model).strictSchema` is true. `messages` SHALL be a `system` message (omitted when the system text is empty) and the request's messages. With `jsonSchema` set and `strictSchema` false the system text SHALL gain, after a blank line when not empty, the paragraph and schema JSON of `anthropicProvider` and no `response_format` is sent. The body SHALL name no `tools`, `tool_choice`, `functions` or built-in tool and no header a credential. `build` of each of the three adapters SHALL throw `LLM_REQUEST_INVALID` `{ field, reason }` for no messages (`messages`, `empty`), a `maxTokens` that is not a positive safe integer (`maxTokens`, `bad_value`) and a `temperature` that is not a finite number from 0 to 2 (`temperature`, `bad_value`).

#### Scenario: The Chat request is exact and a bad request is refused
- **WHEN** rows CB1 to CB6 of `test-plan.md` § Chat adapter and rows V1 to V4 of § Validation rows run
- **THEN** each answer equals its row: CB1 is 173 bytes; CB3 puts the strict `response_format` last (377; its bytes with `gpt-x`, `S-C`, `U-C` substituted are `RB_C`, sha256 `3f16f68b…0d5a`); CB4 puts the paragraph into the system message (393); CB5 omits an empty system message (139); V1 to V3 give the listed refusals and V4 finds no tool member and no credential header

### Requirement: The Chat Completions adapter maps the provider stream to events
`openaiChatProvider.events(body)` SHALL read the stream with `parseSse` and map each `data` record: `data: [DONE]` ends the stream (nothing after it is read); other `data` that is not JSON throws `LLM_STREAM_INVALID` `{ reason: "bad_json" }`; a JSON that is not an object is skipped; a non-null `error` member gives `error` (`error.type` as `code` when a string, else `"unknown"`; `error.message`, or the member when a string, else `""`). Otherwise the first non-empty string `model` gives one `snapshot`; a non-empty string `choices[0].delta.content` gives `text`; a `usage` object gives `usage` (`prompt_tokens`, `completion_tokens`, each `null` unless a non-negative safe integer); a string `choices[0].finish_reason` gives `stop`; within one record the order is text, usage, stop.

#### Scenario: The Chat chunks map to snapshot, text, stop and usage
- **WHEN** rows CV1 to CV8 of `test-plan.md` § Chat adapter run, each fed 7 bytes at a time, through `events` and `collectEvents`
- **THEN** each answer equals its row: CV1 gives `snapshot gpt-x`, three `text`, `stop stop`, `usage 11 2` and `hello world`; CV2 has `usage` `null`; CV4 gives `error` events and `collect` throws `error_event` with no marker text; CV6 never reads `LATE` and cancels its source once; CV7 gives `bad_json` and `no_stop`

### Requirement: The Responses adapter builds one fixed request with no provider-side tool
`openaiResponsesProvider.build(req)` SHALL return `{ method: "POST", path: "/v1/responses", headers, body }` with the Chat adapter's headers and the body the UTF-8 `JSON.stringify` of `{ model, instructions, input, max_output_tokens, stream: true }` in that order (`instructions` the system text, omitted when empty; `input` the request's messages), then `temperature` when given, then `text` `{ format: { type: "json_schema", name: "output", schema, strict: true } }` only when `jsonSchema` is set and `capabilitiesOf("openai_responses", model).strictSchema` is true; otherwise a schema goes into `instructions` as for the Chat adapter. It SHALL name no tool or credential header and refuse a bad request as the Chat adapter does.

#### Scenario: The Responses request is exact and a bad request is refused
- **WHEN** rows RB1 to RB5 of `test-plan.md` § Responses adapter and rows V1 to V4 run
- **THEN** each answer equals its row: RB1 is 124 bytes; RB3 puts `text.format` last (312; its bytes with `gpt-r`, `S-R`, `U-R` substituted are `RB_R`, sha256 `b96bc422…32dc`); RB4 puts the paragraph into `instructions` (344); RB5 omits `instructions` for an empty system (103)

### Requirement: The Responses adapter maps the provider stream to events
`openaiResponsesProvider.events(body)` SHALL read the stream with `parseSse` and map each `data` JSON by its `type`: `response.created` to `snapshot` (`response.model`); `response.output_text.delta` with a non-empty string `delta` to `text`; `response.completed` and `response.incomplete` to `usage` (`response.usage.input_tokens` and `output_tokens`, each `null` unless a non-negative safe integer; none when `usage` is absent) and `stop` (`response.status` when a string, else `"completed"`, for `completed`; `response.incomplete_details.reason` when a string, else `"incomplete"`, for `incomplete`); `response.failed` and `error` to `error` (`response.error.code` and `message`, or `code` and `message`, else `"unknown"` and `""`). Every other type and any JSON that is not an object SHALL be skipped; a `data` that is not JSON SHALL throw `LLM_STREAM_INVALID` `{ reason: "bad_json" }`.

#### Scenario: The Responses events map to snapshot, text, usage and stop
- **WHEN** rows RV1 to RV5 of `test-plan.md` § Responses adapter run, fed 7 bytes at a time
- **THEN** each answer equals its row: RV1 gives `snapshot gpt-r`, three `text`, `usage 11 2`, `stop completed`; RV2 gives `stop length` and `stop incomplete`; RV3 gives `error` events and `error_event` with no marker; RV4 gives `no_stop`; RV5 gives `usage null null` and `bad_json`

### Requirement: The Ollama adapter builds one fixed request with no provider-side tool
`ollamaProvider.build(req)` SHALL return `{ method: "POST", path: "/api/chat", headers, body }` with the headers `content-type: application/json` and `accept: application/x-ndjson` and the body the UTF-8 `JSON.stringify` of `{ model, messages, stream: true, options }` in that order (`messages` as for the Chat adapter; `options` `{ num_predict, temperature? }`), then `format` (the schema) when `jsonSchema` is set and `strictSchema` is true, then `think: false` only when `capabilitiesOf("ollama", model).reasoning` is true; with `strictSchema` false a schema goes into the system text. It SHALL name no `tools` or credential header and refuse a bad request as the Chat adapter does.

#### Scenario: The Ollama request is exact and a bad request is refused
- **WHEN** rows OB1 to OB6 of `test-plan.md` § Ollama adapter and rows V1 to V4 run
- **THEN** each answer equals its row: OB1 is 143 bytes; OB3 adds `think: false` for `qwen3:0.6b`; OB4 puts `format` before `think` (system `S-O`, user `U-O`: `RB_O`, sha256 `e9f09055…427c`); OB5 sends `format` and no `think` for `tinyllama` (261); OB6 omits an empty system message (109)

### Requirement: The Ollama adapter maps the NDJSON stream to events
`ollamaProvider.events(body)` SHALL read the stream with `parseNdjson` and map each object: a string `error` gives `error` (`code` `"unknown"`, `message` the text); otherwise the first non-empty string `model` gives one `snapshot`, a non-empty string `message.content` gives `text`, and `done: true` gives `usage` (`prompt_eval_count`, `eval_count`, each `null` unless a non-negative safe integer) and `stop` (`done_reason` when a string, else `"stop"`) and ends the stream. A value that is not an object is skipped.

#### Scenario: The Ollama lines map to snapshot, text, usage and stop
- **WHEN** rows OV1 to OV5 of `test-plan.md` § Ollama adapter run, fed 7 bytes at a time
- **THEN** each answer equals its row: OV1 gives `snapshot qwen3:0.6b`, three `text`, `usage 11 2`, `stop stop`; OV2 gives `usage 11 18`, `stop length`; OV3 gives an `error` and `error_event` with no marker; OV4 gives `usage null null`; OV5 gives `no_stop`, `bad_json` and no `LATE` event

### Requirement: The capability table answers by kind and longest model prefix
`capabilitiesOf(kind, model)` SHALL answer a copy of the row of the kind whose model prefix is the longest one `model` starts with, the kind's default row having the prefix `""`. The rows (`strictSchema, tools, reasoning, caching, toolChoice`) are `anthropic *` f, t, t, t, t; `openai_chat *` f, t, f, f, t, and `gpt-4o-mini` and `gpt-4o-2024-08-06` with `strictSchema` t; `openai_responses *` f, t, t, t, t, and the same two prefixes with `strictSchema` t; `ollama *` t, f, f, f, f, and `qwen3:0.6b` t, t, t, f, f (t is true, f is false). A kind that is not an own key SHALL be `LLM_REQUEST_INVALID` `{ field: "kind", reason: "bad_value" }`. `assertCapabilities(kind, model, need)` SHALL throw `LLM_CAPABILITY_MISSING` `{ capability }` for the first capability (order `strictSchema`, `tools`, `reasoning`, `caching`, `toolChoice`) that `need` sets to `true` and the model lacks, and return otherwise.

#### Scenario: The table answers by longest prefix and a missing capability is refused
- **WHEN** rows K1 to K7 of `test-plan.md` § Capability table run
- **THEN** each answer equals its row: `gpt-4o` is not strict and `gpt-4o-mini-2024-07-18` is; `qwen3:0.6b-q4` takes the `qwen3:0.6b` row; `__proto__` and `constructor` are `LLM_REQUEST_INVALID` `{ field: "kind", reason: "bad_value" }`; the asserts throw `tools`, `tools`, `strictSchema`, `caching` and three return

### Requirement: The default adapter table holds all four kinds and the index exports the new names
`defaultAdapters()` SHALL answer a new table on each call, holding `anthropic` (`anthropicProvider`), `openai_responses` (`openaiResponsesProvider`), `openai_chat` (`openaiChatProvider`) and `ollama` (`ollamaProvider`), each under the key equal to its `kind`. `src/llm/index.ts` SHALL export `parseNdjson`, `capabilitiesOf`, `assertCapabilities`, `openaiChatProvider`, `openaiResponsesProvider` and `ollamaProvider` and the type `ModelCapabilities`.

#### Scenario: The adapter table holds the four kinds and the index exports the names
- **WHEN** rows T1 and T2 of `test-plan.md` § Capability table and adapter table run
- **THEN** the sorted keys are `anthropic`, `ollama`, `openai_chat`, `openai_responses`, each value is the named provider with `kind` equal to its key, two calls give distinct tables, and the index exports the listed names

### Requirement: The real-provider entry checks its legs, skips when none is configured and judges the record
`test/support/stack/real-provider.ts` SHALL export `legProblems(config)`: `[]` for an object whose keys are legs from `openai_chat`, `ollama`, `anthropic`, each `{ origin, model, local? }` with an `origin` that `validateOrigin` accepts with `{ local: local === true }`, a `model` of 1 to 128 characters and `local` a boolean when present, else one text per problem as the L rows give them. `realProviderMain(["run"], env, io, deps?)` SHALL print `real-provider: skipped (no leg configured)` and exit 0 when `STACK_DIR/real-llm.json` is absent, and `real-provider: <problem>` per problem and exit 1 when it is not JSON or has problems; it SHALL write `real-provider.json` (`{ "legs": [ { leg, ok, line } ] }`, mode 0600, no secret) to the run directory when `STACK_OUT` and `STACK_RUN` name one. `["verdict"]` SHALL print the recorded lines and `real-provider: ok; legs <names>` and exit 0 when every row is ok, the skipped line for no rows, and exit 1 when a row is not ok or when it has nothing to read (`verdict: real-provider.json is missing or unreadable`, or `verdict: STACK_OUT and STACK_RUN are not set` on stderr). Any other argument list SHALL print `usage: real-provider.ts run, verdict` to stderr and exit 64; the file SHALL run `realProviderMain` when started as a script (the entry block).

#### Scenario: Legs are checked, none configured is skipped, a bad mode prints its usage and the verdict reads the record
- **WHEN** rows L1 to L5, E1 to E4 and V1 to V5 of `test-plan-stack.md` run
- **THEN** each answer equals its row: E1 prints the skipped line, exits 0 and writes `{"legs":[]}`; E2 prints each problem and exits 1; E3 prints the usage and exits 64 with no run file; E4 exits 1 with `run: the state directory is unreadable`; V1 to V5 give the listed lines and codes, and no verdict passes without a record

### Requirement: A leg is one brokered streaming call and its record holds no secret
For each configured leg, in the order `openai_chat`, `ollama`, `anthropic`, `realProviderMain(["run"], ...)` SHALL read the key from `STACK_DIR/secrets/real_llm_<leg>_key` (one printable token of 1 to 4,096 characters; `ollama` reads none and uses a random placeholder), put it into the vault with `putCredential` for a fresh service id (`openai_chat` a bearer token, `anthropic` the header `x-api-key`, `ollama` the header `x-ursitoare-placeholder`; `callerActorId` `real-provider`; `targetUrl` the leg's origin) and send one request of the leg's adapter (`maxTokens` 16, user text `Say hello.`, no system text) through `createGateway`, `requestToken` and `sendStream` with an issued permit for exactly that request (ttl 60) and the call id `real-provider:<leg>`. It SHALL print `real-provider <leg>: ok; tokens <in>/<out>` (`unknown` with no usage) or `real-provider <leg>: <problem>` (`no usable key file`, `vault put answered grpc status <s>`, `status <s>` outside 200 to 299, an error's code with its stage or reason, or `failed`). A failing leg SHALL NOT stop the next and the run SHALL exit 1; no key, header, body or provider text SHALL be in any printed line, the run file or an error.

#### Scenario: A leg runs through the broker and the vault and each failure is named
- **WHEN** rows G1 to G8 of `test-plan-stack.md` run over the fake egress and fake LLM with random keys
- **THEN** G1 prints `real-provider openai_chat: ok; tokens 11/6`, the same for `ollama` and `anthropic`, and exits 0; G2 and G3 show three fake calls (`authSeen` `authorization`, `none`, `x-api-key`), three stored credentials, three forwarded requests with `[credential]` and three tokens (agent `real-provider`, ttl 60); G4 finds no key in any output or record; G5 to G7 print their lines and exit 1; G8 runs `ollama` after a failed `openai_chat`

### Requirement: The step and the stack test follow the entry rules
`scripts/stack-e2e.d/46-real-provider.sh` SHALL be clean under `scriptProblems`: first command `set -euo pipefail`, then `status=0`, the line `$COMPOSE run --rm runner node test/support/stack/real-provider.ts run || status=$?` and the last line `echo "real-provider: recorded, exit $status"`. `e2e/test_stack_conformance.py` SHALL hold a `stack` test `test_real_provider_legs` (marks `milestone("M9")`, `l4("C-51b29798")`) that runs `real-provider.ts verdict` through `node`, returns when the output holds the skipped line and otherwise asserts the line `real-provider: ok`. `test/support/stack/entry-points.test.ts` SHALL list the file in its explicit list, its usage `usage: real-provider.ts run` (exit 64) and its `verdict` with no run directory (exit 1).

#### Scenario: The step is clean, the entry lists are extended and the stack test asserts the line
- **WHEN** rows T1 to T5 of `test-plan-stack.md` run and `test/support/stack/entry-points.test.ts` runs with its three lists extended
- **THEN** the committed steps answer `[]` under `scriptProblems` and each of three altered copies answers its one problem; the step has the lines of T3; the entry started with no argument exits 64 with its usage and holds its guard; the Python file holds the test and markers of T4; the entry-points test passes with the file listed three ways

### Requirement: The documents name the real-provider legs
`docs/testing.md` SHALL hold one `## Real-provider legs` section, after `## Stack profile` and before `## Run the gates locally`, with the five lines of `design.md` § Documents.

#### Scenario: The documents name the real-provider legs
- **WHEN** row D1 of `test-plan-stack.md` reads `docs/testing.md`
- **THEN** the heading appears once between the two headings, the five lines are whole lines, the six sentences and the one `## Stack profile` line of `docs.test.ts` remain

### Requirement: A real-provider leg may name a base path
`LegConfig` SHALL take an optional `basePath`. `legProblems` SHALL answer `<leg>: basePath refused` for a `basePath` that `isValidBasePath` refuses (a non-string included), one text per leg, and `[]` for a valid one. A leg with a `basePath` SHALL send its request with `basePath` followed by the adapter's own path as the permit's path and the request's path; its vault `targetUrl` SHALL stay the leg's origin. A leg without one SHALL behave as `add-llm-openai-ollama` specifies.

#### Scenario: A leg under a base path is checked and sent to the composed path
- **WHEN** rows Y1 to Y4 of `test-plan-call.md` § Leg rows run over the fake egress and the fake LLM
- **THEN** Y1 answers `[]` for `/zen` and Y2 `["openai_chat: basePath refused"]` for each of five bad values; Y3 prints `real-provider openai_chat: ok; tokens 11/6`, the fake records `/zen/v1/chat/completions` and the stored credential's `targetUrl` is `https://llm.fake.test`; Y4 prints `real-provider openai_chat: status 404` against a fake with no base path
