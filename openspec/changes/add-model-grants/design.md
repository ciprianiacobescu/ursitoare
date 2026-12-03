## Context

A fresh tenant cannot call a model: no shipped policy text permits `invoke_llm` (S2). An admin lets a role or one user call one model alias by creating an alias grant. A grant is a row that compiles to one Cedar permit, joins the tenant's policy set at the next deploy through the extra-source seam of `add-arg-precision`, and shows whether that deploy has happened. This unit adds the table, the compile function, the audited store, the provider of extra sources, three routes and the wiring in `src/main.ts`. It adds no Cedar action, API error code, fragment or web change.

## Decisions

1. **The table** (run as written; the scratch run gave `checkTenancyCatalog` `[]`). The columns, keys and grants follow `0480_credentials.sql`, plus two named table checks: `llm_alias_grant_subject_form` keeps a role reference to the role pattern and a user reference to the user pattern, and `llm_alias_grant_revoked_form` ties `revoked_at` to the state. A row that holds a quote or a slash cannot exist, so `aliasGrantSources` can never meet an identifier that `compileAliasGrant` refuses (such a row would fail every deploy of its tenant).

```sql
-- src/db/migrations/0676_llm_alias_grant.sql
CREATE TABLE ursitoare.llm_alias_grant (
  tenant_id text NOT NULL REFERENCES ursitoare.tenant (tenant_id),
  grant_id text NOT NULL CHECK (grant_id ~ '^alias_grant_[a-z0-9-]{1,48}$'),
  subject_kind text NOT NULL CHECK (subject_kind IN ('role', 'user')),
  subject_ref text NOT NULL CHECK (char_length(subject_ref) BETWEEN 1 AND 64),
  alias_name text NOT NULL,
  state text NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'revoked')),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL,
  revoked_at timestamptz,
  PRIMARY KEY (tenant_id, grant_id),
  FOREIGN KEY (tenant_id, alias_name) REFERENCES ursitoare.model_alias (tenant_id, alias_name),
  CONSTRAINT llm_alias_grant_subject_form CHECK ((subject_kind = 'role' AND subject_ref ~ '^[a-z][a-z0-9_]{0,31}$')
    OR (subject_kind = 'user' AND subject_ref ~ '^[A-Za-z0-9_-]{1,64}$')),
  CONSTRAINT llm_alias_grant_revoked_form CHECK ((state = 'revoked') = (revoked_at IS NOT NULL)));
ALTER TABLE ursitoare.llm_alias_grant ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_alias_grant_isolation ON ursitoare.llm_alias_grant
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_alias_grant TO ursitoare_app;
GRANT UPDATE (state, revoked_at) ON TABLE ursitoare.llm_alias_grant TO ursitoare_app;
```

2. **The compiled text** is the three lines of the spec. It reads the alias through `context.args has "model_alias" && context.args["model_alias"]`, the form `compileGrant` uses for tool arguments, and `LlmArgs.model_alias?` is the schema attribute of `add-llm-call-path`. The identifier patterns are copies of `src/grants/compile.ts:5-15` (`llm` may not import `grants`). **Whole-argument rule** (`add-arg-precision`): shipped and compiled Cedar text holds no backslash, follows every `context` with `.name`, `["name"]` or `has`, and every access to `args` with `.name`, `["` or `has`. Every `context` in it is followed by `.args`, and `args` by ` has` once and by `["` once; scenario "An unsafe identifier is refused…" runs `usesWholeArgs` on both compiled texts: it answers `false`, so narrowing stays on, also for a role `context`, an alias `long-context` or a tenant `acme-context`, whose words sit in strings that `usesWholeArgs` removes first (D84; C6 runs three such texts). The identifier patterns keep a quote, a backslash and any space out of the text. `policyTokens` reads the text word by word, so a role, user id or alias spelled like a decimal tool argument keeps that argument typed: the safe side, as before narrowing existed.
3. **Ids.** `deps.ids.next("aliasgrant")` (a prefix takes no underscore) gives `aliasgrant_<uuid>`; the grant id is `alias_grant_` plus its last 12 characters, `alias_grant_000000000001` from `sequentialIds(1)`. It matches the id pattern of the table and the extra-source pattern of `add-arg-precision`; `alias_grant_` is the prefix that unit reserves against the tenant's own source, so a tenant's hand-written policy cannot reuse a grant's policy id. The id is also the `@id` of the permit, unique in the tenant's set.
4. **The store appends its own event** in the caller's transaction (D50); `actor` is typed structurally, equal to `AuditEventInput["actor"]`, so the scaffold stub imports nothing from `audit`: a rollback removes the row and the event together (X1). `createAliasGrantTx` validates, takes `pg_advisory_xact_lock(hashtextextended('ursitoare:alias_grant:' || tenant, 0))`, checks the alias, counts the active rows (a read then an insert, safe only under the lock: R10 makes two creations meet at the count and fails without it) and inserts. The payload holds the alias and the subject kind; the row, kept after a revocation, names the subject. `revokeAliasGrantTx` locks the row (`FOR UPDATE`); a revoked grant is returned unchanged with no event. `listAliasGrants` returns revoked rows too (the `deployed` flag of a revocation not yet deployed needs them); the route pages them in memory as `GET /api/v1/credentials` does.
5. **The provider.** `aliasGrantSources()` returns `LlmExtraSources`, a structural twin of `ExtraPolicySources` (`llm` may not import `grants`): the tenant's active rows, read in one transaction and compiled in id order. `main.ts` creates it once and passes the same object to `createPolicyRuntime` and to `registerPolicyRoutes`, so a deploy, a validation and the pending count agree. A grant takes effect at the next deploy, as a tool grant does (D30).
6. **The deploy flag.** `aliasGrantDeployed(tenantId, grant, current)` is a pure function of a grant and `currentExtraSources`: an active grant is deployed when `current` holds its id with the text it compiles to, a revoked one when `current` no longer holds its id. The list reads the grants, then the current extra sources; a deploy between the two reads can show a stale flag for that one answer. A creation answers `deployed: false` (its id is new); a revocation answers the flag after the update.
7. **Routes.** Session routes in `src/api/model-grant-routes.ts`; the view of a grant is the record plus `deployed`, a type private to that file. The create route uses `respondIdempotent` (an optional `Idempotency-Key`, a replay is 201 with `idempotent-replayed: true`) as the tool-grant create route does. The body schema checks the member types and the three patterns (role, user id, alias); the route then checks the shape of the subject (`role` required and `userId` not allowed for a role, the converse for a user; `fields` entries `required` and `not_allowed`). A `LlmError` maps: `{ field: "limit" }` to 422 `OPERATION_REFUSED` `{ reason: "limit" }`; `{ field: "modelAlias", reason: "not_found" }` to 404 `NOT_FOUND` `{ modelAlias }` (the alias is pattern-checked by the schema, so echoing it is safe); other fields to 400 `VALIDATION_FAILED`. Revoke answers 404 `NOT_FOUND` `{ id }` for an unknown id or another tenant's, and 400 for a path id outside the id pattern. A reader holds `read_registry` (tenant admin, author, approver); a writer holds `deploy_policy` (tenant admin only). No new API error code (D7) and no new action (D8).
8. **Visibility.** `GET /api/v1/policies` is not edited: `add-arg-precision` counts the pending alias grants and lists `extraIds` once `main.ts` passes the provider; rows V1 to V7 and A3 prove it end to end. The web's "All grant changes are deployed." becomes true of alias grants with no web edit.
9. **Ledger.** The base is 25 migration files and 62 OpenAPI paths (`add-llm-providers` +1 and +4, `add-call-journal` +1 and +1, `add-model-profiles` +1, `add-profile-validation` none). This unit adds `0676_llm_alias_grant.sql` and two paths: 26 files and 64 paths. `src/main.runs.test.ts::C-6b84132d` (runs routes) and `src/db/prepare.test.ts::C-58e0ebf0` (partitioned tables) are not touched. New tests pin only this unit's own paths (A2), never the absolute count.

## Interfaces

Given, equal to `proposal.md`; the scaffold stubs them (proposal § Impact). Taken: `delivered-shapes.md`.

```ts
// src/llm/alias-grants.ts
export const MAX_ACTIVE_ALIAS_GRANTS: number;
export interface AliasGrantRecord { id: string; subject: { kind: "role"; role: string } | { kind: "user"; userId: string }; modelAlias: string; state: "active" | "revoked"; createdBy: string; createdAt: string; revokedAt: string | null }
export type LlmExtraSources = (pool: TenantPool, ctx: TenantContext) => Promise<readonly { id: string; text: string }[]>;
export function compileAliasGrant(tenantId: string, grant: AliasGrantRecord): { id: string; text: string } | null;
export function aliasGrantSources(): LlmExtraSources;
export function createAliasGrantTx(tx: TenantTx, ctx: TenantContext, input: { subject: AliasGrantRecord["subject"]; modelAlias: string }, actor: { kind: "user" | "service" | "system"; id: string }, deps: { clock: Clock; ids: IdSource }): Promise<AliasGrantRecord>;
export function revokeAliasGrantTx(tx: TenantTx, ctx: TenantContext, id: string, actor: { kind: "user" | "service" | "system"; id: string }, deps: { clock: Clock }): Promise<AliasGrantRecord | null>;
export function listAliasGrants(pool: TenantPool, ctx: TenantContext): Promise<AliasGrantRecord[]>;
export function aliasGrantDeployed(tenantId: string, grant: AliasGrantRecord, current: readonly { id: string; text: string }[]): boolean;
// src/api/model-grant-routes.ts
export interface ModelGrantApiDeps { pool: TenantPool | null; clock: Clock; ids: IdSource; engineKey: KeyMaterial | null }
export function registerModelGrantRoutes(server: FastifyInstance, deps: ModelGrantApiDeps): void;
```

Red tests import each name from the file its header names, never from `src/llm/index.ts` or `src/api/index.ts`. The two helpers the tests need (`meetingPool`, `failingPool`) live inside their test files.

## Frozen tests

Found by grepping each literal over the tree (`src`, `test`, `e2e`, `docs`, `web/src`). After `add-llm-providers`, `add-call-journal` and `add-model-profiles` the literals read 25 migration files and 62 paths; this unit moves them to 26 and 64. Lines are those of main.

- `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals` line 178 (`N` and its message), `reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` line 101, `reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` lines 112, 118 and 153: `25` becomes `26` (task 1.1).
- `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` line 126 and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` line 55: `62` becomes `64`, the messages too (task 5.1).

Held, run unedited: `src/grants/policy-deploy.test.ts::C-69aa2085` and `src/api/policy-routes.test.ts::C-7d079efc` (no provider, so the payload and the count are those of the base), the other `src/main.*.test.ts` that read `docs/api/openapi.json` or `main.ts`, `src/api/coverage.test.ts`, `test/arch` (the graph holds: `llm` imports `audit` since `add-llm-providers`; `api` already imports `grants` and `llm`) and `src/db`.

## Failure cases

A store that throws on a list read, a policy-set read or a write answers 500 `INTERNAL` with nothing stored (F1 to F4); two creations at the cap are serialised (R10); an unsafe role or user cannot be stored (M3) or compiled (C4); an unknown or foreign id revokes nothing (G6, H9); a repeat revocation answers the same (H8); an empty tenant lists `[]` and has pending count 0 (H10, V1); a runtime made without the provider ignores the table; a collision of a new 12-digit id with a stored one is a primary-key violation that rolls the transaction back and answers 500 `INTERNAL`, and the caller's retry takes a new id. A grant names an alias, not a snapshot: it covers whichever model the alias resolves to, and moving an alias is itself an audited act (`add-profile-editing`).

## UNVERIFIED

No criterion is stack-only and no provider wire shape is used. Read, not run: the in-plan shapes of `delivered-shapes.md`. The scratch copy built the stand-ins named below, each from its folder, so the rows use exactly what those units give: `invokeLlmRequest` of `add-llm-call-path` (`src/llm/request.ts`) and its schema line `LlmArgs.model_alias?`; the reference code of `add-arg-precision`; the stores of `add-llm-providers`, `add-call-journal` and `add-model-profiles`.

## Verification

Ran on Node 24.22.2 in a scratch copy of main@65a542e3 with those stand-ins laid over it and a scratch implementation of this design (not delivered): every row of both plans as a test, the compiled texts through `createPolicyEngine` over the shipped fragments and `usesWholeArgs`, and the whole Node suite (`src`, `test`), which failed only where the copy lacks `web/`, `e2e/` or git, on `src/credentials/schema.test.ts::C-aebcc921` (the frozen edit of `add-llm-providers` is not in it) and on two load-bound tests that pass alone. The copy's document lists 59 paths (57 plus this unit's 2) because it lacks the routes of `add-llm-providers` and `add-call-journal`; the plan's 62 and 64 come from the ledger. Removing the advisory lock fails R10; removing either `main.ts` argument (the runtime's `extraSources` or the policy routes') fails A3.
Tests follow `test-plan.md` and `test-plan-routes.md`. Every test file starts, inside each test body, with `assert.equal(typeof <function under test>, "function")`, wraps each call under test in `attempt` so a throwing stub fails by assertion, closes databases and servers in `finally`, takes every time from an injected clock and has no `.`, `[` or `::` in a test name. A database test asserts the ledger row first. No frozen test other than those named in a task is edited. Each task ends by running `pnpm run test <path>` for every test file it names or changes.
