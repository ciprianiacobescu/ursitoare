# Delivered shapes taken by add-profile-validation

Merged code at main@65a542e3 (`file:line`), except the last paragraph, which is read from the in-plan folders named there.

```ts
// src/authoring
format/catalogue.ts:16,34-42,44-70   interface ModelProfileDef { ref: string };  interface Catalogue { block(ref); modelProfile(ref: string): ModelProfileDef | undefined; role(name); delegateTarget(target, workflow); flow(ref, major); delegateWorkflows?(target) };  emptyCatalogue answers undefined to all five;  parseVersionedRef(ref)
format/index.ts:43-45                export type { ..., Catalogue }; export { emptyCatalogue, parseVersionedRef }   (src/authoring/index.ts re-exports the format index whole)
validate/l2.ts:92-98                 const profile = (id, node) => { const ref = node.model_profile; if undefined return; if not a string or catalogue.modelProfile(ref) === undefined: s.err("L2", "L2_UNKNOWN_MODEL_PROFILE", id, nodePath(id, "/model_profile"), `model profile "${String(ref)}" does not exist`) }   (47 codes; whole.test.ts:112-132 pins 115 invalid and 29 valid case files)
// src/registry
catalogue.ts:15-18,20,55             interface RegistryCatalogue extends Catalogue { blockRefs(); roleNames() };  registryCatalogue(blocks: readonly BlockVersion[], roles: readonly string[]): RegistryCatalogue (modelProfile() answers undefined);  loadRegistryCatalogue(pool, ctx): Promise<Catalogue> (one withTenantTx: listAllBlockVersions, listRoles)
flows/validate.ts:38-44              validateVersion: the version is "validated" when validateFlow(..., input.catalogue).ok, else "draft"
// src/api, src/interpreter, src/main.ts
api/flow-routes.ts:37                FlowApiDeps { pool: TenantPool | null; clock; engineKey; catalogueFor?: ((ctx: TenantContext) => Promise<Catalogue>) | undefined }
api/flow-versions.ts:207-209         the validate route uses deps.catalogueFor(tenant) when given, else loadRegistryCatalogue(pool, tenant);  interpreter/types.ts:130 InterpreterDeps.catalogueFor: (ctx: TenantContext) => Promise<Catalogue>
main.ts:65,332,383-384               import { loadRegistryCatalogue }; registerFlowRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey }) (pep.pool is null without a database); const catalogueFor: InterpreterDeps["catalogueFor"] = (ctx) => loadRegistryCatalogue(database.appPool, ctx) inside the database guard
// src/tenancy, test
tenancy/tx.ts:5-16                   TenantPool = Pick<pg.Pool, "connect">; TenantTx = Pick<pg.PoolClient, "query">; withTenantTx(pool, ctx, fn)
test/support                         withTestDatabase (pg.ts:280), seedTwoTenants (tenants.ts:8), seedFlowActors (flow-actors.ts:23), createTestSession (api-session.ts:13); src/main.mockruns.test.ts models a main test (openDatabase, bindInterpreter, inspectServers hooks)
```

In-plan, read from the folders: `add-model-profiles` (U67) creates `src/llm/profile-ref.ts` (`parseProfileRefCopy(text, field)`, `effectiveProfileKey(node)`), migration `0670_model_profiles.sql` (`model_alias_version`, `model_alias`, `node_profile_version`, `node_profile_alias`), `createModelAliasTx(tx, ctx, alias, input, actor, deps)`, `createProfileVersionTx(tx, ctx, name, input, actor, deps)` and `moveProfileAliasTx(tx, ctx, name, alias, version, actor, deps)` (a first binding answers `from: null`) and the export lines of `src/llm/index.ts`. `add-llm-providers` (U63) gives `registerLlmProviderTx(tx, ctx, input, actor, deps)` of `src/llm/providers.ts`.
