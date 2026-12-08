# Delivered shapes taken by add-model-grants

Declarations from the merged code at main@65a542e3 (`file:line`), read in the file named; only what a test or the code of this change uses. The in-plan names are in the last block, read from their folders.

```ts
// src/audit, src/core, src/tenancy (merged)
audit/mac.ts:4, index.ts:19       interface KeyMaterial (export type { KeyMaterial } from the audit index); the engine key of the routes
audit/append.ts:19                appendAudit(tx: TenantTx, ctx: TenantContext, event: AuditEventInput, opts?: { clock?: Clock })   // a payload key containing password, secret, token, apikey or credential is refused
audit/event.ts:5-12               interface AuditEventInput { eventType; actor: { kind: "user" | "service" | "system"; id: string }; target?: { kind; id }; payload?: Record<string, unknown>; ... }   audit/hash.ts:30  formatAt(at: Date): string   // "2026-12-01T10:00:00.000000Z"
core/clock.ts:1, ids.ts:6,10,63   interface Clock { now(): Date }; interface IdSource { next(prefix: string): string } with a prefix ^[a-z][a-z0-9]{0,15}$ (no underscore); sequentialIds(seed) gives `<prefix>_00000000-0000-7000-8000-<12 hex digits of the counter>`
tenancy/tx.ts:6,8,14              TenantPool = Pick<pg.Pool, "connect">; TenantTx = Pick<pg.PoolClient, "query">; withTenantTx(pool, ctx, fn);  tenancy/context.ts:7  TenantContext { tenantId; reviewProfile }
// src/grants (M6)
grants/compile.ts:5-15,139        IDENTIFIER { tenant: ^[A-Za-z0-9_-]{1,64}$, role: ^[a-z][a-z0-9_]{0,31}$, user: ^[A-Za-z0-9_-]{1,64}$, ... } (the llm module may not import grants, so this unit copies them); compileGrant(tenantId, grant, argTypes): PolicySource | null: null for a revoked grant, else `@id("<id>")`, `permit (<principal>, action == Action::"invoke_tool", <resource>)` and `when { ... };` joined by "\n", the principal `principal in Role::"<role>"` or `principal == User::"<tenant>/<user>"`
// src/pdp (M0, M1)
pdp/actions.ts:95                 ACTIONS.invoke_llm: resources Tenant and Block; context { args: LlmArgs, taint: Set<String>, provider: String, region: String, run_initiator?: User }
pdp/policy-engine.ts:14,49        PolicyEngine extends Pdp (check(req): Promise<Decision>); createPolicyEngine({ srcDir, tenantPolicies?: PolicySource[], toolArgs?, clock, ids, logger }): Promise<PolicyEngine>   // a tenant source is { id, layer: "tenant", text }; no shipped text permits invoke_llm
pdp/principal.ts:5,70             PrincipalEntity { tenantId; userId; kind: "human" | "service"; roles; teams }; userEntity(p): Entity;  pdp/fragments.ts  defaultSrcDir(): string
registry/policy/blocks.cedar:1-9  read_registry: tenant_admin, author, approver;  grants/policy/grants.cedar  deploy_policy: tenant_admin
db/migrations/0495_policy_sets.sql:7,9,13  policy_set (tenant_sources jsonb array of { id, text }; current boolean, one current row per tenant);  0480_credentials.sql:24-27  the row security and grant pattern copied by 0676
// src/api (M2, M6)
api/route.ts:41,280               RouteDef { method; url; auth; action?; schema; errors; handler };  defineRoute(server, def)
api/admin-page.ts:65              pageRows(rows, page, { key, tenantId, scope }, keyOf): Page<T>   // with key null and rows above the limit or a cursor: 503 ENGINE_KEY_REQUIRED
api/pagination.ts:6,8,17,52       limit default 50, maximum 200; PAGE_QUERY_SCHEMA; readPage(query)
api/idempotency.ts:14,221         IDEMPOTENCY_HEADER_SCHEMA; respondIdempotent({ pool, clock }, req, reply, fn: (tx) => Promise<{ status; body }>)   // an optional idempotency-key header; a replay carries `idempotent-replayed: true`; a key reused with another body is 422 IDEMPOTENCY_KEY_REUSED
api/flow-common.ts:54, cursor.ts:101, errors.ts:11   pageSchema(item); deriveCursorKey(engineKey); ApiError(status, code, message, details?);  api/grant-routes.ts:305-345  the tool-grant create route (respondIdempotent, 201, deploy_policy), the model followed here
main.ts:269,314,321,327           createPolicyRuntime({ pool, srcDir, clock, ids, logger }); registerCredentialRoutes; registerGrantRoutes; registerPolicyRoutes({ pool, runtime, clock })
// test support
test/support/pg.ts:280            withTestDatabase(): Promise<TestDatabase> (appPool, ownerPool, close())   tenants.ts:8  seedTwoTenants(db)
test/support/flow-actors.ts       seedFlowActors(db, ctx, [{ subject, roles, teams }], clock): Promise<{ [subject]: userId }>;  api-session.ts  createTestSession(db, ctx, subject, clock);  openapi-docs.ts  OPENAPI_FILE
```

In-plan names (read in their folders; the tests use them as written there):

```ts
// add-arg-precision (U69b)
src/grants/policy-runtime.ts   interface ExtraPolicySources { (pool, ctx): Promise<readonly { id: string; text: string }[]>; }   MAX_EXTRA_SOURCES = 256;  createPolicyRuntime deps gain extraSources?: ExtraPolicySources; a source is stored as the tenant source `extra/<id>` (id ^[a-z][a-z0-9_-]{0,63}$), ordered by id; policy ids starting `alias_grant_` are reserved against the tenant's own source
src/grants/policy-sets.ts      currentExtraSources(pool, ctx): Promise<readonly { id; text }[]>   // the `extra/` entries of the current set, prefix removed, stored order;  pendingGrantCount(pool, ctx, extra?) counts a source whose stored text is missing or differs and a stored `extra/<id>` no longer returned;  `policy.deployed` gains extraIds (id order) only when there is one
src/api/policy-routes.ts       PolicyApiDeps gains extraSources?: ExtraPolicySources;   src/grants/args.ts  usesWholeArgs(texts: readonly string[]): boolean
// add-llm-providers (U63), add-llm-call-path (U63c), add-model-profiles (U67), add-call-journal (U66)
src/llm/errors.ts              class LlmError extends Error { readonly code: LlmErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code, message, details?) }   (LLM_REQUEST_INVALID is one of its codes);  src/llm/providers.ts  registerLlmProviderTx(tx, ctx, { id, kind, origin, region }, actor, { clock })   (fixtures);  llm.allowed holds "audit"
src/llm/request.ts             invokeLlmRequest({ ctx, principal, flow: { id; ownerTeam }, nodeId, nodeKind, providerId, region, modelAlias, modelProfile, taint, egress }): PolicyRequest   // context { args: { model_alias, model_profile? }, taint, provider, region, run_initiator };  src/pdp/cedar-schema.ts  type LlmArgs = { model_profile?: String, model_alias?: String, tools?: Set<String> };
src/llm/model-store.ts         createModelAliasTx(tx, ctx, alias, { providerId, model, snapshot, price, retireOn? }, actor, { clock })   (fixtures);  migration 0670 creates ursitoare.model_alias, primary key (tenant_id, alias_name), alias_name ^[a-z][a-z0-9_-]{0,63}$ (the foreign-key target of 0676);  src/llm/price.ts  interface Price { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string }
```
