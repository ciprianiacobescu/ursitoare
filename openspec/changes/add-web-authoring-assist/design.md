## Context

A person describes a flow in the editor and the author drafts it (`add-author-rounds`: one model call per request, at most five rounds, every round saved as a flow version, nothing activated). This closing unit is `web/`, test support and one journey: no `src/` change, migration, route, error code, Cedar action or dependency. It builds the panel on the seam of `add-editor-panel-seam`, adds the three fake-LLM rules, sets the author alias on both profiles and proves M10 in `e2e/test_m10_assist.py`.

## Decisions

1. **Files.** Logic is in `.ts`; `DescribePanel.tsx` stays thin.
2. **The loop.** `runRounds` posts round 1 and then each next round while `nextStep` says `continue`, each post with `control.newKey()` (`crypto.randomUUID()` in the panel). A failure with no HTTP answer (`ApiRequestError` status 0) is repeated once with the same key, so a replay returns the stored round and makes no second model call (`add-author-rounds`); any other error ends the loop. `Stop` and unmounting set a flag read after each round: there is no cancel call, and the latest round's draft is already saved. No `message` of the server is shown.
3. **The draft.** After the loop the panel takes `finalRound(rounds)` and `draftPlacement`: `load` reads the version with `loadVersion(api, flowId, draft.hash)` and calls the seam's `setText(detail.text, detail)`, which also makes it the baseline, so the Dry run panel can run it; `hold` reads nothing until `Load the draft` is pressed, which does the same; `none` loads nothing. A failed read shows `assistErrorMessage` as the panel's alert. Every ending calls `refreshVersions`.
4. **The rules** (`stack-rules.ts`). Positions 5 to 7, before `decide-default`: `author-repair-unknown-block`, `author-draft-ap-limits`, `extract-fact-ap-limit`: nine ids, six at M9's end. The repair rule precedes the draft rule because the fake joins every `user` message and ignores assistant ones (`add-fake-llm-provider`), so round 2's user text holds the marker and the finding code, while round 1 holds no finding line. All three precede `decide-default` because the guide in the author's system text contains `outcome`. The author prompt never holds a fact's text (`add-author-rounds`), so the fact rule cannot answer an author call. `AUTHOR_BAD_DRAFT` names `crm.lookup_account@1`, which the catalogue lacks: L1 passes and L2 reports the one error.
5. **The alias.** `loadAuthorConfig` reads `URSITOARE_AUTHOR_MODEL_ALIAS` inside `loadConfig`. The fake profile gets it from part `67-author` (part env merges into `loadConfig(env)`, `test/support/e2e-stack/stack.ts:258-270`), the stack profile from `ursitoare.environment` in the overlay (the base environment is a map, so keys merge). The alias is `haiku-fast`, which part `66-models` seeds and `ensure_models` creates, already granted to role `author`; no seed grant is added, so no pending-grant literal of an earlier journey moves.
6. **Run modes and which rule answers which call.** `live` and `stub` runs reach the real LLM port (`llmFor` answers the mock port only for `mock`): the policy check, journal, gateway and fake host all run; `mock` never reaches a provider and skips its context step. The author's calls bypass run modes: they are request-handler calls with the author request id as run key, decided by `invoke_llm` as alice for `haiku-fast` with taint `[]`. The dry run is `stub` (`src/api/dry-run-routes.ts:152`), so the node's call is real and assembles the fact. In the order the journey makes them: round 1 is answered by `author-draft-ap-limits`, round 2 by `author-repair-unknown-block`, the dry run's `llm.extract` by `extract-fact-ap-limit`. The match order is `extract-inv-1001` to `extract-inv-1004`, the three rules, `decide-default`, `extract-inv-1005`; the fallback answers nothing in the journey. The trifecta forbid does not block the dry run: it forbids only `activate_flow`.
7. **The journey** imports `ensure_models`, deploys the pending alias grant on Policies as `test_m9_llm.py` does and reads the pending count from the page. The screenshot directory is under `STACK_OUT` when set (the runner container mounts it), else a temporary directory, so the stack run's files outlive the container.

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them.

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

Red tests import each name from the file its header names, never from an `index.ts`.

## Frozen tests

- `test/support/fake-llm/stack-rules.test.ts::C-572bcbdd the five rules and the six chunk fallback are built in`: `STACK_LLM_RULES.slice(0, 5)` becomes `slice(0, 8)`; its id list becomes the eight ids of the restated `test-fake-tools` scenario; its `when` list (`rule.when.userIncludes ?? rule.when.systemIncludes`) becomes `INV-1001` to `INV-1004`, `L2_UNKNOWN_BLOCK`, `M10-JOURNEY-ASSIST`, `[resource://policies/ap-limits@1]` + a line break + `AP-LIMIT-7500`, `outcome`; the json loop over the first four rules, the fallback and the title stay; the two other `C-572bcbdd` tests (rows L1 to L7, row L8) hold. <!-- main: test/support/fake-llm/stack-rules.test.ts:200 -->
- `test/support/fake-llm/injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount`: the ids line (U62b's five, then `extract-inv-1005`) becomes the nine ids; rows R1 to R4 hold. <!-- main: test/support/fake-llm/injected-rule.test.ts:95 -->
- New tests of the restated requirements: `m10-order.test.ts` (`C-3d7733cd`, `C-52b832cf`) and `overlay-author.test.ts` (`C-35d4ae7f`).
- `e2e/test_m6b_ui.py::test_alice_builds_tests_and_reads_a_flow`, changed in place in task 3.1: alice holds `author_flow`, so the Describe section is first in the side column: `top("Graph")` against `top("Edit the flow")` (at most 8) becomes `top("Describe a flow")` against it, plus `top("Graph") > top("Describe a flow")`; the `Test run`/`Dry run` line and the height cap (`MAX_FLOW_PAGE_PX = 3000`) stay: a taller page shortens the panel, never raises the cap.
- Held and run: `web/src/flows/editor-sources.test.ts` (`C-1f5393c5`, `C-84837cec`: the registration sits above the `feature` marker of `71-flow-editor.tsx`, as in `75-flow-graph.tsx`), `test/support/stack/overlay.test.ts::C-5e7430ac` and `::C-f6f4f3ca`, `seed-stack.test.ts`, `credential-probe.test.ts`, `e2e/test_m6b_workspace.py` (its `/me` lacks `author_flow`: six links), `web/src/visual-pages.test.ts::C-8ac052fa` (reads `test_m6b_ui.py`'s needles, the cap and three M6b marks), `e2e/test_m9_llm*.py`, and the unchanged M9 tests `test/support/fake-tools/injected-invoice.test.ts::C-64a4023f` and `test/support/stack/overlay-llm.test.ts::C-9936ce11`.

## Failure cases

A refused description sends nothing. A failing round shows its fixed text and ends the loop; saved drafts remain. When `runRounds` returns an `error`, the panel shows `assistErrorMessage(error)` as its alert and never calls `endText`, so there is no closing sentence; the finished rounds stay listed. If at least one round finished, the draft of `finalRound(rounds)` is placed as after any loop: `load` reads and loads it, `hold` shows `heldText` and the button "Load the draft", `none` does nothing. With no finished round no version is read. A failed version read shows `assistErrorMessage` as the panel's alert, calls no `setText` and leaves the editor as it was; `refreshVersions` still runs. While a loop runs the submit button is disabled and a second submit is ignored, so two loops never overlap. `Stop` during the version read changes nothing: the loop has ended.

## Readings

- **Paths.** `createApiClient` puts its base url `/api/v1` before every path (`web/src/api/client.ts:90`); the browser tests route the full path.
- **Counts.** `STACK_LLM_RULES` has nine ids: the eight of `slice(0, 8)` in their fixed order, then `extract-inv-1005` last.
- **Taken from main.** `delivered-shapes.md` has the shapes of `messageFor`, `FALLBACK_MESSAGE`, `ApiRequestError` and the seam's members; the `e2e/` helpers are existing code.
- **Counts in words.** In `roundLines` a count of 1 takes the singular and every other count, 0 included, the plural. An `errors` round always shows both parts (`0 errors, 2 lint findings`); `no problems` is the summary of a `clean` round; the warnings line is left out at 0.
- **The fact rule.** `extract-fact-ap-limit` uses `reply.json` `{ limit: 7500 }`, like the invoice rules. A rule with both `systemIncludes` and `userIncludes` fires only when both match.
- **An unknown block raises all three flags.** The merged `src/api/author-routes.db.test.ts` asserts it on the real route for `crm.lookup_account@1` (`[true, true, true]`, line 253); `C-f15cac3b` there asserts the clean draft's `reads_private` site.
- **The held `C-8ac052fa`.** Its needles (`web/src/visual-pages.test.ts:76`) hold no `top(` line.
- **Roles.** The panel's closing sentence is in its `status` element, a refusal in its `alert` element.

## UNVERIFIED and verification

Ran on Node 24: `validateFlowText` on both drafts (`crm.lookup_account@1` is not in the test catalogue) and every scenario's C-id. Source-read, not run: the page height cap of the edited `test_m6b_ui` test with the panel above Graph (UNVERIFIED), the Context sources and Policies pages, `ensure_models` and `llmFor`. STACK-ONLY: the journey on the stack profile.
