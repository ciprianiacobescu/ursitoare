## Context

M9 adds LLM nodes. A provider holds the origin, an optional base path, the region and the key's brokered path; U63 gives the routes and this unit the admin page that drives them (card U70, E12, D45, D57, D73, D80; card-review M7: a UI-only admin must create everything). The page is split: this unit holds providers, keys and the navigation; `add-web-llm-models` (U70d) adds the model aliases and the region change to the same page. Residency is the provider's: only the provider form carries a region.

## Decisions

1. **Files.** `web/src/llm/pages.ts` (page entry, table, access, search), `providers.ts`, `messages.ts`, `common.ts` (strict-read helpers and the page loop, given in the Interfaces so U70d can take them), `ModelsPage.tsx` (h1, the Providers section, the link), `ProvidersSection.tsx` (table and register form), `ProviderPanel.tsx` (the key form), `web/src/features/68-admin-models.tsx` (as `67-admin-tool-register.tsx`, with `registerLlmMessages()`). Logic is in `.ts`; the `.tsx` is thin. No CSS, no `tools/` edit; `RESERVED_HEADERS` of `tools/credentials.ts` is not exported, so `providers.ts` holds a copy (11 names). **Seams for U70d:** `ModelsPage` owns the provider list state and a `reloadKey`, passes `providers`, `reloadKey` and `onChanged` (bumps `reloadKey`) to its children, and renders its sections in the order Providers, (a later section), "Open profiles"; `ProviderPanel` takes `{ provider, onChanged }` and holds the panel's one `status`; `LLM_NAMES`, `LLM_TABLES` and `llmErrorMessage` are extended by name by later units, so no test of this unit deep-equals `LLM_NAMES`, `LLM_TABLES` or `LLM_PAGES`.
2. **Routes taken** (cited from the in-plan folder of U63; shapes are the sibling's): `GET /api/v1/llm-providers` (`read_registry`, a page `{ items, next_cursor }`), `POST /api/v1/llm-providers` (`manage_credentials`, 201, body `{ id, kind, origin, local?, region, noKeyNeeded? }`, answer the view with `credential`), `POST .../{id}/credential` (201, `{ authScheme, headerName?, value }`, answer holds `keyVersion`), `POST .../{id}/credential/rotate` (200, `{ value, authScheme?, headerName? }`). A refusal is 422 `OPERATION_REFUSED` `{ reason }`, 409 `ALREADY_EXISTS`, 404 `NOT_FOUND`, 400 `VALIDATION_FAILED` `details.fields` of `body/<field>`, 503 `EGRESS_UNAVAILABLE` `{ reason: "vault_not_configured" | "unavailable" }`. **U64b, read from `add-llm-base-path/specs/{llm-providers,llm-provider-region}/spec.md` (not run):** the body member `basePath` (1 to 128 characters; the store refuses a value that does not match `^(/[A-Za-z0-9._~-]+)+$` or holds a `.` or `..` segment, D73, D86, with 400 `VALIDATION_FAILED` `body/basePath` and the message `bad_value`, so the client refuses the same values first); the view carries `basePath` only when the provider has one, so an absent member reads `null`; the region route and its answer are U70d's. The STACK-ONLY proof is the delegate's U70b run.
3. **One page, one selection.** `/admin/models` reads `GET /llm-providers` once per `reloadKey` (a success bumps it). `?provider=<id>` opens the panel "Provider <id>" (the id rule of `pages.ts`); the row's first cell is a router `Link` to its own query, so control names are unique per page and forms are located by their `aria-label`. A success of the register form says `registered` ("Provider registered. Open it to store its key."), because the key form is on the panel that the id link opens. An id not in the list shows `LLM_NAMES.providerMissing` as plain text. Access comes from `useSession()` and `modelsAccess`: the register form and the key form need `manage_credentials`; the table needs `read_registry` (D45: an author has `edit_profile`, so sees providers read-only). While the session loads no form is shown.
4. **Key entry is write-only.** The key input is uncontrolled (`useRef`, `type="password"`, `autoComplete="off"`, no `value=`). The submit handler reads it into a local, sets `ref.value = ""` before any await, builds the body with `keyBody` (`store`) or `rotateBody` (`rotate`) and sends it once with a fresh `crypto.randomUUID()` key. The body is in no state, URL, `localStorage`, log or text; a key error is the `llmErrorMessage` text only (never the server's message), so a field message that echoes input cannot reach the page. A provider with `noKeyNeeded` shows `No key needed.` and no key form (S3); one without a credential shows `No key stored.` and "Store key"; one with a credential shows `A key is stored (version N).` with `keyDetail` and "Rotate key". The page never shows the stored value or any part of it.
5. **Messages.** `registerLlmMessages()` only calls `registerAdminMessages()`: `registerMessages` throws for a code with two texts and `ADMIN_MESSAGES` owns `ALREADY_EXISTS` and `OPERATION_REFUSED`, so every LLM text lives in `llmErrorMessage` (test-plan-calls.md § Error rows) over `errorPanelModel`. The register form uses `mapEnvelopeErrors(error, fields)` for its fields (its input is not secret) and `llmErrorMessage` for the rest; the key form uses `llmErrorMessage` only.
6. **One status and one alert per scope.** The Providers section and the provider panel each hold one `p role="status"` (an `ActionPhase` of `web/src/tools/pages.ts`); each `Form` holds its own `role="alert"`. The list reloads after a success; a failed reload is the kit's error panel of the section.
7. **The UI-only path.** On an empty tenant the page alone registers a provider (with region, and base path when needed) and stores its key, and shows "Open profiles" (`/admin/models/profiles`, U70a's page, `navLabel: null` as `flow-editor` is). The alias step is U70d's and the grant step U70a's (card-review M7); nothing in this unit is API-only.

## Roles and names

`h1` "Models" (`PageHeader`). `Section` "Providers": table "Provider list" (caption `Provider list`, passed `captionDisplay="hidden"` explicitly because `captionDisplayFor` would show a caption that differs from the section title; columns of `LLM_TABLES.providers`, the first cell a `Link` named by the id; a table with rows sits in a `role="region"` named by its caption, so the caption must not equal the section title "Providers"), `p role="status"`, and with `manageProviders` the form "Register provider" (fields `Provider id`, `Kind` (`select`, first option `Choose a kind`), `Origin`, `Base path` (hint `basePathHint`), `Region`, checkbox `Local origin (http or a private address)`, and for kind `ollama` the checkbox `No key needed (local Ollama)`; submit "Register provider"). `Section` "Provider <id>" (selected only): the facts text (`keyText`, `keyDetail`, region, origin with base path), then with `manageProviders` the form "Provider key" (`API key`, `Header name` with the hint `headerNameHint`; submit "Store key" or "Rotate key"; none for `noKeyNeeded`) and the one status. After the sections a `Link` "Open profiles". `LLM_NAMES` fixes every string; none is a navigation label but the h1; none holds "Ursitoare" (strict mode); a composed text is never split across elements.

## Frozen tests

- `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups`: `EXPECTED` gains `"admin-models": "admin"`, `navIds()` spreads `LLM_PAGES`, the assertion lists eleven keys. The title is kept (L4 names the frozen test by it; its text is stale, the assertion says eleven). The second test of the file (`...the group labels are fixed`) is untouched.
- Grep of the tree for `admin-policies`: `nav-groups.test.ts` (`ADMIN_IDS`, rows G1 to G9 over explicit item lists), `home-steps.test.ts` (`TOOL_PAGES`), `visual-pages.test.ts` (the four old tables, `VISUAL_PAGES` of `e2e/test_m6b_ui.py`) and `e2e/test_m6b_shell.py` (mocked `/me`, carol's seven capabilities have no `edit_profile`) hold unchanged. I ran the whole `web/src` suite in a scratch copy with the stubbed page, feature file and key: the only failure was the test above.
- Journeys that sign in for real, unchanged and not edited: `e2e/test_l4_c_b744f8ee.py::test_carol_pages_are_laid_out_and_accessible` follows every `/admin` href, so once carol holds `edit_profile` (U67b's fragment) it also opens `/admin/models` and needs `h1` "Models", `assert_layout` and `assert_accessible` on whatever the stack answers; `e2e/test_m6b_ui.py::test_carol_reads_every_admin_page_and_the_narrow_menu` visits an explicit list (10 shots) and holds. Open work: `add-web-shell-followup-1` and its fix touch `web/src/app` and neither restates the navigation requirement; resolve their Q-001 and archive them before M9 (review m20).
- The browser helper `start` of `e2e/test_m9_llm_models.py` answers `GET /api/v1/models` with an empty page, so U70d's later read of the aliases never reaches the stack and these tests stay byte-equal after it.

## UNVERIFIED

U64b's shapes are read from its spec and not run (decision 2); the origin reason names the engine sends (`not_url`, `scheme`, `credentials`, `path`, `loopback`, `link_local`, `metadata`, `private`, `service_name`, `ipv6`, from `src/tools/types.ts` through U63's `LLM_ORIGIN_REFUSED`); that a real tenant admin holds `edit_profile` (U67b); the layout of the table at 390 px (the browser plans assert it). Stack-only: none in this unit; the delegate's U70b journey proves the route shapes end to end.

## Failure cases

A list that fails or holds an unreadable item is the kit's error panel in its section; a failed submit shows its alert and keeps the draft (never the key); a double submit is ignored while busy (`Form` `busy`); an answer that does not parse is `INVALID_RESPONSE` and says so, with the list not reloaded; a 403 shows the decision id; a 503 from the vault shows its fixed text and clears the key input; an unknown `?provider=` shows its text and no panel.

## Verification

Scratch copy of main@65a542e3 (Node 24.22.2). **Ran:** a prototype of `pages.ts`, `providers.ts`, `common.ts` and `messages.ts` with every row of both test plans except the browser steps (all values are its output; the names table was compared with `LLM_NAMES` by script); the whole `web/src` suite with a stubbed entry (decision `Frozen tests`). **Derived, not run:** the markup, the locators and the browser steps; the C-ids (computed with `l4.specs.criteria.criterion_id`). No stack, container, provider or Keycloak was reached.

## Interfaces

Given, equal to `proposal.md`. Merged shapes: `delivered-shapes.md`.

```ts
// web/src/llm/pages.ts
export const LLM_PAGES: readonly { id: string; file: string; path: string; navLabel: string | null; capability: string }[];
export const LLM_TITLES: { models: string; profiles: string };
export const LLM_TABLES: Readonly<Record<string, DataTableSpec>>;
export interface ModelsAccess { readProviders: boolean; manageProviders: boolean; editModels: boolean }
export function modelsAccess(capabilities: ReadonlySet<string>): ModelsAccess;
export function providerIdFromSearch(search: string): string | null;
// web/src/llm/providers.ts
export type ProviderKind = "anthropic" | "openai_responses" | "openai_chat" | "ollama";
export const PROVIDER_KINDS: readonly ProviderKind[];
export interface ProviderView { id: string; kind: ProviderKind; origin: string; basePath: string | null; local: boolean; region: string; state: "active" | "disabled"; noKeyNeeded: boolean; credential: { id: string; authScheme: "API_KEY_HEADER" | "BEARER_TOKEN"; headerName: string | null; keyVersion: number } | null }
export interface ProviderDraft { id: string; kind: ProviderKind | ""; origin: string; basePath: string; region: string; local: boolean; noKeyNeeded: boolean }
export interface KeyDraft { value: string; headerName: string }
export function parseProvider(raw: unknown): ProviderView | null;
export function providerBody(d: ProviderDraft): { ok: true; body: unknown } | { ok: false; field: string; message: string };
export function keyBody(kind: ProviderKind, d: KeyDraft): { ok: true; body: unknown } | { ok: false; field: "headerName" | "value"; message: string };
export function rotateBody(d: KeyDraft): { ok: true; body: { value: string } } | { ok: false; field: "value"; message: string };
export function keyAction(p: ProviderView): "store" | "rotate" | "none";
export function keyText(p: ProviderView): string;
export function keyDetail(p: ProviderView): string | null;
export function providerRows(list: readonly ProviderView[]): { id: string; kind: string; origin: string; region: string; state: string; key: string }[];
export function loadProviders(api: Api<"get">, signal?: AbortSignal): Promise<readonly ProviderView[]>;
export function registerProvider(api: Api<"post">, body: unknown, key: string): Promise<ProviderView>;
export function storeProviderKey(api: Api<"post">, providerId: string, body: unknown, key: string): Promise<number>;
export function rotateProviderKey(api: Api<"post">, providerId: string, body: unknown, key: string): Promise<number>;
// web/src/llm/common.ts
export function isRecord(v: unknown): v is Record<string, unknown>;
export function member(s: Record<string, unknown>, k: string): unknown;
export function str(v: unknown, min: number, max: number): string | null;
export function int(v: unknown, min: number, max?: number): number | null;
export function invalid(what: string): ApiRequestError;
export function loadAll<T>(api: Api<"get">, path: string, parse: (raw: unknown) => T | null, what: string, signal?: AbortSignal): Promise<readonly T[]>;
export function checkKey(key: string): void;
// web/src/llm/messages.ts
export const LLM_NAMES: Readonly<Record<string, string>>;
export function registerLlmMessages(): void;
export function llmErrorMessage(error: unknown): string;
```
