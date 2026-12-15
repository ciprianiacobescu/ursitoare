# Delivered shapes taken by add-context-sources

Declarations from the merged code (`file:line`); only what a test or the code of this change uses.

```ts
// src/audit, src/core, src/tenancy
audit/append.ts:19,81             appendAudit(tx: TenantTx, ctx: TenantContext, event: AuditEventInput, opts?: { clock?: Clock }): Promise<{ seq: bigint; hash: string }>;  appendAuditCommitted(pool: TenantPool, ctx, event, opts?)   // the second opens its own tenant transaction
audit/event.ts:5,199              interface AuditEventInput { eventType; actor; target?: { kind; id }; payload?: Record<string, unknown>; ... }; a payload key containing password, secret, token, apikey or credential is refused; a payload over 32,768 bytes throws AuditError AUDIT_EVENT_INVALID { reason: "payload_too_large" }
audit/query.ts:4,121              interface AuditEventFilter { eventType?; targetId?; ... };  listAuditEvents(pool, ctx, q: { filter?: AuditEventFilter; order: "asc" | "desc"; limit: number }): Promise<AuditEventRecord[]>   // seq, at, eventType, actor, target, payload
audit/errors.ts:13                class AuditError extends Error { code; details }
core/clock.ts:1,11, ids.ts:6,61,63  interface Clock { now(): Date }; fixedClock(iso); interface IdSource { next(prefix: string): string }; systemIds; sequentialIds(seed = 0) gives `<prefix>_00000000-0000-7000-8000-<12 hex digits of the counter>`
tenancy/tx.ts:6,8,14, context.ts:7  TenantPool = Pick<pg.Pool, "connect">; TenantTx = Pick<pg.PoolClient, "query">; withTenantTx(pool, ctx, fn);  TenantContext { tenantId; reviewProfile };  catalog.ts:269  checkTenancyCatalog(pool): Promise<CatalogViolation[]>
db/migrations/0260_block_registry.sql:16-21, registry/block-store.ts:111  the policy and grants that 0710 copies; the advisory lock `pg_advisory_xact_lock(hashtextextended('ursitoare:block_import:' || $1::text, 0))`
// src/api
api/route.ts:41,280,436           defineRoute(server, def): a session route implies UNAUTHENTICATED, FORBIDDEN, AUTHZ_UNAVAILABLE (CSRF_INVALID for a non-GET), not VALIDATION_FAILED or NOT_FOUND;  listDefinedRoutes(server): { method; url; action; errors }[]
api/admin-page.ts:65              pageRows(rows, page: { limit; cursor }, binding: { key: CursorKey | null; tenantId; scope }, keyOf): Page<T>   // key null with a cursor or an extra row: 503 ENGINE_KEY_REQUIRED
api/pagination.ts:17,52,82        PAGE_QUERY_SCHEMA; readPage(query): { limit; cursor } (limit 1 to 200, default 50; else 400 VALIDATION_FAILED `querystring/limit`); startAfter(binding, cursor) (400 CURSOR_INVALID for a tampered cursor)
api/idempotency.ts:14,221         IDEMPOTENCY_HEADER_SCHEMA; respondIdempotent({ pool, clock }, req, reply, fn: (tx) => Promise<{ status; body }>)   // replay carries `idempotent-replayed: true`; another body under the key: 422 IDEMPOTENCY_KEY_REUSED
api/errors.ts:11, cursor.ts:101   class ApiError(status, code, message, details?);  deriveCursorKey(engineKey: KeyMaterial | null): CursorKey
api/error-codes.ts:1,44,48        ERROR_CODES (27 entries); isRegisteredCode(code); unregisteredRouteErrors(routes): string[]
pep.ts:42, audit-routes.ts:488    installPep(server, { pool; engine; clock; publicBaseUrl }); registerAuditRoutes(server, { pool; clock; engineKey })   // GET /api/v1/audit takes event_type and target_id, action read_audit
api/decision.ts:84                a refused route check appends `authz.denied` (target { kind: "action", id }) and answers 403 FORBIDDEN with details.decisionId
// src/pdp, src/grants
pdp/actions.ts:39,58,119          interface ContextsWithFields; defineAction(name, resources, cedarContext, capability): ActionSpec { cedar; resources; capability; context };  `start_run: defineAction("start_run", ["Tenant", "Flow"], "{ trigger_type?: String }", true)`: the precedent for an optional context member; read_context and register_context_source exist with context `{}`
pdp/policy-engine.ts:49, fragments.ts:18,72, principal.ts:70,90   createPolicyEngine({ srcDir, tenantPolicies?: { id, layer: "tenant", text }[], clock, ids, logger }): Promise<PolicyEngine> (check(req): { decision; reasons; errors }, allowedActions(principal, names)); loadPolicyFragments(srcDir); defaultSrcDir(); userEntity(p), tenantEntity(id)
pdp/index.ts:33-46                `export type { ..., InvokeToolContext, StartRunContext } from "./contexts.ts"`: the line that gains `ReadContextContext`
pdp/platform.ts:4                 `platform-cross-tenant-forbid` denies a principal of another tenant every action
grants/args.ts:264                usesWholeArgs(texts: readonly string[]): boolean   // true for a backslash, a bare `context` or an `args` not followed by a member access
// test support
test/support/pg.ts:208,280, tenants.ts:8, flow-actors.ts:23, api-session.ts:13, openapi-docs.ts:13,29   withTestDatabase(): { appPool; ownerPool; close() }; seedTwoTenants(db): { a, b }; seedFlowActors(db, ctx, [{ subject, roles, teams }], clock); createTestSession(db, ctx, subject, clock): { cookie, userId, csrfToken }; OPENAPI_FILE, servedOpenApiText()
```
