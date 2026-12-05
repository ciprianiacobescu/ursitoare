# Test plan for add-fake-llm-cassettes (part 2: sanitiser, transcript contract, recorder, static check)

Constants of `test-plan.md` § Constants apply, including its note that code-font texts are exact (`T_A` to `T_R`, `CX`, `H`, `post`). Every row ran on 2026-12-01 against part 1's scratch implementation. Secrets are test fixtures (`KEY` = `k-rec-6d2f41a7`, not shaped like any provider key); no row reads the process environment.

## Sanitiser rows (Z)

- **Z1** `sanitise(S1, [KEY])` with `S1` = `{"id":"msg_01XFDUDYJgAACzvnptvVoYEL","type":"message","note":"echo k-rec-6d2f41a7","request_id":"req_011CSHoEeqs5C35K2UUqR7Fy","organization":"org-4f9c","account":"acct_77","item_id":"msg_01ABCDEFGH","chunk":"chatcmpl-9Zx3Kd","ref":"resp_67ccd2bed1ec8190b14f","type2":"message_start","max_tokens":16,"response_format":"x","text":"say req_ok and my_msg_count and msg_count"}` equals `{"id":"REDACTED","type":"message","note":"echo REDACTED","request_id":"REDACTED","organization":"REDACTED","account":"REDACTED","item_id":"REDACTED","chunk":"REDACTED","ref":"REDACTED","type2":"message_start","max_tokens":16,"response_format":"x","text":"say REDACTED and my_msg_count and REDACTED"}`; the result parses as JSON and `sanitise(result, [KEY])` equals `result`.
- **Z2** `sanitise('{"id" : 5, "id":null, "id": "x\"y", "account":{"id":"z"}}', [])` equals `{"id" : 5, "id":null, "id": "REDACTED", "account":{"id":"REDACTED"}}` (only a string value is replaced; nested keys count).
- **Z3** a secret that is left alone: `sanitise('{"a":"short-k and short-k"}', ["short-k"])` (7 characters) and `sanitise('{"a":"ab\"cdefgh"}', ['ab"cdefgh'])` (a quote) return their text unchanged; so does `sanitise(text, [])` and `sanitise("", [KEY])` returns `""`.
- **Z4** longest first: `sanitise("sk-abcdefgh-extra and sk-abcdefgh", ["sk-abcdefgh", "sk-abcdefgh-extra"])` and with the secrets in the other order both equal `REDACTED and REDACTED`.
- **Z5** the committed files: for each transcript of part 3, `sanitise(text, [])` equals `text` (row L1 of part 1 asserts this too).

## Transcript contract rows (C)

`target` = `{ origin, host: "llm.fake.test", credential }` with the credentials of part 1's constants. Rows are named `replay <name>` in transcript order, so the five names are `replay anthropic_messages-hello`, `replay ollama_chat-hello`, `replay openai_chat-hello`, `replay openai_chat-no-usage`, `replay openai_responses-hello`. A passing row's `detail` is `<n> events`.

| # | Target | Result |
|---|---|---|
| C1 | `startFakeLlm({ cassette: cassetteOf(loadTranscripts()), cassetteOnly: true })` | all five `ok` true with details `9 events`, `4 events`, `7 events`, `5 events`, `11 events` |
| C2 | `startFakeLlm({ cassette: { version: 1, entries: [] }, cassetteOnly: true })`; and the C1 fake with `host: "evil.test"` | five `ok` false, details `status: 409, not 200`; with the foreign host `status: 421, not 200` |
| C3 | a port that was open and is closed | five `ok` false, details `unreachable: ECONNREFUSED` |
| C4 | a forwarder to the C1 fake that drops every stream record holding `"usage"` and not `"usage":null` | `ok` false for `replay anthropic_messages-hello`, `replay openai_chat-hello` and `replay openai_responses-hello`, each detail starting `order: `; `ok` true for the other two |
| C5 | a fake started with `cassetteOf` of the transcripts whose `response.text` has `!` replaced by `?` | five `ok` false, details start `text: ` (the first is `text: "Hello there?", not "Hello there!"`) |
| C6 | a fake started with `cassetteOf` of the transcripts whose `response.usage` is `{ input: 1, output: 1 }` | `ok` false for the four with usage, details start `usage: ` (the first is `usage: {"input":1,"output":1}, not {"input":9,"output":3}`); `replay openai_chat-no-usage` `ok` true (its request holds no `stream_options`, so the answer carries no usage) |

## Recorder rows (R)

`recordMain(argv, env, io)` with `io` collecting `stdout` and `stderr` text. `keyFile(k)` writes `k` and a newline to a file in a fresh temp directory. `server(answer)` is a loopback `node:http` server on port 0 that records `{ method, url, headers, body }` of each request and answers `{ status, type, text }`; `wire(shape, events)` writes events as the shape's wire text: `data: <json>` records separated by a blank line (the string event as `data: [DONE]`), with an `event: <type>` line before each record for `anthropic_messages` and `openai_responses`; NDJSON lines for `ollama_chat`. Output directories are fresh temp directories passed as `RECORD_OUT_DIR` (R4 shares one directory among its four runs).

- **R1** usage: `argv` `[]`; `["openai_chat"]`; `["nope","x"]`; `["openai_chat","Bad Name"]`; `["openai_chat","a","b"]`, each with `env` `{}`: exit 64, `stderr` exactly `usage: record.ts <shape> <name>\n`, `stdout` `""`.
- **R2** no key (`argv` `["openai_chat","hello"]`): `env` `{}`; `RECORD_KEY_FILE` naming a missing file; naming a file holding `" \n"`: each exit 64, `stderr` `record: no key\n`, `stdout` `""`. With a key file and no `RECORD_ORIGIN`, or `RECORD_ORIGIN` `ftp://x`: exit 64, `record: no origin\n`; with the origin of a loopback `server` started by this row and no `RECORD_MODEL`: exit 64, `record: no model\n`. That server holds no request after all of these.
- **R3** the entry: `spawnSync(process.execPath, ["test/support/fake-llm/record.ts"], { env: {} })` exits 64 with `stderr` `usage: record.ts <shape> <name>\n`; with `["test/support/fake-llm/record.ts", "anthropic_messages", "hello"]` it exits 64 with `record: no key\n`; the source of `record.ts` holds `process.argv[1] === fileURLToPath(import.meta.url)` once.
- **R4** one run per transcript except `T_N`: `server` answers 200 with `wire(t.shape, t.response.events)` (`text/event-stream`, or `application/x-ndjson` for Ollama); `argv` `[t.shape, "roundtrip"]`, `env` `{ RECORD_KEY_FILE: keyFile(KEY), RECORD_ORIGIN: <origin>, RECORD_MODEL: t.request.model, RECORD_OUT_DIR }`. Exit 0, `stdout` `record: ok <shape>-roundtrip.json\n`, `stderr` `""`. The server saw one request: `POST` to `SHAPE_PATHS[shape]`; for `anthropic_messages` `x-api-key` equal to `KEY`, `anthropic-version` `2023-06-01` and no `authorization`; for the others `authorization` `Bearer k-rec-6d2f41a7` and no `x-api-key`; a `content-type` of `application/json`; a body whose parse equals `t.request.body`. The file `<shape>-roundtrip.json` is new in the directory, its mode is `0644`, its text is `JSON.stringify(parsed, null, 2)` and a newline, and `parsed` deep-equals `{ ...t, name: "<shape>-roundtrip", provenance: "recorded" }`. `KEY` is in no output and no file.
- **R5** ids are sanitised: the `T_A` events with `message.id` `msg_01XFDUDYJgAACzvnptvVoYEL` and a member `note` `plain` added to `message_start.message`: exit 0; the file holds no `msg_01X`; its `message_start.message` has `id` `REDACTED` and `note` `plain`.
- **R6** any echo of the key refuses, each with exit 1, `stderr` `record: key found in output\n`, `stdout` `""` and an empty directory: the R5 events with `note` `echo k-rec-6d2f41a7` (the key `KEY`); the same with the key `short-k` and `note` `echo short-k`; the R5 events with a clean body and a response header `x-echo: k-rec-6d2f41a7`; the R5 events whose first two `content_block_delta` texts are `k-rec-` and `6d2f41a7` (the key only in the joined text, never whole in the body).
- **R7** the provider refuses: the server answers 401, 429 and 500 with the body `{"error":"bad key k-rec-6d2f41a7"}`: exit 1, `stderr` `record: provider answered 401\n` (and `429`, `500`), `stdout` `""`, the directory is empty and no output holds the body.
- **R8** the answer is unreadable: 200 with `text/plain` `not events`; 200 `text/event-stream` with `data: {` and a blank line; 200 with an empty body: each exit 1, `record: unreadable answer\n`, the directory is empty. A port that was open and is closed: exit 1, `record: unreachable\n`, the directory is empty.
- **R9** the recorded file is a transcript: `loadTranscriptsFrom(<R4 directory>)` holds the four `roundtrip` files, in code-unit order of name, each with provenance `recorded`.

## Static check (N)

`envProblems(files)` is a function in the test file: it takes `{ [name]: text }` and returns `<name>: <problem>` lines. Problems: a file other than `record.ts` that holds `process.env`; `record.ts` unless it holds `process.env` exactly once and on the line that holds `recordMain(process.argv.slice(2), process.env,`; any file holding `API_KEY`.

- **N1** `envProblems` over the texts of `index.ts`, `server.ts`, `contract.ts`, `cassette.ts`, `transcripts.ts`, `events.ts` and `record.ts` in `test/support/fake-llm/` returns `[]`.
- **N2** the same texts with `cassette.ts` plus the line `const k = process.env.ANTHROPIC_API_KEY;` return `["cassette.ts: process.env", "cassette.ts: API_KEY"]`; with `record.ts` plus the line `const z = process.env.HOME;` return `["record.ts: process.env"]`.

## STACK-ONLY

None. No step script, stack check, fake route, compose or TLS change and no Python stack test starts a file of this unit; `record.ts` is run by a person. A person's recording run and the real-provider legs of `add-llm-openai-ollama` are where the documented shapes meet a provider.
