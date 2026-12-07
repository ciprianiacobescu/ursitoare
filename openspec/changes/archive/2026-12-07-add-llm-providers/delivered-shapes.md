# Delivered shapes taken by add-llm-providers

Merged code at main@65a542e3 (`file:line`).

```ts
// src/credentials (add-credentials)
types.ts:7     interface CredentialRecord { id; toolServerId: string; serviceId; authScheme: VaultAuthScheme; headerName: string | null; targetOrigin; keyVersion: number; provisionedBy; provisionedAt: string; rotatedAt: string | null }   // ten members
types.ts:20,25 interface ServiceTarget { serviceId: string; origin: string };  interface ServiceResolver { resolve(ctx: TenantContext, toolServerId: string): Promise<ServiceTarget | null> }
types.ts:29,36,48 type CredentialsErrorCode = "CREDENTIALS_INVALID" | "CREDENTIALS_NOT_FOUND" | "CREDENTIALS_EXISTS" | "CREDENTIALS_VAULT" | "CREDENTIALS_REFUSED";  class CredentialsError(code, message, details: Record<string, string> = {});  interface CredentialDeps { pool: TenantPool; vault: VaultWriter; ids: IdSource; clock: Clock }
provision.ts:11,47,56  interface ProvisionInput { toolServerId: string; authScheme; headerName: string | null; value: string; serviceId?: string } (not exported);  provisionCredential(deps, ctx, input, actor: AuditEventInput["actor"]): Promise<CredentialRecord>;  provisionCredentialTx(tx, deps, ctx, input, actor)
   // order: checkProvision, tool_server lookup, code_block REFUSED, EXISTS checks, serviceId = input.serviceId ?? ids.next("svc"), putVerified, ids.next("cred"), INSERT, event credentials.provisioned
rotate.ts:51,56  interface CredentialChange { authScheme?; headerName? };  rotateCredential(deps, ctx, credentialId, value, actor, change?: CredentialChange): Promise<CredentialRecord>   // row lock, NOT_FOUND { credentialId }, putVerified, appendAudit credentials.rotated
validate.ts:36 checkProvision(input) (CREDENTIALS_INVALID { field, reason }); checkScheme, checkValue (a value is 1 to 4096 characters of U+0021 to U+007E)
store.ts:41      listCredentials(pool, ctx): Promise<CredentialRecord[]>   // ordered by credential_id "C"
resolver.ts:16,29 createServiceResolver(pool: TenantPool): ServiceResolver;  seedServiceId(tenantId: string, toolServerId: string): string   // UUIDv8 of sha256("ursitoare-service:<tenantId>/<id>")
vault-call.ts    putVerified(deps, ctx, input): Promise<{ keyVersion: number }>   // failures become CREDENTIALS_VAULT { reason }
// src/tools (add-tool-registry), src/gateway (add-gateway-client), src/audit
tools/types.ts:60  type OriginCheck = { ok: true; origin: string } | { ok: false; reason: "not_url" | "scheme" | "credentials" | "path" | "loopback" | "link_local" | "metadata" | "private" | "service_name" | "ipv6" }
tools/origin.ts:187  validateOrigin(url: string, opts: { local: boolean }): OriginCheck   // exported by src/tools/index.ts:15; scheme is checked first (http without local is "scheme"); loopback is refused even with local
gateway/vault.ts:9-24  type VaultAuthScheme = "API_KEY_HEADER" | "BEARER_TOKEN";  interface PutCredentialInput { tenantId; serviceId; authScheme; value: Uint8Array; headerName: string | null; callerActorId; targetUrl };  interface VaultWriter { putCredential(input): Promise<{ keyVersion: number }> }
audit/append.ts:19  appendAudit(tx: TenantTx, ctx: TenantContext, event: AuditEventInput, opts?: { clock?: Clock }): Promise<{ seq: bigint; hash: string }>
audit/event.ts:6    interface AuditEventInput { eventType: string; actor: { kind: "user" | "service" | "system"; id: string }; target?: { kind: string; id: string }; payload?: Record<string, unknown> }   // a payload key containing password, secret, token, apikey or credential is refused
// src/tenancy, src/core, src/api, test
tenancy/tx.ts:5-16  TenantPool = Pick<pg.Pool, "connect">;  TenantTx = Pick<pg.PoolClient, "query">;  withTenantTx(pool, ctx, fn)   tenancy/context.ts:7 TenantContext { tenantId; reviewProfile }   core/clock.ts:1 Clock { now(): Date }   core/ids.ts:6 IdSource { next(prefix): string }
api/route.ts:280,436 defineRoute(server, def) (auth { kind: "session" }, action, schema, errors, handler), listDefinedRoutes(server); api/idempotency.ts:14-221 IDEMPOTENCY_HEADER_SCHEMA, idempotencyKeyOf, withIdempotency(ctx: { pool, tenant, clock }, principal: { userId }, key, digest, fn(tx)): Promise<{ status; body; replayed }>, respondIdempotent({ pool, clock }, req, reply, fn(tx)); admin-page.ts:65 pageRows; pagination.ts:17,52 PAGE_QUERY_SCHEMA, readPage; flow-common.ts:54 pageSchema; cursor.ts:101 deriveCursorKey; errors.ts:11 ApiError(status, code, message, details?)
api/credential-routes.ts   private today: vaultNotConfigured, apiErrorOf, actorOf, digestKeyOf, credentialDigestOf; its rotate handler passes six arguments
arch/modules.ts:25  MODULES.llm.allowed = ["core","db","tenancy","gateway","pdp","credentials","registry","tools","observability"];  arch/rules.ts:205 checkModuleGraph(snapshot);  arch/sources.ts:62,103,162 snapshotOf(files), readSnapshot(), collectImports(file) -> ImportRef { specifier; line; typeOnly; dynamic }
```

Database: `credential_ref.tool_server_id` is NOT NULL (0480) with constraints `credential_ref_pkey`, `credential_ref_server_key`, `credential_ref_service_key`, `credential_ref_tool_server_fkey`; the app role updates `(key_version, rotated_at, auth_scheme, header_name)` only. `read_registry`: `tenant_admin`, `author`, `approver`; `manage_credentials`: `tenant_admin`.
