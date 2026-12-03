## Context

A flow's owner must not find a model or provider changed under a running flow.

## Decisions

1. **The migration** (run as written, `test-plan.md` § Migration rows). 0675 is 10 x 67 + 5 (the roadmap rule, D95); the runner applies any pending file whatever its order, so it sorts before U67c's 0676.

```sql
-- src/db/migrations/0675_llm_confirmation.sql
CREATE TABLE ursitoare.llm_flow_confirmation (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  flow_id text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('model_alias', 'profile')),
  ref text NOT NULL CHECK (char_length(ref) BETWEEN 1 AND 100),
  held_version integer NOT NULL CHECK (held_version >= 1),
  diff_hash text CHECK (diff_hash IS NULL OR diff_hash ~ '^adh1_[0-9a-f]{64}$'),
  held_by text NOT NULL,
  held_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, flow_id, kind, ref),
  FOREIGN KEY (tenant_id, flow_id) REFERENCES ursitoare.flow (tenant_id, flow_id));
ALTER TABLE ursitoare.llm_flow_confirmation ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_flow_confirmation_isolation ON ursitoare.llm_flow_confirmation
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT, DELETE ON TABLE ursitoare.llm_flow_confirmation TO ursitoare_app;
```

2. **Transaction and lock.** Every move and confirmation runs in one tenant transaction (`respondIdempotent`): `lockMovesTx` first, then U67's store writes the head, then the flows are settled; a failure rolls the head back too. The diff's reads (`resolveProfile`, the flow scan, the tool and credential lists) use the pool and see the state before this transaction's writes, current because every writer takes the lock.
3. **What a flow uses.** The scan reads each flow and the canonical document of each version whose state is not `draft` (`listFlows` and `listVersions` in pages of 200 until `next` is `null`, then `getVersion`; a run may start any: `src/interpreter/start.ts:45`) and collects `effectiveProfileRef(node).key` of every `llm.extract`, `llm.generate`, `llm.decide` and `agent` node. A key's effective resolution for a flow is `resolveProfile` with the flow's id and `createConfirmationReader` (a `ProfileError` means unresolved). The after side uses a reader that answers the new version for the moved ref and defers to the real one otherwise (for a region change: the same pins, the provider's region replaced). Each non-draft version is diffed on its own (D83): `authorityFactsOf` over its document with `factResolvers` (hosts and credentials from `listToolServers` and `listCredentials`, residency `{ provider: providerId, region }`, behaviour `behaviourDigest`) for its before and after pins, then `diffAuthority` with `reconfirmations: []`; the flow's flags (and `widens`) and `needsOwnerConfirmation` are the OR of the versions', its items their sorted union (an older version cannot hide a widening); `diffHash` hashes the subject only. `behaviourDigest` is the sha256 hex of `stableStringify({ modelAlias, model, params, schemaRetries, onJournalMismatch })`: a snapshot, price or retire date never changes it, a different `model` does; provider and region are the residency flag's.
4. **Settling a move** (`settleMoveTx`, after the head is written). For each flow that uses the moved thing, in flow-id order, with `E` its effective version before the move (its row, else the old head), `T` the new head and `N` whether the diff from `E` to `T` has `needsOwnerConfirmation`:

| Row before | `T` equals `E`, or `N` false | `N` true |
|---|---|---|
| none | no row | `holdTx` with the old head; `needsConfirmation` true |
| held `E` | `releaseTx` with `E` (the flow follows the head); false | the row stays; true |

   A flow that stops using a ref keeps its row, which then never applies. `authorityChange` is any `widens_residency`, `guardsConsequential` any `guards_consequential`.
5. **First binding and the profile routes** are `add-profile-routes` (U67f), which adds `settleFirstBindingTx` here. `POST /models` answers `firstBinding: []`: a profile version needs its model alias, so a new alias binds no flow. `AffectedFlow.firstBinding` and `MoveResult.from` (`number | null`) are shaped for U67f.
6. **Routes** (session routes; writes use `respondIdempotent`; model `{alias}` is `^[a-z][a-z0-9_-]{0,63}$`; the `PUT` body is `{ version }`, `minimum: 1`). A model view is `{ alias, currentVersion, providerId, region, model, snapshot, price, retireOn, versions (a count), updatedBy, updatedAt }`; a `MoveResult` is `{ name, alias, kind, from, to, authorityChange, guardsConsequential, affectedFlows: AffectedFlow[] }` (`name` and `alias` both the model alias for `model_alias`). Operations: `GET /api/v1/models` (`read_registry`, 200); `POST /api/v1/models` and `POST /api/v1/models/{alias}/versions` (`edit_profile`, 201); `PUT /api/v1/models/{alias}/current` (`edit_profile`, 200); `GET` and `POST /api/v1/flows/{flowId}/llm-confirmations` (`read_flow` and `edit_flow` on the flow, 200). The list carries `CURSOR_INVALID` and `ENGINE_KEY_REQUIRED`; writes carry `VALIDATION_FAILED`, `NOT_FOUND`, `ALREADY_EXISTS`, `OPERATION_REFUSED`, `IDEMPOTENCY_IN_PROGRESS` and `IDEMPOTENCY_KEY_REUSED` as they apply. `editingApiError` maps `PROFILE_INVALID` to 400 `VALIDATION_FAILED` `[{ field: "body/<field>", message: <reason> }]`, `PROFILE_EXISTS` to 409 `ALREADY_EXISTS`, `PROFILE_UNKNOWN` and `MODEL_ALIAS_UNKNOWN` to 404 `NOT_FOUND`, `PROVIDER_UNAVAILABLE` `missing` to 404 and `disabled` to 422 `OPERATION_REFUSED` `{ reason: "provider_disabled", providerId }`, and leaves any other error alone. The list uses `pageRows`. The flow routes load the flow as `registerFlowRoutes` does (`flowOwnerTeam`, `entityRef`, `scopedId`, a private `flowRef`): unknown flow 404, another team 403. The confirmation routes take both kinds (rows of kind `profile` are written by U67f); the body is `{ kind, ref, to }` with `additionalProperties: false`, `kind` enum `model_alias`, `profile`, `ref` matching `^[a-z][a-z0-9_-]{0,63}(@[a-z][a-z0-9_-]{0,31})?$` and `to` an integer with `minimum: 1`, and the POST also carries `IN_USE` (409, no new code).
7. **Confirming.** Under the lock the route reads the held version (`heldRowsTx`) and the head (`headVersionTx`), builds the subject `alias_move` or `profile_version` from the held version to the head, passes its `diffHash` to `confirmTx` and answers `{ kind, ref, from, to }`; no row is `OPERATION_REFUSED` `{ reason: "nothing_pending" }`, checked first. A body `to` that is not the head read under the lock is 409 `IN_USE` `{ reason: "head_moved" }` (D83): the row stays and no event is appended. The U70a author sends `headVersion` as `to`.
8. **A provider's region** is not edited here (D57); its change route is U64b's. `usedBy` already answers a `provider_region` change (rows D2, D6).
9. **The fragment and Cedar text.** `profiles.cedar` has no backslash, no `context` and no `args`, so `usesWholeArgs` is false and decimal narrowing stays on (row F5). No `edit_flow` text changes: `registry-flows-author-edit-own-team` already permits an author of the owner team. `edit_profile` joins both roles' capabilities (no test pins a list).
10. **Wiring.** `src/main.ts` calls `registerModelRoutes` and `registerConfirmationRoutes` after `registerFlowRoutes` (the call that holds U67e's `catalogueFor`) and before `registerOpenApiRoute`, with `{ pool: pep.pool, clock: pep.clock, engineKey: config.engineKey, catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool) }` (an absent `catalogueFor` falls back to `loadRegistryCatalogue(pool, ctx)`).

11. **The reader** (`createConfirmationReader`) answers in one statement a flow's held version else the head, so a release cannot let a run pin an unconfirmed head: `SELECT COALESCE((SELECT held_version FROM ursitoare.llm_flow_confirmation WHERE flow_id = $1 AND kind = 'model_alias' AND ref = $2), (SELECT current_version FROM ursitoare.model_alias WHERE alias_name = $2)) AS v`; for `profile` the held filter is `kind = 'profile'` and the second sub-select is `(SELECT version FROM ursitoare.node_profile_alias WHERE profile_name = $3 AND alias_name = $4)` with `$3` and `$4` the halves of `name@alias` (a ref with no `@` makes it `NULL`). Row level security scopes both; the answer is `null` only when neither exists.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact).

```ts
// src/llm/confirm.ts
export type ConfirmKind = "model_alias" | "profile";
export interface HeldRow { flowId: string; kind: ConfirmKind; ref: string; heldVersion: number; diffHash: string | null; heldBy: string; heldAt: string }
export function createConfirmationReader(pool: TenantPool): ConfirmationReader;
export function holdTx(tx: TenantTx, ctx: TenantContext, row: { flowId: string; kind: ConfirmKind; ref: string; version: number; diffHash: string; by: string }, deps: { clock: Clock }): Promise<boolean>;
export function confirmTx(tx: TenantTx, ctx: TenantContext, row: { flowId: string; kind: ConfirmKind; ref: string; diffHash: string; by: AuditEventInput["actor"] }, deps: { clock: Clock }): Promise<{ from: number; to: number } | null>;
export function releaseTx(tx: TenantTx, ctx: TenantContext, flowId: string, kind: ConfirmKind, ref: string, version: number): Promise<boolean>;
export function heldRowsTx(tx: TenantTx, ctx: TenantContext, kind: ConfirmKind, ref: string): Promise<ReadonlyMap<string, number>>;
export function listHeld(pool: TenantPool, ctx: TenantContext, flowId: string): Promise<HeldRow[]>;
export function headVersionTx(tx: TenantTx, ctx: TenantContext, kind: ConfirmKind, ref: string): Promise<number | null>;
export function lockMovesTx(tx: TenantTx, ctx: TenantContext): Promise<void>;
// src/api/profile-diff.ts
export type DiffChange = Exclude<DiffSubject, { kind: "flow_versions" }>;
export interface PinView { modelAlias: string; model: string; providerId: string; region: string; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live" }
export interface EditingApiDeps { pool: TenantPool | null; clock: Clock; engineKey: KeyMaterial | null; catalogueFor: ((ctx: TenantContext) => Promise<Catalogue>) | undefined }
export interface DiffDeps { pool: TenantPool; confirmations: ConfirmationReader; catalogueFor: (ctx: TenantContext) => Promise<Catalogue> }
export interface FlowDiff { flowId: string; diff: AuthorityDiff }
export interface AffectedFlow { flowId: string; flags: AuthorityFlag[]; needsConfirmation: boolean; diffHash: string; firstBinding?: true }
export interface SettledMove { authorityChange: boolean; guardsConsequential: boolean; affectedFlows: AffectedFlow[] }
export function behaviourDigest(pin: PinView): string;
export function factResolvers(input: { pins: ReadonlyMap<string, PinView | null>; servers: readonly { id: string; origin: string; tools: readonly { ref: string | null }[] }[]; credentials: readonly { id: string; toolServerId: string | null }[] }): FactResolvers;
export function usedBy(deps: DiffDeps, ctx: TenantContext, change: DiffChange): Promise<FlowDiff[]>;
export function diffForFlow(deps: DiffDeps, ctx: TenantContext, flowId: string, change: DiffChange): Promise<AuthorityDiff>;
export function settleMoveTx(tx: TenantTx, deps: DiffDeps, ctx: TenantContext, change: DiffChange, by: string, clock: Clock): Promise<SettledMove>;
export function editingApiError(error: unknown): unknown;
// src/api/model-routes.ts
export function registerModelRoutes(server: FastifyInstance, deps: EditingApiDeps): void;
// src/api/llm-confirmation-routes.ts
export function registerConfirmationRoutes(server: FastifyInstance, deps: EditingApiDeps): void;
// test/support/profile-editing-seed.ts
export function editingCatalogue(): Catalogue;
export function seedEditingWorld(db: TestDatabase, ctx: TenantContext, clock: Clock): Promise<Readonly<Record<"carol" | "alice" | "bob" | "walt" | "ada", string>>>;
```

## Failure cases

- Under contention a request can fail 500 on the pool's connect timeout and changes nothing.
- A store refusal, a failing catalogue, tool list or reader rolls back head, rows and events (T8, T10, D8).
- An unresolved ref (an unbound profile, a disabled provider) neither hides a row nor makes one. No flow using the change, or a move to the current head, answers `affectedFlows` `[]` and writes nothing (T7).
- Every `details` value is a short ASCII word or id.

## Frozen tests

After U66, U67 and U67c the literals are 26 migration files and 64 paths (U67c's folder gives 26 and 64: `0676` and `/api/v1/model-grants` and `/api/v1/model-grants/{id}/revoke`; U67d adds none); this unit adds one migration and four path keys: 27 and 68.

- `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` line 178 (the message too), `test/support/stack/reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` line 101, `test/support/stack/reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` lines 112, 118, 153: `26` becomes `27`.
- `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` line 126 (the message too) and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` line 55: `64` becomes `68`.
- `src/main.flows.test.ts::C-f696603a the real engine serves and documents the flow routes` (it counts the public routes under `/api/v1/flows`): `FLOW_ROUTES` gains `{ method: "GET", url: "/api/v1/flows/:flowId/llm-confirmations", action: "read_flow", errors: ["NOT_FOUND"] }` and `{ method: "POST", url: "/api/v1/flows/:flowId/llm-confirmations", action: "edit_flow", errors: ["NOT_FOUND", "IN_USE", "OPERATION_REFUSED", "VALIDATION_FAILED"] }`, and `FLOW_OPENAPI_PATHS` gains `/api/v1/flows/{flowId}/llm-confirmations`.

Held: `src/main.runs.test.ts::C-6b84132d`, `src/db/prepare.test.ts::C-58e0ebf0`, `src/api/error-codes.test.ts::C-96e47324`, the tests that read capabilities, `test/arch`. No new test pins an absolute count (D70).

## Verification

Ran on main@65a542e3, Node 24.22.2, in a scratch copy: the migration (rows M, ledger, `checkTenancyCatalog` `[]`); the fixture flows (`validated` and `draft`; the D9 pair with `validateFlow`, `model_profile: careful` for U67e's `profile`); the fragment (all 212 tests that load `defaultSrcDir()`, list capabilities or are `src/main.*.test.ts` pass before the insertion); the hashes and digests (`stableStringify`, sha256); every `flags` and `items` entry (a scratch reference of U65's rules over `rf-1-core.yaml` and the fixture flows: `classify` is the one guard).

## UNVERIFIED

Not run (other units' code): every row that calls U63's provider store, U65's differ, U67's stores and resolver or U67e's catalogue (C10, D9 and U6 included); the `src/main.ts` insertion and the `src/main.*.test.ts` that read it (`src/main.flows.test.ts` too); AJV messages other than `must NOT have additional properties`; the `authz.denied` count (`src/api/decision.ts:84`). No criterion is stack-only; no provider wire shape is used.
