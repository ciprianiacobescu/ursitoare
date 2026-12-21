## Context

The editor page renders the panels registered through `registerEditorPanel` for every reader and gives each the text, the saved version (only while the text equals the saved baseline), its canonical document and the result. This unit extends that seam for a panel that gates itself by capability and writes into the editor. It is `web/` only; the registry still checks only the id, the title and `render`.

## Decisions

1. **Optional members.** `EditorPanel.capability?` names a capability of the session's `/me`; `EditorPanelContext` gains `setText?(text, saved?)`, `dirty?` and `refreshVersions?()`. Every existing panel and every test that builds a context or a panel compile unchanged. The registry does not check `capability`: a value that is not a held name hides the panel, which is the safe failure.
2. **The gate.** `splitPanels(panels, capabilities?)` leaves out a panel whose `capability` is set and not in the set, so it is in neither list and `jumpLinks` has no link for it; without the set nothing is left out, so every existing call and test holds. `FlowEditorPage` calls `useSession()` before any early return and passes `heldCapabilities(session)`: the session's set when `ready`, an empty set otherwise, so a gated panel is absent until the capability set is known and for a reader who lacks it. An ungated panel is unaffected.
3. **Loading text.** `loadIntoEditor` is the page's `setText`: it calls the mounted handle's `setText` (a `null` handle is skipped) and the page's text state. Given a saved version it also calls `adopt` (the page makes it the baseline and the shown result and clears the text row, as `onOpen` does at `FlowEditorPage.tsx:224-230`) and `resetVersions` (the Versions list reloads). Without the saved version a panel that loads a draft would leave the baseline null: the Dry run panel reads `version: null` and says "Save and validate a version to dry-run it" (`runs/dry-run.ts:21`), the header says "Not saved yet." beside a saved draft and the Versions table is stale. This differs from a bare `setText(text)`; the extra parameter is optional.
4. **Dirty.** `editorDirty` is `text !== baseline.text` with a baseline and `text !== initialText` without one: a new flow opens on the starter text with no baseline (`FlowEditorPage.tsx:101-107`), and a flow nobody has edited is not dirty. After a load with a saved version the baseline equals the text, so the editor is clean again. `refreshVersions` is the page's `list.reset()`.
5. **A changed scenario.** `The page sources hold the layout, the ids, the index and the rules` pinned `splitPanels(listEditorPanels())`; it now pins `splitPanels(listEditorPanels(), heldCapabilities(session))`. Its frozen test is edited by name.

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them.

```ts
// web/src/flows/editor-panels.ts
export type SavedVersion = Omit<VersionDetailRow, "text">;
// web/src/flows/panel-seam.ts
export function heldCapabilities(session: CapabilityState | null): ReadonlySet<string>;
export function editorDirty(baseline: Baseline | null, initialText: string, text: string): boolean;
export interface EditorIo { handle: Pick<EditorHandle, "setText"> | null; setText(text: string): void; adopt(text: string, saved: SavedVersion): void; resetVersions(): void }
export function loadIntoEditor(io: EditorIo, text: string, saved?: SavedVersion): void;
```

Red tests import each name from the file its header names, never from an `index.ts`.

## Frozen tests

- `web/src/flows/workspace-sources.test.ts::C-6e1daab9 FlowEditorPage holds the layout, the ids and the index` (first needle, line 34 of main): `"splitPanels(listEditorPanels())"` becomes `"splitPanels(listEditorPanels(), heldCapabilities(session))"`; the other needles, the counts (`<Section` 4, `<PageHeader` 4) and the other two tests of that id hold.
- New, one per MODIFIED requirement: `web/src/flows/panel-seam.test.ts` with `C-da056483`, `C-0724d96f` and `C-1b7c1bc6`.
- Held and run: `editor-panels.test.ts`, `editor-sources.test.ts` (`C-1f5393c5`, `C-84837cec`), `workspace.test.ts`, `panel-placement.test.ts`, `web/src/runs/*.test.ts`, `web/src/flow-graph/*.test.ts`, `e2e/test_m3_flow_editor.py`, `e2e/test_m6b_workspace.py` (its `/me` answer holds no gated capability, so its six jump links stay). A grep of `flow-panel-` in `e2e` finds only `test_m6b_workspace.py`.

## Failure cases

A session that is `signed_out` or `failed` holds no capability, so a gated panel stays hidden. A `null` editor handle (not yet mounted) is skipped by `loadIntoEditor`, which still sets the page text. A panel built without any new member renders as before.

## UNVERIFIED and verification

The C-ids of every scenario were computed with `l4/specs/criteria.py` (those of `C-159129bd`, `C-6e1daab9` and `C-592f8050` reproduce). Source-read, not run: the hook order of `FlowEditorPage` after the edit (`useSession()` is added before the first early return).
