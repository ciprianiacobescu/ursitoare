## Context

M10 lets an LLM node read approved facts. This unit is their store: a tenant admin registers a named text, each change is a new immutable version, and the registry says who may register, who may read and what the audit trail holds. Phase 1 holds approved facts only: every source is tier `approved` and the registration is the approval. Later units (U71v, U71a, U73a) call the names below. It adds two tables, a store module, one fragment, one context type, five operations on four paths and one error code, and no Cedar action, dependency, module edge, web change or other `docs/` edit.

## Decisions

1. **The tables** (run as written on embedded Postgres; `checkTenancyCatalog` answered `[]`). Row security, the isolation policy and the grants follow `0260_block_registry.sql`.

```sql
-- src/db/migrations/0710_context_source.sql
CREATE TABLE ursitoare.context_source (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  source_id text NOT NULL CONSTRAINT context_source_id_form CHECK (source_id ~ '^ctx_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
  uri text NOT NULL CONSTRAINT context_source_uri_form CHECK (uri ~ '^resource://[A-Za-z0-9._~/-]{1,200}$'),
  title text NOT NULL CONSTRAINT context_source_title_form CHECK (char_length(title) BETWEEN 1 AND 120),
  owner_team text NOT NULL CONSTRAINT context_source_team_form CHECK (owner_team ~ '^[a-z][a-z0-9_-]{0,63}$'),
  data_class text NOT NULL DEFAULT 'private' CONSTRAINT context_source_class_form CHECK (data_class IN ('public', 'private')),
  tier text NOT NULL DEFAULT 'approved' CONSTRAINT context_source_tier_form CHECK (tier = 'approved'),
  created_by text NOT NULL CONSTRAINT context_source_creator_form CHECK (char_length(created_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL,
  CONSTRAINT context_source_pkey PRIMARY KEY (tenant_id, source_id),
  CONSTRAINT context_source_uri_key UNIQUE (tenant_id, uri));
CREATE TABLE ursitoare.context_source_version (
  tenant_id text NOT NULL,
  source_id text NOT NULL,
  version integer NOT NULL CONSTRAINT context_version_number_form CHECK (version >= 1),
  text text NOT NULL CONSTRAINT context_version_text_form CHECK (octet_length(text) BETWEEN 1 AND 32768),
  digest text NOT NULL CONSTRAINT context_version_digest_form CHECK (digest ~ '^sha256:[0-9a-f]{64}$'),
  tokens integer NOT NULL CONSTRAINT context_version_tokens_form CHECK (tokens >= 1),
  retired boolean NOT NULL DEFAULT false,
  created_by text NOT NULL CONSTRAINT context_version_creator_form CHECK (char_length(created_by) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL,
  CONSTRAINT context_source_version_pkey PRIMARY KEY (tenant_id, source_id, version),
  CONSTRAINT context_source_version_source_fkey FOREIGN KEY (tenant_id, source_id) REFERENCES ursitoare.context_source (tenant_id, source_id));
ALTER TABLE ursitoare.context_source ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY context_source_isolation ON ursitoare.context_source
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
ALTER TABLE ursitoare.context_source_version ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY context_source_version_isolation ON ursitoare.context_source_version
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.context_source TO ursitoare_app;
GRANT SELECT, INSERT ON TABLE ursitoare.context_source_version TO ursitoare_app;
```

The head of a source is its highest `version`; `retired` of the head says whether the source is retired; the unique uri key stays after a retirement.

2. **Input rules** (`CONTEXT_INVALID` `details` `{ field, reason }`, in row order):

| field | reason | refused when |
|---|---|---|
| `uri` | `bad_value` | not a string, or not `^resource://[A-Za-z0-9._~/-]{1,200}$` |
| `title` | `empty`, `too_long`, `bad_value` | 0 code points; over 120; a lone surrogate or a control character |
| `ownerTeam` | `bad_value` | not `^[a-z][a-z0-9_-]{0,63}$` |
| `dataClass` | `bad_value` | present and neither `public` nor `private` |
| `text` | `bad_value`, `empty`, `too_long`, `nul`, `surrogate`, `delimiter` | not a string; `""`; over 32,768 UTF-8 bytes; U+0000; a lone surrogate; `<approved_facts>` or `</approved_facts>` inside (the assembly unit's delimiters) |

Writers take the per-tenant lock after the input check and before their first read (the pattern of `src/registry/block-store.ts:111`), so the limits and version numbers hold under concurrent writes (T12b fails without it). No `ContextSourceError` message or detail holds the text. The id is `ids.next("ctx")`; `ids` defaults to `systemIds`.

3. **Audit.** `appendAudit` in the write's own transaction, so a rollback removes rows and event together. A payload key containing `token` is refused by `isSecretKeyName`, so the estimate's key is `estimate`.

The four events are `context.source_registered`, `context.version_added` and `context.source_retired` (target `{ kind: "context_source", id }`) and `context.assembled` (target `{ kind: "run", id: runId }`); their payloads are the spec's and none holds the text.

`recordContextAssembly` takes a pool and uses `appendAuditCommitted`: its caller, the runtime module, imports the registry but neither `tenancy` nor `audit` (`test/arch/modules.ts`).

4. **Permits.** The fragment `src/registry/policy/context.cedar` holds the two permits of the spec. In `src/pdp/actions.ts` the entry becomes `defineAction("read_context", ["Tenant"], "{ source?: String, tier?: String, digest?: String }", true)` (the precedent is `start_run`), `ContextsWithFields` gains `read_context: ReadContextContext`. The capability probe sends `context: {}`, so `/me` lists `read_context` for every member. The text follows the whole-argument rule of `add-arg-precision` (row T16).

5. **Routes** (`src/api/context-source-routes.ts`; session routes; paging as `src/api/block-routes.ts`; POSTs through `respondIdempotent`; the list answers `{ items: ContextSourceView[], next_cursor }`, the others a `ContextSourceDetail`):

| Method and path | Status | Action | Body | `errors` (besides the implied ones) |
|---|---|---|---|---|
| `GET /api/v1/context-sources` | 200 | `read_context` | `limit`, `cursor` | `CURSOR_INVALID`, `ENGINE_KEY_REQUIRED`, `VALIDATION_FAILED` |
| `POST /api/v1/context-sources` | 201 | `register_context_source` | `{ uri, title, ownerTeam, dataClass?, text }` | `ALREADY_EXISTS`, `IDEMPOTENCY_IN_PROGRESS`, `IDEMPOTENCY_KEY_REUSED`, `OPERATION_REFUSED`, `PAYLOAD_TOO_LARGE`, `VALIDATION_FAILED` |
| `GET /api/v1/context-sources/{id}` | 200 | `register_context_source` | none | `NOT_FOUND`, `VALIDATION_FAILED` |
| `POST .../{id}/versions` | 201 | `register_context_source` | `{ text }` | `CONTEXT_SOURCE_RETIRED`, `IDEMPOTENCY_*`, `NOT_FOUND`, `OPERATION_REFUSED`, `PAYLOAD_TOO_LARGE`, `VALIDATION_FAILED` |
| `POST .../{id}/retire` | 200 | `register_context_source` | `{}` | `IDEMPOTENCY_*`, `NOT_FOUND`, `VALIDATION_FAILED` |

Bodies set `additionalProperties: false` and check member types only; every value rule is the store's, so a bad value answers `fields` `[{ field: "body/<name>", message: <reason> }]`. The id path pattern is the table's `source_id` pattern. The list is ordered by uri `COLLATE "C"` (the code-unit order `pageRows` sorts by, a uri being ASCII), has the cursor scope `context_sources` and asks the store for `limit + 1` rows; its check carries no per-source fields. Store errors map: `CONTEXT_INVALID` to 400 `VALIDATION_FAILED`, `CONTEXT_EXISTS` to 409 `ALREADY_EXISTS`, `CONTEXT_NOT_FOUND` to 404 `NOT_FOUND`, `CONTEXT_RETIRED` to 409 `CONTEXT_SOURCE_RETIRED`, `CONTEXT_LIMIT` and `CONTEXT_UNCHANGED` to 422 `OPERATION_REFUSED` with `details.reason`. `createdBy` is the principal's user id.

6. **Wiring and the ledger.** `src/main.ts` calls `registerContextSourceRoutes(server, { pool: pep.pool, clock: pep.clock, ids: systemIds, engineKey: config.engineKey })` beside `registerBlockRoutes`; `src/registry/index.ts` exports every name of `context-store.ts`, `src/api/index.ts` the routes and `src/pdp/index.ts` `ReadContextContext`. The helpers `attempt`, `settle`, `reg`, `counts`, `failing` and `meet` are declared inside each test file; no `test/support` file is added.

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them (proposal § Impact). Taken: `delivered-shapes.md`.

```ts
// src/registry/context-store.ts
export type ContextSourceErrorCode = "CONTEXT_INVALID" | "CONTEXT_EXISTS" | "CONTEXT_NOT_FOUND" | "CONTEXT_RETIRED" | "CONTEXT_LIMIT" | "CONTEXT_UNCHANGED";
export class ContextSourceError extends Error { readonly code: ContextSourceErrorCode; readonly details: Readonly<Record<string, string | number>>; constructor(code: ContextSourceErrorCode, message: string, details?: Record<string, string | number>) }
export const CONTEXT_LIMITS: Readonly<{ maxSources: number; maxVersions: number; maxTextBytes: number }>;
export type ContextActor = { kind: "user" | "service" | "system"; id: string };
export interface ContextSourceView { id: string; uri: string; title: string; ownerTeam: string; dataClass: "public" | "private"; tier: "approved"; state: "active" | "retired"; currentVersion: number; createdBy: string; createdAt: string; updatedAt: string }
export interface ContextVersionView { version: number; digest: string; tokens: number; retired: boolean; createdBy: string; createdAt: string; text: string }
export interface ContextSourceDetail extends ContextSourceView { digest: string; tokens: number; versions: ContextVersionView[] }
export interface ContextHead { uri: string; dataClass: "public" | "private"; retired: boolean }
export interface ContextFact { sourceId: string; uri: string; version: number; text: string; digest: string; tokens: number; dataClass: "public" | "private"; retired: boolean; versionCreatedAt: string }
export interface ContextVersionFact { uri: string; version: number; text: string; digest: string; tokens: number }
export interface ContextAssemblyEntry { uri: string; version: number; digest: string; estimate: number; status: "included" | "absent" }
export function estimateTokens(text: string): number;
export function digestOfText(text: string): string;
export function registerContextSourceTx(tx: TenantTx, ctx: TenantContext, input: { uri: string; title: string; ownerTeam: string; dataClass?: "public" | "private"; text: string }, actor: ContextActor, opts?: { clock?: Clock; ids?: IdSource }): Promise<ContextSourceDetail>;
export function addContextVersionTx(tx: TenantTx, ctx: TenantContext, input: { sourceId: string; text: string }, actor: ContextActor, opts?: { clock?: Clock }): Promise<ContextSourceDetail>;
export function retireContextSourceTx(tx: TenantTx, ctx: TenantContext, input: { sourceId: string }, actor: ContextActor, opts?: { clock?: Clock }): Promise<{ detail: ContextSourceDetail; changed: boolean }>;
export function listContextSources(tx: TenantTx, ctx: TenantContext, page: { limit: number; after?: string | undefined }): Promise<ContextSourceView[]>;
export function getContextSource(tx: TenantTx, ctx: TenantContext, sourceId: string): Promise<ContextSourceDetail | null>;
export function headsOfContextSources(tx: TenantTx, ctx: TenantContext): Promise<ContextHead[]>;
export function readContextFacts(pool: TenantPool, ctx: TenantContext, uris: readonly string[]): Promise<Map<string, ContextFact>>;
export function readContextVersions(pool: TenantPool, ctx: TenantContext, refs: readonly { uri: string; version: number }[]): Promise<Map<string, ContextVersionFact>>;
export function recordContextAssembly(pool: TenantPool, ctx: TenantContext, input: { runId: string; nodeId: string; actor: ContextActor; entries: readonly ContextAssemblyEntry[] }): Promise<void>;
// src/pdp/contexts.ts
export interface ReadContextContext { source?: string; tier?: string; digest?: string }
// src/api/context-source-routes.ts
export interface ContextSourceApiDeps { pool: TenantPool | null; clock: Clock; ids: IdSource; engineKey: KeyMaterial | null }
export function registerContextSourceRoutes(server: FastifyInstance, deps: ContextSourceApiDeps): void;
```

Red tests import each name from the file its header names, never from an `index.ts`.

## Frozen tests

Grepped for each literal over `src`, `test`, `e2e`, `docs` and `web/src`. After the earlier units the literals read 29 migration files, 73 paths and 27 API codes; this unit moves them to 30, 77 and 28.

- `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` (the `N` assertion and its message), `reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` (`migrations applied: 29`), `reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` (`migrations: 29 applied`, two `applied: 29`): `29` becomes `30` (task 1.1).
- `src/api/error-codes.test.ts::C-96e47324 The registry holds exactly the 16 codes of the API with status and message`: the table gains `CONTEXT_SOURCE_RETIRED` (28 entries; the title is stale and stays) (task 5.1).
- `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes`: `73` becomes `77`, the messages too (task 6.1).

Held, run unedited: `src/pdp/actions.test.ts`, `emit-audit-catalogue.test.ts`, `cedar-schema.test.ts` (`C-7e0c5960`), `capabilities.test.ts`, `platform.test.ts` (`C-28aa9a7d`), `src/registry/policy.test.ts` (`C-d0096357`), `src/grants/policy-narrow.test.ts` (`C-76e24d18`), `src/api/me.test.ts`, `src/main.policy.test.ts`, `src/api/coverage.test.ts`, `test/arch` and every other `src/main.*.test.ts` (task 6.1 edits `src/main.conventions.test.ts`).

## Failure cases

A refused write throws its `ContextSourceError` and writes nothing; a throw in the audit append rolls back both rows; a repeat retire does nothing; an unknown uri or version has no entry; an empty tenant lists `[]`; a retired source's versions stay readable.

## UNVERIFIED

No criterion is stack-only and no provider is reached; every shape of `delivered-shapes.md` is main code read at the line given. Row T5c and the no-text checks of T3b follow from the rules and were not run.

## Verification

Ran on Node 24.22.2 in a scratch copy of the base tree with a scratch implementation of this design (not delivered): the rows of both plans, the Cedar rows over the shipped fragments, `usesWholeArgs`, the regenerated document (+4 paths) and the held tests with this unit's deltas applied all passed, and removing the advisory lock fails T12b.
