# Delivered shapes taken by add-arg-precision

Declarations from the merged code at main@65a542e3 (`file:line`), read in the file named; only what a test or the code of this change uses. No change of this plan gives a name used here. `src/...` paths are relative to the repository root.

```ts
// src/grants/args.ts (M6, U49 add-policy-deploy)
args.ts:35        toolArgTypes(blocks: readonly BlockDef[]): Readonly<Record<string, ToolArgType>>   // names matching ^[a-z][a-z0-9_]{0,63}$, not url or url_host, sorted, at most 256
args.ts:65-67     type CedarArgs = { ok: true; args: ToolArgs; unconstrained: string[] } | { ok: false; arg: string; reason: "type" | "precision" | "reserved" }
args.ts:99-152    toCedarArgs(args: JsonValue, types: Readonly<Record<string, ToolArgType>>): CedarArgs
                  // args not a plain object: arg "" reason "type" (:103); an own url_host: arg "url_host" reason "reserved" (:104);
                  // each name of `types` that args holds is converted: a decimal needs a number of at most 4 decimals and |n| <= 922337203685477, else "precision", a non-number is "type" (:110-118);
                  // url: a string with a parsable host, else arg "url" reason "type" (:120-131); every other key is listed in `unconstrained` and not sent (:133-140)
// src/pdp (M0, M1)
pdp/cedar-schema.ts:4,63   type ToolArgType = "String" | "Long" | "Bool" | "decimal" | "Set<String>"; buildSchema(opts?: { toolArgs?: Readonly<Record<string, ToolArgType>> }): string  // buildSchema({ toolArgs: {} }) equals buildSchema()
pdp/platform.ts:20-24,26-31  PLATFORM_SOURCE: PolicySource { id: "pdp/platform", layer: "platform", text }; PLATFORM_POLICY_IDS (4 ids)
pdp/fragments.ts:18,72     loadPolicyFragments(srcDir: string): Promise<PolicySource[]>  // every <srcDir>/<module>/policy/*.cedar as { id: "<module>/policy/<file>", layer: "platform", text }; defaultSrcDir(): string
pdp/digest.ts:97-101       policySetVersionOf(schema: string, sources: readonly PolicySource[]): string  // sha256 over the schema text and the sources sorted by id (id, layer, text)
pdp/policy-engine.ts:49    createPolicyEngine(opts: { srcDir; tenantPolicies?; toolArgs?; clock; ids; logger; instanceId? }): Promise<PolicyEngine>  // policies [PLATFORM_SOURCE, ...fragments, ...tenantPolicies]; schema buildSchema({ toolArgs }); a tenant source needs layer "tenant"
// src/grants (U49, U50)
grants/policy-runtime.ts:16-20     interface PolicyRuntime { readonly engine: PolicyEngine; toolArgs(tenantId: string): Promise<Readonly<Record<string, ToolArgType>>>; reload(tenantId: string): Promise<void> }
grants/policy-runtime.ts:22-31     StoredPolicySet { tenantId; version; source; grantIds: string[]; tenantSources: { id: string; text: string }[]; toolArgs: Record<string, ToolArgType>; deployedBy; deployedAt }
grants/policy-runtime.ts:33-41     RuntimeInternals { srcDir; clock; ids; logger; instance }; runtimeInternals: WeakMap<PolicyRuntime, RuntimeInternals> (set at :238)
grants/policy-runtime.ts:54         readCurrentSet(tx: TenantTx, tenantId: string): Promise<StoredPolicySet | null>
grants/policy-runtime.ts:92-98     createPolicyRuntime(deps: { pool: TenantPool | null; srcDir: string; clock: Clock; ids: IdSource; logger }): Promise<PolicyRuntime>
grants/policy-runtime.ts:111-132   loadEntry(tenantId): null pool or no row -> { engine: base, toolArgs: {} }; else the engine is built with tenantPolicies = stored.tenantSources (layer "tenant") and toolArgs = stored.toolArgs, which is also the entry's toolArgs (:125,:131)
grants/policy-runtime.ts:226-237   runtime = { engine, toolArgs(tenantId) -> {} for a null pool or an id outside TENANT_ID_PATTERN, else (await entryFor(tenantId)).toolArgs, reload }
grants/policy-sets.ts:19-26,28-32  PolicySetRecord { tenantId; version; source; grantIds; deployedBy; deployedAt }; PolicyValidation { ok; policySetVersion: string | null; problems: { stage: string; ids: string[]; message: string }[] }
grants/policy-sets.ts:34-44        class PolicyDeployError extends Error { code: "POLICY_INVALID"; problems }
grants/policy-sets.ts:46-51        MAX_SOURCE_CHARS 65536, MAX_ACTIVE_GRANTS 500, SOURCE_ID "tenant/source"
grants/policy-sets.ts:98-103       interface Candidate { validation; sources: PolicySource[]; grantIds: string[]; argTypes }   // not exported
grants/policy-sets.ts:113-120      validatePolicySet(runtime, pool, ctx, source): Promise<PolicyValidation>  // internalsOf(runtime) throws TypeError("not a policy runtime made by createPolicyRuntime") first
grants/policy-sets.ts:122-200      buildCandidate: reads all grants; limit problem ids [tenant/source, grants] (:138-141); parse problem for U+0000 or a lone surrogate (:143); argTypes = toolArgTypes(blocks) (:147); grant sources "grants/<id>" (:152-163); the tenant source { id: "tenant/source", layer: "tenant" } when non-empty (:165); reserved: tenant-source policy ids starting "grant_" (:167-172); engine load errors by PdpError stage, the "grant_" ids dropped for stage "policy" (:176-196)
grants/policy-sets.ts:213-272      deployPolicySet(runtime, pool, ctx, source, actor, opts?): Promise<PolicySetRecord>  // inserts sources as tenant_sources [{ id, text }], argTypes as tool_args; audit "policy.deployed" payload { version, grantIds } (:262); then runtime.reload
grants/policy-sets.ts:274-277      currentPolicySet(pool, ctx): Promise<PolicySetRecord | null>
grants/policy-sets.ts:279-301      pendingGrantCount(pool, ctx): Promise<number>  // active grants not in the set + revoked grants in it + active grants whose compileGrant text over current.toolArgs differs from tenant_sources["grants/<id>"]; every active grant when there is no set
grants/index.ts:24-35               exports CedarArgs (type), toolArgTypes, toCedarArgs, PolicyRuntime (type), createPolicyRuntime, PolicySetRecord and PolicyValidation (types), PolicyDeployError, validatePolicySet, deployPolicySet, currentPolicySet, pendingGrantCount
// src/api (U13, U14, U49b)
api/policy-routes.ts:17-21,95-109   interface PolicyApiDeps { pool: TenantPool | null; runtime: PolicyRuntime | null; clock: Clock }; registerPolicyRoutes(server, deps); GET /api/v1/policies answers { current, pendingGrants: await pendingGrantCount(pool, tenant) } (:106); an unexpected error is 500 INTERNAL
// src/runtimes (U50)
runtimes/invoke/path.ts:32-48,135-137  denied(call, ctx, reason, extra: Record<string, string> = {}): InterpreterError  // INTERPRETER_TOOL_DENIED, message `tool call of "<node>" is not permitted (<reason>)`, details { reason, ...extra } plus hook; authorize reads types = await look(deps.policy.toolArgs(tenantId)) and throws denied(call, ctx, "args_unconvertible") when toCedarArgs is not ok
// test support
test/support/invoke-runs/harness.ts:95-121,217   HarnessWrap ({ policy?, tools?, services?, principals?, loadVersion?, catalogueFor?, gateway?, calls?, code? }); InvokeHarness { ctx; pool; runtime: PolicyRuntime; path: InvokePath; start(key, input, runId): Promise<RunRecord>; deploy(source): Promise<PolicySetRecord>; grant(spec): Promise<GrantRecord>; decisions(runId): Promise<PolicyDecisionRecord[]>; hashes; close(); ... }; invokeHarness(wrap?): Promise<InvokeHarness>
test/support/pg.ts:280, tenants.ts:8   withTestDatabase(opts?): Promise<TestDatabase> (appPool, ownerPool, close()); seedTwoTenants(db): Promise<{ a: TenantContext; b: TenantContext }> (tenant_a, tenant_b)
// frozen fixtures reused (src/runtimes/invoke/policy-runs.db.test.ts:16-55,94-141; copied, not imported)
G_LOOKUP, G_PAY { subject: { kind: "role", role: "author" }, tool, scope, args: [] }; FORBID (a forbid on acme.create_payment@1 that names context.args "amount"); PAY { tool: "acme.create_payment@1", args: { vendor_id: "V-ACME", amount: 2450, currency: "EUR", reference: "inv-1" }, nodeId: "pay", effectSeq: 0 }; ctxOf(runId, taint, approvals): StepContext; authorizeFor(h, runId, taint, approvals, amount)
```
