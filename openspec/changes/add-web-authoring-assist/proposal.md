## Why

The author of `add-author-rounds` drafts a flow from a description, but no page drives it. This closing unit adds the "Describe a flow" panel to the flow editor: it posts round 1, then each next round while errors remain and fewer than five rounds have run, shows every round, has a Stop button and loads into the editor only the text of a version the server saved. It adds the three fake-LLM rules the author and a fact-bearing node are answered by on the stack, sets the author alias on both profiles and proves M10 in a browser with `e2e/test_m10_assist.py`.

Observable result: alice (`author`) opens the editor of her new flow `ap-limit-check`, describes it with the marker `M10-JOURNEY-ASSIST` and watches round 1 (`L2_UNKNOWN_BLOCK` and `LINT_NO_GRANT` at `/nodes/lookup/uses`) and, with no click, round 2 (no findings, `Reads private data: /nodes/check/context/0`); the editor holds version 2, `validated`, saved with `requested_by` alice, never `published`; her dry run ends with `"limit": 7500`, which only the fact's text triggers; bob (`approver`) has no "Describe a flow" section.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, batch `acceptance_profile` `none` in `.l4/plans/m10.json`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the panel, the fake-LLM stack rules, the author alias on both profiles and the journey. Two profiles exist and do not conflict: the unit's own is L4's default `all` (the plan file does not set one), which runs the gates of `.l4/config.yaml` on the target after the merge, all of them automatic and offline with the browser gate on the fake profile; the batch's is `none`. Neither includes the stack profile. The implementer proves the journey on the fake profile only. The stack run (`C-e7dfdd48`) happens after the merge, is done by the delegate, blocks no task and no gate, and needs nothing from the implementer beyond the same test file. M10 delegate rulings: in the private run directory.

## What Changes

- `web-authoring`: ADDED (new capability, 7 requirements). MODIFIED, each restated whole: `stack-overlay` `The e2e overlay changes only what the stack run needs`; `test-fake-llm` `The stack rules answer the four invoices and the decision, and the fallback streams six chunks` (and one requirement ADDED there); `test-fake-tools` `The fake tools hold a clean invoice and an injected one`. The three are M9's, whose order or environment text this unit changes.
- New: `web/src/assist/` (three `.ts`, `DescribePanel.tsx`), `test/support/fake-llm/m10-drafts.ts`, `test/support/e2e-stack/author-part.ts`, `parts/67-author.ts`, `e2e/test_m10_assist_panel.py` (mocked answers), `e2e/test_m10_assist.py` (the journey) and the tests of `tasks.md`. Edited by name: `web/src/features/71-flow-editor.tsx`, `test/support/fake-llm/stack-rules.ts`, `deploy/compose.e2e.yaml` and three frozen tests.
- No `src/`, migration, route, error code, Cedar action, dependency, CSS or `docs/` change. One ledger literal moves: `STACK_LLM_RULES` ids 6 to 9.

## Impact

- **Scaffold:** stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `DESCRIBE_PANEL` holds its values, the `m10-drafts.ts` constants hold `""`). Not scaffolded: `DescribePanel.tsx`, the registration in `71-flow-editor.tsx`, the three members of `STACK_LLM_RULES`, `parts/67-author.ts`, the overlay entry and every test.
- **Depends on:** in plan: `add-editor-panel-seam` (U73s: the capability gate and the editor members for loading text, the unsaved-edit flag and the versions refresh), `add-author-rounds` (U72b: the routes and `AuthorRoundView`), `add-llm-author` (U72: `AUTHOR_PREAMBLE`, `loadAuthorConfig`, the `author_flow` permit), `add-policy-lint` (U72a: the lint findings), `add-context-sources` (U71), `add-context-validation` (U71v: the draft's `context` entry validates; a private fact is a `reads_private` site), `add-context-assembly` (U71a: the fact reaches the node in a `stub` run), `add-web-context-sources` (U73a: the Context sources page). Merged and archived: M9's `add-web-llm-runs` (`ensure_models`, `pythonStringConstant`), `add-models-seed` (part `66`, alias `haiku-fast`, its grant), `add-fake-llm-stack` (stack rules, part `65`, overlay text), `add-fake-llm-provider`, `add-llm-decide` (rule `extract-inv-1005`), `add-llm-port` (`stub` reaches the real port), `add-trifecta-gate` and `add-web-llm-admin` (the Models page); main's flow editor, runs and shell.
- **Frozen tests (three, `design.md` § Frozen tests):** `test/support/fake-llm/stack-rules.test.ts::C-572bcbdd the five rules and the six chunk fallback are built in`, `test/support/fake-llm/injected-rule.test.ts::C-52b832cf` and `e2e/test_m6b_ui.py::test_alice_builds_tests_and_reads_a_flow`. Each MODIFIED requirement has a new test carrying a scenario id of this change.
- **Rulings:** M10 delegate rulings: in the private run directory. Shapes of the names above: `delivered-shapes.md`.

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

```ts
// web/src/assist/rounds.ts
export interface AuthorFindingRow { layer: "L1" | "L2" | "L3" | "H" | "LINT"; code: string; node: string | null; path: string; message: string }
export interface AuthorRoundRow { requestId: string; flowId: string; round: number; maxRounds: number; state: "open" | "converged" | "exhausted" | "ended"; endReason: "clean" | "cap" | "denied" | "provider_error" | null; outcome: "clean" | "errors" | "denied" | "provider_error" | "abandoned"; draft: { hash: string; number: number; state: string; created: boolean; requestedBy: string | null } | null; errors: AuthorFindingRow[]; warnings: AuthorFindingRow[]; lint: AuthorFindingRow[]; truncated: boolean; capabilities: { reads_untrusted: boolean; reads_private: boolean; has_send_or_pay: boolean; evidence: Record<"reads_untrusted" | "reads_private" | "has_send_or_pay", { at: string; tool: string }[]> } | null; decisionId: string | null; errorCode: string | null }
export interface RoundsControl { stopped(): boolean; onRound(row: AuthorRoundRow): void; newKey(): string }
export function parseRound(raw: unknown): AuthorRoundRow | null;
export function postRequest(api: Api<"post">, body: { flowId: string; description: string }, key: string): Promise<AuthorRoundRow>;
export function postRound(api: Api<"post">, requestId: string, key: string): Promise<AuthorRoundRow>;
export function runRounds(api: Api<"post">, input: { flowId: string; description: string }, control: RoundsControl): Promise<{ rounds: AuthorRoundRow[]; error: unknown }>;
export function nextStep(row: AuthorRoundRow, stopped: boolean): "continue" | "stop";
export function finalRound(rounds: readonly AuthorRoundRow[]): AuthorRoundRow | null;
export function roundLines(row: AuthorRoundRow): string[];
export function endText(row: AuthorRoundRow, stopped: boolean): string;
export function heldText(row: AuthorRoundRow): string;
export function draftPlacement(row: AuthorRoundRow, dirty: boolean): "none" | "load" | "hold";
export function checkDescription(text: string): { ok: true } | { ok: false; message: string };
// web/src/assist/pages.ts
export const DESCRIBE_PANEL: { id: "describe"; title: "Describe a flow"; capability: "author_flow" };
// web/src/assist/messages.ts
export function assistErrorMessage(error: unknown): string;
// test/support/fake-llm/m10-drafts.ts
export const AP_LIMIT_URI: string;
export const AP_LIMIT_FACT_TEXT: string;
export const AUTHOR_DESCRIPTION: string;
export const AUTHOR_FLOW_ID: string;
export const AUTHOR_BAD_DRAFT: string;
export const AUTHOR_CLEAN_DRAFT: string;
// test/support/e2e-stack/author-part.ts
export const authorPart: E2eStackPart;
```

**Interfaces taken:** From `add-editor-panel-seam`: `SavedVersion`. From `add-author-rounds`: `AuthorRoundView`, the JSON shape of the panel's own row type. From `add-llm-author`: `AUTHOR_PREAMBLE`, `loadAuthorConfig`. From `add-fake-llm-stack`: `STACK_LLM_RULES`, `STACK_LLM_FALLBACK`. From `add-fake-llm-provider`: `FakeLlmRule`, `startFakeLlm`. From `add-web-llm-runs`: `pythonStringConstant`, and the helper `ensure_models(page: Page, e2e_profile: str, key: str) -> None` of `e2e/test_m9_llm.py`.

Main code taken (`delivered-shapes.md`): `registerEditorPanel`, `loadVersion`, `Api`, `ApiRequestError`.

## Out of scope

Any engine change; a graded eval and a real model (U93); a diff between rounds; the full list of validator warnings (the panel shows their codes); a cancel call; a context picker; publishing a draft (M11); the panel seam (`add-editor-panel-seam`).
