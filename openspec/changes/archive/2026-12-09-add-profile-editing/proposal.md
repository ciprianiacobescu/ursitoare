## Why

A model alias can change what a flow does without a new flow version: a guarding decide node may run on another model, or a flow's data may leave its region. This unit gives admins and authors the routes to edit model aliases, shows each move's effect on every flow that uses it and holds a change that widens residency or changes a guarding decision until the owner team confirms it.

Observable result: carol moves `haiku-fast` from version 1 (`fake_llm`, region `eu`) to version 2 (`us_llm`, `us`). The answer lists `rf-1-core` and `triage-reads` with `widens_residency` and `needsConfirmation` true, a row holds each at version 1, and a run started afterwards still pins version 1 and `eu`. Alice (owner team) confirms `rf-1-core` with `to: 2`, the head she saw (`{ from: 1, to: 2 }`; a stale `to` is refused 409 `head_moved`); its next run pins version 2 and `triage-reads` keeps 1. A move that changes only a snapshot and a price holds nothing.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the routes that edit model aliases, the differ call at every move and the owner confirmation. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/confirm.ts`, `src/llm/policy/profiles.cedar`, `src/api/{profile-diff,model-routes,llm-confirmation-routes}.ts`, migration `0675_llm_confirmation.sql`, `test/support/profile-editing-seed.ts` and nine test files. Capability `profile-editing` ADDED; no other capability's requirement is modified.
- Edited by name: `src/llm/index.ts` and `src/api/index.ts` (export lines), `src/main.ts` (two calls after the flow routes), `docs/api/openapi.json` (regenerated) and six frozen tests. No API error code, Cedar action, context or module edge. `llm` imports `audit` (U63's edge); `api` already imports `authority`, `authoring`, `llm`.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `ConfirmKind` and `HeldRow` are declared). Not scaffolded: migration `0675`; `src/llm/policy/profiles.cedar`; the value export lines of `src/llm/index.ts` and `src/api/index.ts`; the calls in `src/main.ts`; `docs/api/openapi.json`; the frozen-test edits (red step).
- **Depends on:** `add-llm-providers` (U63): `LlmProviderRecord`, the provider store; `add-authority-differ` (U65): `authorityFactsOf`, `diffAuthority`, `DiffSubject`; `add-call-journal` (U66): `Price`; `add-model-profiles` (U67): the stores, `resolveProfile`, `ConfirmationReader`, `ProfileError`; `add-profile-validation` (U67e): `effectiveProfileRef` and `profileAwareCatalogue`; `add-arg-precision` (U69b): `usesWholeArgs`; `add-model-grants` (U67c): no name, only the order of the frozen literals (its `0676` and two paths come first, so this unit moves 26 to 27 and 64 to 68).
- **Frozen tests (`design.md` § Frozen tests):** `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed` and `reset-recovery.test.ts::C-fe275e04`; `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves`, `src/api/people-openapi.test.ts::C-fb2cd0d1` and `src/main.flows.test.ts::C-f696603a the real engine serves and documents the flow routes`.
- **Rulings:** E5 (a synchronous, audited owner-team confirmation, `guards_consequential` included), D57 and D62, D59, D75, D78, D83, D7, D8, D32, D34, D50; review M4 and M5.
- Delivered names: `delivered-shapes.md` (declarations from main@65a542e3).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

## Out of scope

Profile routes and the first binding (U67f `add-profile-routes`); a provider's region route (U64b); alias grants and their routes (U67c); part `66` and `MODELS_SEED` (U67d); the approval task (M11); drift alarms and retirement warnings beyond `retireOn` (U96); a new Cedar action or context; disabling a provider; the web pages (U70, U70a).
