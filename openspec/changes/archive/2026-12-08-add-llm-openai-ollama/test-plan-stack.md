# Test plan: add-llm-openai-ollama (part 2: the runner entry, the step, the documents)

Part 1 is `test-plan.md`. Every row ran on 2026-12-02 against a scratch implementation of `design.md` (§ Verification). No row sets a real key, calls a provider or starts Docker; key texts are `randomBytes(16).toString("hex")` built at run time. Run with `pnpm run test <path>`.

## Constants (local to each test file)

- `OC` = `{ origin: "https://llm.fake.test", model: "free-model-x" }`; `OL` = `{ origin: "http://llm.fake.test", model: "qwen3:0.6b", local: true }`; `AN` = `{ origin: "https://llm.fake.test", model: "claude-x" }`.
- `setup(config, keys?)` = a temp `<root>/state` with `real-llm.json` (a string is written as it is) and, per `[leg, text]` of `keys`, `secrets/real_llm_<leg>_key` holding `text` and a newline, plus `<root>/out/r1`; it answers `env` = `{ STACK_DIR: <state>, STACK_OUT: <root>/out, STACK_RUN: "r1" }`. `run(env, argv, deps?)` = `realProviderMain` with an `io` collecting both streams; it answers `{ code, out, err }`.
- Fakes for the G rows: `egress = startFakeEgress()`, `llm = startFakeLlm({ fallback: { text: "fake reply from the stack", usage: { input: 11, output: 6 } } })`, `egress.addUpstream("llm.fake.test", llm.origin)`, `deps` = `{ target }` with `target` = `{ brokerUrl, proxyUrl, vaultUrl, brokerServiceToken, vaultAdmin: egress.vaultAdmin }`. Between rows `llm.reset()` and `egress.clearRecords()`.

## Legs, modes and the verdict (task 6)

`legProblems(config)`:

| # | `config` | Answer |
|---|---|---|
| L1 | `{}`; `{ openai_chat: OC, ollama: { origin: "http://host.docker.internal:11434", model: "qwen3:0.6b", local: true }, anthropic: { origin: "https://api.anthropic.com", model: "claude-x" } }` | `[]`; `[]` |
| L2 | `[]`; `null`; `"x"` | `["real-llm.json is not an object"]` each |
| L3 | `{ foo: {} }`; `{ openai_chat: 5 }`; a key of 40 `x` | `["unknown leg \"foo\""]`; `["openai_chat: not an object"]`; the name cut to 32 `x` |
| L4 | origins: `openai_chat` `https://x.example/p`; `ollama` `http://localhost:11434` with `local: true`; `anthropic` `http://api.anthropic.com`; `ollama` `http://host.docker.internal:11434` with no `local`; `openai_chat` origin `5` | `["openai_chat: origin refused (path)"]`; `["ollama: origin refused (loopback)"]`; `["anthropic: origin refused (scheme)"]`; `["ollama: origin refused (scheme)"]`; `["openai_chat: origin must be a string"]` |
| L5 | `openai_chat` with model `""`, 129 `m`, `5`; with 128 `m`; `ollama` with `local: "yes"` and the `host.docker.internal` origin | `["openai_chat: model must be 1 to 128 characters"]` three times; `[]`; `["ollama: local must be true or false", "ollama: origin refused (scheme)"]` |

`realProviderMain` (no `deps`; no fake is started):

| # | Setup | Exit, stdout, stderr, run file |
|---|---|---|
| E1 | no `real-llm.json` | 0; `real-provider: skipped (no leg configured)\n`; stderr empty; `<out>/r1/real-provider.json` is `{"legs":[]}`, mode 0600 |
| E2 | `real-llm.json` = `{ foo: {}, openai_chat: { origin: "https://x.example/p", model: <129 m> }, ollama: { origin: "http://localhost:11434", model: "q", local: true } }`; the text `{nope` | 1; the four lines `real-provider: unknown leg "foo"`, `real-provider: openai_chat: origin refused (path)`, `real-provider: openai_chat: model must be 1 to 128 characters`, `real-provider: ollama: origin refused (loopback)`; for the text `real-provider: real-llm.json is not readable JSON`; the run file holds one row per line (`leg` `config`, `ok` false) |
| E3 | `argv` `[]`, `["x"]`, `["run", "y"]`, `["verdict", "y"]` | 64; stdout empty; stderr `usage: real-provider.ts run, verdict\n`; no run file |
| E4 | `OC` configured by `setup` (no `users.json`), no `deps` | 1; stderr `run: the state directory is unreadable\n`; stdout empty |

`verdict` over `<out>/r1/real-provider.json` (`env` as above; `ROW(leg, ok)` = `{ leg, ok, line: "real-provider <leg>: ok; tokens 11/6" }` or, when not ok, `line: "real-provider <leg>: status 503"`):

| # | File | Exit, stdout, stderr |
|---|---|---|
| V1 | `{ legs: [] }` | 0; `real-provider: skipped (no leg configured)\n` |
| V2 | `{ legs: [ROW("openai_chat", true), ROW("ollama", true)] }` | 0; the two lines, then `real-provider: ok; legs openai_chat,ollama\n` |
| V3 | `{ legs: [ROW("openai_chat", true), ROW("ollama", false)] }` | 1; the two lines and no `real-provider: ok` line |
| V4 | no file; the text `not json`; `{}`; `{ legs: 5 }` | 1; `verdict: real-provider.json is missing or unreadable\n` each |
| V5 | `env` with no `STACK_OUT` and no `STACK_RUN` | 1; stdout empty; stderr `verdict: STACK_OUT and STACK_RUN are not set\n` |

## A leg over the fakes (task 7)

`K1` and `K2` are random key texts; `run(env, ["run"], deps)` with the G fakes. `mintkeyTenantId("real-provider")` is `T`.

| # | Setup | Result |
|---|---|---|
| G1 | config `{ anthropic: AN, ollama: OL, openai_chat: OC }`, key files for `openai_chat` (`K1`) and `anthropic` (`K2`) and none for `ollama` | exit 0; stdout the three lines `real-provider openai_chat: ok; tokens 11/6`, `real-provider ollama: ok; tokens 11/6`, `real-provider anthropic: ok; tokens 11/6` in that order; the run file `{"legs":[...]}` holds the three rows (`leg`, `ok` true, the line), mode 0600; stderr empty |
| G2 | after G1 | the fake LLM holds three calls in order: `openai_chat` (`/v1/chat/completions`, model `free-model-x`, `callHeader` `real-provider:openai_chat`, `authSeen` `authorization`, `system` `""`, `user` `Say hello.`, `stream` true, status 200), `ollama_chat` (`/api/chat`, `qwen3:0.6b`, `real-provider:ollama`, `none`), `anthropic_messages` (`/v1/messages`, `claude-x`, `real-provider:anthropic`, `x-api-key`); `bodySha256` of the first two start `380150af` and `a27902f3` |
| G3 | after G1 | the egress stores three credentials, each with `tenantId` `T`, `callerActorId` `real-provider`, `keyVersion` 1: `BEARER_TOKEN`, `headerName` `null`, `targetUrl` `https://llm.fake.test`; `API_KEY_HEADER` `x-ursitoare-placeholder`, `http://llm.fake.test`; `API_KEY_HEADER` `x-api-key`, `https://llm.fake.test`. It forwards three requests (status 200, `allowed`, host `llm.fake.test`) with `x-ursitoare-call` `real-provider:<leg>` and `[credential]` in `authorization`, `x-ursitoare-placeholder`, `x-api-key` respectively (the Anthropic one also `anthropic-version` `2023-06-01`), and issues three tokens for agent `real-provider`, ttl 60 |
| G4 | after G1 | neither `K1` nor `K2` is in stdout, stderr, the run file, `JSON.stringify(llm.calls())`, `egress.requests()` or `egress.credentials()` |
| G5 | `OC` and a key file holding `a b`; `OC` and a key file holding only a newline; `OC` and no key file | exit 1 and stdout `real-provider openai_chat: no usable key file\n` each; no fake call, no credential stored, no token issued |
| G6 | `OC` with a key and, one at a time: `vaultAdmin` = `egress.vaultDenied`; `brokerServiceToken` `"wrong"`; `brokerUrl` `http://127.0.0.1:1`; `vaultUrl` `http://127.0.0.1:1` | exit 1; the line after `real-provider openai_chat: ` is `vault put answered grpc status 7`; `GATEWAY_TOKEN_REFUSED`; `GATEWAY_UNAVAILABLE token`; `failed`; the last three leave no fake call |
| G7 | `OC` with a key and, one at a time: a fake rule answering status 503; one answering 429; the origin `https://other.fake.test` (no upstream); a rule `{ text: "abcdefg", dropAfterEvents: 2 }` | exit 1; the line after `real-provider openai_chat: ` is `status 503`; `status 429`; `status 502`; `GATEWAY_UNAVAILABLE body` |
| G8 | config `{ openai_chat: OC, ollama: OL }`, no key files | exit 1; stdout `real-provider openai_chat: no usable key file` then `real-provider ollama: ok; tokens 11/6` (a failing leg does not stop the next) |

## The step, the stack test, the lists and the documents (task 8)

| # | Step | Result |
|---|---|---|
| T1 | `scriptProblems(script, steps)` over `scripts/stack-e2e.sh` and every `scripts/stack-e2e.d/*.sh` | `[]`; `46-real-provider.sh` exists |
| T2 | `46-real-provider.sh` altered three ways: no `set -euo pipefail`; its run line as `docker compose run --rm runner node test/support/stack/real-provider.ts run \|\| status=$?`; a line `cat .stack-e2e/secrets/x` | `["step 46-real-provider.sh: first command is not set -euo pipefail"]`; `["step 46-real-provider.sh: S3 docker compose outside $COMPOSE: docker compose run --rm runner node test/support/stack/real-provider.ts run \|\| status=$?"]`; `["step 46-real-provider.sh: S18 reads a state or secret path"]` |
| T3 | the lines of the step | the first command line is `set -euo pipefail`; one line equals `$COMPOSE run --rm runner node test/support/stack/real-provider.ts run \|\| status=$?`; the last line is `echo "real-provider: recorded, exit $status"` |
| T4 | the text of `e2e/test_stack_conformance.py` | the three lines `@pytest.mark.stack`, `@pytest.mark.milestone("M9")` and `@pytest.mark.l4("C-51b29798")` are consecutive above `def test_real_provider_legs() -> None:`, whose body holds `node("test/support/stack/real-provider.ts", "verdict")`, `if "real-provider: skipped (no leg configured)" in result.stdout:`, `return` and `ok(result, "real-provider")`; the file holds no `os.environ` and, by name, every earlier `def test_` line (main's eight and `test_exit_11_streaming_ladder`), with no count |
| T5 | `spawnSync(process.execPath, ["test/support/stack/real-provider.ts"])`; the same with `verdict` and no `STACK_OUT` or `STACK_RUN`; the file text | status 64 and stderr holds `usage: real-provider.ts run`; status 1 and stderr holds `STACK_OUT and STACK_RUN are not set`; the text holds `process.argv[1] === fileURLToPath(import.meta.url)` |
| D1 | the text of `docs/testing.md` | exactly one line `## Real-provider legs`, after the line `## Stack profile` and before `## Run the gates locally`; the five lines of `design.md` § Documents (no list numbers) are whole lines; the six sentences and the one `## Stack profile` line of `docs.test.ts` remain |

## STACK-ONLY (not scenarios; the delegate's stack run proves them)

The gate half is the G, E and V rows over the fakes; no row is in a task's `criteria_ids`. Setup: `.stack-e2e/real-llm.json` and, per leg with a key, `.stack-e2e/secrets/real_llm_<leg>_key` (git-ignored; the entry puts the key into the stack vault at run time). Proof for every row: step `46-real-provider.sh`, then `test_real_provider_legs` (which asserts the line `real-provider: ok`, or the skipped line). Targets: the gates use `https://llm.fake.test` (and `http://llm.fake.test` for Ollama) behind the fake egress; the stack run uses the provider's `https://<host>` (and `http://host.docker.internal:11434`) behind `http://mintkey-proxy:8086`.

| Criterion | Asserts | Ok line |
|---|---|---|
| Required leg: an OpenAI-compatible free model answers one streamed Chat Completions request through the real broker, vault and proxy (host-root origin, `max_tokens` 16, `stream_options.include_usage`, key injected as a bearer token) | the line below, `tokens unknown` when the provider sends no usage | `real-provider openai_chat: ok; tokens <in>/<out>`, then `real-provider: ok; legs openai_chat` |
| Optional leg: a local Ollama with `qwen3:0.6b` (`local: true`, `http://host.docker.internal:11434`) is reached with the placeholder credential through the real proxy; the NDJSON stream and `think: false` are accepted | the line below | `real-provider ollama: ok; tokens <in>/<out>` |
| Optional leg: Anthropic with an owner-supplied, spend-capped key (an owner item) | the line below | `real-provider anthropic: ok; tokens <in>/<out>` |
| With no leg configured the step calls no provider and the stack test passes on the skipped line | the line below | `real-provider: skipped (no leg configured)` |
