# Delivered shapes taken by add-llm-base-path

Merged code at main@96332d54 (`file:line`); the in-plan prerequisites are named last and their shapes are read in their folders.

```ts
// src/gateway
client.ts:125-137   mismatchField(permit, request): "method" | "host" | "path" | "bodyDigest" | undefined   // line 136: permit.path !== request.path is "path"
client.ts:141-153   unsafePath(path): boolean   // a "#" or "\" is unsafe; each "/" segment of the path before "?" is decoded, and "." or ".." (or a bad escape) is unsafe
client.ts:311       fetchImpl(`${config.proxyUrl}/${permit.serviceId}${request.path}`, ...)   // the proxy URL is the service id plus the request path
types.ts:7,14,22    CallTag { tenantId; runId; nodeId; attempt };  OutboundRequest { method; origin; path; headers; body: Uint8Array | null };  BrokerToken { serviceId; expiresAt: number }
// src/tools
origin.ts:187       validateOrigin(url: string, opts: { local: boolean }): OriginCheck   // refuses a path in the origin (reason "path"); unchanged here
// src/api
idempotency.ts:221  respondIdempotent(deps: { pool: TenantPool; clock: Clock }, req, reply, fn: (tx: TenantTx) => Promise<IdempotentResponse>): Promise<FastifyReply>
// src/audit
event.ts:18         MAX_PAYLOAD_BYTES = 32_768   // an audit payload over it is refused
// src/registry
catalogue.ts:55     loadRegistryCatalogue(pool: TenantPool, ctx: TenantContext): Promise<Catalogue>
// src/authoring/format
canonical.ts:119    stableStringify(value: unknown): string   // JSON.stringify of the value with its object keys sorted
// engine and test support used by the rows
pdp/policy-engine.ts:49   createPolicyEngine(opts: PolicyEngineOptions): Promise<PolicyEngine>   pdp/fragments.ts:72 defaultSrcDir(): string
gateway/client.ts:174     createGateway(config: EgressConfig, deps: GatewayDeps): Gateway   gateway/vault.ts:103 createVaultWriter(vault, deps)   gateway/tenant.ts:3 mintkeyTenantId(tenantId): string   config/secret.ts:10 class Secret
tenancy/tx.ts:14          withTenantTx<T>(pool, ctx, fn)   tenancy/catalog.ts:269 checkTenancyCatalog(db, opts?): Promise<CatalogViolation[]>   core/clock.ts:11 fixedClock(iso): Clock
api/server.ts:28,43       buildServer(deps): Promise<FastifyInstance>   // line 43: ajv customOptions { removeAdditional: false, allErrors: false } over Fastify's defaults, which coerce a number to a string
api/pep.ts:42             installPep(server, deps)   api/route.ts:436 listDefinedRoutes(server)   api/error-codes.ts:48 unregisteredRouteErrors(...)
test/support: pg.ts:280 withTestDatabase (appPool, ownerPool, close)   tenants.ts:8 seedTwoTenants(db)   flow-actors.ts:23 seedFlowActors   api-session.ts:13 createTestSession   fake-egress/index.ts:119 startFakeEgress({ now? })
// frozen literals on main (22 migration files, 57 paths; the ledger moves them to 28 and 72 before this unit)
test/support/stack/reset-template.test.ts:178  reset-main.test.ts:101  reset-recovery.test.ts:112,118,153   src/main.conventions.test.ts:126   src/api/people-openapi.test.ts:55
```

In-plan prerequisites (read in their folders; this folder uses only the names under Interfaces taken):

- `add-llm-providers` (U63): `LlmError`; the store and routes of `src/llm/providers.ts` and `src/api/llm-provider-routes.ts`; table `ursitoare.llm_provider` (migration `0630`) with `GRANT SELECT, INSERT` and `GRANT UPDATE (state, region)`; register checks in the order `id`, `kind`, `region`, origin, `noKeyNeeded`; the credential routes, whose vault `targetUrl` is the origin.
- `add-llm-call-path` (U63c): `prepareCall(deps, input)`, `sendCall`, `callProvider`, `LlmCallDeps`, `BuiltRequest { method: "POST"; path; headers; body }`, `collectEvents`, `anthropicProvider`, `defaultAdapters`. `prepareCall` reads the provider row (`LLM_PROVIDER_NOT_FOUND`; a state other than `active` is `LLM_PROVIDER_REFUSED` `{ reason: "disabled" }`), takes the adapter by an own-key lookup (`LLM_ADAPTER_MISSING` `{ kind }`), resolves the service, builds the request and the egress `{ method, host, path, bodyDigest, serviceId, ttlSeconds: 60 }`, checks `invoke_llm` and records the decision; a status 404 from the provider is `LLM_PROVIDER_ERROR` `{ status: "404" }`.
- `add-llm-openai-ollama` (U64): `openaiChatProvider.build(req).path` is `/v1/chat/completions`; the other adapters' paths are `/v1/responses`, `/v1/messages` and `/api/chat`.
- `add-fake-llm-provider` (U62): `startFakeLlm(opts?: FakeLlmOptions)` with `FakeLlmOptions { rules?; fallback?; strict? }`; `SHAPE_PATHS`; a request is refused in the order Host, path (404 `{"error":"not_found"}`, unrecorded), method, credentials, size, body; `FakeLlmCall.path` is the path received.
- `add-profile-editing` (U67b): `usedBy(deps: DiffDeps, ctx, change: DiffChange): Promise<FlowDiff[]>` with `DiffChange` holding `{ kind: "provider_region"; providerId; from; to }`; `lockMovesTx(tx, ctx)`; `EditingApiDeps { pool; clock; engineKey; catalogueFor }`; `DiffDeps { pool; confirmations; catalogueFor }`; `createConfirmationReader(pool)`; `seedEditingWorld` and `editingCatalogue` of `test/support/profile-editing-seed.ts`.
- `add-profile-routes` (U67f): `AUDITED_FLOWS_MAX` (50) in `src/llm/confirm.ts`.
