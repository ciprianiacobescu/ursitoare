## Purpose

Cassettes, committed transcripts, a sanitiser, a transcript contract and a recorder for the loopback fake LLM provider of `add-fake-llm-provider`: a request digest keys recorded answers, a miss fails closed, and a person with a spend-capped key can replace the hand-built transcripts with recorded ones.

## ADDED Requirements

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
