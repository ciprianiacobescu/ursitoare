## Why

Tests of the LLM call path need an exact provider answer, and CI must not fall back to a scripted rule when a prompt, model or parameter has changed. This unit gives the fake LLM provider of `add-fake-llm-provider` a cassette store keyed by the request digest that fails closed on a miss, commits five transcripts that a contract replays, and adds a sanitiser and a recorder a person runs once with a spend-capped key to replace the hand-built transcripts.

Observable result: `startFakeLlm({ cassette: cassetteOf(loadTranscripts()), cassetteOnly: true })` answers the committed Anthropic request with the nine events of `anthropic_messages-hello` (deltas `Hell`, `o th`, `ere!`, usage 9 and 3, reported model `claude-sonnet-4-5-20250929`) and, with the model changed by one character, 409 `{"error":"cassette_miss","key":"831fcf18cd26ebe87490b333d7cbd64f23de66da775e1f6093c7be65c92f1e7c"}`; `transcriptContract` returns five `ok` rows against it.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the cassette store, the committed transcripts and the recorder of the fake provider. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New in `test/support/fake-llm/`: `cassette.ts`, `transcripts.ts`, `record.ts`, the internal `events.ts`, `transcripts/` with five JSON files (`test-plan-transcripts.md`) and eight test files (`tasks.md`). Capability `test-fake-llm`: requirements ADDED (none of `add-fake-llm-provider`'s is restated).
- Edited by name: `test/support/fake-llm/index.ts` (the members `cassette` and `cassetteOnly` of `FakeLlmOptions`, their checks), `server.ts` (the cassette step of U62's pipeline) and `contract.ts` (one added export). With neither option the fake behaves as `add-fake-llm-provider` specifies.
- Nothing in `src/`; no migration, route, API error code, policy action, dependency, module edge, egress site, e2e part, stack step, compose or TLS change, web change or `docs/` edit (the `fake-llm/` rows of `test/support/README.md` and `docs/testing.md` already name the folder).

## Impact

- **Scaffold:** signature stubs for the names of the block below are on the base branch (`docs/decisions/0002`); the functions throw. Not scaffolded: the members `cassette` and `cassetteOnly` of the existing `FakeLlmOptions` (`test/support/fake-llm/index.ts`), `events.ts` (internal, task 1.1), the five transcript files (task 3.1) and every test file.
- **Depends on:** `add-fake-llm-provider` (U62: `startFakeLlm`, `FakeLlmReply`, `FakeLlmOptions`, `LlmShape`, `SHAPE_PATHS`, `fakeLlmContract`; its files `index.ts`, `server.ts`, `contract.ts`). Nothing else from M9.
- **Count ledger:** migrations 22 and OpenAPI paths 57, unchanged.
- **Frozen tests:** none changes. The tests of `add-fake-llm-provider` hold: both new options are optional and `fakeLlmContract` is not edited.

Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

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

**Interfaces taken:** `startFakeLlm`, `FakeLlmReply`, `FakeLlmOptions`, `LlmShape`, `SHAPE_PATHS` and `fakeLlmContract` of `add-fake-llm-provider` (its `design.md` § Interfaces). The recorder reads `RECORD_KEY_FILE`, `RECORD_ORIGIN`, `RECORD_MODEL` and, for tests, `RECORD_OUT_DIR`.

## Out of scope

Any use of a cassette by the engine's gates beyond this unit's tests (a CI cassette run belongs to a later milestone's evaluation work); a real provider call by any gate; a buffered transcript; the stack route, the exit-11 ladder and the seeds (`add-fake-llm-stack`); the OpenAI and Ollama adapters (`add-llm-openai-ollama`). The orchestrator edits the `roadmap.md` rows.
