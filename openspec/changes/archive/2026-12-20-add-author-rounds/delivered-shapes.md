# Delivered shapes taken by add-author-rounds

Merged code at main@40e07ddf (`file:line`), then the M9 shapes with their `main:` tags. Only what the code or a test of this change uses.

```ts
// merged
registry/flows/versions.ts:62,185  saveFlowVersion(tx, ctx, { flowId, format, text, requestedBy? }, { kind: "user", userId }, opts?): Promise<{ version: { number; hash; state; requestedBy: string | null }; created: boolean }>;  getVersion(tx, ctx, flowId, hash): Promise<{ text; state; ... } | null>
registry/flows/validate.ts:17      validateVersion(tx, ctx, { flowId, hash, catalogue }, actor, opts?)   // rewrites validation, validated_at and the stamp of any version
registry/flows/flows.ts:152,203    createFlow(tx, ctx, { name, ownerTeam }, actor, opts?);  getFlow(tx, ctx, flowId): Promise<{ ownerTeam; latest: { hash; ... } | null } | null>
registry/block-store.ts:209        listBlockVersions(tx, ctx, { limit: 1..201; after? }): Promise<{ ref; def: { effect; description?; input; output } }[]>
authoring/validate/validate.ts:81  validateFlowText(text, format, catalogue): { ok; errors: Issue[]; warnings: Issue[] }   // Issue { layer; code; node: string | null; path; message }
authoring/format/parse.ts:125      parseFlowText(text, format): { ok: true; doc } | { ok: false; error }
api/idempotency.ts:43,72,112       idempotencyKeyOf(req);  requestDigestOf({ method, route, params, query, body });  withIdempotency({ pool, tenant, clock }, { userId }, key, digest, fn: (tx) => { status; body }): Promise<{ status; body; replayed }>
api/decision.ts:19,42              buildPolicyRequest(principal, action, ref);  enforce(request, pepDeps, action, ref)   // records the decision, writes authz.denied, throws 403
pdp/log.ts:104                     recordDecision(tx, ctx, decision, req, extra?: { runId?; nodeId? }): Promise<boolean>
api/pep.ts:12                      PepDeps { pool; engine: PolicyEngine | null; clock; publicBaseUrl }   // server.ursitoarePep.deps
api/principal-loader.ts:6          createPrincipalLoader(pool): (ctx, userId) => Promise<PrincipalEntity | null>
grants/policy-sets.ts:300          currentPolicySet(pool, ctx): Promise<{ version; grantIds: string[] } | null>
grants/store.ts:426                listGrants(pool, ctx, { limit: 1..201; after: string | null }): Promise<{ grant: { id; subject; tool }; status }[]>
registry/block-store.ts:82         importCatalogue(pool, ctx, { [ref]: BlockImport }, actor, opts?): Promise<ImportReport>   // at most 200 blocks per call
test/support                       seedFlowActors(db, ctx, [{ subject, roles, teams }], clock): { [subject]: userId };  importCatalogue over readCatalogueDocument().blocks (20 blocks);  withTestDatabase
```

```ts
// M9 (declarations exactly as the specs give them; each `main:` tag gives the merged path:line)
export class LlmError extends Error { readonly code: LlmErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code: LlmErrorCode, message: string, details?: Record<string, string>) } <!-- main: src/llm/errors.ts:18 -->
export function getLlmProvider(pool: TenantPool, ctx: TenantContext, id: string): Promise<LlmProviderRecord | null>; <!-- main: src/llm/providers.ts:210 -->
export interface LlmRequest { model: string; system: string; messages: readonly LlmMessage[]; maxTokens: number; temperature?: number; jsonSchema?: JsonSchema | null } <!-- main: src/llm/types.ts:10 -->
export interface LlmResult { text: string; snapshotReported: string | null; usage: { inputTokens: number; outputTokens: number } | null; stopReason: string | null } <!-- main: src/llm/types.ts:33 -->
export async function collectEvents(events: AsyncIterable<LlmEvent>): Promise<LlmResult>; <!-- main: src/llm/types.ts:46 -->
export function invokeLlmRequest(input: { ctx: TenantContext; principal: PrincipalEntity; flow: { id: string; ownerTeam: string }; nodeId: string; nodeKind: string; providerId: string; region: string; modelAlias: string; modelProfile: string | null; taint: readonly string[]; egress: Egress | null }): PolicyRequest; <!-- main: src/llm/request.ts:5 -->
export interface LlmCallDeps { pool: TenantPool; policy: Pick<PolicyEngine, "check">; gateway: Gateway; adapters: AdapterTable; services: { resolveProvider(ctx: TenantContext, id: string): Promise<{ serviceId: string; origin: string } | null> }; providers: { get(ctx: TenantContext, id: string): Promise<LlmProviderRecord | null> }; clock: Clock } <!-- main: src/llm/egress.ts:30 -->
export interface LlmCallInput { ctx: TenantContext; principal: PrincipalEntity; flow: { id: string; ownerTeam: string }; nodeId: string; nodeKind: string; providerId: string; modelAlias: string; modelProfile: string | null; taint: readonly string[]; runId: string; request: LlmRequest } <!-- main: src/llm/egress.ts:45 -->
export interface PreparedCall { provider: LlmProviderRecord; built: BuiltRequest; bodyDigest: string; decisionId: string } <!-- main: src/llm/egress.ts:59 -->
export async function prepareCall(deps: LlmCallDeps, input: LlmCallInput): Promise<PreparedCall>;   // a denial throws LlmError LLM_DENIED { decisionId, reasons } <!-- main: src/llm/egress.ts:93 -->
export interface SendOptions { callId: string; attempt: number; limits?: Partial<StreamLimits>; signal?: AbortSignal } <!-- main: src/llm/egress.ts:221 -->
export interface LlmCallOutcome { decisionId: string; status: number; events: AsyncIterable<LlmEvent>; cancel(): Promise<void> } <!-- main: src/llm/egress.ts:228 -->
export async function sendCall(deps: LlmCallDeps, prepared: PreparedCall, send: SendOptions): Promise<LlmCallOutcome>; <!-- main: src/llm/egress.ts:235 -->
export interface Price { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string } <!-- main: src/llm/price.ts:1 -->
export function priceOf(usage: { inputTokens: number | null; outputTokens: number | null }, price: Price | null): { costMicros: number | null; currency: string | null }; <!-- main: src/llm/price.ts:15 -->
export interface CallKey { lineageId: string; nodeId: string; effectSeq: number; turn: number; attempt: number; generation: number } <!-- main: src/llm/journal.ts:12 -->
export function callId(key: CallKey): string;   // "<lineageId>:<nodeId>:<effectSeq>:<turn>:<attempt>:<generation>" <!-- main: src/llm/journal.ts:42 -->
export interface ModelAliasVersionRecord { version: number; providerId: string; region: string; model: string; snapshot: string; price: Price; retireOn: string | null; createdBy: string; createdAt: string } <!-- main: src/llm/model-store.ts:19 -->
export interface ModelAliasRecord { alias: string; currentVersion: number; updatedBy: string; updatedAt: string; versions: readonly ModelAliasVersionRecord[] } <!-- main: src/llm/model-store.ts:31 -->
export function getModelAlias(pool: TenantPool, ctx: TenantContext, alias: string): Promise<ModelAliasRecord | null>; <!-- main: src/llm/model-store.ts:477 -->
export interface ProfileRecord { name: string; versions: readonly ProfileVersionRecord[]; aliases: readonly { alias: string; version: number; updatedBy: string; updatedAt: string }[] } <!-- main: src/llm/profile-store.ts:29 -->
export function listProfiles(pool: TenantPool, ctx: TenantContext): Promise<ProfileRecord[]>; <!-- main: src/llm/profile-store.ts:406 -->
export function parseProfileRefCopy(text: string, field: "profile" | "model_profile"): ProfileRefCopy | undefined; <!-- main: src/llm/profile-ref.ts:9 -->
export interface PinnedProfile { ref: string; profileName: string; profileAlias: string; profileVersion: number; modelAlias: string; modelVersion: number; providerId: string; model: string; snapshot: string; region: string; price: Price; retireOn: string | null; params: { temperature?: number; max_tokens?: number }; schemaRetries: number; onJournalMismatch: "fail" | "live" } <!-- main: src/llm/profiles.ts:12 -->
export function resolveProfile(deps: PinDeps, ctx: TenantContext, ref: ProfileRefCopy, flowId: string | null): Promise<PinnedProfile>;   // throws ProfileError <!-- main: src/llm/profiles.ts:80 -->
export function effectiveProfileRef(node: { profile?: unknown; model_profile?: unknown }): { field: "profile" | "model_profile"; text: string; key: string }; <!-- main: src/authoring/format/catalogue.ts:110 -->
export function startFakeLlm(opts?: FakeLlmOptions): Promise<FakeLlm>;   // FakeLlm { readonly origin: string; calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[] (callHeader, system, user); addRule(rule: FakeLlmRule): void; setDefaults(d: { headerDelayMs?: number; cadenceMs?: number }): void; reset(): void; close(): Promise<void> }; FakeLlmReply { text?; usage?: { input: number; output: number }; status?: number; headerDelayMs?: number; ... } <!-- main: test/support/fake-llm/index.ts:93 --> <!-- main: test/support/fake-llm/index.ts:84 --> <!-- main: test/support/fake-llm/index.ts:19 -->
export function aliasGrantSources(): LlmExtraSources;   // the rig passes one to createPolicyRuntime as extraSources <!-- main: src/llm/alias-grants.ts:105 -->
export function compileAliasGrant(tenantId: string, grant: AliasGrantRecord): { id: string; text: string } | null;   // permit (principal in Role::"<role>", action == Action::"invoke_llm", resource is Block) when { context.args has "model_alias" && context.args["model_alias"] == "<alias>" }; <!-- main: src/llm/alias-grants.ts:38 -->
export function loadRegistryCatalogue(pool: TenantPool, ctx: TenantContext, extension?: CatalogueExtension): Promise<Catalogue>;  export const profileCatalogueExtension: CatalogueExtension; <!-- main: src/registry/catalogue.ts:66 --> <!-- main: src/llm/profile-catalogue.ts:3 -->
// main.ts (add-profile-validation): the unexported profileAwareCatalogue(pool) returns (ctx) => loadRegistryCatalogue(pool, ctx, <the extensions>) <!-- main: src/main.ts:135 -->
```

In plan: `add-llm-author` gives the names of the block under its Interfaces given (shown with it); `add-context-sources` gives `listContextSources(tx, ctx, { limit, after? }): Promise<ContextSourceView[]>` (`uri`, `title`, `state`; retired sources included, ordered by uri); `add-context-validation` makes the registry catalogue answer `contextSource` and gives `composeCatalogueExtensions(...extensions): CatalogueExtension` and `contextCatalogueExtension: CatalogueExtension`; `add-policy-lint` gives `lintFlow`, `lintTargets`, `LintInput`, `LintFinding`. The gateway literal of `main.ts` (`createGateway(config.egress, ...)`, `defaultAdapters()`, `createServiceResolver(pool)`) comes from `add-llm-port` <!-- main: src/main.ts:483 -->; the stack's alias `haiku-fast` and profile `default@production` from `add-models-seed` <!-- main: test/support/e2e-stack/models-part.ts:193 --> (the rig builds its own); the fake stack's rules, which U73 extends, from `add-fake-llm-stack` <!-- main: test/support/fake-llm/stack-rules.ts:17 -->; the activation-only forbid from `add-trifecta-gate` <!-- main: src/pdp/platform.ts:20 -->.
