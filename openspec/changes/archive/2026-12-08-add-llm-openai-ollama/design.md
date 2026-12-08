## Context

`add-llm-call-path` gave the engine a provider port, a stream reader, the Anthropic adapter and the one egress site. This unit adds the other three wire shapes behind that port, so `defaultAdapters()` answers all four kinds, and the stack run's real-provider legs: one brokered streaming call to a real provider from the runner container. The adapters are pure (`build` and `events`; no network, gateway import or credential); the legs use the gateway directly, as `add-exit11-ladder` does, because no engine path reaches a provider until `add-llm-port`.

## Decisions

1. **Capabilities decide the body.** A schema goes in native structured output only when `strictSchema` is true, else into the system text with `anthropicProvider`'s paragraph (a test compares them); Ollama's `think: false` is sent only when `reasoning` is true. The rows are the roadmap's except that `openai_chat *` and `openai_responses *` are `strictSchema` false with two true prefixes: the provider's structured-outputs page lists `json_schema` for `gpt-4o-mini` and `gpt-4o-2024-08-06` and later snapshots only, and the required leg is an arbitrary compatible model. A later snapshot is a data row.
2. **Member order is the bytes.** Each body is `JSON.stringify` of an object built in the spec's order, so the digest a permit pins is stable; three bodies equal the fake LLM's own digests (`RB_C`, `RB_R`, `RB_O`) once their model, system and user texts are replaced by the fake's (rows CB3, RB3, OB4), a text substitution and no `build` call, checked by running.
3. **Empty system text** is left out (no system message, no `instructions`); `temperature` is 0 to 2 for these kinds (Anthropic keeps 0 to 1); `LLM_REQUEST_INVALID` has the Anthropic adapter's `{ field, reason }` shape (D71).
4. **Chat stream order.** The wire sends the finish chunk before the usage chunk, so `stop` precedes `usage` for a usage-last stream; `collectEvents` does not depend on order. `parseSse` ignores comment lines (keep-alives).
5. **Responses.** `response.incomplete` is mapped like `response.completed`, so a cut-short answer is a result, not `no_stop`; event names are from the provider's streaming-events reference (read 2026-12-02).
6. **NDJSON** mirrors `parseSse` (UTF-8 across chunks, a partly received line counted, source cancelled in `finally`); unlike SSE a last line with no line end is read.
7. **Internal helper.** `src/llm/build-common.ts` (request checks, schema paragraph, `isRecord`, `count`) is shared by the adapters; no test imports it, so it is not in the Interfaces.
8. **Runner.** `real-provider.ts` follows `exit11.ts`: the permit is `issuedPermit` for exactly the request, the gateway is `createGateway` with agent `real-provider`, and the optional `deps.target` lets the gates run it over the fake egress. `run` records `real-provider.json` and the step records its exit code, so a provider that is down or rate-limited is data and does not stop steps 50 to 90; `verdict`, run once by the stack test in step 60, is the judge, so each leg calls its provider once per stack run. Differences from the roadmap row: the second mode and the record; `issuedPermit` instead of a policy engine (a leg reads no policy context); the usage line `usage: real-provider.ts run, verdict` (the roadmap's is its prefix).
9. **Origins.** A provider origin is a host with no path and each adapter's path is its provider's standard one; providers under a path arrive with `add-llm-base-path`, not here.
10. The Anthropic leg sends `anthropic-version: 2023-06-01` through the unchanged `anthropicProvider`; no Cedar text ships.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: its Scaffold bullet).

```ts
// src/llm/capabilities.ts
export interface ModelCapabilities { strictSchema: boolean; tools: boolean; reasoning: boolean; caching: boolean; toolChoice: boolean }
export function capabilitiesOf(kind: LlmProviderKind, model: string): ModelCapabilities;
export function assertCapabilities(kind: LlmProviderKind, model: string, need: Partial<ModelCapabilities>): void;
// src/llm/ndjson.ts
export function parseNdjson(body: ReadableStream<Uint8Array>): AsyncIterable<unknown>;
// src/llm/openai-chat.ts
export const openaiChatProvider: LlmProvider;
// src/llm/openai-responses.ts
export const openaiResponsesProvider: LlmProvider;
// src/llm/ollama.ts
export const ollamaProvider: LlmProvider;
// src/llm/adapters.ts   (defaultAdapters() now holds the four kinds; its declaration is unchanged)
// test/support/stack/real-provider.ts
export const REAL_PROVIDER_LEGS: readonly ("openai_chat" | "ollama" | "anthropic")[];   // ["openai_chat", "ollama", "anthropic"]
export interface LegConfig { origin: string; model: string; local?: boolean }
export interface RealProviderTarget { brokerUrl: string; proxyUrl: string; vaultUrl: string; brokerServiceToken: string; vaultAdmin: { identity: string; token: string } }
export interface RealProviderDeps { target?: RealProviderTarget }
export function legProblems(config: unknown): string[];
export async function realProviderMain(argv: readonly string[], env: Env, io: MainIo, deps?: RealProviderDeps): Promise<number>;
```

`Env` and `MainIo` are from `test/support/stack/conformance.ts`; `LlmProvider`, `LlmProviderKind` come from `add-llm-call-path` and `add-llm-providers`.

## Documents

`docs/testing.md` gains, between `## Stack profile` and `## Run the gates locally`, the heading `## Real-provider legs` and these five whole lines:

1. A real-provider leg is optional: `.stack-e2e/real-llm.json` names the legs (`openai_chat`, `ollama`, `anthropic`), each with an `origin`, a `model` and, for a local server, `local: true`.
2. The required leg is an OpenAI-compatible free model through the Chat Completions adapter; a local Ollama with `qwen3:0.6b` and Anthropic with an owner-supplied, spend-capped key are optional.
3. A leg's key is read from `.stack-e2e/secrets/real_llm_<leg>_key` at run time and put into the stack vault for that run; it is never committed, printed or written to a run file or an `.env`, and a local Ollama leg needs none because it uses the placeholder credential.
4. Step `46-real-provider.sh` sends one request of at most 16 output tokens (`max_tokens` 16) per configured leg, so a run makes at most three provider calls, and with no leg configured it prints `real-provider: skipped (no leg configured)` and calls no provider.
5. An origin is a host with no path and each adapter uses its provider's standard path (`/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/api/chat`); providers under a path (OpenRouter, Groq, OpenCode Zen) arrive with `add-llm-base-path`, and the required leg may use one once it lands.

## Frozen tests

- `test/support/stack/entry-points.test.ts`: `every Node file the stack run starts has an entry block` (its list gains `test/support/stack/real-provider.ts`), `the contract runner and the conformance checks answer a bad mode with their usage` (its cases gain `{ argv: ["test/support/stack/real-provider.ts"], usage: "usage: real-provider.ts run" }`) and `a verdict with no run directory fails instead of passing` (its list gains `["test/support/stack/real-provider.ts", "verdict"]`), each written against the lists as `add-exit11-ladder` leaves them.
- Held, run unchanged: `steps.test.ts`, `conformance-steps.test.ts`, `journeys-step.test.ts`, `docs.test.ts`, `test/arch/modules.test.ts` and the module-graph, network, console and `process.env` checks of `test/arch/repo.test.ts`. `add-llm-call-path` rows B8 and P9 do not read the default table's size.

## Failure cases and security

A provider body, header or key never reaches a message, `details`, printed line, record or error: an `error` event's text stays in the event and `collectEvents` throws a fixed code. A cut stream, no stop or an error event is `LLM_STREAM_INVALID`. The runner sends the key only into the vault, under a fresh service id per leg (an Ollama placeholder likewise); each leg failure gives one named line and exit 1 without stopping the next leg.

## UNVERIFIED

Source-read, never run against a provider; each is a STACK-ONLY row: the Chat fields `max_tokens`, `stream_options.include_usage` and `response_format.json_schema` accepted by the required leg's model (names from the provider's pages, read 2026-12-02); the Responses request and event fields beyond the names above; Ollama's NDJSON lines, `format` and `think` for a real `qwen3:0.6b`, and `http://host.docker.internal:11434` resolving from the proxy container; the real proxy forwarding `x-ursitoare-call` and injecting the three credential forms, reaching a public host and verifying its public TLS chain with the test CA directory configured; the real broker issuing a token for agent and tenant `real-provider`; the real vault accepting a bearer put with an empty header name and a plain-`http` target for Ollama; a provider sending usage. The capability rows are data from those pages, not a measurement.

## Verification

Run 2026-12-02 (Node 24.22.2) in a scratch copy of main@65a542e3 with the reference code of `add-gateway-streaming`, `add-fake-llm-provider` and `add-llm-call-path` and a scratch implementation of this design: every build and stream row, the three digests against the fake's own, the capability rows, the runner over `startFakeEgress` and `startFakeLlm`, `scriptProblems` on the step and three altered copies, the held tests, and `tsc` for the new files. Scenario ids: the criterion formula over capability, requirement and scenario names.
