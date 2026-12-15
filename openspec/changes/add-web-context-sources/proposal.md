## Why

The engine stores approved facts (`add-context-sources`) and no page drives its routes. This unit adds the Context sources page to the Admin group: a tenant admin registers a named fact, opens a source to read its text, digest and token estimate, adds a version and retires it after a confirmation. The list carries names only.

Observable result: carol (tenant admin) opens "Context sources", registers `resource://policies/ap-limits` (team `finance`, class `Private`, text `AP-LIMIT-7500: ...`), sees its row with no token count, opens it and reads `Tokens` `15` and the digest, adds version 2 and retires the source after confirming; bob (approver) has no entry and the path shows the not-allowed alert.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: the LLM author drafts a flow from a description, and approved-fact context reaches LLM nodes. This unit's part: the admin page of context sources and its navigation entry. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate.

## What Changes

- `web-context`: ADDED (new capability, 11 requirements). `web-shell`: MODIFIED, one requirement (`Navigation entries are grouped by a fixed map`, restated whole), one new key `admin-context-sources`, so the map has twelve keys.
- New: `web/src/context/` (three `.ts`, three `.tsx`), `web/src/features/72-admin-context-sources.tsx`, the tests of `tasks.md` and `e2e/test_m10_context.py` (mocked answers). Edited: `web/src/app/nav-groups.ts` (one key) and three frozen tests.
- No `src/` change, migration, OpenAPI path, API error code, Cedar action, dependency, CSS or `docs/` edit: of the batch's ledger literals only the two web counts move: the nav keys 11 to 12 and the feature files 17 to 18.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `CONTEXT_PAGES` is `[]`, the two tables have no columns, `CONTEXT_NAMES` is `{}`, `CONTEXT_TITLES.page` and `SOURCE_ID_PATTERN` hold their values). Not scaffolded: the three `.tsx` files, the feature file, the `admin-context-sources` key of `NAV_GROUP_OF`, the constants' values, the frozen-test edits (red step) and every test.
- **Depends on:** in plan: `add-context-sources` (U71: the five routes and their views). Merged and archived: `add-web-llm-admin` (U70: `LLM_PAGES`, `nav-models.test.ts`, the page pattern), `add-web-llm-runs` (U70b: the last M9 web unit; its feature-file pin is a frozen test below), `add-web-shell`, `add-web-ui-kit`, `add-web-data-kit`, `add-web-admin`, `add-web-tools`, `add-people-lookup` and `add-web-flow-editor`.
- **Frozen tests changed (three, `design.md` § Frozen tests):** `nav-group-map.test.ts` and `nav-models.test.ts` in `web/src/app/`, both `C-e722bbf4` (twelve ids each; titles kept), and `web/src/runs/llm-run-page.test.ts::C-6fd6c518` (it pins `web/src/features` at 17 `.tsx` files; task 6.1 makes it 18). The new test of the MODIFIED requirement is `nav-context.test.ts::C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group`.
- **The MODIFIED requirement** keeps its two scenario names; the first changes, the second is the base text byte for byte.

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

```ts
// web/src/context/pages.ts
export const CONTEXT_PAGES: readonly { id: string; file: string; path: string; navLabel: string | null; capability: string }[];
export const CONTEXT_TITLES: { page: string };
export const CONTEXT_TABLES: Readonly<{ sources: DataTableSpec; versions: DataTableSpec }>;
export const SOURCE_ID_PATTERN: RegExp;
export function sourceIdFromSearch(search: string): string | null;
// web/src/context/sources.ts
export type DataClass = "public" | "private";
export interface ContextSourceRow { id: string; uri: string; title: string; ownerTeam: string; dataClass: DataClass; tier: "approved"; state: "active" | "retired"; currentVersion: number; createdBy: string; createdAt: string; updatedAt: string }
export interface ContextVersionRow { version: number; digest: string; tokens: number; retired: boolean; createdBy: string; createdAt: string; text: string }
export interface ContextDetailRow extends ContextSourceRow { digest: string; tokens: number; versions: ContextVersionRow[] }
export interface RegisterForm { uri: string; title: string; ownerTeam: string; dataClass: DataClass; text: string }
export interface SourceTableRow { id: string; source: string; title: string; team: string; dataClass: string; version: string; state: string }
export interface VersionTableRow { version: string; saved: string; savedBy: string; tokens: string; state: string }
export function parseContextSource(raw: unknown): ContextSourceRow | null;
export function parseContextDetail(raw: unknown): ContextDetailRow | null;
export function loadContextSources(api: Api<"get">): Promise<readonly ContextSourceRow[]>;
export function loadContextDetail(api: Api<"get">, id: string): Promise<ContextDetailRow>;
export function registerContextSource(api: Api<"post">, body: unknown, key: string): Promise<ContextDetailRow>;
export function addContextVersion(api: Api<"post">, id: string, text: string, key: string): Promise<ContextDetailRow>;
export function retireContextSource(api: Api<"post">, id: string, key: string): Promise<ContextDetailRow>;
export function checkRegisterForm(form: RegisterForm): { ok: true; body: { uri: string; title: string; ownerTeam: string; dataClass: DataClass; text: string } } | { ok: false; fields: Record<string, string> };
export function checkVersionText(text: string, current: string): { ok: true } | { ok: false; message: string };
export function sourceRows(list: readonly ContextSourceRow[]): SourceTableRow[];
export function versionRows(detail: ContextDetailRow): VersionTableRow[];
export function sourceFacts(detail: ContextDetailRow): { term: string; value: string }[];
export function currentText(detail: ContextDetailRow): string;
export function panelHeading(uri: string): string;
export function retireDialogText(uri: string): { title: string; description: string; action: string };
// web/src/context/messages.ts
export const CONTEXT_NAMES: Readonly<Record<string, string>>;
export function registerContextMessages(): void;
export function contextErrorMessage(error: unknown): string;
```

**Interfaces taken:** From `add-context-sources`: `ContextSourceView`, `ContextVersionView` and `ContextSourceDetail`, the JSON shapes the page reads strictly (restated in `design.md` decision 2). From `add-web-llm-admin`: `LLM_PAGES`, read by the navigation tests.

## Out of scope

Any engine or API change; the "Describe a flow" panel and the journey (`add-web-authoring-assist`); a context picker in the editor; showing a text to a reader without `register_context_source`; deleting or editing a source in place; screenshots of this page.
