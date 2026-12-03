## Why

A fresh tenant cannot call a model: no shipped policy permits `invoke_llm`, so an admin must grant a role or a user one model alias (`add-model-grants`), and the grant only takes effect at the next policy deploy. This unit (U70e, split from U70a by D90) gives that step a screen on the Models page: list the grants, create one for a role or a user, revoke one, and see for each whether the deploy happened, so that a UI-only admin has no API-only step (card-review M7) and a revocation never stays in force unseen (review M6).

Observable result: carol grants role `author` the alias `haiku-fast` and reads `Active, waiting for deploy` and `Waiting for deploy: 1`; she grants user `u_alice` `opus-big`; after a deploy the first row reads `Active, deployed` and the count is 1; she revokes that grant and reads `Revoked, still in force until the next deploy`; after a second deploy the rows read `Revoked` and `Active, deployed` and the count is 0.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the Alias grants section of the Models page. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- `web-llm`: ADDED requirements only (6); no `web-shell` change and no navigation id. New: `web/src/llm/grants.ts`, `GrantsSection.tsx`, the tests of `tasks.md` and `e2e/test_m9_llm_grants.py` (mocked answers). Named edits of U70's `pages.ts` (the entry `grants` of `LLM_TABLES`, `canManageGrants`), `messages.ts` and `ModelsPage.tsx` (`<GrantsSection />` after the model aliases and before "Open profiles").
- No `src/` change, **no migration, no OpenAPI path and no ledger literal**, no API error code, Cedar action, dependency, CSS or `docs/` edit.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `grants.ts` is new). Not scaffolded: the entry `grants` of `LLM_TABLES`, the 15 keys of `LLM_NAMES`, the two branches of `llmErrorMessage`, `GrantsSection.tsx`, the edit of `ModelsPage.tsx` and every test.
- **Depends on (in plan):** `add-web-llm-admin` (U70: `LLM_TABLES`, `LLM_NAMES`, `llmErrorMessage`, `common.ts`, `ModelsPage`), `add-web-llm-models` (U70d: the section order of `ModelsPage`, the text for an unknown model alias), `add-web-llm-profiles` (U70a: the plan order, `pages.ts` and `messages.ts` edits it also makes), `add-model-grants` (U67c: the grant routes and their `deployed` flag). Merged web units: `delivered-shapes.md`.
- **Frozen tests changed:** none (`design.md` § Frozen tests).
- **Rulings:** D90 (the split), D44, D45, D30 and review M6 (a grant takes effect at the next deploy and its state is visible), review M7.
- **Deviations from the card:** the section renders only with `deploy_policy` and `read_registry` (`canManageGrants`), so the browser tests of U70 and U70d, which hold neither, stay byte-equal; `Model alias` is a text field; the "Waiting for deploy: N" line, the "Open policies" link and the call functions are additions. The Policies counter is the engine's (`design.md` decision 4).
- Shapes of the merged names used: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces, byte-identical)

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

**Interfaces taken:** from U70: `LLM_TABLES`, `LLM_NAMES`, `llmErrorMessage`, `registerLlmMessages`, `common.ts`'s `loadAll`, `isRecord`, `str`, `invalid`, `checkKey`, `ModelsPage`; from U70d: the section order of `ModelsPage` and the `llmErrorMessage` text "That model alias does not exist."; the routes of U67c (`design.md` decision 2); the kit and merged web code of `delivered-shapes.md`.

## Out of scope

The Profiles page and the confirmations (U70a); the other Models sections (U70, U70d); the deploy and the Policies counter (the engine's); deleting or changing a grant; a grant per flow or profile; any `src/` or API change.
