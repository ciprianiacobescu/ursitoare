## Why

The call path has one adapter, for Anthropic. A tenant can register OpenAI, OpenAI-compatible and Ollama providers, but nothing builds their requests, reads their streams or says which model supports what. This unit adds the three adapters, the NDJSON reader, a capability table and the stack run's real-provider legs, so a free OpenAI-compatible model and an optional local Ollama are reached through the real broker, vault and proxy.

Observable result: `defaultAdapters()` answers the four kinds; `openaiChatProvider.build` of a `gpt-4o-mini` request with a schema is the 377-byte body with a strict `response_format` (an unknown model gets the schema in the system text); over the fake LLM `collectEvents` returns `hello world`, usage 11 and 2, for each shape; `real-provider.ts run` over the fake egress prints `real-provider openai_chat: ok; tokens 11/6`, and with no leg configured `real-provider: skipped (no leg configured)`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the OpenAI Chat Completions, OpenAI Responses and Ollama adapters, the capability table and the real-provider legs of the stack run. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/{capabilities,ndjson,openai-chat,openai-responses,ollama,build-common}.ts` (the last internal), `test/support/stack/real-provider.ts`, `scripts/stack-e2e.d/46-real-provider.sh` and tests. Capability `llm-openai-ollama` ADDED (thirteen scenarios); no requirement is MODIFIED.
- Edited by name: `src/llm/adapters.ts` (the table gains three entries), `src/llm/index.ts` (export lines), `e2e/test_stack_conformance.py` (one `stack` test), `test/support/stack/entry-points.test.ts` (three lists), and `docs/testing.md` (one section).
- No migration, route, API error code, Cedar action or fragment, dependency, module edge, egress site (the inventory stays at five paths), web or compose change. The ledger stays at 23 migration files and 61 OpenAPI paths (delta 0 and 0).

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, the providers hold their `kind` and throwing members, `REAL_PROVIDER_LEGS` holds its values; no entry block). Not scaffolded: `src/llm/build-common.ts` (internal; no red test imports it); the three entries of `defaultAdapters()`; the export lines of `src/llm/index.ts` (task 5.2); the entry block of `real-provider.ts`, `scripts/stack-e2e.d/46-real-provider.sh`, the Python test, the three lists of `entry-points.test.ts` and the documents (task 8.1).
- **Depends on** (in plan): U63c `add-llm-call-path`, U63 `add-llm-providers`, U63a `add-gateway-streaming`, U62 `add-fake-llm-provider` (tests only) and U62d `add-exit11-ladder` (it edits the same three lists of `entry-points.test.ts` first). Merged names: `delivered-shapes.md`.
- **Frozen tests changed** (task 8.1, in red; none else): the three tests of `test/support/stack/entry-points.test.ts` named in `design.md` § Frozen tests, each gaining one entry for `real-provider.ts`.
- **Rulings:** S3 (placeholder credential for a key-less Ollama), T2 (the legs; the key goes into the vault at run time, never committed), T3 (entry block, `<name>: ok` line, stack test), D20, D23, D24 (`max_tokens`), D71 (one `LLM_REQUEST_INVALID` shape).
- Shapes of the delivered names: `delivered-shapes.md` (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

**Interfaces taken:** `LlmProvider`, `LlmRequest`, `BuiltRequest`, `LlmEvent`, `collectEvents`, `parseSse`, `AdapterTable`, `anthropicProvider` (`add-llm-call-path`); `LlmError`, `LlmProviderKind`, `PLACEHOLDER_HEADER` (`add-llm-providers`); `Gateway.sendStream`, `GatewayStream`, `CallTag.callId` (`add-gateway-streaming`); `startFakeLlm` (`add-fake-llm-provider`, tests); the names of `delivered-shapes.md`.

## Out of scope

A new egress site (the legs run in test code); tool calls and provider-side tools; the validator rule on a node whose profile needs a missing capability; Gemini; a provider whose endpoint sits under a base path; a real provider call by any gate; the journal, profiles and node runtimes.
