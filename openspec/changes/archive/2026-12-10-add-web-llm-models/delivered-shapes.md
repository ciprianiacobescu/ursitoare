Names taken from merged main@65a542e3 (read against the file named, `export` omitted), each cited `file:line`. Paths are under `web/src/` unless they start with `e2e/`. Names of `add-web-llm-admin` (U70) are in `proposal.md` and `design.md` decision 1, never restated here.

```ts
// admin/shared.ts:13, api/client.ts:13-31, :43-50
type Api<K extends keyof ApiClient> = Pick<ApiClient, K>
class ApiRequestError extends Error { status: number; code: string; details: unknown; requestId: string | null; constructor(status, code, message, opts?: { details?; requestId?; cause? }) }
interface ApiClient { get<T>(path, opts?); post<T>(path, body?, opts?); put<T>(path, body?, opts?) /* :47 */; ... }   // opts: { query?, headers?, signal? }
// kit/data/page-fetcher.ts:9, kit/data/data-table.ts:5-16, kit/data/form-errors.ts:4, :7, :67
function parseCursorPage(body: unknown): { items: unknown[]; next_cursor: string | null } | null   // next_cursor 1 to 1,024 characters
interface DataColumn { key: string; header: string; rowHeader?: boolean }; interface DataTableSpec { caption: string; columns: readonly DataColumn[]; emptyTitle?: string; emptyDescription?: string }
const FORM_ERROR_KEY = "$form"; type FormErrors = Readonly<Record<string, string>>; function mapEnvelopeErrors(error: unknown, fields: readonly string[]): FormErrors   // a 400 VALIDATION_FAILED maps body/<field> entries, else $form
interface ConfirmDialogProps { open: boolean; title: string; description?: string; action: string; destructive?: boolean; onConfirm: () => void; onCancel: () => void }   // a native <dialog>; the cancel button reads "Cancel"; an action such as "confirm" or "ok" is refused
interface DataTableProps<T> extends DataTableSpec { columns: readonly (DataColumn & { cell: (row: T) => ReactNode })[]; list: CursorList<T>; rowKey: (row: T) => string; captionDisplay?: "visible" | "hidden" }
function createCursorList<T>(fetchPage: FetchPage<T>, opts?): CursorList<T>

// kit/data/form.ts:6-12, kit/data/field.ts:3-10, kit/confirm.ts:3-11 (as the kit's Form, Field and ConfirmDialog; see add-web-llm-admin)
interface FormSpec { label: string; submitLabel: string; fields: readonly string[]; errors: FormErrors; busy?: boolean }; interface FieldSpec { name: string; label: string; hint?: string | null; error?: string | null; required?: boolean }
interface ConfirmDialogProps { open: boolean; title: string; description?: string; action: string; destructive?: boolean; onConfirm: () => void; onCancel: () => void }
// kit/layout/Section.tsx:15, kit/layout/layout.ts:9; auth/use-session.ts:14; tools/pages.ts:119-125
function Section(props: { title: string; headingLevel?: 2 | 3; ...children }); function useSession(): CapabilityState | null; type ActionPhase = { phase: "idle" } | { phase: "busy" } | { phase: "done"; text: string } | { phase: "failed"; text: string }
// e2e/conftest.py:204, :235, :248; e2e/test_m7_tool_registration.py:19-26, :84-100
assert_accessible(page); watch_csp(page) -> list[str]; assert_layout(page, max_banner_px=72); ME; answer(page, path, *replies, method="GET") -> hits
```
