## Why

After the Models page a UI-only admin still cannot reach a flow that runs an LLM node: a fresh tenant has no `default` profile and no alias `production`, and a held change waits for an owner with no screen to confirm it. This unit adds the Profiles page (create a profile, save versions, create or move a profile alias, the first binding at once) and the owner-team confirmations. The Alias grants section is `add-web-llm-grants` (U70e, D90). Residency stays the provider's (D57).

Observable result: carol creates `default`, saves version 2, binds `production` to 1 and reads "Bound default@production to version 1 (first binding). It takes effect at once."; she moves `production` to 2, follows "Review rf-1-core", and alice of the owner team confirms with the head she saw and, when the head moved meanwhile, is told so and sees the new version.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the Profiles page and the owner confirmations. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-llm`: ADDED requirements only (8); no `web-shell` change and **no new navigation id** (the Profiles page has `navLabel: null`). New: `web/src/llm/{profiles,confirmations}.ts`, `ProfilesPage.tsx`, `ProfilePanel.tsx`, `PendingSection.tsx`, `web/src/features/69-admin-profiles.tsx`, the tests of `tasks.md` and `e2e/test_m9_llm_profiles.py` (mocked answers). Named edits of U70's `pages.ts` and `messages.ts`.
- No `src/` change, **no migration, no OpenAPI path and no ledger literal**, no API error code, Cedar action, dependency, CSS or `docs/` edit.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `profiles.ts` and `confirmations.ts` are new). Not scaffolded: the entry `admin-profiles` of `LLM_PAGES`, the three new `LLM_TABLES` entries, the keys of `LLM_NAMES`, the four branches of `llmErrorMessage`, the `.tsx` files, the feature file and every test.
- **Depends on (in plan):** `add-web-llm-admin` (U70: `LLM_PAGES`, `LLM_TABLES`, `LLM_NAMES`, `llmErrorMessage`, `common.ts`), `add-web-llm-models` (U70d: `moveBody`, `parseMoveResult`, `moveLines`, `MoveResultView` with `from: number | null`, `loadModels`), `add-profile-routes` (U67f), `add-profile-editing` (U67b: model list, confirmation routes, `to`, `head_moved`). Merged web units: `delivered-shapes.md`.
- **Frozen tests changed:** none (`design.md` § Frozen tests).
- **Rulings:** D44, D45, D51, D57, D65 (a first binding takes effect at once), D78 (`from` may be `null`), D83 and D88 (a confirmation carries `to`; a moved head is 409 `IN_USE` `head_moved`, shown with the new state), D90; review M7.
- **Deviations from the card:** `confirmBody` carries `to` (D83); `LLM_TABLES` also gains `confirmations`; the dialog action is `Confirm version N` (the kit refuses the word "Confirm"); table captions differ from section titles; the call functions and helpers of the Interfaces are additions; no edit of `pages.test.ts`; the alias grants moved to U70e (D90).
- Shapes of the merged names used: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

```ts
// web/src/llm/pages.ts
export interface ProfilesAccess { readProfiles: boolean; editProfiles: boolean; readFlows: boolean; confirm: boolean }
export function profilesAccess(capabilities: ReadonlySet<string>): ProfilesAccess;
export function profileFromSearch(search: string): string | null;
export function flowFromSearch(search: string): string | null;
export function reviewHref(profile: string | null, flowId: string): string;
// web/src/llm/profiles.ts
export interface ProfileSummary { name: string; aliases: { alias: string; version: number }[]; latestVersion: number }
export interface ProfileVersionView { version: number; modelAlias: string; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live"; notes: string | null; createdBy: string; createdAt: string }
export interface ProfileDetail { name: string; versions: ProfileVersionView[]; aliases: { alias: string; version: number }[] }
export interface VersionDraft { modelAlias: string; temperature: string; maxTokens: string; schemaRetries: string; onJournalMismatch: "" | "fail" | "live"; notes: string }
export function parseProfile(raw: unknown): ProfileSummary | null;
export function parseProfileDetail(raw: unknown): ProfileDetail | null;
export function profileNameOk(name: string): boolean;
export function aliasNameOk(alias: string): boolean;
export function versionBody(d: VersionDraft): { ok: true; body: unknown } | { ok: false; field: string; message: string };
export function newProfileCheck(name: string, existing: readonly ProfileSummary[]): { ok: true; name: string } | { ok: false; message: string };
export function aliasMoveBody(d: { alias: string; version: string }): { ok: true; alias: string; body: { version: number } } | { ok: false; field: "alias" | "version"; message: string };
export function profileRows(list: readonly ProfileSummary[]): Record<"profile" | "aliases" | "latest", string>[];
export function versionRows(d: ProfileDetail): Record<"version" | "modelAlias" | "params" | "retries" | "mismatch" | "notes", string>[];
export function profileMoveText(r: MoveResultView): string;
export function confirmNotes(r: MoveResultView): { flowId: string; text: string }[];
export function loadProfiles(api: Api<"get">, signal?: AbortSignal): Promise<readonly ProfileSummary[]>;
export function loadProfile(api: Api<"get">, name: string, signal?: AbortSignal): Promise<ProfileDetail>;
export function saveProfileVersion(api: Api<"post">, name: string, body: unknown, key: string): Promise<number>;
export function moveProfileAlias(api: Api<"put">, name: string, alias: string, body: unknown, key: string): Promise<MoveResultView>;
// web/src/llm/confirmations.ts
export interface ConfirmationView { kind: "model_alias" | "profile"; ref: string; heldVersion: number; headVersion: number; flags: string[]; heldBy: string; heldAt: string }
export function parseConfirmation(raw: unknown): ConfirmationView | null;
export function confirmBody(c: ConfirmationView): { kind: "model_alias" | "profile"; ref: string; to: number };
export function confirmRows(list: readonly ConfirmationView[]): Record<"change" | "held" | "now" | "flags" | "heldBy", string>[];
export function confirmDialogText(flowId: string, c: ConfirmationView): { title: string; description: string; action: string };
export function loadFlowIds(api: Api<"get">, signal?: AbortSignal): Promise<readonly string[]>;
export function loadConfirmations(api: Api<"get">, flowId: string, signal?: AbortSignal): Promise<readonly ConfirmationView[]>;   // GET /flows/{flowId}/llm-confirmations
export function confirmChange(api: Api<"post">, flowId: string, c: ConfirmationView, key: string): Promise<{ kind: "model_alias" | "profile"; ref: string; from: number; to: number }>;
```

**Interfaces taken:** from U70: `LLM_PAGES`, `LLM_TABLES`, `LLM_NAMES`, `LLM_TITLES`, `llmErrorMessage`, `registerLlmMessages`, `common.ts`'s `loadAll`, `isRecord`, `member`, `str`, `int`, `invalid`, `checkKey`; from U70d: `moveBody`, `parseMoveResult`, `moveLines`, `MoveResultView`, `loadModels`; the routes of U67b and U67f (`design.md` decision 2); the kit and merged web code of `delivered-shapes.md`.

## Out of scope

The Alias grants section (U70e); the other Models sections (U70, U70d); the timeline and the journey (U70b); deleting a profile or a version; the confirmations of every flow at once; any `src/` or API change.
