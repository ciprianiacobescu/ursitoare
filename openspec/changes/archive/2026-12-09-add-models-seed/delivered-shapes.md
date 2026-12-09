# Delivered shapes taken by add-models-seed

Merged code at main@65a542e3 (`file:line`); declarations are copied, `…` elides unused members. The in-plan names are in the last block, read from their folders (the tests use them as written there).

```ts
// test/support/e2e-stack (merged)
part.ts:3,19,25,34             class E2eStackError(code, message, details) { code; details }; interface PartHandle { env; api?; close(): Promise<void> }; type PartContext = Readonly<{ name; dataDir; engineOrigin; controlOrigin; env; handles: ReadonlyMap<string, PartHandle> }>; interface E2eStackPart { name; start(ctx): Promise<PartHandle>; beforeReset?(ctx): Promise<void>; seed?(ctx): Promise<void> }
database-part.ts:24,61         const E2E_TENANT_NAME = "E2E tenant"; function databaseApi(handles): { host; port; database; ownerUrl }   // throws STACK_PART_MISSING { part: "database" }
egress-part.ts:77              function egressApi(handles): { fake: FakeEgress }   // STACK_PART_MISSING { part: "egress" }
tools-part.ts:58               function toolsApi(handles): { tools: FakeTools }   // STACK_PART_MISSING { part: "tools" }
oidc-part.ts:102               function oidcApi(handles): { fake: FakeOidc }   // fake.issuer is the issuer a routed tenant's tenant_idp row names
tool-servers-part.ts:49-137    seed(context): the pool (max 1) on the owner URL, a vault writer, per tenant (ORDER BY tenant_id COLLATE "C") the guard `SELECT 1 FROM ursitoare.tenant_idp WHERE tenant_id = $1 AND issuer = $2 LIMIT 1` inside withTenantTx (lines 87-97), then rows written only when absent, actor { kind: "system", id: "e2e-seed" }; pool.end() in finally
discover.ts:53                 function discoverParts(dir?): Promise<E2eStackPart[]>   // file-name order from parts/NN-name.ts, one prefix and one name each
parts/52-tool-servers.ts       one line: export { toolServersPart as part } from "../tool-servers-part.ts";
// test/support (merged)
crash/cluster.ts:59,163        startCrashCluster(parts); withDedicatedCluster<T>(fn: (cluster: { ownerUrl; … }) => Promise<T>): Promise<T>   // starts and seeds every part, no engine
fake-egress/index.ts:46,68     interface StoredCredential { tenantId; serviceId; authScheme; headerName: string | null; targetUrl; keyVersion: number; callerActorId; identity };  interface FakeEgress { brokerUrl; proxyUrl; vaultUrl; brokerServiceToken; vaultAdmin: { identity; token }; addUpstream(host, origin); credentials(): StoredCredential[]; requests(): ForwardedRequest[]; clearRecords(); close() }   // clearRecords leaves the stored credentials, so a re-put after a reset takes the next key version
// src (merged)
credentials/resolver.ts:29     seedServiceId(tenantId: string, toolServerId: string): string   // UUIDv8 of sha256("ursitoare-service:<tenantId>/<id>"): ("ten_00000000-0000-7000-8000-000000000001", "llm:fake_llm") gives ac48eded-13ac-8beb-ba80-03bb2a146c4d
credentials/types.ts:48        interface CredentialDeps { pool: TenantPool; vault: VaultWriter; ids: IdSource; clock: Clock }
credentials/provision.ts:56    provisionCredentialTx(tx: TenantTx, deps: CredentialDeps, ctx: TenantContext, input: ProvisionInput, actor: AuditEventInput["actor"]): Promise<CredentialRecord>   // vault put first (putVerified), then the row and the event, all on tx
gateway/vault.ts:103           createVaultWriter(config: { url; identity; token: Secret }, deps: { logger }): VaultWriter;  gateway/tenant.ts:3 mintkeyTenantId(tenantId: string): string
config/secret.ts:10            class Secret;  core/clock.ts:5 systemClock: Clock;  core/ids.ts:61 systemIds: IdSource;  db/pool.ts:56 createPool(source: string, opts?: { max?; applicationName? }): pg.Pool;  observability/logger.ts:47 createLogger({ level: "silent" | … })
tenancy/tx.ts:14               withTenantTx<T>(pool: TenantPool, ctx: TenantContext, fn: (tx: TenantTx) => Promise<T>): Promise<T>;  tenancy/bootstrap.ts:55 ensureDefaultTenant(pool, name): Promise<TenantContext>   // tenant A is ten_00000000-0000-7000-8000-000000000001
identity/tenant-idp.ts:16      provisionTenantIdp(pool, ctx, { issuer; organization }): Promise<…>   // routes a tenant to an issuer
grants/policy-sets.ts:274      currentPolicySet(pool: TenantPool, ctx: TenantContext): Promise<PolicySetRecord | null>   // null when no set is stored
```

In-plan names (U62, U62b, U63, U67, U67c; read in their folders):

```ts
// add-fake-llm-provider (U62) and add-fake-llm-stack (U62b)
test/support/fake-llm/index.ts   FAKE_LLM_ORIGIN = "https://llm.fake.test"; FakeLlm.calls(): FakeLlmCall[] with { shape; host; authSeen: "x-api-key" | "authorization" | "none"; ruleId: string | null; status: number; … }   // the value of a credential header is never kept
test/support/e2e-stack/llm-part.ts  llmPart: E2eStackPart (name "llm", after "egress"; registers llm.fake.test behind the fake egress, no seed); llmApi(handles): { llm: FakeLlm }   // STACK_PART_MISSING { part: "llm" }; the rule extract-inv-1001 answers a user text holding INV-1001
// add-llm-providers (U63)
src/llm/providers.ts   registerLlmProviderTx(tx, ctx, input: { id; kind: "anthropic" | …; origin; local?; region; noKeyNeeded? }, actor: { kind: "user" | "service" | "system"; id: string }, deps: { clock }): Promise<LlmProviderRecord>;  registerLlmProvider(pool, ctx, input, actor, deps);  listLlmProviders(pool, ctx): Promise<LlmProviderRecord[]>;  getLlmProvider(pool, ctx, id): Promise<LlmProviderRecord | null>   // LlmProviderRecord { id; kind; origin; local; region; state; noKeyNeeded; registeredBy; registeredAt }; the event is llm_provider.registered
src/credentials        provisionCredentialTx takes { llmProviderId, authScheme, headerName, value, serviceId? } for a provider (exactly one of toolServerId and llmProviderId) and writes credentials.provisioned; listProviderCredentials(pool, ctx, llmProviderId?): Promise<CredentialRecord[]>   // listCredentials answers tool-server rows only; a provider record has toolServerId null and llmProviderId
// add-model-profiles (U67)
src/llm/model-store.ts    createModelAliasTx(tx, ctx, alias, { providerId; model; snapshot; price: { inputMicrosPerMtok; outputMicrosPerMtok; currency }; retireOn? }, actor, { clock }): Promise<ModelAliasRecord>;  getModelAlias(pool, ctx, alias): Promise<ModelAliasRecord | null>   // ModelAliasRecord { alias; currentVersion; updatedBy; updatedAt; versions: { version; providerId; region; model; snapshot; price; retireOn; createdBy; createdAt }[] }; event llm.model_alias_created
src/llm/profile-store.ts  createProfileVersionTx(tx, ctx, name, { modelAlias; params?; schemaRetries?; onJournalMismatch?; notes? }, actor, { clock }): Promise<ProfileVersionRecord>;  moveProfileAliasTx(tx, ctx, name, alias, version, actor, { clock }): Promise<{ name; alias; from: number | null; to: number }>;  listProfiles(pool, ctx), getProfile(pool, ctx, name): Promise<ProfileRecord | null>   // ProfileRecord { name; versions: { version; modelAlias; params; schemaRetries; onJournalMismatch; notes; createdBy; createdAt }[]; aliases: { alias; version; updatedBy; updatedAt }[] }; defaults {} / 2 / "fail" / null; events llm.profile_version_created, llm.profile_alias_moved
src/llm/profiles.ts      resolveProfile(deps: { pool }, ctx, ref: { kind: "profile_alias"; name; alias } | { kind: "model_profile"; name }, flowId: string | null): Promise<PinnedProfile>   // PinnedProfile has the 15 members of the pin in test-plan row R1
// add-model-grants (U67c)
src/llm/alias-grants.ts  createAliasGrantTx(tx, ctx, { subject: { kind: "role"; role } | { kind: "user"; userId }; modelAlias }, actor, { clock; ids }): Promise<AliasGrantRecord>;  listAliasGrants(pool, ctx): Promise<AliasGrantRecord[]>   // revoked rows too;  compileAliasGrant(tenantId, grant): { id; text } | null;  aliasGrantDeployed(tenantId, grant, current: readonly { id; text }[]): boolean;  AliasGrantRecord { id (^alias_grant_[0-9a-f]{12}$ from systemIds); subject; modelAlias; state; createdBy; createdAt; revokedAt };  event llm.alias_grant_created
```
