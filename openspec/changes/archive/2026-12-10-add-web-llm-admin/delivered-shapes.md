Names taken from merged main@65a542e3 (read against the file named, `export` omitted), each cited `file:line`. Paths are under `web/src/` unless they start with `e2e/` or `src/`. In-plan shapes (U63, U67b, U67f, U64b) are in `design.md` decision 2, never restated here.

```ts
// admin/shared.ts:13, api/client.ts:13-31, :43-50
type Api<K extends keyof ApiClient> = Pick<ApiClient, K>
class ApiRequestError extends Error { status: number; code: string; details: unknown; requestId: string | null; constructor(status, code, message, opts?: { details?; requestId?; cause? }) }
interface ApiClient { get<T>(path, opts?); post<T>(path, body?, opts?); put<T>(path, body?, opts?) /* :47 */; ... }   // opts: { query?, headers?, signal? }
// kit/data/page-fetcher.ts:9, kit/data/data-table.ts:5-16, kit/data/form-errors.ts:4, :7, :67
function parseCursorPage(body: unknown): { items: unknown[]; next_cursor: string | null } | null   // next_cursor 1 to 1,024 characters
interface DataColumn { key: string; header: string; rowHeader?: boolean }; interface DataTableSpec { caption: string; columns: readonly DataColumn[]; emptyTitle?: string; emptyDescription?: string }
const FORM_ERROR_KEY = "$form"; type FormErrors = Readonly<Record<string, string>>; function mapEnvelopeErrors(error: unknown, fields: readonly string[]): FormErrors   // a 400 VALIDATION_FAILED maps body/<field> entries, else $form
// kit/data/form.ts:6-12, kit/data/Form.tsx:12, kit/data/field.ts:3-10, kit/data/Field.tsx:17
interface FormSpec { label: string; submitLabel: string; fields: readonly string[]; errors: FormErrors; busy?: boolean }   // Form renders <form aria-label={label}>, a role="alert" for the $form error, one submit button (aria-disabled while busy); props onSubmit, children
interface FieldSpec { name: string; label: string; hint?: string | null; error?: string | null; required?: boolean; layout?: "stacked" | "inline" }   // Field adds " (required)" to the label when required; this unit never sets it
// kit/layout/Section.tsx:15, kit/layout/PageHeader.tsx:11, kit/layout/layout.ts:9, :13, kit/data/DataTable.tsx:12-19, kit/data/cursor-list.ts:54
function Section(props: { title: string; headingLevel?: 2 | 3; actions?; className?; id?; children? })   // <section aria-labelledby> with an h2
function captionDisplayFor(caption: string, heading: string): "visible" | "hidden"   // hidden when equal; const PAGE_WIDTHS (a record of width classes, .list used)
interface DataTableProps<T> extends DataTableSpec { columns: readonly (DataColumn & { cell: (row: T) => ReactNode })[]; list: CursorList<T>; rowKey: (row: T) => string; captionDisplay?: "visible" | "hidden" }
function createCursorList<T>(fetchPage: FetchPage<T>, opts?): CursorList<T>
// auth/use-session.ts:14, kit/capabilities.ts:7-17, auth/browser-session.ts:4, app/features.ts:14-20, app/nav-groups.ts:14
function useSession(): CapabilityState | null; interface Me { user; tenant; capabilities: ReadonlySet<string>; csrfToken: string }; type CapabilityState = { status: "signed_out" } | { status: "failed"; code: string } | { status: "ready"; me: Me }
const browserSession: { api: ApiClient; ... }
interface FeatureSpec { id: string; path: string; navLabel?: string; capability?: string; element: ReactNode }   // App.tsx:17, :65 shows the kit's FORBIDDEN panel (role="alert") when the capability is missing
const NAV_GROUP_OF: Readonly<Record<string, NavGroupId>>   // ten keys at :14-25, the last "admin-policies"
// admin/messages.ts:5-12, :22, kit/error-panel.ts:44, kit/messages.ts:38
const ADMIN_MESSAGES: { ALREADY_EXISTS; IN_USE; ELEVATION_REFUSED; UNKNOWN_ISSUER; OPERATION_REFUSED: "The engine refused this operation."; ENGINE_KEY_REQUIRED }; function registerAdminMessages(): void
function errorPanelModel(error: unknown): { code; status; title; message; decisionId: string | null }   // decisionId only for a 403 with details.decisionId
function registerMessages(messages: StringMap): void   // throws KIT_MESSAGE_DUPLICATE for a code already registered with other text
// tools/pages.ts:95, :119, :125, tools/credentials.ts:19-24 (not exported)
type RegionLoad<T> = { phase: "loading" } | { phase: "error"; error: unknown } | { phase: "ready"; value: T }; type ActionPhase = { phase: "idle" } | { phase: "busy" } | { phase: "done"; text: string } | { phase: "failed"; text: string }; function actionState(a: ActionPhase): { disabled: boolean; status: { role: "status" | "alert"; text: string } | null }
HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/; VALUE = /^[\x21-\x7e]+$/; MAX_VALUE = 4096; RESERVED_HEADERS = authorization, x-ursitoare-call, host, cookie, proxy-authorization, connection, content-length, transfer-encoding, upgrade, te, trailer
// src/pdp/actions.ts:93, :107, :114 (capability-flagged: GET /api/v1/me lists them)
edit_profile, manage_credentials, read_registry
// e2e/conftest.py:204, :235, :248; e2e/test_m7_tool_registration.py:19-26 (ME), :84-100 (answer)
assert_accessible(page); watch_csp(page) -> list[str]; assert_layout(page, max_banner_px=72); ME holds capabilities and csrfToken; answer(page, path, *replies, method="GET") -> hits
```

Frozen tests read for this unit: `app/nav-group-map.test.ts:7-45` (`EXPECTED`, `navIds()`, two tests named `C-e722bbf4 ...`), `app/nav-groups.test.ts` (rows G1 to G9 over explicit lists), `e2e/test_m6b_shell.py:10-17` (carol's seven mocked capabilities, none `edit_profile`), `e2e/test_l4_c_b744f8ee.py:9-64` (real sign-in as carol, follows every `/admin` href).
