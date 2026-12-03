## Context

After U70 and U70d an admin can register a provider and add a model alias; U70a adds profiles. Nobody may call a model until a grant exists (`add-model-grants`, S2) and a grant joins the policy only at the next deploy (D30). This unit (D90) adds the Alias grants section to the Models page, so the last step of the UI-only path (card-review M7) has a screen and the deploy state of every grant is visible (review M6).

## Decisions

1. **Files.** New: `web/src/llm/grants.ts`, `GrantsSection.tsx`. Additive named edits of U70's files: `pages.ts` (the entry `grants` of `LLM_TABLES`, `canManageGrants`), `messages.ts` (the 15 keys of test-plan-calls.md N1, two branches of `llmErrorMessage`), `ModelsPage.tsx` (`<GrantsSection />` after the model aliases of U70d, before "Open profiles"). U70's `common.ts` helpers are taken as its design states them. Logic is in `.ts`, the `.tsx` is thin; no CSS, no navigation id. U70a makes its own edits to `pages.ts` and `messages.ts`; each adds names and none changes one, so the order of the two units does not matter to their tests.
2. **Routes taken** (U67c; shapes are its). `GET /api/v1/model-grants` (`read_registry`, a page of `AliasGrantView`), `POST` (`deploy_policy`, 201; body `{ subject: { kind: "role", role } | { kind: "user", userId }, modelAlias }`; 404 `NOT_FOUND` `{ modelAlias }`; 422 `OPERATION_REFUSED` `{ reason: "limit" }` at 256 active grants; an optional `Idempotency-Key`) and `POST /api/v1/model-grants/{id}/revoke` (`deploy_policy`, 200; 404 `{ id }`; a second revocation answers the same view). A revocation answers `deployed: true` for a grant that no deploy had put in force (nothing is in force, U67c route row H7) and `deployed: false` for one that a deploy had, so the state `Revoked, still in force until the next deploy` only follows a deploy.
3. **The section** (`GrantsSection`) renders, and reads `loadAliasGrants`, only when `canManageGrants` holds: writes need `deploy_policy` and the list `read_registry`, and U70's `ModelsAccess` keeps its three members (its row Q3 pins them). **The browser tests of U70 and U70d hold no `deploy_policy` and do not mock `GET /model-grants`, so they send no grants request and stay byte-equal** (UNVERIFIED by running). The section holds the table `grants` (an active row has the button `Revoke`, which posts `{}`; every such button has the same name, so each has `aria-describedby` naming a `span` with an `id` built from the grant id inside its row's `grant` cell, which gives it the description of its grant id; tests scope by row), the line `waitingText(waitingCount)`, the sentence `grantNote`, a `Link` "Open policies" to `/admin/policies` and the form "Create grant": `Grant to` shows only the textbox of the chosen subject, then `Model alias` as a text field (the engine answers 404 for an unknown name; a list would add a second `GET /models` that U70d's answer sequences do not expect). A success reads the list again and clears the draft but keeps the subject kind. The row text is `grantStateText`: a revoked grant not yet deployed says it is still in force.
4. **The Policies counter (review M6)** is the engine's: `add-model-grants` counts alias grants in `pendingGrants` (its rows V1 to V7) and the Policies page prints it with the merged `pendingText`. This unit owns the Models-page half (row state, count line, link); no scenario here claims the counter.
5. **Messages.** `registerLlmMessages()` is U70's and registers nothing new. The two new branches of `llmErrorMessage` (E1, E2) key on `code` and `Object.hasOwn(details, ...)`, sit before the kit fallback and change no earlier branch (E3 re-runs earlier rows). The form checks on the client (`grantBody` returns the field and message); an engine 400 is the form's alert. No secret is handled.
6. **One status and one alert per scope:** the section holds one `p` that is `role="status"` or `"alert"` (`ActionPhase`), the form its own alert; a double submit is ignored while busy.

## Roles and names

`Section` "Alias grants" on `/admin/models`: table "Alias grant list" (caption hidden through `captionDisplay` and different from the section title, because a table with rows sits in a `role="region"` named by its caption), the line `Waiting for deploy: N`, the note, the link "Open policies", the status and the form "Create grant" (`Grant to` with `Role` and `User`, the textbox of the chosen subject, `Model alias`; submit "Create grant"). `LLM_NAMES` fixes every string (test-plan-calls.md N1); a composed text is never split across elements.

## Frozen tests

None changes. U70's and U70d's tests assert inclusion and their browser tests mock no grants request and hold no `deploy_policy` (decision 3). `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups` is not touched (no navigation id). `e2e/test_l4_c_b744f8ee.py::test_carol_pages_are_laid_out_and_accessible` signs in as carol and visits `/admin/models` from the navigation: with `deploy_policy` the new section reads `GET /model-grants` there and must render its empty state and pass `assert_layout` and `assert_accessible`.

## UNVERIFIED

U70's and U70d's `ModelsPage` (unwritten when this folder was; their designs are used as stated); that the revoke route accepts the body `{}`; the table layout at 390 px; the first sentence of decision 3 (no grants request in the two earlier browser files) was read from their test plans, not run. Stack-only: none; the delegate's U70b journey proves the routes end to end.

## Failure cases

An unreadable list is the kit's error panel of the section; a failed submit shows its alert and keeps the draft; an unreadable answer is `INVALID_RESPONSE`; a 403 shows the decision id.

## Verification

Node 24.22.2, scratch copy of main@65a542e3. **Ran:** a prototype of `grants.ts` (stand-ins for the `common.ts` helpers) against every row of `test-plan.md` and `test-plan-calls.md` but the names rows; a bare 409 through `errorPanelModel` gives the group-mapping text on main. **Derived, not run:** the markup, locators and browser steps; the C-ids (the `criterion_id` formula, checked on U70's `C-ccd3b37c`). No stack or provider was reached.

## Interfaces

Given, equal to `proposal.md`. Merged shapes: `delivered-shapes.md`.

```ts
// web/src/llm/pages.ts
export function canManageGrants(capabilities: ReadonlySet<string>): boolean;
// web/src/llm/grants.ts
export interface AliasGrantView { id: string; subject: { kind: "role"; role: string } | { kind: "user"; userId: string }; modelAlias: string; state: "active" | "revoked"; createdBy: string; createdAt: string; revokedAt: string | null; deployed: boolean }
export function parseAliasGrant(raw: unknown): AliasGrantView | null;
export function grantBody(d: { kind: "role" | "user"; role: string; userId: string; modelAlias: string }): { ok: true; body: unknown } | { ok: false; field: "role" | "userId" | "modelAlias"; message: string };
export function grantStateText(g: AliasGrantView): string;
export function waitingCount(list: readonly AliasGrantView[]): number;
export function waitingText(n: number): string;
export function grantRows(list: readonly AliasGrantView[]): Record<"grant" | "subject" | "modelAlias" | "state", string>[];
export function loadAliasGrants(api: Api<"get">, signal?: AbortSignal): Promise<readonly AliasGrantView[]>;
export function createAliasGrant(api: Api<"post">, body: unknown, key: string): Promise<AliasGrantView>;
export function revokeAliasGrant(api: Api<"post">, id: string): Promise<AliasGrantView>;
```
