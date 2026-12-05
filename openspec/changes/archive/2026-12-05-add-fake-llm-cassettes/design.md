## Context

`add-fake-llm-provider` (U62) gives tests a loopback provider that answers from scripted rules. This unit adds a cassette store keyed by the request digest that fails closed on a miss, committed transcripts that the contract tests replay, a sanitiser, and a recorder that a person runs once with a spend-capped key to replace the hand-built transcripts. It is test support only (nothing in `src/` and no change beyond `proposal.md` § What Changes), and no CI eval use of a cassette.

## Decisions

1. **Files and import direction.** New: `cassette.ts`, `transcripts.ts`, `record.ts`, the internal `events.ts` (wire parsing and event reading; no test imports it) and `transcripts/*.json`. Edited by name: `index.ts`, `server.ts` (U62's pipeline: the cassette step) and `contract.ts` (one export). `index.ts` imports `cassette.ts` at run time, so `cassette.ts`, `transcripts.ts` and `events.ts` import only types from `index.ts` and keep their own list of the four shape names (`events.ts`): a run-time import back is a cycle that reads `SHAPE_PATHS` before it exists. `record.ts` and `contract.ts` may import `SHAPE_PATHS`.
2. **Key.** A local writer with the rules of `src/runs/store/canonical.ts` (sorted keys, `JSON.stringify` strings and numbers, `-0` as `0`, at most 64 levels), checked against its pinned digests (`delivered-shapes.md`). `canonical.ts` is not imported: it refuses U+0000 and a lone surrogate, which a cassette key has no reason to limit. `stream` is in the body, so a prompt has one entry per stream value.
3. **Where the cassette answers.** After U62's checks (1) to (6) and before its rules, so a cassette never answers a request that U62 refuses. A hit becomes the request's reply and goes through U62's own resolution, so every reply member means what it means for a rule. A hit records `ruleId` null: `FakeLlmCall` gains no member. A miss without `cassetteOnly` goes on to the rules.
4. **The 409.** No U62 refusal uses 409, so a test tells a miss from a missing credential (401), a bad body (400), no rule (404) and a foreign host (421). `key` is the digest of the request that missed; `null` stands for a body that parses and cannot be keyed (`1e999`, nesting beyond 64).
5. **Event reading** (below) is one internal module that the loader, `replyOfTranscript`, `transcriptContract` and the recorder share. It reads the places that U62's § Wire sources show and none of the fake's builders, so a builder's bug cannot make a replay agree with itself. The contract compares the outline, the concatenated text and the usage, never delta boundaries: the fake splits a reply's text into `chunks` deltas by U62's rule, so `Hello`, ` there`, `!` replays as `Hell`, `o th`, `ere!`. The outline drops Anthropic `ping` events, which a provider sends where it chooses.
6. **Loader.** `response.text` and `response.usage` are checked against the events, so a hand-edited file cannot disagree with itself. Only streams are version 1 (a buffered answer is one object; no committed file needs it). `loadTranscripts()` is `loadTranscriptsFrom` of the committed directory, so a test can read any directory.
7. **Sanitiser.** Text in, text out. A secret that is short or holds a quote, backslash or control character is left alone (replacing it could cut the JSON); the recorder never relies on it for the key.
8. **Recorder.** Four environment members: `RECORD_KEY_FILE` (the key is a file's content, never an argument or a variable), `RECORD_ORIGIN`, `RECORD_MODEL` (a model name changes too often to commit) and `RECORD_OUT_DIR` (a test writes only to a temp directory; unset, the committed directory). Its request per shape is the committed files' request. The recorder prints a provider's status only. `fetch` is used because the recorder lives outside `src/`, where the network rule does not apply; no gate runs it. A recording replaces the file of the same name.
9. **Key echo.** The recorder checks the key against the raw answer (body text, header values) and the transcript text before `sanitise`; an echo is for a person to read in a public-repo workflow, so it refuses instead of scrubbing. `sanitise` still runs on every written file for ids and tokens.
10. **Environment reads.** `process.env` is read once, at the entry block of `record.ts`, and passed to `recordMain`; every test passes its own object, and rows N scan the text of the seven files.
11. **Timing and randomness.** None: no sleep, clock or random value. Servers are on port 0 and closed in `finally`; a closed port is made by listening and closing.

## Event reading

Wire text: an SSE record is the lines between blank lines; its `data:` lines (one optional space after the colon) are joined with `\n` and parsed as JSON, `[DONE]` is the string `"[DONE]"`, `event:` and comment lines are ignored; Ollama answers one JSON object per line. A record that does not parse, or no record at all, makes the answer unreadable.

| Shape | Text piece (non-empty strings only) | Usage (null when absent) | Reported model | Outline token per event |
|---|---|---|---|---|
| `anthropic_messages` | `delta.text` of `content_block_delta` with `delta.type` `text_delta` | `input` from `message_start.message.usage.input_tokens`; `output` from the last `message_delta` `usage.output_tokens`, else the `message_start` one | `message_start.message.model` | `type`; `ping` dropped; a run of `content_block_delta` is one token |
| `openai_responses` | `delta` of `response.output_text.delta` | `response.usage` `input_tokens` and `output_tokens` of `response.completed` or `response.incomplete` | `response.model` of the first event that has one | `type`; a run of `response.output_text.delta` is one token |
| `openai_chat` | `choices[0].delta.content` | the chunk whose `usage` is an object: `prompt_tokens`, `completion_tokens` | `model` of the first chunk | `done` for `"[DONE]"`; `usage` for empty `choices`; `role` when `choices[0].delta` has `role`; `finish` when `finish_reason` is a string; else `delta`, a run being one token |
| `ollama_chat` | `message.content` of an event with `done` false | the `done` true event: `prompt_eval_count`, `eval_count` | `model` of the first event | `done` or `delta`, a run of `delta` being one token |

An event that is not an object (other than `"[DONE]"`) is the token `other`. `replyOfTranscript` counts the events that yield a text piece for `chunks`.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact). Taken shapes: `delivered-shapes.md`.

```ts
// test/support/fake-llm/cassette.ts
export interface CassetteEntry { key: string; shape: LlmShape; model: string; reply: FakeLlmReply; provenance: "documented" | "recorded" }
export interface Cassette { version: 1; entries: readonly CassetteEntry[] }
export function cassetteKey(shape: LlmShape, body: Uint8Array): string;
  // sha256 hex of the canonical JSON of the parsed body (keys sorted by code unit, no insignificant space); the shape is checked, not hashed
export function replayCassette(c: Cassette, shape: LlmShape, body: Uint8Array): CassetteEntry | null;   // first entry with the shape and the key; never throws
export function cassetteOf(transcripts: readonly Transcript[]): Cassette;   // one entry per transcript, key from its request body
// test/support/fake-llm/transcripts.ts
export interface Transcript {
  version: 1; name: string; shape: LlmShape; provenance: "documented" | "recorded";
  request: { model: string; stream: boolean; body: unknown };
  response: { status: number; events: readonly unknown[]; usage: { input: number; output: number } | null; text: string };
}
export function loadTranscripts(): Transcript[];                       // the committed directory, sorted by name
export function loadTranscriptsFrom(dir: string): Transcript[];        // any directory, same checks
export function replyOfTranscript(t: Transcript): FakeLlmReply;        // text, usage when present, reported model, chunks = number of text events
export function sanitise(text: string, secrets: readonly string[]): string;
// test/support/fake-llm/contract.ts
export function transcriptContract(target: { origin: string; host?: string; credential: (shape: LlmShape) => Record<string, string> }): Promise<{ name: string; ok: boolean; detail: string }[]>;   // an added export of the existing file
// test/support/fake-llm/record.ts
export function recordMain(argv: readonly string[], env: Readonly<Record<string, string | undefined>>, io: { stdout(t: string): void; stderr(t: string): void }): Promise<number>;
```

## UNVERIFIED

What this unit emits or sends, not a statement about a provider; the real-provider legs of `add-llm-openai-ollama` and a person's recording run are where a provider shows its own shape. No STACK-ONLY row proves them.

- The committed events, model snapshots, usage numbers and texts are hand-built from U62's § Wire sources (the Anthropic events, the Responses event names and `response.completed`, the Chat chunks and `stream_options.include_usage`, the Ollama final object); the Ollama intermediate line is the one item that U62 also lists as unconfirmed.
- The recorder's request fields: `max_output_tokens` for the Responses API, `options.num_predict` for Ollama, `max_tokens` for Chat (as `add-llm-openai-ollama` decides), the `anthropic-version` value `2023-06-01`, and a bearer header sent to an Ollama-compatible server.
- That a recorded stream has the outline that the fake emits (`ping` dropped, deltas collapsed). A recorded file that differs shows as a failing `transcriptContract` row in the person's own run.

## Failure cases

- A bad cassette option rejects `startFakeLlm` before it listens. A body that cannot be keyed is a miss, never an exception (`replayCassette` returns `null`; 409 `key` null with `cassetteOnly`, else the rules).
- A malformed transcript file is a `RangeError` naming the file and the member; a missing directory is `transcripts: directory not found`.
- `transcriptContract` against a closed port, a foreign host, an empty cassette or a forwarder that drops records gives failing rows with the details of `test-plan-recorder.md`, never an exception.
- The recorder refuses before any request (bad argv, no key, no origin, no model: exit 64), and after one (status, unreadable answer, unreachable, key found: exit 1). It writes nothing in each case.

## Verification

Run 2026-12-01 on Node 24.22.2 in a scratch copy: this design over a scratch `add-fake-llm-provider` (neither is delivered). Every row of `test-plan.md` and `test-plan-recorder.md` ran as an assertion with the plans' exact texts: vectors, keys, replies, fake rows over `node:http`, loader rows on temp directories, sanitiser, contract (a closed port and a forwarder included) and recorder against loopback servers (the spawned entry included). The loader read the five files of `test-plan-transcripts.md`, and the key writer's digests equal those of `src/runs/store/canonical.ts`. The scratch modules typecheck under the repo's `tsconfig.json` rules. Derived, not run: lint, `pnpm run test`, and U62's own tests against these edits.

## Frozen tests

None. A grep of the tree for `fake-llm` (outside `openspec/` and `node_modules`) finds only `test/support/README.md`, `docs/testing.md`, `docs/roadmap.md` and `seed/README.md`, no `.ts`, `.py`, `.yaml`, `.yml`, `.json` or `.mjs` file. U62's tests hold: with neither option U62 behaves as before, `transcriptContract` is an added export, and `fakeLlmContract` is not edited. `test/support/stack/entry-points.test.ts` is not edited: no step script and no Python stack test starts `record.ts`.

## Counts

Migrations 22 and OpenAPI paths 57 are unchanged. This unit adds no Cedar text, so the whole-argument rule of `add-arg-precision` has nothing to check.
