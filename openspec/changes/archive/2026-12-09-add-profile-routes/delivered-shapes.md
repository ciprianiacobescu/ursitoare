# Delivered shapes taken by add-profile-routes

Merged code at main@65a542e3 (`file:line`), except the last paragraph, read from the in-plan folders named there.

```ts
// src/api
route.ts:41,280                      interface RouteDef { method; url; auth; action?; resource?; schema; errors; handler };  defineRoute(server, def): a denial is 403 FORBIDDEN with one `authz.denied` event (decision.ts:84)
idempotency.ts:14,221                IDEMPOTENCY_HEADER_SCHEMA;  respondIdempotent({ pool, clock }, req, reply, fn(tx): Promise<{ status; body }>): runs fn in one tenant transaction with or without a key and replays a stored answer with `Idempotent-Replayed: true`
admin-page.ts:65  pagination.ts:17,52   pageRows(rows, page, { key, tenantId, scope }, keyOf) (sorts by keyOf);  PAGE_QUERY_SCHEMA;  readPage(query)
flow-common.ts:54                    pageSchema(item)
credential-routes.ts:164,201         actorOf(principal): AuditEventInput["actor"];  the local context(request) throws AUTHZ_UNAVAILABLE (503) without a pool, tenant or principal
// src/audit, src/tenancy, src/registry, src/authoring
audit/append.ts:19  event.ts:5,18    appendAudit(tx, ctx, event, opts?);  interface AuditEventInput { eventType; actor: { kind: "user" | "service" | "system"; id }; target?; payload? } (a payload key containing password, secret, token, apikey or credential is refused; at most 32,768 bytes)
tenancy/tx.ts:5-16                   TenantPool;  TenantTx;  withTenantTx(pool, ctx, fn)
registry/flows/flows.ts:17,231  versions.ts:185,212   type VersionState (draft | validated | tested | reviewed | published | deprecated);  listFlows, listVersions, getVersion (canonical documents of the non-draft versions)
authoring: canonical.ts:119 stableStringify(value)
main.ts:314,332,333                  registerCredentialRoutes;  registerFlowRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey });  registerOpenApiRoute(server, { version: VERSION })
// test/support
flow-actors.ts:23 seedFlowActors;  mock-run-seed.ts:27 seedMockRunFlows (team finance; flows pay-once and rf-1-core);  api-session.ts:13 createTestSession;  pg.ts:280 withTestDatabase (appPool: 4 connections);  tenants.ts:8 seedTwoTenants
```

Base counts: 22 migration files, 57 OpenAPI paths. After `add-profile-editing`: 27 and 68.

In-plan, read from the folders: `add-profile-editing` (U67b): `lockMovesTx(tx, ctx)`, `holdTx`, `confirmTx`, `releaseTx`, `heldRowsTx`, `headVersionTx`, `src/api/profile-diff.ts` (`DiffChange`, `DiffDeps`, `EditingApiDeps`, `SettledMove`, `AffectedFlow { flowId; flags; needsConfirmation; diffHash; firstBinding? }`, `settleMoveTx(tx, deps, ctx, change, by, clock)`, `usedBy`, `factResolvers`, `behaviourDigest`, `editingApiError`), the model and confirmation routes, `seedEditingWorld`, `editingCatalogue`; `add-model-profiles` (U67): `moveProfileAliasTx` (`{ name, alias, from: number | null, to }`), `createProfileVersionTx`, `getProfile`, `listProfiles`, `getModelAlias`, `resolveProfile`, `ConfirmationReader`, `ProfileError`, `ProfileVersionRecord`; `add-profile-validation` (U67e): `effectiveProfileRef(node)`; `add-authority-differ` (U65): `DiffSubject`, `AuthorityFlag`, `diffAuthority`.
