## Context

`add-web-llm-admin` (U70) gives the Models page its providers, base path and write-only keys. This unit (U70d, split by D80) adds what the UI-only path still lacks and what D57 keeps with the provider: the model aliases (add, add a version, move the head) and the provider's region change. Residency stays the provider's: only the provider form (U70) and the "Change region" action carry a region; the alias forms have none and an alias row shows its provider's region read-only (D57, D62, D78). Alias grants and profiles are U70a's.

## Decisions

1. **Files.** New: `web/src/llm/models.ts`, `AliasesSection.tsx`. Named edits of U70's files, each additive and none changing an existing assertion: `pages.ts` (the function `aliasFromSearch`, the entry `aliases` of `LLM_TABLES`), `providers.ts` (the region names), `messages.ts` (26 keys of `LLM_NAMES` and three branches of `llmErrorMessage`: model-alias `ALREADY_EXISTS`, model-alias `NOT_FOUND`, `OPERATION_REFUSED` `provider_disabled`), `ModelsPage.tsx` (one `<AliasesSection providers={...} reloadKey={...} onChanged={...} />` after the Providers section and before "Open profiles"), `ProviderPanel.tsx` (the form "Provider region" and the `ConfirmDialog`). U70's `common.ts` helpers (`isRecord`, `member`, `str`, `int`, `invalid`, `checkKey`, `loadAll`) are used as its design states them. No nav id: `admin-models` is U70's only key (`LLM_PAGES` is untouched), the web-shell MODIFY stays U70's.
2. **Routes taken** (sibling folders; shapes are theirs): `GET /api/v1/models` (`read_registry`, a page), `POST /api/v1/models` (`edit_profile`, 201, the item plus `firstBinding: []`; the body refuses every member but `alias`, `providerId`, `model`, `snapshot`, `price`, `retireOn`, so a `region` is a 400), `POST /api/v1/models/{alias}/versions` (201 `{ alias, version }`), `PUT /api/v1/models/{alias}/current` (`{ version }`, 200 a `MoveResult`; `from` is `null` for U67f's first binding), all U67b and U67f. A refusal is 409 `ALREADY_EXISTS` `{ kind: "model_alias", name }`, 404 `NOT_FOUND` `{ modelAlias, reason? }`, 422 `OPERATION_REFUSED` `{ reason: "provider_disabled", providerId }`, 400 `VALIDATION_FAILED` `details.fields`. **U64b, read from `add-llm-base-path/specs/llm-provider-region/spec.md` (not run):** `PUT /api/v1/llm-providers/{id}/region` (`manage_credentials`, optional `Idempotency-Key`) with `{ region }`, answering `{ providerId, from, to, authorityChange, affectedFlows: [{ flowId, flags, diffHash }] }` (D78); 404 for an unknown provider, 400 `VALIDATION_FAILED` for a bad body; the proof is the delegate's U70b run.
3. **Aliases.** `ModelsPage` (U70) passes `providers` (the loaded list), a `reloadKey` and `onChanged` to `AliasesSection`, which reads `GET /models` per `reloadKey`. "Add model alias" posts `modelBody` (alias given) and its `Provider` select lists the active providers; "Add version" (`?alias=<name>` panel) starts from `versionDraft(view)` of the alias's list item (its `providerId`, `model`, `snapshot`, both prices and `currency`, an empty `retireOn`; an empty draft when the alias is not in the list) and posts `modelBody` with `alias: null`; "Move head" posts `moveBody(Number(value))` and shows `moveText` and the list "Affected flows" of `moveLines` (the confirm action is U70a's page). A first binding (`from: null`) reads "Bound <name> to version N (first binding)." Every success calls `onChanged`, so providers and aliases are read again. Form errors use `mapEnvelopeErrors(error, fields)` (no secret input here) and otherwise `llmErrorMessage`.
4. **Region.** `ProviderPanel` (U70, for `manageProviders`) gains the form "Provider region" with one field `New region`; the submit checks `regionBody` (a field error, no dialog), else opens the kit `ConfirmDialog` (title `Change region of <id>`, description `regionNote`, action `Apply region change`); only the action sends `changeProviderRegion` with a fresh `crypto.randomUUID()` key. The panel's one status (U70's) reads the summary and the list "Affected flows" its lines; success calls `onChanged`. The alias forms never carry a region: `modelBody` builds the body from named members only.
5. **One status and one alert per scope.** The aliases section and the alias panel each hold one `p role="status"`; each form holds its own alert.

## Roles and names

`Section` "Model aliases" after "Providers": table "Model alias list" (caption `Model alias list`, passed `captionDisplay="hidden"` explicitly because `captionDisplayFor` would show a caption that differs from the section title; a table with rows sits in a `role="region"` named by its caption, so the caption must not equal the section title "Model aliases"; columns of `LLM_TABLES.aliases`, first cell a `Link` to `?alias=<name>`), status, and with `editModels` the form "Add model alias" (`Alias name`, `Provider` select, `Model`, `Snapshot`, the two price fields, `Currency` default `USD`, `Retires on`; submit "Add model alias"; the sentence `Region of this alias comes from its provider.` is the `Provider` field's hint). `Section` "Model alias <name>" (selected): forms "Add version" (same fields without `Alias name`, filled from the head version) and "Move alias" (`Move to version`; submit "Move head"), status, list "Affected flows". An unknown `?alias=` shows `No model alias has that name.` In the provider panel: form "Provider region" (`New region`; submit "Change region"). The names of both forms are repeated in two scopes only through `form(name)`. `LLM_NAMES` fixes every string; none holds "Ursitoare".

## Frozen tests

None changes. Edits to files of U70 add keys, an entry, a function and branches, and U70's tests assert inclusion (each key present, extra keys allowed). U70's browser tests answer `GET /api/v1/models` with an empty page in their `start` helper, so the new section's read is mocked there; they stay byte-equal. U70's rows assert inclusion and never deep-equal `LLM_TABLES`, `LLM_NAMES` or `LLM_PAGES`.

## UNVERIFIED

U64b's region route and answer are read from its spec and not run (decision 2); that `GET /models` answers an item without `firstBinding` (U67b gives `firstBinding` on create only); the layout of the alias table at 390 px (the browser plan asserts it).

## Failure cases

A list that fails or holds an unreadable item is the kit's error panel of its section; a failed submit shows its alert and keeps the draft; a double submit is ignored while busy; an unreadable answer is `INVALID_RESPONSE`; with no active provider the alias form's select has only its first option and a submit is refused with the `providerId` field error; a disabled provider is absent from the select and a 422 reads "That provider is disabled."; the region dialog can be cancelled, which sends nothing; a 403 shows the decision id.

## Verification

Scratch copy of main@65a542e3 (Node 24.22.2). **Ran:** a prototype of `models.ts` and the region functions with every row of `test-plan.md`. **Derived, not run:** the markup, locators and browser steps; the C-ids (computed with `l4.specs.criteria.criterion_id`). No stack, container or provider was reached.

## Interfaces

Given, equal to `proposal.md`. Merged shapes: `delivered-shapes.md`.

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
