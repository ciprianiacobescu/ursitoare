# Delivered shapes taken by add-fake-llm-stack

Declarations from the merged code, main@65a542e3, checked line by line (`file:line`; `…` elides unused members; "edited" marks what this unit changes). Merged units: U45 (fake egress), U45b (fake tools), U49 (credentials), U61 (stack overlay), U61b (stack seeding). The in-plan names (`startFakeLlm`, `FakeLlm`, `FakeLlmRule`, `FakeLlmReply`, `FAKE_LLM_HOST`) come from U62's folder.

```ts
// test/support/stack (merged)
fakes-main.ts:11   function fakeRoute(host: string | undefined): "tools" | "mcp" | "echo" | null   // edited: gains "llm"
fakes-main.ts:26   async function startStackFakes(opts: { certFile: string; keyFile: string; port?: number; upstreams?: Partial<Record<"tools" | "mcp" | "echo", string>> }): Promise<{ port: number; close(): Promise<void> }>   // edited: upstreams gains "llm"
tls.ts:8           const FAKE_HOSTS: readonly string[] = ["tools.fake.test", "mcp.fake.test", "echo.fake.test"]   // edited
tls.ts:175,213     function createTestCa(now: Date): TestCertificate; function issueServerCertificate(ca, hosts: readonly string[], now: Date): TestCertificate
project.ts:137     function overlayProblems(config: unknown): string[]   // :167 `for (const host of ["tools.fake.test", "mcp.fake.test", "echo.fake.test"])` pushes `fakes: alias <host> is missing on egress`; edited
seed.ts:22,31      interface StackSeed { tenants; catalogue; team; groupMaps; tenantMaps; toolServer: { id: "acme"; origin: "https://tools.fake.test" } }; const STACK_SEED   // edited: both gain `llmToolServers`
seed.ts:51,58      type SeedStep = { kind: "cli"; argv } | { kind: "catalogue"; tenant } | { kind: "groupmap"; … } | { kind: "api"; as: "carol"; method: string; path: string; body: unknown }; function seedPlan(seed: StackSeed, issuer: string): SeedStep[]   // 14 steps today; edited
// test/support/e2e-stack (merged)
part.ts:3,19,25,34 class E2eStackError { code: string; details }; interface PartHandle { env; api?; close(): Promise<void> }; type PartContext = Readonly<{ name; dataDir; engineOrigin; controlOrigin; env; handles: ReadonlyMap<string, PartHandle> }>; interface E2eStackPart { name; start(ctx): Promise<PartHandle>; beforeReset?(ctx): Promise<void>; seed?(ctx): Promise<void> }
egress-part.ts:77  function egressApi(handles: ReadonlyMap<string, PartHandle>): { fake: FakeEgress }   // throws STACK_PART_MISSING { part: "egress" }
tools-part.ts:52,58 const toolsPart; function toolsApi(handles)   // the pattern llm-part.ts follows: start registers the fake on the egress and closes it when registration throws
tool-servers-part.ts:29,49,139,145  UNTRUSTED_RESULT (acme); async function seed(context) (per tenant routed to the fake issuer: register acme when absent, then its credential when absent, both as actor { kind: "system", id: "e2e-seed" }); const toolServersPart; const SEED_TOOL_SERVER = { id: "acme", origin: FAKE_TOOLS_ORIGIN, refs: ["erp.lookup_vendor@1", "erp.create_payment@1"] }   // edited
discover.ts        parts load in file-name order from test/support/e2e-stack/parts/NN-name.ts (one prefix and one name each)
// test/support (merged)
tool-surface.ts:5  function fixtureSurface(refs: readonly string[], opts?: { untrustedResult?: Readonly<Record<string, boolean>> }): ToolSurface   // tool name = the ref between the first "." and "@"; `untrusted_result` set only for a ref the map holds
fake-egress/index.ts:68,119 interface FakeEgress { brokerUrl; proxyUrl; vaultUrl; brokerServiceToken; vaultAdmin; addUpstream(host, origin): void; credentials(): StoredCredential[]; requests(): ForwardedRequest[]; close() }; startFakeEgress(opts?)
fake-egress/vault-client.ts:60 async function putCredential(vaultUrl, who: { identity; token } | null, input: VaultPutInput): Promise<{ grpcStatus: number; grpcMessage: string; keyVersion: number | null }>   // wire.ts:3 VaultPutInput { tenantId; serviceId; authScheme: number; value: Uint8Array; headerName; callerActorId; targetUrl }; authScheme 1 = API_KEY_HEADER
fake-tools/index.ts:16,18,20 FAKE_TOOLS_HOST "tools.fake.test"; FAKE_TOOLS_ORIGIN "https://tools.fake.test"; FAKE_TOOLS_KEY_HEADER "x-fake-tools-key"
// src (merged)
src/gateway/tenant.ts:3 mintkeyTenantId(tenantId: string): string
credentials/resolver.ts:29 seedServiceId(tenantId: string, toolServerId: string): string; credentials/types.ts:7 CredentialRecord { id; toolServerId; serviceId; authScheme; headerName; targetOrigin; keyVersion; provisionedBy; … }; credentials/store.ts:41 listCredentials(pool, ctx): Promise<CredentialRecord[]> (ordered by credential id)
tools/store.ts:566 getToolServer(pool, ctx, serverId); tools/surface.ts:80 surfaceRefs(serverId: string, surface: ToolSurface, taken: ReadonlyMap<string, string>): Record<string, string>   // { <tool name>: "<serverId>.<tool name>@1" }; tools/directory.ts:100 a binding resolves only when the ref starts with `<serverId>.<tool>@`
```

## Facts from the merged code

- `deploy/compose.e2e.yaml:29` holds `aliases: [tools.fake.test, mcp.fake.test, echo.fake.test]` on the `fakes` service (network `egress`); the container runs `fakes-main.ts`, whose entry starts `startStackFakes` with no upstreams.
- `prepareState` (`project.ts:640`) issues the leaf certificate for `FAKE_HOSTS` once, at the first run of a state directory, and refuses to overwrite it.
- The fake egress's proxy takes `/<service id><path>` with a broker token, drops the caller's `authorization`, sets `host` to the credential's `targetUrl` host and injects the credential under its header name (recorded as `[credential]`); `addUpstream` takes a `<label>.fake.test` host and a loopback `http` origin.
- `listCredentials` orders by credential id; a test finds a credential by `toolServerId`.
