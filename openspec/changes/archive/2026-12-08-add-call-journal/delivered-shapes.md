# Delivered shapes taken by add-call-journal

Merged code at main@65a542e3 (`file:line`), except the last block, read from the in-plan folders.

```ts
// src/tenancy
tx.ts:6,8,14   type TenantPool = Pick<pg.Pool, "connect">;  type TenantTx = Pick<pg.PoolClient, "query">;  withTenantTx<T>(pool, ctx, fn: (tx) => Promise<T>): Promise<T>   // BEGIN, set_config('app.tenant_id', ctx.tenantId, true), COMMIT; a bad ctx throws TenancyError TENANT_INVALID before any query
context.ts:7   interface TenantContext { readonly tenantId: string; readonly reviewProfile: "solo" | "team" }   errors.ts:12 class TenancyError   (index.ts exports them and checkTenancyCatalog)
// src/api
route.ts:25,280,436   interface ResourceRef;  defineRoute(server, def) (auth { kind: "session" }, action, resource, schema, errors, handler);  listDefinedRoutes(server): DefinedRoute[] { method, url, auth, action, errors }
pagination.ts:52,82,91   readPage(query): { limit: number; cursor: string | null } (limit 1 to 200, default 50);  startAfter(binding, cursor): CursorPosition | null;  paginate(rows, { limit, keyOf, cursor }): { items, next_cursor }   // next_cursor only when rows.length > limit
cursor.ts:5,7,26,101,115   type CursorPosition = readonly (string | number)[];  interface KeyMaterial { reveal(): string };  1 to 4 entries, each a number or a string of at most 256 characters, the encoded cursor at most 1024 characters;  deriveCursorKey(engineKey);  encodeCursor(key, { tenantId, scope, position })
flow-common.ts:12,54,66,70,78,82   PAGE_QUERY;  pageSchema(item);  unavailable() 503 AUTHZ_UNAVAILABLE;  engineKeyRequired() 503 ENGINE_KEY_REQUIRED;  cursorInvalid() 400 CURSOR_INVALID;  notFound() 404 NOT_FOUND
run-views.ts:250   runResource(tenantId: string, run: RunRecord): ResourceRef   // type Run, attrs owner_team and initiator: what `read_run` is decided on
run-decisions.ts   registerRunDecisionRoutes: the model of the route (resource loader, `paginate` over limit + 1 rows, a six-digit UTC time in the cursor)
openapi.ts:52,162   operationIdOf: `GET /api/v1/runs/:runId/llm-calls` gives get_api_v1_runs_runId_llm_calls; x-ursitoare-auth, x-ursitoare-errors (sorted), x-ursitoare-action
// src/runs, src/audit, src/db, src/main.ts
runs/store/run-repository.ts:154,203   runRepository.create(tx, ctx, run: NewRun, at: Date), .get(tx, ctx, runId): Promise<RunRecord | null>   (NewRun: runs/store/types.ts:45)
audit/query.ts:57   isUtcTime(text): boolean   (exported by audit/index.ts:26)
db/partitions.ts:245   ensurePartitions(ownerPool, clock: { now(): Date }, opts?): Promise<{ created: string[]; skipped: string[] }>   // a table commented 'partition: month' gets partitions <table>_pYYYYMM, one back and three ahead by default
main.ts:35,458   registerRunDecisionRoutes is imported and called inside the guarded try with { pool: database?.appPool ?? null, engineKey: config.engineKey }
```

Database: `0310_run_data.sql:15-52` `run` has primary key `(tenant_id, run_id)`, and `lineage_id` is the first run's id (`src/interpreter/start.ts:100`). `0110_policy_decision.sql:17-24` is the pattern (range partition, `partition: month` comment, `_default` partition, `ENABLE` and `FORCE ROW LEVEL SECURITY`, policy `<table>_isolation` on `tenant_id = current_setting('app.tenant_id', true)`, `GRANT SELECT, INSERT`); `src/tenancy/catalog.ts` checks tenant-leading keys, tenant-scoped foreign keys, forced security, that policy text and no partition grant to the app role. `0340_effect_intent.sql:22-32` is the trigger pattern (plpgsql with `SET search_path = pg_catalog, pg_temp`, `RAISE ... ERRCODE = 'U3401'`, `BEFORE UPDATE ... FOR EACH ROW`), tested by `src/runs/intents/schema.test.ts`. The migration directory holds 22 files; after U63 it holds 23 and the OpenAPI document lists 61 paths (U63's four).

Test support (merged): `withTestDatabase` (`test/support/pg.ts:280`; `ownerPool`, `appPool`, `close`), `seedTwoTenants` (`tenants.ts:8`: `tenant_a`, `tenant_b`), `seedFlowActors` (`flow-actors.ts:23`), `createTestSession` (`api-session.ts:13`), `installPep` (`src/api/pep.ts:42`), `buildServer` (`src/api/server.ts:28`), `createPolicyEngine`, `defaultSrcDir` (`src/pdp/policy-engine.ts:49`, `fragments.ts:72`), `fixedClock`, `sequentialIds` (`src/core/clock.ts:11`, `ids.ts:63`), `OPENAPI_FILE`, `servedOpenApiText` (`test/support/openapi-docs.ts`).

In-plan, read from the folders: `add-gateway-streaming` (U63a) gives `CallTag.callId?: string`, accepted when it matches `/^[A-Za-z0-9._:-]{1,512}$/` and sent as `x-ursitoare-call`. `add-llm-providers` (U63) creates `src/llm/index.ts` (the export lines of `errors.ts` and `providers.ts`; this unit adds its own).
