## Context

After U70 and U70d an admin can register a provider, store its key and add a model alias. This unit (D44, D65, D78, D83, D88) adds the rest of the UI-only path (card-review M7): the Profiles page and the owner confirmations (the Alias grants section is U70e, D90). Region stays the provider's (D57): nothing here carries one.

## Decisions

1. **Files.** New: `web/src/llm/{profiles,confirmations}.ts`, `ProfilesPage.tsx` (header, "Saved profiles", the selection), `ProfilePanel.tsx`, `PendingSection.tsx`, `web/src/features/69-admin-profiles.tsx`. Additive named edits of U70's files: `pages.ts` (the entry `admin-profiles`, three `LLM_TABLES` entries, the functions below), `messages.ts` (the keys of test-plan-calls.md N1, four branches of `llmErrorMessage`); U70e adds its own names to both files and changes none. U70's `common.ts` helpers and U70d's `moveBody`, `parseMoveResult`, `moveLines`, `MoveResultView` (`from: number | null`, D78) are taken as their designs state them. Logic is in `.ts`, the `.tsx` is thin; no CSS, no new navigation id.
2. **Routes taken** (sibling folders; shapes are theirs). U67f: `GET /api/v1/profiles`, `GET /profiles/{name}` (404 `{ name }`), `POST /profiles/{name}/versions` (`edit_profile`, 201 `{ name, version }`; a new name creates the profile) and `PUT /profiles/{name}/aliases/{alias}` (`{ version }`; a `MoveResult` of kind `profile`; an absent alias is created: `from` is `null`, it takes effect at once, no row, D65). U67b: `GET /models`, and for a flow `GET /flows/{flowId}/llm-confirmations` (`read_flow`; `{ items }`, no cursor; 403 outside the owner team) and `POST` (`edit_flow`; `{ kind, ref, to }`; 200 `{ kind, ref, from, to }`; 422 `OPERATION_REFUSED` `{ reason: "nothing_pending" }`; **409 `IN_USE` `{ reason: "head_moved" }` when the head is no longer `to`**, D83, D88).
3. **Profiles page** (`/admin/models/profiles`, `edit_profile`). `ProfilesPage` reads the profiles (`readProfiles`) and, through `loadModels`, the model aliases once per `reloadKey`, which every success bumps. "Saved profiles": the table `profiles` (a name is a `Link` to `?profile=<name>`), one status `p` and the form "New profile" (`newProfileCheck`, `versionBody`, `saveProfileVersion`; a name the list holds is refused before any call, so the form never saves a second version by accident). `ProfilePanel` (`profileFromSearch`; an unknown name shows `profileMissing`) reads `loadProfile` per `reloadKey` and holds the tables `versions`, the forms "Save version" (the alias select starts at the latest version's) and "Move alias" (`aliasMoveBody`, `moveProfileAlias`), one status and the last move's result: the list "Affected flows" (`moveLines`), `profileMoveText` and per flow `confirmNotes` with its sentence and a `Link` `reviewHref(profile, flowId)` named `Review {flow}`, which keeps `?profile=` and sets `?flow=` so that the result stays on the page and the Pending section opens that flow. The result survives the reload after the move. The move that creates an alias is the first binding (D65): the same form, no extra step.
4. **Confirmations** (D83, D88). `PendingSection` (`readFlows`) has the combobox `Flow` over `loadFlowIds`, seeded by `flowFromSearch`; choosing a flow reads `loadConfirmations` into the table `confirmations`. A 403 (a flow outside the caller's teams) is the section's alert and the combobox stays usable. With `confirm` each row has the button `Confirm for {flow}` (two rows of one flow give two buttons of one name, so each button has `aria-describedby` naming a `span` with an `id` built from the row key inside its row's `change` cell, which gives it the description of its change, for example `Profile default@production`; tests scope by row) that opens the kit `ConfirmDialog` with `confirmDialogText`. The dialog keeps the row it was opened for: **only its action sends `confirmBody`, whose `to` is the head version that row showed**. Success says `confirmedText` and reads the list again. On 409 `head_moved` and 422 `nothing_pending` the section's alert shows its text (E1, E2) and the list is read again, so the person sees the new head and flags and can review before confirming again; any other refusal shows its text and keeps the row. The status survives the reload.
5. **Messages.** `registerLlmMessages()` is U70's and registers nothing new (`ADMIN_MESSAGES` owns `IN_USE`, `ALREADY_EXISTS`, `OPERATION_REFUSED`). The four new branches of `llmErrorMessage` (E1 to E4) key on `code` and `Object.hasOwn(details, ...)`, sit before the kit fallback and change no earlier branch (E7 re-runs the earlier rows). The profile forms check on the client and return the field and message; an engine 400 is the form's alert (it names `body/params`, no control of the form). No secret is handled.
6. **One status and one alert per scope:** "Saved profiles", "Profile <name>" and "Pending confirmations" each hold one `p` that is `role="status"` or `"alert"` (`ActionPhase`); each `Form` holds its own alert; a double submit is ignored while busy.

## Roles and names

`h1` "Profiles"; sections "Saved profiles" (table "Profile list", form "New profile"), "Profile <name>" (tables "Profile versions", forms "Save version" and "Move alias", list "Affected flows") and "Pending confirmations" (`Flow`, table "Waiting for owner confirmation", dialog). Captions are hidden through `captionDisplay` and differ from every section title, because a table with rows sits in a `role="region"` named by its caption. `LLM_NAMES` fixes every string (test-plan-calls.md N1); a composed text is never split across elements.

## Frozen tests

None changes. U70's and U70d's tests assert inclusion, and `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups` gathers only pages with a `navLabel`, so `admin-profiles` (label `null`) adds no key; the card's named edit of `web/src/llm/pages.test.ts` is not needed (this unit adds `profile-pages.test.ts`).

## UNVERIFIED

U70's and U70d's files (unwritten when this folder was; their designs are used as stated); the engine's bounds of `temperature` and `max_tokens` (the card's 0 to 2 and 1 to 65,536 are the web's checks); the table layout at 390 px. Stack-only: none; the delegate's U70b journey proves the routes end to end.

## Failure cases

An unreadable list is the kit's error panel of its section (the confirmation list's 403 excepted); a failed submit shows its alert and keeps the draft; an unreadable answer is `INVALID_RESPONSE`; a 403 shows the decision id.

## Verification

Node 24.22.2, scratch copy of main@65a542e3. **Ran:** a prototype of the functions and calls of `profiles.ts` and `confirmations.ts` (stand-ins for the `common.ts` helpers and U70d's `moveBody`, `moveLines`) against every row of `test-plan.md` and `test-plan-calls.md` but the names rows and the unchanged texts of E5; a bare 409 `IN_USE` through `errorPanelModel` gives the group-mapping text on main (run); the confirm route is idempotent (U67b design 2 and 6). **Derived, not run:** the markup, locators and browser steps; the C-ids (the `criterion_id` formula, checked on U70's `C-ccd3b37c`). No stack or provider was reached.

## Interfaces

Given, equal to `proposal.md`. Merged shapes: `delivered-shapes.md`.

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
