# Delivered shapes taken by add-profile-editing

Merged code at main@65a542e3 (`file:line`); the last paragraph is read from the in-plan folders.

```ts
// src/api
route.ts:25,41,280                   interface ResourceRef { type; id; tenantId; attrs? };  interface RouteDef { method; url; auth; action?; resource?(req): Promise<ResourceRef | null>; schema; errors; handler };  defineRoute(server, def): a null resource is 404 before the policy check (pep.ts:64-67); a denial is 403 FORBIDDEN with one `authz.denied` event (decision.ts:84)
idempotency.ts:14,112,221            IDEMPOTENCY_HEADER_SCHEMA;  withIdempotency(...);  respondIdempotent({ pool, clock }, req, reply, fn(tx): Promise<{ status; body }>): runs fn in one tenant transaction with or without a key and replays a stored answer with `Idempotent-Replayed: true`
admin-page.ts:65  pagination.ts:17,52   pageRows(rows, page, { key, tenantId, scope }, keyOf) (sorts by keyOf);  PAGE_QUERY_SCHEMA;  readPage(query)
flow-common.ts:18,54,70,78,82,86     FLOW_PARAMS;  pageSchema(item);  engineKeyRequired(), cursorInvalid(), notFound();  flowIdOf(request)
flow-routes.ts:67,92                 private flowRef(tenantId, flowId, ownerTeam): ResourceRef { type: "Flow", attrs: { owner_team: entityRef("Team", scopedId(tenantId, ownerTeam)), reviewed: false } };  the loader inside registerFlowRoutes (flowOwnerTeam, then flowRef)
credential-routes.ts:164,201         actorOf(principal): AuditEventInput["actor"];  the local context(request) throws AUTHZ_UNAVAILABLE (503) without a pool, tenant or principal
errors.ts:11                         class ApiError(status, code, message, details?)
// src/registry, src/tools, src/credentials
registry/flows/flows.ts:17,38,203,218,231   type VersionState "draft" | "validated" | "tested" | "reviewed" | "published" | "deprecated";  VersionDetail { ...; canonical: unknown };  flowOwnerTeam(tx, ctx, flowId): Promise<string | null>;  listFlows(tx, ctx, { limit, after?, filter: { sql, values } }): Promise<{ flows; next }> (filter { sql: "true", values: [] } selects all)
registry/flows/versions.ts:185,212   getVersion(tx, ctx, flowId, hash): Promise<VersionDetail | null>;  listVersions(tx, ctx, { flowId, limit, after? }): Promise<{ versions: VersionSummary[]; next }>, newest first (both exported by registry/index.ts:22)
interpreter/start.ts:45              a run may start any version whose state is not "draft"
tools/types.ts:32  tools/store.ts:600   interface ToolServerRecord { id; origin; tools: { name; effect; ref: string | null }[]; ... };  listToolServers(pool, ctx, { limit, after }): Promise<ToolServerRecord[]>
credentials/types.ts:7  store.ts:41  interface CredentialRecord { id; toolServerId; ... };  listCredentials(pool, ctx): Promise<CredentialRecord[]>
// src/audit, src/tenancy, src/pdp, src/authoring
audit/append.ts:19  event.ts:5,18   appendAudit(tx, ctx, event, opts?);  interface AuditEventInput { eventType; actor: { kind: "user" | "service" | "system"; id }; target?; payload? } (a payload key containing password, secret, token, apikey or credential is refused; at most 32,768 bytes);  audit/hash.ts:30 formatAt(at: Date)
tenancy/tx.ts:5-16                   TenantPool = Pick<pg.Pool, "connect">;  TenantTx = Pick<pg.PoolClient, "query">;  withTenantTx(pool, ctx, fn)
pdp/actions.ts:93  values.ts:21  principal.ts:66   edit_profile (capability, on Tenant);  entityRef(type, id);  scopedId(tenantId, localId)
authoring: canonical.ts:119 stableStringify(value);  catalogue.ts:34 interface Catalogue { block(ref): { effect } | undefined; modelProfile; role; delegateTarget; flow };  types.ts:234 interface Flow { nodes: { [id: string]: FlowNode } }
registry/policy/flows.cedar:1-7      author edit_flow and team read_flow, both `when { principal in resource.owner_team }`;  blocks.cedar:1-8 read_registry for tenant_admin, author, approver;  pdp/fragments.ts:18 loads src/<module>/policy/*.cedar as platform sources
main.ts:314,332,333                  registerCredentialRoutes;  registerFlowRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey });  registerOpenApiRoute(server, { version: VERSION })
// test/support
flow-actors.ts:23 seedFlowActors(db, ctx, [{ subject, roles, teams }], clock): Promise<{ [subject]: userId }>;  mock-run-seed.ts:27 seedMockRunFlows(db, ctx, clock) (team finance; flows pay-once and rf-1-core, rf-1-core validated);  catalogue/loader.ts:85 loadTestCatalogue();  api-session.ts:13 createTestSession;  pg.ts:280 withTestDatabase (appPool: 4 connections);  tenants.ts:8 seedTwoTenants
```

`rf-1-core` (`test/support/catalogue/flows/rf-1-core.yaml`): `fetch_invoice` (read), `extract` (`llm.extract`, no profile field), `lookup_vendor` (read), `normalize` (code), `classify` (`llm.decide`, cases to `pay` and `notify_rejection`), `pay` (`erp.create_payment@1`, pay), `notify_rejection` (`mail.send@1`, send). Base counts: 22 migration files, 57 OpenAPI paths.

In-plan, read from the folders: `add-llm-providers`: `registerLlmProviderTx(tx, ctx, input, actor, deps)`, `LlmError` (`code`, string `details`), migration `0630` (`llm_provider.region` pattern `^[a-z][a-z0-9-]{0,31}$`, UPDATE granted), the edge `llm` -> `audit`; `add-authority-differ`: `authorityFactsOf(flow, catalogue, resolvers)`, `diffAuthority({ before, after, reconfirmations, subject })`, `AuthorityDiff { diffHash; flags; details; reconfirmations; widens; needsOwnerConfirmation }`, `DiffSubject`, `AuthorityFlag`, synchronous `FactResolvers { egressHostsOf; credentialOf; residencyOf; behaviourOf }`; `add-call-journal`: `Price`; `add-model-profiles`: `moveModelAliasTx` (`{ alias, from, to }`), `moveProfileAliasTx` (`{ name, alias, from: number | null, to }`), `getModelAlias`, `getProfile`, `listModelAliases`, `listProfiles`, `resolveProfile`, `ConfirmationReader`, `ProfileError`, `PinnedProfile`; `add-profile-validation`: `effectiveProfileRef(node)` and the unexported `profileAwareCatalogue(pool)` of `src/main.ts`; `add-arg-precision`: `usesWholeArgs(texts)`.
