## Why

A run must keep the model it started with, the provider's region included, however the tenant's authors move an alias later. This unit stores model aliases and profiles as versioned data and resolves them strictly into a pin written with the run. Later units take the stores, the resolver, `pinsFor` and the run pin from here.

Observable result: an admin registers provider `claude` in region `eu`; an author creates model alias `haiku-fast` (snapshot `haiku-2026-12-01`, 1000000 and 5000000 micros per million tokens, `USD`) and profile `default` and binds `default@production` at once (`from: null`, `to: 1`). `pinsFor` for a node naming `default@production` returns a pin with provider `claude`, region `eu` and that snapshot and price; a run created with it still says `eu` after the provider moves to `us`. A head moved while a flow holds an older version still resolves to the held version.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: model aliases and profiles as versioned data, the strict resolver and the run pin. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/{profile-ref,profiles,model-store,profile-store}.ts`, migration `0670_model_profiles.sql` and seven test files. Capability `node-profiles` ADDED. No requirement of another capability is modified.
- Edited by name: `src/runs/store/{types,run-repository,memory-store,validate}.ts` (`pins`), `src/llm/index.ts` (created by U63; this unit adds its export lines) and three frozen tests. No route, API error code, Cedar action, dependency or module edge.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `ProfileError` sets no `name`, `code` or `details`, a stub imports only types), and the type-only export lines of `src/llm/index.ts` for the types below. Not scaffolded: migration `0670_model_profiles.sql`; `pins?: PayloadValue` of `NewRun` and `RunRecord` and its handling in `run-repository.ts`, `memory-store.ts` and `validate.ts`; the value export lines of `src/llm/index.ts`; the frozen-test edits (red step).
- **Depends on:** `add-llm-providers` (U63, in plan): the `llm_provider` table this unit's foreign key names, its store (fixtures use `registerLlmProviderTx`), `src/llm/index.ts` and the edge `llm -> audit`; `add-call-journal` (U66, in plan): `Price` of `src/llm/price.ts` and the count literals this unit moves again. Merged names are restated in `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed`, `reset-recovery.test.ts::C-fe275e04` (24 migration files become 25, five lines). The 62 OpenAPI paths hold (no route).
- **Rulings:** E7 (`run.pins`), D28, D29, D50 (a store appends its own event), D57 (region on the provider only), D59 (`pinsFor` takes the effective ref), D65 (a first binding takes effect at once), D7, D8.
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/llm/profile-ref.ts
export type ProfileRefCopy = { kind: "profile_alias"; name: string; alias: string } | { kind: "model_profile"; name: string };
export function parseProfileRefCopy(text: string, field: "profile" | "model_profile"): ProfileRefCopy | undefined;
export function effectiveProfileKey(node: { profile?: unknown; model_profile?: unknown }): string;
// src/llm/profiles.ts
export interface ConfirmationReader { modelVersion(ctx: TenantContext, flowId: string, aliasName: string): Promise<number | null>; profileVersion(ctx: TenantContext, flowId: string, profileRef: string): Promise<number | null> }
export interface PinnedProfile { ref: string; profileName: string; profileAlias: string; profileVersion: number; modelAlias: string; modelVersion: number; providerId: string; model: string; snapshot: string; region: string; price: Price; retireOn: string | null; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live" }
export interface RunPins { v: 1; profiles: Readonly<Record<string, PinnedProfile>> }
export type ProfileErrorCode = "PROFILE_UNKNOWN" | "MODEL_ALIAS_UNKNOWN" | "PROVIDER_UNAVAILABLE" | "PROFILE_INVALID" | "PROFILE_EXISTS";
export class ProfileError extends Error { readonly code: ProfileErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code: ProfileErrorCode, message: string, details?: Record<string, string>) }
export interface PinDeps { pool: TenantPool; confirmations?: ConfirmationReader }
export function resolveProfile(deps: PinDeps, ctx: TenantContext, ref: ProfileRefCopy, flowId: string | null): Promise<PinnedProfile>;
export function pinsFor(deps: PinDeps, ctx: TenantContext, flowId: string, refs: readonly { nodeId: string; field: "profile" | "model_profile"; text: string }[]): Promise<RunPins>;
// src/llm/model-store.ts
export interface ModelAliasInput { providerId: string; model: string; snapshot: string; price: Price; retireOn?: string | null }
export interface ModelAliasVersionRecord { version: number; providerId: string; region: string; model: string; snapshot: string; price: Price; retireOn: string | null; createdBy: string; createdAt: string }
export interface ModelAliasRecord { alias: string; currentVersion: number; updatedBy: string; updatedAt: string; versions: readonly ModelAliasVersionRecord[] }
export function createModelAliasTx(tx: TenantTx, ctx: TenantContext, alias: string, input: ModelAliasInput, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<ModelAliasRecord>;
export function addModelAliasVersionTx(tx: TenantTx, ctx: TenantContext, alias: string, input: ModelAliasInput, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<ModelAliasVersionRecord>;
export function moveModelAliasTx(tx: TenantTx, ctx: TenantContext, alias: string, version: number, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<{ alias: string; from: number; to: number }>;
export function listModelAliases(pool: TenantPool, ctx: TenantContext): Promise<ModelAliasRecord[]>;
export function getModelAlias(pool: TenantPool, ctx: TenantContext, alias: string): Promise<ModelAliasRecord | null>;
// src/llm/profile-store.ts
export interface ProfileVersionInput { modelAlias: string; params?: { temperature?: number; max_tokens?: number }; schemaRetries?: number; onJournalMismatch?: "fail" | "live"; notes?: string | null }
export interface ProfileVersionRecord { version: number; modelAlias: string; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live"; notes: string | null; createdBy: string; createdAt: string }
export interface ProfileRecord { name: string; versions: readonly ProfileVersionRecord[]; aliases: readonly { alias: string; version: number; updatedBy: string; updatedAt: string }[] }
export function createProfileVersionTx(tx: TenantTx, ctx: TenantContext, name: string, input: ProfileVersionInput, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<ProfileVersionRecord>;
export function moveProfileAliasTx(tx: TenantTx, ctx: TenantContext, name: string, alias: string, version: number, actor: AuditEventInput["actor"], deps: { clock: Clock }): Promise<{ name: string; alias: string; from: number | null; to: number }>;
export function listProfiles(pool: TenantPool, ctx: TenantContext): Promise<ProfileRecord[]>;
export function getProfile(pool: TenantPool, ctx: TenantContext, name: string): Promise<ProfileRecord | null>;
```

## Out of scope

The `profile: name@alias` rule in `authoring`, its L2 check, the catalogue feed, both `main.ts` sites and the format document (U67e); the routes (U67f), the differ call and the owner confirmation (U67b); the policy fragment for `edit_profile` (U67b); alias grants (U67c); the seed part (U67d); `startRun` calling `pinsFor` and the node runtimes (U68); `VALIDATOR_VERSION` (U68b); a provider's region change (U64b).
