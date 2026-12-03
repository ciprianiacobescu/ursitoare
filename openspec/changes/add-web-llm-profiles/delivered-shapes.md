Names taken from merged main@65a542e3 (read against the file named, `export` omitted), each cited `file:line`. Paths are under `web/src/` unless they start with `e2e/` or `src/`. Names of earlier M9 units are in `design.md` decision 2, never restated here.

```ts
// admin/shared.ts:13, :15; api/client.ts:13-31, :45-47
type Api<K extends keyof ApiClient> = Pick<ApiClient, K>;  class ApiRequestError extends Error { status: number; code: string; details: unknown; constructor(status, code, message, opts?: { details?; requestId?; cause? }) }
interface ApiClient { get<T>(path, opts?); post<T>(path, body?, opts?); put<T>(path, body?, opts?) }   // opts: { query?, headers?, signal? }
// kit/data/cursor-list.ts:12, :23, :54; kit/data/data-table.ts:5-16; kit/data/DataTable.tsx:12-19
function createCursorList<T>(fetchPage: FetchPage<T>, opts?: { pageSize?: number }): CursorList<T>   // FetchPage<T> = ({ cursor, limit, signal }) => Promise<{ items: readonly T[]; next_cursor: string | null }>
interface DataTableSpec { caption: string; columns: readonly { key: string; header: string; rowHeader?: boolean }[]; emptyTitle?: string; emptyDescription?: string }
interface DataTableProps<T> extends DataTableSpec { columns: readonly (DataColumn & { cell: (row: T) => ReactNode })[]; list: CursorList<T>; rowKey: (row: T) => string; captionDisplay?: "visible" | "hidden" }   // with rows the table sits in <div role="region" aria-label={caption} tabIndex={0}>
// kit/data/form.ts:6-12, kit/data/Form.tsx:12, kit/data/field.ts:3-10, :26, kit/data/Field.tsx:17
interface FormSpec { label: string; submitLabel: string; fields: readonly string[]; errors: FormErrors; busy?: boolean }   // <form aria-label>, one role="alert" for the $form error, one submit button (aria-disabled while busy)
interface FieldSpec { name: string; label: string; hint?: string | null; error?: string | null; required?: boolean; layout?: "stacked" | "inline" }   // name ^[A-Za-z][A-Za-z0-9_]{0,63}$; the hint is the accessible description
// kit/ConfirmDialog.tsx:5, kit/confirm.ts:3-10, :38-60
interface ConfirmDialogProps { open: boolean; title: string; description?: string; action: string; destructive?: boolean; onConfirm: () => void; onCancel: () => void }   // a native <dialog> with "Cancel" and the action; title 1 to 120 characters, description at most 300, action 1 to 40 and not a generic word (ok, yes, no, confirm, submit, continue, proceed, done, accept, agree)
// kit/layout/Section.tsx:6-15, kit/layout/PageHeader.tsx:3-11; auth/use-session.ts:14; kit/capabilities.ts:7-17; kit/data/form-errors.ts:67
function Section(props: { title: string; headingLevel?: 2 | 3; actions?; className?; id?; children? })   // <section aria-labelledby> with an h2
function PageHeader(props: { title: string; description?: string; meta?; actions?; headingRef? });  function useSession(): { status: "signed_out" } | { status: "failed"; code: string } | { status: "ready"; me: { capabilities: ReadonlySet<string>; ... } } | null
// tools/pages.ts:119-135; admin/messages.ts:8, :22
type ActionPhase = { phase: "idle" } | { phase: "busy" } | { phase: "done"; text: string } | { phase: "failed"; text: string };  function actionState(a: ActionPhase): { disabled: boolean; status: { role: "status" | "alert"; text: string } | null }
ADMIN_MESSAGES.IN_USE = "This team is still the target of a group mapping. Remove that mapping first.";  function registerAdminMessages(): void
// app/features.ts:14-20, app/nav-groups.ts:14, app/nav-group-map.test.ts:23-27, features/67-admin-tool-register.tsx:1-12, flows/flows.ts:8, :29
interface FeatureSpec { id: string; path: string; navLabel?: string; capability?: string; element: ReactNode }   // a missing capability gives the kit's not-allowed alert; routes match a path exactly
navIds() keeps only pages whose navLabel is not null;  FLOW_ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/ (at most 64);  GET /api/v1/flows answers a cursor page of FlowRow { flowId, ownerTeam, ... }
// src/pdp/actions.ts:93-114 (capability-flagged, listed by GET /api/v1/me): edit_flow, edit_profile, read_flow, read_registry
// e2e/conftest.py:204, :235, :248; e2e/test_m7_tool_registration.py:20, :22, :85, :121; e2e/test_m6b_ui.py:20
assert_accessible(page); watch_csp(page) -> list[str]; assert_layout(page, max_banner_px=72); HOLD; EMPTY; answer(page, path, *replies, method="GET") -> hits (the pattern ends /api/v1/<path>, an optional query, the end of the URL); under(page, label, text); VISUAL_DIR
```

Frozen tests read: `app/nav-group-map.test.ts:7-45`, `app/features.test.ts`, `app/routes.test.ts`, `app/reserved-roots.test.ts`, `e2e/test_l4_c_b744f8ee.py:9-64`.
