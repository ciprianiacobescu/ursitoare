# Delivered shapes taken by add-context-validation

Merged code at main@40e07ddf (`file:line`), except the lines that end in a `main:` tag: those are the M9 shapes as merged, the tag giving the `path:line`. `add-context-sources` (U71, in plan) gives the names of the last paragraph.

```ts
// src/authoring (main)
format/catalogue.ts:34,44    interface Catalogue { block; modelProfile; role; delegateTarget; flow; delegateWorkflows?(target) };  emptyCatalogue: frozen, its lookups answer undefined
format/index.ts:37-45        the `export type { ..., Catalogue, ProfileRef } from "./catalogue.ts"` line (gains ContextSourceDef);  authoring/index.ts:3 re-exports it whole
validate/schema.ts:12,21-35  TUNING = { profile, skills, skill_mode, context: objectArray, context_budget: { type: "object" }, budget: { type: "object", additionalProperties: false, properties: { max_calls, max_cost_micros } } }, spread into the four LLM kinds and agent
validate/l1.ts:16,161,213    AJV_CODE maps the Ajv keywords to L1_*; a `required` or `additionalProperties` path ends with the member;  checkL1(doc, s): the loop at :243 over `instructions` and `goal` gives L1_REF_NOT_ALLOWED
validate/l2.ts:63,92,139-169 checkL2(doc, catalogue, s): helper `profile`; the cases llm.extract, llm.generate (:139), llm.decide (:143) and agent (:169) call it
validate/diagnostics.ts:502  renderDiagnosticsDoc()
taint/capabilities.ts:49,95,239,266   privateSite(at, tool);  addContext(sites, id, node): a tier that is not "approved" is a reads_untrusted site at /nodes/<id>/context/<i>;  capabilityEvidence(flow, catalogue);  flowCapabilities;  validate/taint-checks.ts:129 raises W_LETHAL_TRIFECTA from it
registry/catalogue.ts:20-77  CatalogueExtras { profileRefs };  registryCatalogue(blocks, roles, extras?);  loadRegistryCatalogue(pool, ctx, extension?)
registry/flows/validator-version.ts:5,19, validate.ts:17  validatorVersionOf(tx, ctx, flowId, hash);  isValidationStale(state, validatorVersion);  validateVersion stamps VALIDATOR_VERSION when ok;  api/test-run-routes.ts:116 registryVersionLoader(pool) adds stale: true
validate/catalogue-file.ts:101 catalogueFromJson(text): Catalogue (no contextSource)
test/support: flow-cases/index.ts:38,60 flowCases(group), caseCatalogue();  error-codes.ts:2 EXPECTED_ERROR_CODES;  catalogue/loader.ts:85 loadTestCatalogue();  pg.ts:280 withTestDatabase();  tenants.ts:8 seedTwoTenants(db);  mock-run-seed.ts:27 seedMockRunFlows(db, ctx, clock)
// the M9 shapes (`main:` tags)
registry/catalogue.ts   interface CatalogueExtras { readonly profileRefs: readonly string[] };  type CatalogueExtension = (tx: TenantTx, ctx: TenantContext) => Promise<CatalogueExtras>  <!-- main: src/registry/catalogue.ts:20 -->
registry/catalogue.ts   registryCatalogue(blocks, roles, extras?: CatalogueExtras);  loadRegistryCatalogue(pool, ctx, extension?: CatalogueExtension);  modelProfile answers { ref } for a member of extras.profileRefs  <!-- main: src/registry/catalogue.ts:26 -->
llm/profile-catalogue.ts   export const profileCatalogueExtension: CatalogueExtension  <!-- main: src/llm/profile-catalogue.ts:3 -->
main.ts   unexported profileAwareCatalogue(pool) = (ctx) => loadRegistryCatalogue(pool, ctx, profileCatalogueExtension): the catalogueFor of registerFlowRoutes (undefined without a database) and of the interpreter deps  <!-- main: src/main.ts:135 -->
validate/version.ts   VALIDATOR_VERSION = 3  <!-- main: src/authoring/validate/version.ts:7 -->
validate/codes.ts   FLOW_ERROR_CODES has 48 entries, L2_DECIDE_ABSTAIN_UNKNOWN at index 35 right after L2_DECIDE_CASE_EXTRA, L3 from slice(36); 63 diagnostics; 116 invalid case files  <!-- main: src/authoring/validate/codes.ts:1 -->
validate/diagnostics.ts   the entry of L2_DECIDE_ABSTAIN_UNKNOWN (summary and fix as in the scenario "The document covers every code")  <!-- main: src/authoring/validate/diagnostics.ts:291 -->
```

The restated requirement texts come from `add-llm-decide` and `add-profile-validation`, which restated them first. <!-- main: openspec/specs/interpreter/spec.md:143 -->

From `add-context-sources` (`src/registry/context-store.ts`): `headsOfContextSources(tx, ctx): Promise<ContextHead[]>`, `ContextHead { uri; dataClass: "public" | "private"; retired: boolean }` (every source in uri order, `retired` the flag of the head version), `registerContextSourceTx(tx, ctx, { uri, title, ownerTeam, dataClass?, text }, actor, opts?)`, `retireContextSourceTx(tx, ctx, { sourceId }, actor, opts?)` (the fixtures of the DB rows) and `ContextActor { kind: "user" | "service" | "system"; id }`.
