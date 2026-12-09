## Context

`add-profile-editing` gives the differ, the move lock, the hold table, the confirmation routes and the model alias routes. This unit adds the profile half: reading and saving profile versions, moving a profile alias (judged and held exactly as a model alias move) and the first binding of an alias.

## Decisions

1. **Routes** (session routes; every write uses `respondIdempotent`; `{name}` `^[a-z][a-z0-9_-]{0,63}$`, `{alias}` `^[a-z][a-z0-9_-]{0,31}$`; the `PUT` body is `{ version }` with `minimum: 1`; the `POST` body is `{ modelAlias, params?, schemaRetries?, onJournalMismatch?, notes? }` with `additionalProperties: false` and `params` limited to `temperature` and `max_tokens`, whose ranges the store checks). `GET /api/v1/profiles` (`read_registry`, 200): page of `{ name, aliases: { alias, version }[], latestVersion }` by `pageRows`, errors `CURSOR_INVALID`, `ENGINE_KEY_REQUIRED`. `GET /api/v1/profiles/{name}` (`read_registry`, 200): `{ name, versions: ProfileVersionRecord[], aliases }`, absent name 404 `{ name }`. `POST /api/v1/profiles/{name}/versions` (`edit_profile`, 201): `{ name, version }`; a new name creates the profile and moves no alias. `PUT /api/v1/profiles/{name}/aliases/{alias}` (`edit_profile`, 200): a `MoveResult` `{ name, alias, kind: "profile", from, to, authorityChange, guardsConsequential, affectedFlows }` with `from` `number | null`. Store errors map by `editingApiError`: `PROFILE_INVALID` 400 `VALIDATION_FAILED` `[{ field: "body/<field>", message: <reason> }]`, `PROFILE_UNKNOWN` and `MODEL_ALIAS_UNKNOWN` 404 `NOT_FOUND` with their details, `PROVIDER_UNAVAILABLE` `missing` 404 and `disabled` 422 `OPERATION_REFUSED` `{ reason: "provider_disabled", providerId }`. A principal without the action gets 403 `FORBIDDEN` and one `authz.denied` event.
2. **Moving an existing alias.** In one tenant transaction (`respondIdempotent`): `lockMovesTx` first, then `moveProfileAliasTx` writes the head, then `settleMoveTx` with the change `{ kind: "profile_version", name, alias, fromVersion, toVersion }` settles each flow that names `name@alias` (decision 4 of `add-profile-editing`: a row is held for the old head when the diff has `needsOwnerConfirmation`, released when the new head equals the held version or the diff needs none, kept otherwise). A move to the current head writes and lists nothing. `guardsConsequential` is any `guards_consequential` of an affected flow; `needsConfirmation` is true when a row exists after the move.
3. **First binding (D65).** When `moveProfileAliasTx` answers `from: null`, the alias row is not yet committed, so the pool-based resolver cannot see it. `settleFirstBindingTx` therefore lists each flow whose non-draft versions name `name@alias` (by `effectiveProfileRef(node).key`) with the differ's flags: the before side is unresolved (no residency, behaviour digest `""`), the after side is built from the stored records (`getProfile` for the version, `getModelAlias` for the model alias head or the flow's held version through `ConfirmationReader`, the provider's region), subject `{ kind: "profile_version", name, alias, fromVersion: 0, toVersion: version }`. Every entry has `needsConfirmation: false` and `firstBinding: true`, and no row is written. When the list is not empty `recordFirstBindingTx` appends `llm.first_binding` (actor the mover, target `{ kind: "node_profile", id: name }`, payload `{ name, alias, version, flows: [{ flowId, flags }], count }`, at most `AUDITED_FLOWS_MAX` (50) flows, because an audit payload is capped at 32,768 bytes, `src/audit/event.ts`). An alias nobody names answers `affectedFlows` `[]` and appends nothing.
4. **Confirming a profile row** needs no new code: `POST /api/v1/flows/{flowId}/llm-confirmations` and its list route of `add-profile-editing` take `kind` `profile`, `ref` `name@alias` and `to` (the head the owner saw; a head that has moved is refused 409 `head_moved`, row U6 of `add-profile-editing`) (`headVersionTx` and `confirmTx` read the alias head of `node_profile_alias`). Row K1 proves it with a row this unit's move wrote.
5. **Wiring.** `src/main.ts` calls `registerProfileRoutes` beside the model routes with the same `EditingApiDeps`; `docs/api/openapi.json` is regenerated.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact). `SettledMove`, `DiffDeps` and `EditingApiDeps` are `add-profile-editing`'s.

```ts
// src/llm/confirm.ts   (U67b creates the file; this unit adds these two names)
export const AUDITED_FLOWS_MAX: number;   // 50
export function recordFirstBindingTx(tx: TenantTx, ctx: TenantContext, row: { name: string; alias: string; version: number; flows: readonly { flowId: string; flags: readonly string[] }[] }, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<void>;
// src/api/profile-diff.ts   (U67b creates the file; this unit adds this name)
export function settleFirstBindingTx(tx: TenantTx, deps: DiffDeps, ctx: TenantContext, bound: { name: string; alias: string; version: number }, actor: AuditEventInput["actor"], clock: Clock): Promise<SettledMove>;
// src/api/profile-routes.ts
export function registerProfileRoutes(server: FastifyInstance, deps: EditingApiDeps): void;
```

## Failure cases

- A store refusal or a failing catalogue, tool list or reader rolls the whole request back: head, rows and events (P7; the failing-dependency rows are U67b's). A first binding of an alias that already exists is a move, not a first binding. A ref that does not resolve is unresolved and never makes a row.
- Every `details` value is a short ASCII word or id.

## Frozen tests

After U67b the literals are 27 migration files and 68 OpenAPI paths. This unit adds four path keys (`/api/v1/profiles`, `/api/v1/profiles/{name}`, `/api/v1/profiles/{name}/versions`, `/api/v1/profiles/{name}/aliases/{alias}`) and no migration: 27 and 72.

- `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` line 126 (the message too) and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` line 55: `68` becomes `72`.

Held: `src/main.runs.test.ts::C-6b84132d`, `src/db/prepare.test.ts::C-58e0ebf0`, `src/api/error-codes.test.ts::C-96e47324`, `test/arch`. No new test pins an absolute count (D70).

## Verification

Ran on main@65a542e3, Node 24.22.2, in a scratch copy: the fixture flows (`validated` three times, `draft`); the hashes and digests (`stableStringify`, sha256); every `flags` entry (a scratch reference of U65's rules over `rf-1-core.yaml` and the fixture flows with main's `augmentedSuccessors`: `classify` is the one guard of `rf-1-core`, `triage-reads` has none).

## UNVERIFIED

Not run (other units' code): every row that calls U63's provider store, U65's differ, U67's stores and resolver, U67e's catalogue or U67b's differ, lock and routes; the `src/main.ts` insertion; AJV messages other than `must NOT have additional properties`. No criterion is stack-only; no provider wire shape is used.
