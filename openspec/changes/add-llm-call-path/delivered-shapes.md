# Delivered shapes taken by add-llm-call-path

Merged code at main@65a542e3 (`file:line`); the in-plan prerequisites are named last.

```ts
// src/pdp
types.ts:16,22,31,33,42  Entity { uid; attrs; parents };  Egress { method; host; path; bodyDigest; serviceId; ttlSeconds: number };  Permit = Egress;  PolicyRequest { principal; action; resource; context: Record<string, unknown>; entities: Entity[]; egress?: Egress };  Decision { decision: "allow" | "deny"; decisionId; decidedAt; reasons: string[]; errors: string[]; policySetVersion; permit?: Permit }
policy-engine.ts:14,49   PolicyEngine extends Pdp (check(req): Promise<Decision>);  createPolicyEngine({ srcDir; tenantPolicies?; toolArgs?; clock; ids; logger }): Promise<PolicyEngine>   // no shipped text permits invoke_llm
principal.ts:5,66,70     PrincipalEntity { tenantId; userId; kind: "human" | "service"; roles; teams };  scopedId(t, id) = `${t}/${id}`;  userEntity(p): Entity   values.ts:21 entityRef(type, id)
log.ts:144               recordDecisionOwnTx(pool, ctx, decision, req, extra?: { runId?; nodeId? }): Promise<boolean>   // false for a repeated (tenant, decision id, decided at); ids are 1 to 128 characters
actions.ts:95-100        invoke_llm: Tenant and Block; context "{ args: LlmArgs, taint: Set<String>, provider: String, region: String, run_initiator?: User }"
contexts.ts:25           LlmArgs { model_profile?: string; tools?: string[] }   // edited here: model_alias?
cedar-schema.ts:59       "type LlmArgs = { model_profile?: String, tools?: Set<String> };"   // edited here
// src/gateway
types.ts:7,14,22,42,54   CallTag { tenantId; runId; nodeId; attempt };  OutboundRequest { method; origin; path; headers; body: Uint8Array | null };  BrokerToken;  GatewayError { code; details: Readonly<Record<string, string>> } (codes: PERMIT_FOREIGN, PERMIT_MISMATCH, TOKEN_REFUSED, UNAVAILABLE, RESPONSE_TOO_LARGE, INSECURE_BROKER, INVALID);  Gateway { requestToken; send }
digest.ts:6              bodyDigest(body: Uint8Array | null): string   // lowercase hex sha256
client.ts:174            createGateway(config: EgressConfig, deps: { clock; logger; fetch? }): Gateway   // a tag part matches /^[A-Za-z0-9._:-]{1,256}$/ and attempt is an integer from 1, else INVALID { reason: "tag" }
vault.ts:103             createVaultWriter(vault: { url; identity; token }, deps: { logger }).putCredential({ tenantId; serviceId; authScheme; value: Uint8Array; headerName; callerActorId; targetUrl })   tenant.ts:3 mintkeyTenantId(t)
// others
tenancy/tx.ts:6,8        TenantPool = Pick<pg.Pool, "connect">   context.ts:7 TenantContext { tenantId; reviewProfile }   core/clock.ts:1,11 Clock, fixedClock(iso)   core/ids.ts:63 sequentialIds(seed)   tools/index.ts:3 JsonSchema
runtimes/invoke/request.ts:100-170  invokeToolRequest: the entity pattern (user, block, flow, team) reused here
test/arch: egress-sites.ts:16 checkEgressSites(s, allowed): Violation[] (a non-listed importer and a listed path with no value import are both ARCH_EGRESS_SITE);  sources.ts:54,103,162,242 isTestFile, readSnapshot, collectImports (ImportRef { specifier; line; typeOnly }), resolveSpecifier;  rules.ts:205,381 checkModuleGraph, checkNetwork
test/support: fake-egress/index.ts:119 startFakeEgress({ now? }) (brokerUrl, proxyUrl, vaultUrl, brokerServiceToken, vaultAdmin, addUpstream, requests(), issued(), close(); a credential shows as "[credential]");  pg.ts:280 withTestDatabase (appPool, ownerPool, close);  tenants.ts:8 seedTwoTenants(db)
```

In-plan prerequisites (read in their folders): `add-llm-providers` (`LlmError` in `src/llm/errors.ts`; `LlmProviderKind`, `LlmProviderRecord` in `src/llm/providers.ts`; the resolver member `resolveProvider(ctx, id)`); `add-gateway-streaming` (`Gateway.sendStream(permit, request, token, tag, options?: { signal?; limits? }): Promise<GatewayStream>`, `GatewayStream { status; headers; body; cancel() }`, `StreamLimits`, `CallTag.callId?`); `add-arg-precision`; `add-fake-llm-provider` (`startFakeLlm`, `FakeLlm.calls()` records `callHeader`, `authSeen`, `bodySha256`).
