## Context

U62c (cassettes), U62b (the stack route and the exit-11 ladder), U63c (the call path) and U64 (the OpenAI and Ollama adapters) need a provider to talk to. This loopback fake speaks four wire shapes, buffered and streaming, answers from rules a test scripts, records every call, and has a contract suite for any base URL. It is test support: nothing in `src/`, no migration, no new action or error code, no stack check. The e2e part, the TLS name and the compose alias are U62b's; cassettes, transcripts and the recorder are U62c's.

## Decisions

1. **Layout.** `index.ts` holds the constants, types and `startFakeLlm`; `contract.ts` holds the suite and is not re-exported by `index.ts` (it imports `SHAPE_PATHS` and `LlmShape` from `index.ts`, so a re-export would make a cycle); internal and imported by no test: `server.ts` (the pipeline of the first requirement) and `shapes.ts` (request parsing and the four wire builders). U62c edits `index.ts` (two optional options) and `contract.ts` (`transcriptContract`).
2. **Order and statuses the interface leaves open.** Host, path, method, credentials, size, body (the spec's order). 421, 404 and 405 answers are not recorded (there is no shape or body yet); every later refusal is. A refusal carries a flat `{"error": <word>}` body; only `status` replies carry provider-shaped bodies. A missing credential is 401, a missing `anthropic-version` 400, a body over the cap 413, an unparsable body 400; the cap counts bytes (1,048,576 passes, 1,048,577 is 413).
3. **Defaults.** `fallback` absent is `null` (an unscripted request fails loudly, never silently). Usage and `message_start` output follow the spec; ids are `msg_fake_<seq>`, `chatcmpl-fake-<seq>`, `resp_fake_<seq>`, so a rule test can tell calls apart; `created` and `created_at` are constants, so answers are deterministic.
4. **Events.** An event is one SSE record or NDJSON line, `[DONE]` included, so `dropAfterEvents` and `cadenceMs` mean the same on every shape. `dropAfterEvents` destroys the socket after the write of event `k` completes, so the client has received `k` events; 0 destroys it before the status line is written. `cadenceMs` waits between events, never before the first. A buffered reply ignores `chunks`, `cadenceMs` and `dropAfterEvents`.
5. **Rules.** A rule's entry number counts its matches, including the ones before a retire; `reset()` zeroes it. `addRule` appends after the start rules and rejects a duplicate id among live rules. `FakeLlm` has no way to remove a rule other than `reset()`.
6. **`stop` by name.** The interface comment lists the defaults in the order Anthropic, Chat, Responses, Ollama, which is not the order of `LlmShape`; by shape name they are `anthropic_messages` `end_turn`, `openai_chat` `stop`, `openai_responses` `completed`, `ollama_chat` `stop`. A Responses `stop` other than `completed` makes the terminal event `response.incomplete` and the buffered `status` `incomplete`; the other shapes carry `stop` as given.
7. **Contract.** It returns rows (`{ name, ok, detail }`, a promise), as the interface says, and judges with its own small parsers, not the server's, so a bug in a builder cannot pass itself. It assumes the target answers the prompt `contract ping` with some text (a fallback, or a rule on `contract ping`). Each request has an internal 15 s limit that gives `unreachable: timed out` (a tolerance, never asserted). `detail` of an `ok` row is a short fact, of a failed row the first failed check; tests assert `ok`, and `detail` only where a row says.
8. **`FAKE_LLM_KEY_HEADER` and the fake egress.** The fake accepts the header on any request and never reads or records its value (the interface comment says a test of the injection path reads it; that is met by `authSeen` `none` and the egress rows: X3 stores a credential under this name and the fake sees only that no credential header arrived). The egress rows (X) store three kinds of credential and read `authSeen` and `x-fake-llm-auth` on the far side, the check U62b makes on the stack. Whether this name is also the header of U63's credential-less placeholder is U63's decision; nothing here depends on it.
9. **Timing.** Every timing THEN is a lower bound with a factor-two margin, and a pacing bound is on the span from the first to the last event, because the fake guarantees the spacing of its writes and not of the client's reads; the only upper bound is L1's 1500 ms, against an expected few milliseconds and the 3200 ms of a default that was not cleared. No test sleeps to wait for a server: each reads until the stream ends or the connection aborts. Test conventions are the preamble of `tasks.md`.

## Wire sources

Read on 2026-12-01; the fake emits what these pages show, and what they do not show is under UNVERIFIED.

- Anthropic streaming (`https://docs.anthropic.com/en/docs/build-with-claude/streaming`): the event flow with `ping`, `message_start.message.usage` `{input_tokens, output_tokens: 1}`, `message_delta.usage.output_tokens`.
- OpenAI streaming guide and Responses streaming-events reference (`https://developers.openai.com/api/docs/guides/streaming-responses`, `https://developers.openai.com/api/reference/resources/responses/streaming-events`): the event types, the `response.output_text.delta` fields, the response's `usage` (`input_tokens`, `output_tokens`, `total_tokens`), `output[].content[]` `output_text`; the Chat chunk (role chunk, `delta.content`, final empty `delta`).
- Ollama chat (`https://docs.ollama.com/api/chat`): `stream` defaults to true; the final object's `done`, `done_reason`, `prompt_eval_count`, `eval_count`; `format` is `json` or a schema.
- Chat `stream_options.include_usage` (usage chunk with empty `choices`, other chunks `usage: null`): from the planning research of the same date, not re-read for this unit.

## UNVERIFIED

Each is what the fake emits or reads, not a statement about a provider; the milestone's real-provider legs (U64) are where a provider shows its own shape.

- The intermediate NDJSON line of Ollama (the page shows the final object only).
- Every error body, and the status-to-type table.
- The request members that carry a schema: `response_format.json_schema.schema`, `text.format.schema`, an Ollama `format` object (they decide `schemaKeys` only).
- The value `length` as an `incomplete_details.reason` of a Responses answer.
- That a placeholder header is ignored by a real Ollama server.

## Failure cases

- A connection that closes before its body ends is dropped and not recorded; a handler exception is 500 `{"error":"internal"}` before the status line, a destroyed connection after it; a client that disconnects mid-stream stops that stream's writes and timers.
- A bad option, rule or default throws `RangeError` and changes nothing; `startFakeLlm` rejects before it listens.
- `close()` during a delayed answer ends that request without a status line.
- The contract suite never throws: a closed port, a hang (15 s) and a wrong answer are rows.

## Verification

Run 2026-12-01 on Node 24.22.2 in a scratch copy of the worktree (main@65a542e3; only openspec files changed since 96332d54) with a scratch implementation of this design, which is not delivered. Every row of both plans ran as a request over `node:http`, with the exact body texts of `test-plan.md` § Constants (the digests recomputed with `node:crypto`), the contract rows against the fake, a closed port, the `{}` server and the forwarder, and the X rows with the real `startFakeEgress`, `putCredential` and the broker issue route. Derived, not run: lint, typecheck, `pnpm run test`, U62c's and U62b's use of the fake.

## Frozen tests

None. A grep of the tree for `fake-llm` outside the archive finds the README row of this unit, `docs/testing.md` and `docs/roadmap.md`; no test reads them. `test/support/readme.test.ts` pins only the fake-tools row.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact). Taken shapes: `delivered-shapes.md`.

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
