## Context

A node names its model by a profile, a profile names a model alias, an alias names a provider, a snapshot and a price. A run reads them once, at start, and keeps what it read. This unit stores that data, resolves it strictly and writes the pin with the run. It sends nothing to a provider and adds no route (U67f adds the routes, U67b the differ and the owner confirmation); the `profile: name@alias` rule in `authoring`, the catalogue feed and the validation sites are `add-profile-validation` (U67e).

## Decisions

1. **The migration** (run as written; the scratch run gave `checkTenancyCatalog` `[]`). A head's foreign key to its version table is tenant-leading; a version row is immutable (no UPDATE grant); `model_alias_version` has no region (D57); `run.pins` is outside the UPDATE grant of `0310_run_data.sql:45`, so it is written once.

```sql
-- src/db/migrations/0670_model_profiles.sql
CREATE TABLE ursitoare.model_alias_version (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  alias_name text NOT NULL CHECK (alias_name ~ '^[a-z][a-z0-9_-]{0,63}$'),
  version integer NOT NULL CHECK (version >= 1), llm_provider_id text NOT NULL,
  model text NOT NULL CHECK (char_length(model) BETWEEN 1 AND 128),
  snapshot text NOT NULL CHECK (char_length(snapshot) BETWEEN 1 AND 128),
  input_micros_per_mtok bigint NOT NULL CHECK (input_micros_per_mtok >= 0),
  output_micros_per_mtok bigint NOT NULL CHECK (output_micros_per_mtok >= 0),
  currency text NOT NULL CHECK (currency ~ '^[A-Z]{3}$'), retire_on date,
  created_by text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, alias_name, version),
  FOREIGN KEY (tenant_id, llm_provider_id) REFERENCES ursitoare.llm_provider (tenant_id, llm_provider_id));
CREATE TABLE ursitoare.model_alias (
  tenant_id text NOT NULL, alias_name text NOT NULL, current_version integer NOT NULL,
  updated_by text NOT NULL, updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, alias_name),
  FOREIGN KEY (tenant_id, alias_name, current_version)
    REFERENCES ursitoare.model_alias_version (tenant_id, alias_name, version));
CREATE TABLE ursitoare.node_profile_version (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  profile_name text NOT NULL CHECK (profile_name ~ '^[a-z][a-z0-9_-]{0,63}$'),
  version integer NOT NULL CHECK (version >= 1),
  model_alias text NOT NULL CHECK (model_alias ~ '^[a-z][a-z0-9_-]{0,63}$'),
  params jsonb NOT NULL DEFAULT '{}',
  schema_retries integer NOT NULL DEFAULT 2 CHECK (schema_retries BETWEEN 0 AND 5),
  on_journal_mismatch text NOT NULL DEFAULT 'fail' CHECK (on_journal_mismatch IN ('fail', 'live')),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 2000),
  created_by text NOT NULL, created_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, profile_name, version));
CREATE TABLE ursitoare.node_profile_alias (
  tenant_id text NOT NULL, profile_name text NOT NULL,
  alias_name text NOT NULL CHECK (alias_name ~ '^[a-z][a-z0-9_-]{0,31}$'),
  version integer NOT NULL, updated_by text NOT NULL, updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, profile_name, alias_name),
  FOREIGN KEY (tenant_id, profile_name, version)
    REFERENCES ursitoare.node_profile_version (tenant_id, profile_name, version));
ALTER TABLE ursitoare.model_alias_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.model_alias ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.node_profile_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.node_profile_alias ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY model_alias_version_isolation ON ursitoare.model_alias_version USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY model_alias_isolation ON ursitoare.model_alias USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY node_profile_version_isolation ON ursitoare.node_profile_version USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
CREATE POLICY node_profile_alias_isolation ON ursitoare.node_profile_alias USING (tenant_id = current_setting('app.tenant_id', true)) WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.model_alias_version, ursitoare.model_alias, ursitoare.node_profile_version, ursitoare.node_profile_alias TO ursitoare_app;
GRANT UPDATE (current_version, updated_by, updated_at) ON TABLE ursitoare.model_alias TO ursitoare_app;
GRANT UPDATE (version, updated_by, updated_at) ON TABLE ursitoare.node_profile_alias TO ursitoare_app;
ALTER TABLE ursitoare.run ADD COLUMN pins jsonb NOT NULL DEFAULT '{}'::jsonb;
```

2. **The llm copy of the rule.** `llm` may not import `authoring`, so `src/llm/profile-ref.ts` holds `parseProfileRefCopy` and `effectiveProfileKey`; U67e binds them to the `authoring` rule with one vector table. A `profile` text is `name@alias`, a `model_profile` text a bare name meaning `name@production` (D28), a node with neither means `default@production` (D29); the key of a text that does not parse is the raw text. `pinsFor` applies no default: U68 passes `effectiveProfileRef(node)` of every `llm.*` node (D59).
3. **The resolver reads heads first**: the profile alias head; the reader's `profileVersion`; the chosen profile version and the model alias head; the reader's `modelVersion`; the chosen model alias version joined with its provider (three short transactions; the reader runs outside them because it opens its own). A move that needs confirmation writes the hold and the new head in one transaction, so a head read before the answer is never newer than the hold the answer reflects (K4 and K5 fail if the order is swapped). Null means the head; an answer for a missing version is `MODEL_ALIAS_UNKNOWN`. The region is the provider's at that moment (D57); a past `retire_on` is returned. Rates are read as text and converted with `Number`, and `params` holds only keys that are set, so a pin is plain JSON. `details.ref` is always `name@alias` and an unparsable text is the word `unparsable`, so no raw text reaches a run error.
4. **Stores.** Each `...Tx` function validates, takes `pg_advisory_xact_lock(hashtextextended('ursitoare:model_alias:' || tenant || ':' || name, 0))` (`ursitoare:node_profile:` for profiles), checks what it names, writes, then appends its event (D50), so a rollback removes both. A version is `max + 1`. A profile version needs its model alias; a model alias version needs an existing, active provider. `moveProfileAliasTx` creates an absent alias with `from: null`, a stored row at once (D65; U67e feeds it to the catalogue). Payloads hold names, versions, `providerId` and `modelAlias`: `appendAudit` refuses a key containing `token`, so `params` stays out. `PROFILE_INVALID` `{ field, reason: "bad_value" }` and `PROFILE_EXISTS` `{ kind, name }` are the two codes beyond the card's three. Pool wrappers are not given: U67b and U67d write several rows in one transaction.
5. **Run pins.** `RUN_COLUMNS` gains `pins`, so create, get, list and transition read it; `toRunRecord` sets it only for a non-empty object; `INSERT_RUN` writes `JSON.stringify(run.pins ?? {})`; `assertNewRun` refuses a `pins` that is not a plain object; the memory store copies it. Taking the pin is U68's (`startRun` calls `pinsFor`).

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact).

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

## Frozen tests

After U66 the literals are 24 migration files and 62 paths; this unit adds one migration and no route (25 files, 62 paths).

- `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` line 178 (the message too), `reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` line 101, `reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` lines 112, 118, 153: `24` becomes `25`.

These hold unedited (run): `src/runs/store/schema.test.ts`, `run-repository.test.ts`, `store-contract.test.ts`, `isolation.test.ts`, `src/main.conventions.test.ts::C-d150bfa4`, `src/api/people-openapi.test.ts::C-fb2cd0d1`, `src/main.runs.test.ts::C-6b84132d`, `src/db/prepare.test.ts::C-58e0ebf0`, `test/arch`.

## UNVERIFIED and verification

No criterion is stack-only and no provider wire shape is used. Not run: the shapes `delivered-shapes.md` gives of U63's provider store and U66's `Price`. Ran (Node 24.22.2, scratch implementation on main@65a542e3 with the SQL of `0630` and `0660` and U63's provider store added, so its counts are 25 files and 57 paths): every row of both plans, `tsc` and `eslint` on the new files, and the whole suite with the frozen edits (tests that need `web/`, `e2e/` or git fail in the scratch copy and read none of these literals; `C-aebcc921` fails there because U63's own frozen edit is not in it). Each of these fails a row: either advisory lock removed; the model head read after its answer; the llm alias pattern widened to 32 characters; `pins` left out of the memory or database insert.
