## Context

This unit is the admin page that drives the routes of `add-context-sources`: `web/` plus one mocked browser file, no `src/` change, migration or route. The page sits in the Admin group in its own table `CONTEXT_PAGES` (the pattern of `LLM_PAGES`), so the four tables read by `web/src/visual-pages.test.ts::C-8ac052fa` and its 13 required paths do not move. Its browser file checks layout and accessibility numerically and writes no screenshot.

## Decisions

1. **Files.** `pages.ts`, `sources.ts` (views, parsing, reads, posts, form checks, row texts) and `messages.ts` in `web/src/context/`; `ContextSourcesPage.tsx` (h1, the sections, the selection), `SourcesSection.tsx` (list and register form), `SourcePanel.tsx` (facts, text, versions, new-version form, retirement); `web/src/features/72-admin-context-sources.tsx` (`registerContextMessages()` and the `FeatureSpec`). Logic is in `.ts`, the `.tsx` is thin. The feature file sorts after `69-admin-profiles.tsx`, the last M9 admin file, so its entry is the last of the Admin group; `NAV_GROUP_OF` gains `"admin-context-sources": "admin"` (twelve keys).
2. **Routes taken** (the five routes and views of `add-context-sources`, whose design § 5 and spec the judge also sees; paths relative to `/api/v1`, every POST with `Idempotency-Key`): `GET /context-sources` (`read_context`), `POST /context-sources` and `GET /context-sources/{id}` (`register_context_source`), `POST /context-sources/{id}/versions` and `POST /context-sources/{id}/retire`.
   `ContextSourceView`, `ContextVersionView` and `ContextSourceDetail` have the members of `ContextSourceRow`, `ContextVersionRow` and `ContextDetailRow` below (the list view carries no text, digest or token estimate; `tier` is always `approved`; the detail's `digest` and `tokens` are the current version's). A retirement is a new version with `retired` true and the head's text; 100 versions take a new text and a 101st is the retirement. `checkRegisterForm` mirrors the engine's input rules (the requirement "A form becomes the registration body ..."); a retired uri stays reserved.
3. **One page, one selection.** `ContextSourcesPage` reads `sourceIdFromSearch(location.search)` and holds a number `reloadKey`. `SourcesSection` is `Section` "Sources": the table "Source list" (`captionDisplay="hidden"`), one `p role="status"` and the form "Register a source". `loadContextSources` runs once per `reloadKey` and feeds a `createCursorList` rebuilt for each key; a row's first cell is a router `Link` named by the uri to `?source=<id>`. `SourcePanel` mounts only for a valid `?source=`, reads `loadContextDetail` per `[id, reloadKey]` and shows the kit's loading state, its error panel for a failed read, or for a 404 the plain text `sourceMissing`; a reload of the same id keeps the detail and the status on screen until the new answer arrives.
4. **The panel.** `Section` `panelHeading(uri)` holds the facts `dl` (`sourceFacts`; classes `runs-details`, `runs-detail-row`), `Section` "Current text" (`headingLevel={3}`, class `runs-flat`) around `<pre className="runs-payload">` with `currentText(detail)` as its only child, the table "Version list" (hidden caption, `versionRows`, one in-memory page) and, for an active source, the form "New version" and the button "Retire source"; a retired source shows `retiredNote` and no form or button. The panel holds one status or alert at a time: a success is its one `p role="status"`, a failed retirement its one `p role="alert"`; a failed new version is the `$form` alert of its own form. Starting an action clears the status and alerts of its scope.
5. **Forms.** Both forms use the kit `Form` and `Field` (`fields` `uri`, `title`, `ownerTeam`, `dataClass`, `text`; and `text`); both hold a `Text` field, so tests scope every locator by form and each label is unique within its form; `CONTEXT_NAMES` fixes every string. `Owner team` is a text input with a `datalist` from `ownerTeamSuggestions(useMyTeams() ?? [])`, prefilled when the person has one team; `Data class` is a `select` with `Private` first; `Text` is a `textarea`. A submit is ignored while busy and runs `checkRegisterForm` (or `checkVersionText` against `currentText`); a refusal sets the field errors and sends nothing, an accepted form sends one call with `crypto.randomUUID()` as its key. A failure shows `contextErrorMessage` as the `$form` error and keeps the draft; a success shows its status, calls `onChanged` (bumps `reloadKey`) and empties the register form (the owner team returns to its prefill). The new-version `Text` is prefilled with the current text, again after each reload; its success text is `versionAdded` with the answer's `currentVersion`.
6. **Retirement.** "Retire source" is a `button type="button"` with `aria-disabled` while busy; it opens the kit `ConfirmDialog` with `retireDialogText(uri)` and `destructive` (focus starts on Cancel). The kit refuses a title over 120 characters and a description over 300, and a uri has up to 211, so the title is the fixed `Retire source?` and the description clips the uri to 80. The action sends one `retireContextSource` with a fresh key, shows `retiredDone` and reloads the list and the panel.
7. **Messages.** `registerContextMessages()` only calls `registerAdminMessages()` (the admin messages own `ALREADY_EXISTS` and `OPERATION_REFUSED`), so the texts live in `contextErrorMessage` over `errorPanelModel`: fixed texts per code and reason (`test-plan-calls.md` § Error rows), the kit text otherwise, ` Decision id: <id>` after a 403 text, never the server's message. A 400 shows the kit text. An answer that does not parse is `INVALID_RESPONSE` and nothing is read again.
8. **Layout.** No CSS and no `style=`: `PAGE_WIDTHS.list`, kit classes, the classes of decision 4 and the Tailwind utility `break-words` on the panel `Section` (`overflow-wrap`, inherited by its heading; no palette scanner matches it). The heading clips the uri to 80 characters and the facts hold the full uri in a wrapping `dd`; the table region scrolls inside itself (`.ui-table-wrap`).
9. **Gate.** The feature's capability is `register_context_source`: without it there is no entry, the path shows the kit's not-allowed alert and no list is read. `document.title` is `CONTEXT_TITLES.page` while the page is mounted.

## Frozen tests

- `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups` (title kept from main; after the merged M9 unit its `EXPECTED` and `navIds()` hold `admin-models` and `LLM_PAGES` and it asserts eleven keys): `EXPECTED` gains `"admin-context-sources": "admin"`, `navIds()` spreads `CONTEXT_PAGES`, the assertion lists twelve keys. <!-- main: web/src/app/nav-group-map.test.ts:37 -->
- `web/src/app/nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group` (created by the merged M9 unit; title kept): it gathers the ids of the six tables, asserts twelve keys, and the `admin` group of carol's twelve items lists nine ids ending `admin-models`, `admin-context-sources`. <!-- main: web/src/app/nav-models.test.ts:45 -->
- `web/src/runs/llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined` (created by the merged M9 unit; title kept; changed in task 6.1's red step): it pins `web/src/features` at exactly 17 `.tsx` files and `index.ts`; it lists 18, adding `72-admin-context-sources.tsx`, which does not exist at red, so it fails by assertion; its other checks are unchanged. <!-- main: web/src/runs/llm-run-page.test.ts:47 -->
- New, for the MODIFIED requirement: `web/src/app/nav-context.test.ts::C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group`.
- Held unchanged (grep for `admin-policies` and `NAV_GROUP_OF`): `nav-groups.test.ts` (`C-4ef0679b`), `home-steps.test.ts`, `tools/pages.test.ts`, `runs/ui-foundation-sources.test.ts`, `visual-pages.test.ts::C-8ac052fa`, `e2e/test_m6b_shell.py`, `e2e/test_m6b_ui.py::test_carol_reads_every_admin_page_and_the_narrow_menu` and `e2e/test_l4_c_b744f8ee.py::test_carol_pages_are_laid_out_and_accessible`, which follows every `/admin` link as carol on the real stack and so also opens this page (subset heading check), and `e2e/test_m2_admin.py` (visible links, a subset).

## Interfaces

Given, equal to `proposal.md`. Merged shapes: `delivered-shapes.md`.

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

## UNVERIFIED

The routes are read from `add-context-sources`, not run; what the merged `nav-models.test.ts` asserts once carol holds a twelfth item; the exact text of the kit's not-allowed alert and of a `Field` error (the browser file matches substrings); that a `section` with `display: contents` keeps its region role; that an 80-character uri without a separator stays inside the 32rem dialog.

## Verification

Scratch copy of main@8edda6e4 (Node 24.22.2). **Ran:** a prototype of `pages.ts`, `sources.ts` and `messages.ts` for the rows Q, P, F, C, X, E, V and N1. **Derived, not run:** the rest (N3, N4, the markup, the browser steps, the C-ids).
