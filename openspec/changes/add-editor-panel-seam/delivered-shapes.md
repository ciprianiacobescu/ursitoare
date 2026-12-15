# Delivered shapes taken by add-editor-panel-seam

Merged code at main@40e07ddf (`file:line`, paths under `web/src/`).

```ts
// flows/editor-panels.ts:8-20, :69, :73 (named edits: the members below are added)
export interface EditorPanelContext { flowId: string; text: string; version: VersionRow | null; canonical: unknown; result: ValidationView | null }
export interface EditorPanel { id: string; title: string; render: (context: EditorPanelContext) => ReactNode; placement?: "side" | "below" }
export function registerEditorPanel(panel: EditorPanel): void;  export function listEditorPanels(): readonly EditorPanel[]
// flows/workspace.ts:9, :22 (splitPanels gains its second parameter)
export function splitPanels(panels: readonly EditorPanel[]): { side: readonly EditorPanel[]; below: readonly EditorPanel[] }
export function jumpLinks(panels: WorkspacePanels): { id: string; label: string; href: string }[]
// flows/editor-mount.ts:5-12; flows/editor-model.ts:3; flows/versions.ts:18, :31
export interface EditorHandle { getText(): string; setText(text: string): void; setDiagnostics(items: readonly Diagnostic[]): void; select(from: number, to: number): void; focus(): void; destroy(): void }
export interface Baseline { text: string; version: VersionRow }
export interface VersionDetailRow extends VersionRow { text: string; canonical: unknown; result: ValidationView | null }
// auth/use-session.ts:11; kit/capabilities.ts:19-23
export function useSession(): CapabilityState | null
export type CapabilityState = { status: "signed_out" } | { status: "failed"; code: string } | { status: "ready"; me: Me }   // Me.capabilities: ReadonlySet<string>
```

- `flows/FlowEditorPage.tsx`: a flow with no version opens on `starterText(flowId)` with `baseline` null (`:101-107`); `onOpen` (`:221-235`) calls `handleRef.current?.setText`, `setText`, `setBaseline`, `setOutcome` and `setTextRow(null)`; `splitPanels(listEditorPanels())` is at `:311`; `renderPanel` (`:344-359`) gives a panel `version` and `canonical` only while the text equals the baseline.
- `runs/dry-run.ts:21`: a null or `draft` version makes the Dry run panel say "Save and validate a version to dry-run it."
