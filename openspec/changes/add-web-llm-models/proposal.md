## Why

After `add-web-llm-admin` an admin can register a provider, store its key and reach Profiles, but cannot yet create the model alias a profile needs or change a provider's region. This unit (U70d, split from U70 by D80) adds the Model aliases section (add an alias, add a version, move the head) and the provider's region change with its confirmation, so the UI-only path provider, key, alias, profile, grant has no API-only step. Residency is the provider's (D57): the alias forms have no region; an alias shows its provider's region read-only.

Observable result: carol adds `haiku-fast` (provider `claude`, region `us`) and its row reads region `us`; she adds version 6, moves the head to 6 and reads `rf-1-core: widens_residency, needs confirmation`; she changes `claude`'s region to `eu` after a dialog, reads the two affected flows, and the alias row then reads `eu`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the model aliases and the provider region change on the Models page. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-llm`: ADDED requirements only (8, no requirement of U70 restated); no `web-shell` change and **no new navigation id** (`admin-models` is U70's only key). New: `web/src/llm/models.ts`, `AliasesSection.tsx`, the tests of `tasks.md` and `e2e/test_m9_llm_aliases.py` (mocked answers). Named edits of U70's files: `pages.ts`, `providers.ts`, `messages.ts`, `ModelsPage.tsx`, `ProviderPanel.tsx` (`design.md` decision 1).
- No `src/` change, **no migration, no OpenAPI path and no ledger literal**, no API error code, Cedar action, dependency, CSS or `docs/` edit.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`). Not scaffolded: the entry `aliases` of `LLM_TABLES`, the 26 keys of `LLM_NAMES`, the three branches of `llmErrorMessage`, `AliasesSection.tsx`, the edits of `ModelsPage.tsx` and `ProviderPanel.tsx`, and every test.
- **Depends on (in plan):** `add-web-llm-admin` (U70: the page, `common.ts`, `ProviderPanel`, the names), `add-profile-editing` (U67b: the model routes), `add-profile-routes` (U67f: `from: null`, D78), `add-llm-base-path` (U64b: the region route and its answer, `add-llm-base-path/specs/llm-provider-region/spec.md`, D78), `add-llm-providers` (U63). Merged: the web units named in `delivered-shapes.md`.
- **Frozen tests changed:** none (`design.md` § Frozen tests).
- **Deviations from the card:** the alias and region parts of card U70, moved here by D80; `LLM_TABLES` is typed by U70 as a record by string, so the entry `aliases` is added without a type edit; the dialog description drops the card's prefix "Region change note: "; success texts are one `status` per section, not a toast.
- Shapes of the merged names used: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

```ts
// web/src/llm/pages.ts
export function aliasFromSearch(search: string): string | null;
// web/src/llm/providers.ts
export interface RegionResultView { providerId: string; from: string; to: string; authorityChange: boolean; affectedFlows: { flowId: string; flags: string[]; diffHash: string }[] }
export function regionBody(region: string): { ok: true; body: { region: string } } | { ok: false; message: string };
export function parseRegionResult(raw: unknown): RegionResultView | null;
export function regionResultText(r: RegionResultView): { summary: string; lines: string[] };
export function changeProviderRegion(api: Api<"put">, providerId: string, body: unknown, key: string): Promise<RegionResultView>;
// web/src/llm/models.ts
export interface ModelAliasView { alias: string; currentVersion: number; providerId: string; region: string; model: string; snapshot: string; price: { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string }; retireOn: string | null; versions: number; updatedBy: string; updatedAt: string }
export interface ModelDraft { alias: string | null; providerId: string; model: string; snapshot: string; inputPrice: string; outputPrice: string; currency: string; retireOn: string }
export interface MoveResultView { name: string; alias: string; kind: "model_alias" | "profile"; from: number | null; to: number; authorityChange: boolean; guardsConsequential: boolean; affectedFlows: { flowId: string; flags: string[]; needsConfirmation: boolean; diffHash: string; firstBinding?: true }[] }
export function parseModelAlias(raw: unknown): ModelAliasView | null;
export function modelBody(d: ModelDraft): { ok: true; body: unknown } | { ok: false; field: string; message: string };
export function moveBody(version: number): { ok: true; body: { version: number } } | { ok: false; message: string };
export function parseMoveResult(raw: unknown): MoveResultView | null;
export function moveText(r: MoveResultView): string;
export function moveLines(r: MoveResultView): string[];
export function aliasRows(list: readonly ModelAliasView[]): { alias: string; head: string; provider: string; region: string; model: string; snapshot: string; price: string; retires: string }[];
export function versionDraft(view: ModelAliasView): ModelDraft;
export function loadModels(api: Api<"get">, signal?: AbortSignal): Promise<readonly ModelAliasView[]>;
export function createModel(api: Api<"post">, body: unknown, key: string): Promise<ModelAliasView>;
export function addModelVersion(api: Api<"post">, alias: string, body: unknown, key: string): Promise<number>;
export function moveModel(api: Api<"put">, alias: string, body: unknown, key: string): Promise<MoveResultView>;
```

**Interfaces taken:** from `add-web-llm-admin`: `ProviderView`, `LLM_NAMES`, `LLM_TABLES`, `llmErrorMessage`, `common.ts`'s `loadAll`, `isRecord`, `member`, `str`, `int`, `invalid`, `checkKey`, `ModelsPage` and `ProviderPanel`; from the kit and merged web code: `delivered-shapes.md`.

## Out of scope

The Profiles page, confirmations and alias grants (U70a); disabling a provider, deleting a version, changing a base path; the timeline and the journey (U70b); any `src/` or API change.
