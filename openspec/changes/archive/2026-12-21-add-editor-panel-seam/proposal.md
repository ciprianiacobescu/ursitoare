## Why

The flow editor's panel seam gives a panel the text, the saved version, its canonical document and the result, and shows every registered panel to every reader. A panel that writes into the editor, such as the "Describe a flow" panel of `add-web-authoring-assist`, needs four more things: a gate by capability, so a reader who lacks it sees neither the section nor its jump link; a way to load text the server saved into the editor and the page as the Versions table's `Open version` button does; a flag that says the editor holds unsaved human edits; and a way to reload the Versions table. This unit adds those four optional members and the logic behind them. No panel uses them yet, so no reader sees a change.

Observable result: `splitPanels(panels, new Set(["read_flow"]))` leaves out a panel whose `capability` is `author_flow`, and `jumpLinks` has no link for it; the page passes the session's capability set once the session is `ready` and an empty set before; `loadIntoEditor` sets the editor text, the page text and, given a saved version, the baseline and the shown result, and reloads the Versions table.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the editor panel seam. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- `web-flow-editor`: three requirements MODIFIED, restated whole (`Other units can add panels to the editor page`, `The workspace helpers split panels, list the section index and suggest owner teams`, `The flow page is a two-column workspace with every panel visible`); four new scenarios and one changed scenario text (`FlowEditorPage.tsx` now holds `splitPanels(listEditorPanels(), heldCapabilities(session))`).
- New: `web/src/flows/panel-seam.ts` and `web/src/flows/panel-seam.test.ts`. Edited by name: `web/src/flows/editor-panels.ts`, `web/src/flows/workspace.ts`, `web/src/flows/FlowEditorPage.tsx` and one frozen test. No `src/` change, migration, route, error code, Cedar action, dependency, CSS or `docs/` edit; no literal of the batch's count ledger moves.

## Impact

- **Scaffold:** stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`). Not scaffolded: the members of existing interfaces (`EditorPanel.capability`, `EditorPanelContext.setText`, `.dirty`, `.refreshVersions`), the second parameter of `splitPanels`, the edits of `FlowEditorPage.tsx` and every test.
- **Depends on:** main's web flow editor (`web/src/flows`), shell (`web/src/auth/use-session.ts`, `web/src/kit/capabilities.ts`) and runs (`web/src/runs/DryRunPanel.tsx`, which reads `version`); no unit of the plan. Order: after `add-web-context-sources` and before `add-web-authoring-assist`, which takes these names.
- **Frozen test changed (one, `design.md` § Frozen tests):** `web/src/flows/workspace-sources.test.ts::C-6e1daab9 FlowEditorPage holds the layout, the ids and the index`. Each MODIFIED requirement has a new test carrying a scenario id of this change.
- **Rulings:** M10 delegate rulings: in the private run directory. Shapes of the names above: `delivered-shapes.md`.

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

```ts
// web/src/flows/editor-panels.ts
export type SavedVersion = Omit<VersionDetailRow, "text">;
// web/src/flows/panel-seam.ts
export function heldCapabilities(session: CapabilityState | null): ReadonlySet<string>;
export function editorDirty(baseline: Baseline | null, initialText: string, text: string): boolean;
export interface EditorIo { handle: Pick<EditorHandle, "setText"> | null; setText(text: string): void; adopt(text: string, saved: SavedVersion): void; resetVersions(): void }
export function loadIntoEditor(io: EditorIo, text: string, saved?: SavedVersion): void;
```

**Interfaces taken:** main code only (`delivered-shapes.md`): `EditorPanelContext`, `EditorPanel`, `splitPanels`, `jumpLinks`, `EditorHandle`, `Baseline`, `VersionDetailRow`, `useSession`, `CapabilityState`.

## Out of scope

Any panel; the "Describe a flow" panel and its journey (`add-web-authoring-assist`); a registry check of `capability`; any server change.
