## Why

The LLM call path (U63c), the OpenAI and Ollama adapters (U64), the cassettes (U62c) and the stack's fakes container (U62b) need a provider to talk to, and no gate may reach a real one. This loopback fake speaks Anthropic Messages, OpenAI Responses, OpenAI Chat Completions and Ollama chat, buffered and streaming; answers from rules a test scripts; has knobs for pacing, splitting, delay, cutting a stream and provider-shaped errors; records every call, the prompts flattened and no secret; and has a contract suite that judges any base URL by rows.

Observable result: a streaming Anthropic request with the fallback `{ text: "hello world", usage: { input: 11, output: 2 } }` answers nine events (`message_start` to `message_stop`, deltas `hell`, `o wo`, `rld`) with usage 11 and 2; `calls()` records it with `authSeen` `x-api-key`, the flattened prompts and no credential value.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the fake LLM provider the later units test against. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `test/support/fake-llm/`: `index.ts`, `contract.ts`, and the internal `server.ts` and `shapes.ts`, with tests. Capability `test-fake-llm` (ADDED, new).
- Wire shapes: the documentation pages read on 2026-12-01 are listed in `design.md` § Wire sources; the OpenAI Responses event names and `response.completed` fields are confirmed there, and what no page shows is under UNVERIFIED.
- Nothing in `src/`; no migration, dependency, module-graph edge, egress site, error code, action or frozen test change. No `docs/` or README edit: the `fake-llm/` row of `test/support/README.md` and the row of `docs/testing.md` already name this folder.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch (`docs/decisions/0002`); the constants are stubbed empty (`""`, `{}`), the functions throw. Not scaffolded: `server.ts` and `shapes.ts` (internal, created in task 1.1) and every test file.
- **Depends on:** U45 `add-fake-egress-proxy`, U45b `add-fake-tools`, U54b `add-fake-mcp` (all merged; the fake-server pattern: loopback port 0, host check, records, `close()`); no in-plan unit. Later units that take names from this one: U62c (`startFakeLlm`, `FakeLlmReply`, `FakeLlmOptions`, `LlmShape`, `SHAPE_PATHS`, `fakeLlmContract`), U62b, U63c, U64.
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

```ts
// test/support/fake-llm/index.ts
export const FAKE_LLM_HOST: string;          // "llm.fake.test"
export const FAKE_LLM_ORIGIN: string;        // "https://llm.fake.test"
export const FAKE_LLM_KEY_HEADER: string;    // "x-fake-llm-key" (never sent by the engine; a test of the injection path reads it)
export type LlmShape = "anthropic_messages" | "openai_responses" | "openai_chat" | "ollama_chat";
export const SHAPE_PATHS: Readonly<Record<LlmShape, string>>;
  // anthropic_messages "/v1/messages"; openai_responses "/v1/responses"; openai_chat "/v1/chat/completions"; ollama_chat "/api/chat"
export interface FakeLlmReply {
  text?: string;                 // the assistant text
  json?: unknown;                // alternative to text: JSON.stringify(json) is the text (a structured answer)
  usage?: { input: number; output: number };      // default: input = ceil(prompt chars / 4), output = ceil(text chars / 4)
  model?: string;                // the "reported snapshot" echoed in the answer; default: the request's model
  stop?: string;                 // provider-native stop reason; default per shape ("end_turn", "stop", "completed", "stop")
  status?: number;               // 4xx/5xx: answer a provider-shaped error body instead of a completion
  headerDelayMs?: number;        // wait before the status line
  cadenceMs?: number;            // gap between stream events (default 0)
  chunks?: number;               // split the text into this many deltas (default 3)
  dropAfterEvents?: number;      // close the connection after this many stream events
}
export interface FakeLlmRule {
  id: string;                                         // ^[a-z][a-z0-9_-]{0,63}$
  when: { shape?: LlmShape; model?: string; systemIncludes?: string; userIncludes?: string; schemaHasKey?: string };
  reply: FakeLlmReply | readonly FakeLlmReply[];      // a list is consumed one entry per matching call, the last repeats
  times?: number;                                     // rule retires after this many matches (default unlimited)
}
export interface FakeLlmCall {
  seq: number; shape: LlmShape; path: string; host: string; model: string; stream: boolean;
  callHeader: string | null;                          // the x-ursitoare-call value, verbatim
  authSeen: "x-api-key" | "authorization" | "none";   // which credential header arrived; the value is never kept
  bodySha256: string;                                 // lowercase hex of the request body bytes
  system: string; user: string;                       // the flattened prompt texts, for rule tests
  schemaKeys: string[];                               // top-level property names of a requested JSON schema, sorted
  ruleId: string | null; status: number;
}
export interface FakeLlmOptions {
  rules?: readonly FakeLlmRule[];
  fallback?: FakeLlmReply | null;                     // answer when no rule matches; null = 404 {"error":"fake_llm_no_rule"}
  strict?: boolean;                                   // default true: refuse a body that does not parse for its shape (400)
}
export interface FakeLlm {
  readonly origin: string;                            // http://127.0.0.1:<port>
  calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[];
  addRule(rule: FakeLlmRule): void;
  setDefaults(d: { headerDelayMs?: number; cadenceMs?: number }): void;
  reset(): void;                                      // clears calls, rule counters and defaults, keeps the rules given at start
  close(): Promise<void>;
}
export function startFakeLlm(opts?: FakeLlmOptions): Promise<FakeLlm>;

// test/support/fake-llm/contract.ts
export function fakeLlmContract(target: { origin: string; host?: string; credential: (shape: LlmShape) => Record<string, string> }): Promise<{ name: string; ok: boolean; detail: string }[]>;
```

Notes on the block (not part of it): `reset()` also drops the rules `addRule` added. The `stop` defaults by shape name are `anthropic_messages` `end_turn`, `openai_chat` `stop`, `openai_responses` `completed`, `ollama_chat` `stop`. The fake accepts `FAKE_LLM_KEY_HEADER` on any request, never requires it and never reads or records its value (rows T8, X3).

Behaviour, defaults, events and rows: `specs/test-fake-llm/spec.md`, `test-plan.md`, `test-plan-wire.md`.

**Interfaces taken:** `startFakeEgress`, `FakeEgress`, `putCredential`, `VaultPutInput` of `add-fake-egress-proxy` (the egress rows only).

## Frozen tests

None: no existing test changes.

## Out of scope

Cassettes, transcripts, the recorder (U62c); the stack route, TLS name, compose alias, part `65` and exit-11 entry (U62b); any `src/` code; tool calls and provider-side tools (the engine sends none); any generation: a reply is what a rule says.
