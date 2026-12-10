## Why

An admin who has no provider cannot yet reach an LLM from the web: the engine has the provider and key routes (U63) and no page that drives them. This unit adds the Models page, where a UI-only admin registers a provider with its region and optional base path, stores its key without ever seeing it again and follows "Open profiles". Model aliases and the provider's region change are `add-web-llm-models` (U70d, D80); the Profiles page and alias grants are U70a's. Residency is the provider's (D57): only the provider form carries a region.

Observable result: carol (tenant admin) opens Models in the Admin group, registers `claude` (`anthropic`, `https://api.anthropic.com`, region `us`), opens it, stores a key (the input is empty at once and the page says "A key is stored (version 1).") and sees "Open profiles". A router provider is registered with the base path `/api/v1`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the Models page with providers and write-only keys, and its navigation entry. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-llm`: ADDED (new capability, 9 requirements). `web-shell`: MODIFIED, one requirement (`Navigation entries are grouped by a fixed map`, restated whole), one new navigation key `admin-models` (E12), so the map has eleven keys. U70d needs no navigation id.
- New: `web/src/llm/{pages,providers,messages,common}.ts`, `ModelsPage.tsx`, `ProvidersSection.tsx`, `ProviderPanel.tsx`, `web/src/features/68-admin-models.tsx`, the tests of `tasks.md` and `e2e/test_m9_llm_models.py` (mocked answers). Edited: `web/src/app/nav-groups.ts` (one key) and one frozen test (below).
- No `src/` change, **no migration, no OpenAPI path and no ledger literal** (`src/main.conventions.test.ts`, `src/api/people-openapi.test.ts` and the five migration-count lines are untouched), no API error code, Cedar action, dependency, CSS or `docs/` edit.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `LLM_PAGES`, `LLM_TABLES` and `LLM_NAMES` are empty, `LLM_TITLES` holds its two strings). Not scaffolded: the five `.tsx` files, the feature file, the `admin-models` key of `NAV_GROUP_OF`, the values of the constants, the edits of frozen tests (red step) and every test.
- **Depends on (in plan):** `add-llm-providers` (U63: the provider and key routes), `add-profile-editing` (U67b: its fragment grants `edit_profile`, the page's capability), `add-llm-base-path` (U64b: `basePath`, D73 and D86; `add-llm-base-path/specs/llm-providers/spec.md`, `design.md` decision 2). Merged: `add-web-shell`, `add-web-ui-kit`, `add-web-data-kit`, `add-web-sign-in`, `add-web-tools` and their followers (U37, U52).
- **Frozen tests changed (`design.md` § Frozen tests):** `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups` (`EXPECTED` and `navIds()` gain `admin-models` and `LLM_PAGES`; the title stays, its assertion says eleven). The new test of the MODIFIED requirement is `web/src/app/nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group`.
- **Deviations from the card:** `basePath` in `ProviderView`, `ProviderDraft` and the form (D73); the model aliases and the region change are U70d's (D80); `LLM_TABLES` is a record by string so that U70d adds `aliases` without a type edit; success texts are one `status` of the section, not a toast; `keyBody` takes a typed header name for any kind; the internal helpers of `common.ts` are given so that U70d can take them; additions are `rotateBody`, `keyAction`, `keyText`, `keyDetail`, `providerRows`, `modelsAccess` and the calls.
- Shapes of the merged names used: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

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

Props of the seams U70d takes (`ModelsPage.tsx` and `ProviderPanel.tsx` are not scaffolded, so no header above names them): `ModelsPage` gives each later section `{ providers: readonly ProviderView[]; reloadKey: number; onChanged: () => void }`; `ProviderPanel` takes `{ provider: ProviderView; onChanged: () => void }`.

**Interfaces taken:** `DataTableSpec` (`web/src/kit/data/data-table.ts`), `Api` (`web/src/admin/shared.ts`), the kit `Section`, `DataTable`, `Form`, `Field`, `PageHeader`; `registerAdminMessages`, `errorPanelModel`, `mapEnvelopeErrors`; `useSession` and `browserSession`; the routes and answers of U63 and U64b (`design.md` § Routes).

## Out of scope

Model aliases and the provider region change (U70d); the Profiles page, confirmations and alias grants (U70a); the run timeline and the journey (U70b); disabling a provider; changing a base path (a new provider is needed, D73); showing any part of a stored key; any `src/` or API change.
