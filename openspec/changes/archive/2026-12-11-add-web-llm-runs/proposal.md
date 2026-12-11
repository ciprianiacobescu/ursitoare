## Why

M9 ends when a person can see an LLM run and its refusal. Today the run page knows no `llm.*` kind: its steps show the default "(unknown kind)" label, no model, tokens, cost or taint, and a platform denial shows only an id such as `platform-forbid-extracted-pay`. This closing unit shows the LLM calls on the run timeline (from `GET /api/v1/runs/{runId}/llm-calls`, `add-call-journal`), shows the reason of a platform denial as a sentence, and proves M9 in a browser: `rf-1-core` dry runs with the fake provider, where a clean and an injected invoice are both refused at `pay`, each with its reason.

Observable result: on the page of a dry run of `rf-1-core` the step `extract` reads `llm.extract · completed`, its details hold `Input taint`, `Output taint` `extracted`, `Model alias` `haiku-fast`, `Snapshot` (`fake-haiku-2026-12-01`, followed by ` (reported <name>)` when the provider reports another model name), `Calls` `1 call`, `Tokens` and `Cost`; a region "LLM calls" lists the call with a taint badge; and the "Policy decisions" item `pay · deny` carries the row `Reason`: "A payment built from model-extracted data needs an approval on the path, and none is."

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the LLM calls and reasons on the run page, and the journey that proves M9 in a browser. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-runs`: five MODIFIED requirements, each restated whole: `Step renderers are registered by node kind` (seven built-ins), `The timeline shows every step with its state, details and payload` (LLM details through an optional third argument), `Code steps have a renderer that the run page registers once` (`code` follows the seven), `Each decision is one row that names its node, outcome and permit, and says when the effect was stubbed` (a `Reason` row) and `Every step's details carry a Taint row` (the `llm.*` kinds give `Input taint` and `Output taint`). The card's MODIFY table names the first three; the last two pin "four built-ins" and "SHALL NOT change", which this unit contradicts, so they are restated too (see Deviations). Three ADDED requirements in the capability `web-llm` (call views and their reading, the calls region of the run page, and the journey; the card puts them in `web-runs`, whose delta file would pass the 19,000-character limit).
- New: `web/src/runs/llm-calls.ts`, `web/src/runs/llm-calls.test.ts`, `web/src/runs/llm-run-page.test.ts`, `test/support/m9-journey-text.ts` (a scaffolded helper), `test/support/m9-journey-text.test.ts`, `e2e/test_m9_llm.py` (the journey, both profiles), `e2e/test_m9_llm_calls.py` (mocked answers, two tests). No `src/` change, migration, API route, API error code, Cedar action, dependency, CSS, `StepView` or `conftest.py` change; the count ledger holds.

## Impact

- **Scaffold:** stubs of the interfaces below are on the base branch in the files their headers name (`pythonStringConstant` of `test/support/m9-journey-text.ts` among them; functions throw `Error("not implemented")`; `llmRenderers` is `[]`). Not scaffolded: the optional second parameter of `StepRenderer.details` and the third of `stepDetailRows`; the `BUILT_INS` entry; the `Reason` row of `decisionRows`; the edits of `RunPage.tsx`; the tests.
- **Depends on:** `add-call-journal` (U66: the route and its 25-member view), `add-trifecta-gate` (U69: `platform-forbid-extracted-pay`), `add-llm-decide` (U68b: the injected invoice), `add-llm-port` (U68p: the real port), `add-fake-llm-stack` (U62b: the seeds of servers `invoices` and `erp`), `add-models-seed` (U67d: part `66`), `add-web-llm-admin`, `add-web-llm-models`, `add-web-llm-profiles` and `add-web-llm-grants` (U70, U70d, U70a, U70e: the pages the journey uses, with `to` on confirmations and the 409 `IN_USE` / `head_moved` handling), and `add-web-llm-mocks` (U70c: `web-runs:221` and `:242`, not edited here). Merged shapes: `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `web/src/runs/step-renderers.test.ts` (three tests, all `C-44473e25`), `web/src/runs/code-renderer.test.ts::C-d630941c: registering the code renderer makes a code step render`, and the text of `openspec/specs/web-runs/spec.md` at `:19`, `:90`, `:143`, `:161` and `:26`.
- **Rulings:** D46 and D51 (the split), D9 (`StepView` unchanged), D47 (sentences in the web), D48 and D63 (two profiles; the fallback of registering through the pages), D58 (seeds), D61 and D88 (the journal holds output labels), D82 (`version \d+`, 4 pending grants), D83 and D90 (`to`, `head_moved`), D54 (MODIFY owners).
- **Deviations from the card:** `LlmCallView` has the member `taint` (U66's view has 25 members; the card lists 24); the `Output taint` row and the badges come from the calls' labels and the step's own labels give `Input taint`; the decide renderer adds no second `Outcome` row; `stepDetailRows` takes the calls as a third argument; added `snapshotText`, `callRows`, `LlmCallsLoad`, `LlmCallsSection`, `llmCallsWanted` and `llmCallsSection`; two more MODIFIED requirements; one more mocked browser file; `Reason` sits right after `Reasons`.
- Shapes of the delivered names above: `delivered-shapes.md` (merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

```ts
// web/src/runs/llm-calls.ts
export interface LlmCallView { callId: string; nodeId: string; effectSeq: number; turn: number; attempt: number; generation: number; state: "sent" | "received" | "reissued" | "superseded" | "failed"; modelAlias: string; providerId: string; snapshotResolved: string; snapshotReported: string | null; requestDigest: string; responseDigest: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; currency: string | null; taint: string[]; reissueCount: number; supersedes: string | null; decisionId: string | null; errorCode: string | null; startedAt: string; endedAt: string | null; attempts: { issuedAt: string; requestDigest: string; responseDigest: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; outcome: string }[] }
export function parseLlmCall(raw: unknown): LlmCallView | null;
export function loadLlmCalls(api: Api<"get">, runId: string): Promise<readonly LlmCallView[]>;
export function callsOfStep(calls: readonly LlmCallView[], nodeId: string): LlmCallView[];
export function costText(micros: number | null, currency: string | null): string;
export function tokensText(calls: readonly LlmCallView[]): string;
export function callsText(calls: readonly LlmCallView[]): string;
export function snapshotText(call: LlmCallView | null): string;
export interface TaintBadge { text: string; tone: "danger" | "warning" | "neutral" }
export function taintBadges(taint: readonly string[]): TaintBadge[];
export interface LlmCallRow { text: string; badges: TaintBadge[]; details: { term: string; value: string }[] }
export function callRows(call: LlmCallView): LlmCallRow;
export type LlmCallsLoad = { phase: "loading" } | { phase: "ready"; calls: readonly LlmCallView[] } | { phase: "error"; error: unknown };
export type LlmCallsSection = { kind: "hidden" } | { kind: "loading" } | { kind: "error"; message: string } | { kind: "empty"; text: string } | { kind: "rows"; rows: LlmCallRow[] };
export function llmCallsWanted(steps: readonly StepView[]): boolean;
export function llmCallsSection(steps: readonly StepView[], load: LlmCallsLoad | undefined): LlmCallsSection;
export const llmRenderers: readonly StepRenderer[];
// web/src/runs/decisions.ts
export function decisionReasonText(id: string): string | null;
// test/support/m9-journey-text.ts
export function pythonStringConstant(source: string, name: string): string | null;
```

**Interfaces taken:** `StepRenderer`, `registerStepRenderer`, `stepRendererFor`, `stepRenderers`, `StepRendererError` (`web/src/runs/step-renderers.ts`), `timelineItems` and `stepDetailRows` (`timeline.ts`), `decisionRows` and `parseDecisions` (`decisions.ts`), `StepView`, `RunPage`, `Badge`, `Api` (`web/src/admin/shared.ts:13`), the route of `add-call-journal`, the pages of the four web units, and in Python `assert_layout`, `assert_accessible`, `watch_csp`, `login`, `fresh_state` (`e2e/conftest.py`).

## Out of scope

Any engine or API change; the admin pages; answer rows for `llm.*` in the Test run panel (U70c); `StepView`; a cost total per run; a policy deploy for the platform forbid (U69); approvals (M11).
