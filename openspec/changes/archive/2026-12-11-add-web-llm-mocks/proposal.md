## Why

A mocked test run of a flow with LLM nodes needs one mock list for every reachable `llm.*` node (`add-llm-mock-runs`, U68m: otherwise 422 `TEST_MOCK_MISSING`, and 422 `TEST_MOCK_INVALID` for an answer that does not fit the node's schema). The Test run panel offers answer rows for `block` nodes only, so a user can supply those entries only by typing JSON into "Mocks (JSON)". This unit gives every `llm.*` node an answer row in the Test run panel, starts the mocks text with one starting answer per LLM node, and shows the engine's refusal on the row it names.

Observable result: on the page of `rf-1-core` the Test run panel lists `Answers for fetch_invoice`, `extract`, `lookup_vendor`, `classify`, `notify_rejection` and `pay`, and "Mocks (JSON)" starts with an `extract` answer `{}` and a `classify` answer `{ "outcome": "auto_approve", "rationale": "ok" }`; after a start answered 422 for the four block nodes their rows open, each with the note `Add an answer for this node.`; the Dry run panel still lists the four block rows only.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: answer rows, starting answers and refusal notes for `llm.*` nodes in the Test run panel. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-runs`: two MODIFIED requirements, each restated whole. `Answer rows list the block nodes and read and write the answers` (`:221`: `mockableNodes` takes `opts`; `seedMockText` and `mockNotes` are new; the panels' use of them) and `The panels show the form and the rows in a browser` (`:242`: rows per block or `llm.*` node, the seeded start, the refusal text; D81). Their base scenarios are kept byte for byte. No ADDED requirement.
- The web text for `TEST_MOCK_MISSING` in `web/src/runs/messages.ts` reads `A node has no mock. Add a list of mocks for every node.` (D81) and the web text for `TEST_MOCK_INVALID` reads `A mock does not fit its node. Check the mocks against the node's output.` (w57b m10: an `llm.*` row is not a block); the engine's messages are unchanged.
- Edited by name: `web/src/runs/mock-rows.ts`, `web/src/runs/TestRunPanel.tsx` and `web/src/runs/messages.ts`. New: `web/src/runs/mock-rows-llm.test.ts`, `web/src/runs/llm-mock-panels.test.ts`, `web/src/runs/mock-missing-text.test.ts`, `e2e/test_m9_llm_mocks.py` (mocked answers, four tests). No `src/` change, migration, API route, API error code, Cedar action, dependency, CSS, `test-run.ts` or `conftest.py` change.

## Impact

- **Scaffold:** stubs of the interfaces below are on the base branch in the file their header names (`seedMockText` and `mockNotes` throw `Error("not implemented")`). Not scaffolded: the second parameter of `mockableNodes` and the member `kind` of `MockNode` (members of an existing interface and function); the edit of `web/src/runs/TestRunPanel.tsx`; the tests.
- **Depends on:** `add-llm-node-runtimes` (U68, in plan: the decide and extract output schemas that the rows must satisfy, and the refusal of a fake for an `llm.*` key) and `add-llm-mock-runs` (U68m, in plan: mock runs of LLM flows and their two 422 answers). Merged code is restated in `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `web/src/runs/test-run.test.ts::C-c7363684: testRunFormErrors explains missing and invalid mocks`, `test/journeys/m4-runs.test.ts::C-e75f18dc alice, bob and mallory use the engine` and `test/journeys/m5-code-hooks.test.ts::C-1f095289 alice and bob run demo-hooks and alice meets the X3 rule` (the constant `MISSING` in each, and `INVALID` in the first). The count ledger holds: this unit adds no migration and no route.
- **Rulings:** D46 and D51 (the split of U70b), D1 and D79 (mock runs answer `llm.*` nodes from the run's mocks and their behaviour is U68m's), D54 and D81 (this unit owns `web-runs:221` and `:242`, and the web text of `TEST_MOCK_MISSING`), D7 (no API code).
- **Deviations from the card:** `web-runs:242` and the message text are added by D81; two functions added to its seam, `seedMockText` (the starting answers as the text's start) and `mockNotes` (row notes through the existing `notes` and `openIds` of `MockRows`), and notes that edits do not clear (design 3 and 4).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

```ts
// web/src/runs/mock-rows.ts
export interface MockNode { nodeId: string; uses: string; kind?: "block" | "llm.extract" | "llm.generate" | "llm.decide" }
export function mockableNodes(canonical: unknown, opts?: { llm?: boolean }): MockNode[];
export function seedMockText(canonical: unknown, text: string): string;
export function mockNotes(error: unknown): Record<string, string>;
```

**Interfaces taken:**

- From `add-llm-node-runtimes`: `llmOutputSchema` (the schema the engine checks an LLM answer against; the rows' starting answers fit it).
- The 422 answers of the test route for LLM nodes (`add-llm-mock-runs`): their `details` shapes are in `delivered-shapes.md`; no code name is taken.
- From merged code (shapes in `delivered-shapes.md`): `rowSyncStart`, `rowSyncStep`, `rowSyncView`, `mockRowsFromText`, `mockTextFromRows`, `answerLabel`, `layoutFlow`, `ApiRequestError`, `testRunFormErrors`, `MockRows` (its props `openIds` and `notes`), `TestRunPanel`, `DryRunPanel`; in Python `assert_layout`, `assert_accessible`, `watch_csp`.

## Out of scope

The Dry run panel (fakes are for effect blocks; a fake for an `llm.*` key is refused `not_an_effect`); `error` entries from rows (still typed in "Mocks (JSON)", which keeps the mismatch hint); rows for hook keys; the run timeline, the reason sentences and the journey (U70b); any engine, API or message-text change; the engine's own `A block node has no mock` message.
