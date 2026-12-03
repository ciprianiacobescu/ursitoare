# Delivered shapes used by add-web-llm-mocks

Declarations from merged code, main@65a542e3, read line by line. The engine behaviour behind the two refusal codes comes from `add-llm-mock-runs` (U68m) and `add-llm-node-runtimes` (U68), which are in plan and win where they differ.

```ts
// web/src/runs/mock-rows.ts
//   :6   export interface MockNode { nodeId: string; uses: string }
//   :15  export function mockableNodes(canonical: unknown): MockNode[]   // `block` nodes only, in layoutFlow order, else sorted by code unit; [] without a `nodes` record
//   :32  export interface MockRow { nodeId: string; answers: string[] }
//   :37  export function mockRowsFromText(text: string, nodes: readonly MockNode[]): MockRow[] | null
//   :63  export function mockTextFromRows(rows: readonly MockRow[]): { ok: true; text: string } | { ok: false; nodeId: string; index: number; message: string }
//   :82  export function answerLabel(nodeId: string, index: number): string   // `Output ${index + 1} for ${nodeId}`
//   :86  export interface RowSync { text: string; rows: MockRow[]; attempted: boolean; source: "rows" | "json" }
//   :100 export interface RowSyncView { answerErrors: Readonly<Record<string, string>>; jsonError: string | null; hint: string | null; formError: string | null; blocked: boolean }
//   :135 export function rowSyncStart(nodes: readonly MockNode[], text: string): RowSync   // keeps the text it is given
//   :140 export function rowSyncStep(nodes: readonly MockNode[], sync: RowSync, event: RowSyncEvent): RowSync
//   :167 export function rowSyncView(nodes: readonly MockNode[], sync: RowSync): RowSyncView
//   :108-111 hints and errors: `Kept in step with the answers above.`, `The JSON no longer matches the answer rows; it is used as written.`, `This is not valid JSON.`, `Fix the answers that are not valid JSON before you start.`
// web/src/runs/MockRows.tsx
//   :8-17 export interface MockRowsProps { nodes; rows; answerErrors; openIds?: readonly string[]; notes?: Readonly<Record<string, string>>; onAnswer; onAdd; onRemove }
//   :28-29 each node is a Collapsible keyed by `<nodeId>:<open>` with `defaultOpen` when its id is in `openIds`; :40-42 a note is a `<p className="ui-field-error">`
// web/src/runs/DryRunPanel.tsx
//   :26-41 fakeNotes(error): a note per `body/fakes/<node>` field of an ApiRequestError; :54 mockableNodes(canonical); :59 notes state; :84-86 openIds; :147-148 setSubmitErrors(...) then setNotes(fakeNotes(error))
// web/src/runs/TestRunPanel.tsx
//   :35 const nodes = useMemo(() => mockableNodes(canonical), [canonical]); :37 rowSync state from rowSyncStart(nodes, "{}"); :38-48 syncBasis: when model or nodes change, rowSyncStart(nodes, rowSync.text) keeps the typed text
//   :81 submit; :112 setSubmitErrors(testRunFormErrors(error)); :165 <MockRows nodes rows answerErrors onAnswer onAdd onRemove>
// web/src/runs/test-run.ts
//   :134-153 TEST_MOCK_MISSING gives { mocks: `<text> Missing: <ids>.` } and TEST_MOCK_INVALID { mocks: `<text> First problem: <node> (<reason> <detail>).` }; :172 export function testRunFormErrors(error: unknown): FormErrors
// web/src/runs/messages.ts:7-8 TEST_MOCK_MISSING `A block node has no mock. Add a list of mocks for every block node.`; TEST_MOCK_INVALID `A mock does not fit its node. Check the mocks against the block's output.`
// web/src/api/client.ts:13 export class ApiRequestError extends Error { status; code; details: unknown; requestId }
// web/src/flow-graph/layout.ts:161 export function layoutFlow(doc: unknown): LayoutResult   // layout.status "ok" gives layout.nodes in layer order
// src/interpreter/mocks.ts:14-19 export interface MockProblem { nodeId: string; index: number | null; reason: "missing" | "unknown_node" | "not_a_block" | "schema" | "shape"; detail: string }
// src/api/test-run-routes.ts:213-228 422 TEST_MOCK_MISSING with details { nodes: <node ids> } when every problem is `missing`, else 422 TEST_MOCK_INVALID with details { problems: MockProblem[] }
```

- The literal `A block node has no mock. Add a list of mocks for every block node.` has four copies: `web/src/runs/messages.ts:7`, `web/src/runs/test-run.test.ts:34` (used at :366), `test/journeys/m4-runs.test.ts:50` (used at :169) and `test/journeys/m5-code-hooks.test.ts:106` (used at :244); the engine's `A block node has no mock` is a separate string (`src/api/error-codes.ts:36`).
- `web/src/runs/mock-rows.test.ts` (`C-c8c4677c`, 13 tests), `mock-rows-sync.test.ts` (`C-fe487857`, 12 tests) and `input-sources.test.ts` (`C-b538162f`) pin the functions above; this unit leaves them as they are.
- `e2e/test_m6b_run_inputs.py` and `e2e/test_m6b_workspace.py` are the mocked browser tests of these panels (flow `demo-pay`, block nodes only); `e2e/conftest.py` gives `assert_accessible`, `assert_layout` and `watch_csp` (`test_m6b_workspace.py` calls `assert_layout` on a mocked page with no sign-in).
- From U68 (`add-llm-node-runtimes`): `llm.decide` answers are checked against `DECIDE_SCHEMA` (`outcome` one of `outcomes`, `rationale` a string, `additionalProperties` false) and `llm.extract` and `llm.generate` answers against the node's `output_schema`. From U68m (`add-llm-mock-runs`): the test route runs `checkMocks` and answers the two refusals above for LLM nodes with the same `details` shapes.
