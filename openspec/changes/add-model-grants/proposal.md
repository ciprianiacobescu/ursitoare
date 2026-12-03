## Why

A fresh tenant cannot call a model: no shipped policy permits `invoke_llm`, so the model nodes of M9 stay refused until an admin says who may use which model. An alias grant says it: a role or one user may call one model alias. It compiles to one `invoke_llm` permit that joins the tenant's policy set at the next deploy, and the Policies page must show that a grant, or its revocation, is still waiting for that deploy.

Observable result: carol (`tenant_admin`) posts `{ subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" }` to `/api/v1/model-grants` and gets 201 with `id` `alias_grant_<12 hex>` and `deployed: false`; `GET /api/v1/policies` shows `pendingGrants` 1 and an author's `invoke_llm` for `haiku-fast` is still denied; after a deploy `pendingGrants` is 0, the grant reads `deployed: true`, the `policy.deployed` event lists it in `extraIds` and the author's request is allowed with the grant id as the reason, while `opus-big` and every other principal stay denied; a revocation shows `pendingGrants` 1 until the next deploy, then the permit is gone.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: alias grants, their compile function and store, the provider of extra sources, the three routes and the visibility of the deploy state. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/alias-grants.ts`, `src/api/model-grant-routes.ts`, migration `0676_llm_alias_grant.sql` and six test files. Capability `model-grants` ADDED (seven requirements). No requirement of another capability is modified: everything sits behind the extra-source seam of `add-arg-precision`.
- Edited by name: `src/llm/index.ts` and `src/api/index.ts` (export lines), `src/main.ts` (the provider passed to `createPolicyRuntime` and `registerPolicyRoutes`, the route registration), `docs/api/openapi.json` (regenerated) and five frozen tests. No API error code, Cedar action or fragment, dependency, module edge or web change.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `MAX_ACTIVE_ALIAS_GRANTS` holds 256, a stub imports only types: `actor` is typed structurally so that the `llm` stub imports nothing from `audit`). Not scaffolded: migration `0676_llm_alias_grant.sql`; the export lines of `src/llm/index.ts` (task 3.1) and `src/api/index.ts` (task 4.1); the `src/main.ts` edits and the regenerated `docs/api/openapi.json` (task 5.1); the frozen-test edits (red steps).
- **Depends on** (in plan): U69b `add-arg-precision` (`ExtraPolicySources`, `currentExtraSources`, `pendingGrantCount` with its third argument, `PolicyApiDeps.extraSources`, `usesWholeArgs`); U67 `add-model-profiles` (the `model_alias` table, `createModelAliasTx`); U63 `add-llm-providers` (`LlmError`, `registerLlmProviderTx`, the edge `llm -> audit`); U63c `add-llm-call-path` (`invokeLlmRequest`, the schema attribute `LlmArgs.model_alias`); U66 `add-call-journal` (`Price`, in the alias fixtures). Merged units are restated in `delivered-shapes.md`.
- **Frozen tests** (five; `design.md` § Frozen tests): `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals`, `test/support/stack/reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` and `test/support/stack/reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` (25 migration files become 26, five lines, task 1.1); `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` (62 paths become 64, task 5.1). Ledger: base 25 files and 62 paths, after this unit 26 and 64.
- **Rulings:** S2 (default-deny `invoke_llm`; a grant compiles to a permit), D7 (no API error code), D8 (no action), D30 (a grant takes effect at the next deploy, visibly), D31 (the split from U67), D50 (the store appends its own event).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

**Interfaces taken:** the names of `delivered-shapes.md`, merged and in plan. Later units: U67d seeds a grant through `createAliasGrantTx`; U70a reads the routes.

## Out of scope

The grants page of the web (U70a); a deploy of its own (the existing policy routes deploy); grants per flow, per node or with a budget; a grant for a profile or a provider; deleting a grant row; a Cedar action or fragment; a shipped `invoke_llm` permit.
