# Delivered shapes taken by add-web-context-sources

Names this change uses and does not give: merged web code at the `file:line` given (under `web/src/` unless `e2e/`), the views of `add-context-sources` (`design.md` decision 2) and the merged M9 web shapes with their `main:` tags.

```ts
// api/client.ts:13, :43-50; admin/shared.ts:13, :15
class ApiRequestError extends Error { status: number; code: string; details: unknown; constructor(status: number, code: string, message: string, opts?: { details?: unknown; requestId?: string | null; cause?: unknown }) }
type Api<K extends keyof ApiClient> = Pick<ApiClient, K>   // get(path, { query?, headers?, signal? }) and post(path, body?, opts?); paths are relative to /api/v1
function clip(text: string, max = 80): string   // longer text: the first max - 1 characters and "…"
// kit/data/page-fetcher.ts:9, kit/data/cursor-list.ts:23, :54, kit/data/data-table.ts:5, :11, kit/data/DataTable.tsx:12-19
function parseCursorPage(body: unknown): { items: unknown[]; next_cursor: string | null } | null   // next_cursor null or a string of 1 to 1,024 characters
function createCursorList<T>(fetchPage: (request: { cursor: string | null; limit: number; signal: AbortSignal }) => Promise<{ items: readonly T[]; next_cursor: string | null }>, opts?: { pageSize?: number }): CursorList<T>
interface DataTableSpec { caption: string; columns: readonly { key: string; header: string; rowHeader?: boolean }[]; emptyTitle?: string; emptyDescription?: string }; interface DataTableProps<T> extends DataTableSpec { list: CursorList<T>; rowKey: (row: T) => string; captionDisplay?: "visible" | "hidden" /* columns carry a cell renderer */ }
// kit/data/form.ts:6, kit/data/Form.tsx:12, kit/data/field.ts:3, kit/data/Field.tsx:17, kit/data/form-errors.ts:4
interface FormSpec { label: string; submitLabel: string; fields: readonly string[]; errors: Readonly<Record<string, string>>; busy?: boolean }   // <form aria-label>, a role="alert" for the "$form" error (FORM_ERROR_KEY), one submit button (aria-disabled while busy)
// Field: name, label, hint (the control's description) and error (carries a hidden "Error: " prefix)
// kit/confirm.ts:3, :38-78, kit/ConfirmDialog.tsx:5
interface ConfirmDialogProps { open: boolean; title: string; description?: string; action: string; destructive?: boolean; onConfirm: () => void; onCancel: () => void }   // native <dialog>; title 1 to 120 characters, description at most 300, action 1 to 40 and never a generic word, else KitError; destructive focuses Cancel
function confirmDialogModel(props): { title; description: string | null; confirmLabel; cancelLabel: "Cancel"; initialFocus }
// kit/error-panel.ts:44, kit/messages.ts:7-38, admin/messages.ts:6-22
function errorPanelModel(error: unknown): { code: string; status: number | null; message: string; decisionId: string | null }   // decisionId only for a 403 with details.decisionId; message is the kit text of the code
function registerAdminMessages(): void   // owns ALREADY_EXISTS, OPERATION_REFUSED ("The engine refused this operation.") and ENGINE_KEY_REQUIRED; registerMessages throws for a code registered with other text
// kit/layout/Section.tsx:15, kit/layout/PageHeader.tsx:11
// Section { title, headingLevel?: 2 | 3, className? }: <section aria-labelledby> with an h2 or h3
// flows/flows.ts:122, flows/workspace.ts:40, people/use-names.ts:31, people/people.ts:211
function checkOwnerTeam(text: string): { ok: true; value: string } | { ok: false; message: string }   // trims; "Enter the owner team." for empty; ^[a-z][a-z0-9_-]{0,63}$ else TEAM_MESSAGE (flows.ts:26)
function ownerTeamSuggestions(teams: readonly string[]): { options: string[]; prefill: string }   // prefill is the team when exactly one is valid
function useMyTeams(): readonly string[] | null   // reads GET /me/teams, { items: [{ id }], next_cursor }; a failed read gives []
// app/features.ts:14, app/nav-groups.ts:14-26, app/App.tsx:55-67
interface FeatureSpec { id: string; path: string; navLabel?: string; capability?: string; element: ReactNode }   // a missing capability shows the kit's not-allowed alert; features register in file-name order
const NAV_GROUP_OF: Readonly<Record<string, "home" | "build" | "admin" | "more">>   // main: eleven keys, the last "admin-models"
// ui/rules.ts:94-102, kit/contrast.ts:146, :166, runs/runs.css:68, :127-153, runs/RunPage.tsx:312, :360-361
// findPaletteUtilities, findCssImports, findBannedImports, findRawColours and findInlineStyleUse each return SourceHit[]
// classes loaded by styles/app.css: runs-flat (display: contents), runs-details and runs-detail-row (dd wraps anywhere), runs-payload (pre-wrap)
// e2e/conftest.py:204, :235, :248; e2e/test_m7_tool_registration.py:85; e2e/test_m6b_workspace.py:184
assert_accessible(page); watch_csp(page) -> list[str]; assert_layout(page, max_banner_px=72); answer(page, path, *replies, method="GET") -> hits   // hit n gets reply n; /me/teams answers {"items": [{"id": "finance"}], "next_cursor": None}
```

## Shapes of the merged M9 web units (restated from their specs)

- `LLM_PAGES: readonly { id: string; file: string; path: string; navLabel: string | null; capability: string }[]` in `web/src/llm/pages.ts`, the table the navigation tests gather ids from. <!-- main: web/src/llm/pages.ts:10 -->
- Its entry `{ id: "admin-models", file: "68-admin-models.tsx", path: "/admin/models", navLabel: "Models", capability: "edit_profile" }`; `69-admin-profiles.tsx` (the `admin-profiles` entry of `LLM_PAGES`, `navLabel` null) is the last admin feature file before this change's `72-admin-context-sources.tsx`. <!-- main: web/src/llm/pages.ts:17 -->
- The page keeps its caption hidden with `captionDisplay="hidden"` and one `p role="status"` per scope, the pattern this page follows. <!-- main: web/src/llm/ProvidersSection.tsx:127 -->
- The merged navigation tests this change edits (`design.md` § Frozen tests) already gather `LLM_PAGES` and assert eleven keys. <!-- main: web/src/app/nav-group-map.test.ts:7 --> <!-- main: web/src/app/nav-models.test.ts:45 --> <!-- main: web/src/app/nav-group-map.test.ts:37 -->
