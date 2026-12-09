## Why

The closing M9 journey must find a usable model before anyone opens a page: a provider, its key, a model alias, profiles and a grant for role `author`. On the fake profile the e2e stack gets such data from a seed part, as it gets the pending server `acme` from part `52-tool-servers`. This unit adds that part.

Observable result: after the e2e stack seeds, tenant A (the e2e default tenant) and tenant B each hold provider `fake_llm` (Anthropic shape, `https://llm.fake.test`, region `eu`) with a stored key, model alias `haiku-fast`, profiles `default`, `fast` and `careful` each with `production` at version 1, and one active alias grant for role `author`; tenant C, which has no route to the fake issuer, holds none of it. `resolveProfile` for `default@production` pins `haiku-fast` version 1, snapshot `fake-haiku-2026-12-01`, region `eu`. No policy set is deployed, so the grant waits for a deploy.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the e2e part that seeds the fake provider, its key, the alias, the profiles and the author grant. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `test/support/e2e-stack/models-part.ts` and `test/support/e2e-stack/parts/66-models.ts` (one line), six test files, one row of `test/support/README.md`. Capability `e2e-models-part` ADDED (six requirements, eleven scenarios). Nothing in `src/`, no migration, no route, no API error code, no Cedar action or text, no dependency.
- Three frozen tests change because the seeded grant is one more pending policy change on the fake stack (§ Frozen tests). The `EXCLUDED_PARTS` name filter that keeps the in-process stand-in of the stack profile from running the part is U62b's (D93).
- Counts: migrations stay 26 and OpenAPI paths 64 (base after `add-model-grants`).

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch in `test/support/e2e-stack/models-part.ts`: `modelsPart` has the name `models` and a `start` that throws and no `seed`, `MODELS_SEED` holds its value, `modelsApi` throws. Not scaffolded: `test/support/e2e-stack/parts/66-models.ts` (a scaffolded part file would make every stack start fail), the `seed` member of `modelsPart`, the frozen-test edits (red step of task 2.1) and the README row.
- **Depends on:** (in plan) `add-fake-llm-stack` (U62b: `llmApi`, `llmPart`, part `65-llm`, and through `add-fake-llm-provider` the host `https://llm.fake.test`); `add-llm-providers` (U63: `registerLlmProviderTx`, `getLlmProvider`, the provider owner of `provisionCredentialTx`, `listProviderCredentials`); `add-model-profiles` (U67: the alias and profile stores, `resolveProfile`); `add-model-grants` (U67c: `createAliasGrantTx`, `listAliasGrants`, `compileAliasGrant`, `aliasGrantDeployed`, and its `main.ts` wiring that counts the grant as pending). `add-profile-validation` (U67e) comes earlier in the plan and gives no name used here. Merged units (M0 to M8) are restated in `delivered-shapes.md`.
- **Frozen tests changed** (file, test, change; each also in `design.md` and named in task 2.1):
  - `test/journeys/m6-grants.test.ts::C-6d6e45b6 alice and carol take acme from pending to a stubbed payment`: line 212, `pendingGrants` 3 (was 2).
  - `e2e/test_m6_grants.py::test_alice_is_denied_then_reads_and_stubs`: line 168, `3 grant changes are not deployed.` on the fake profile, `2` on the stack profile.
  - `e2e/test_m7_tools.py::test_carol_sets_up_three_servers_and_alice_dry_runs`: new fixture parameter `e2e_profile`; line 288, `4 grant changes are not deployed.` on the fake profile, `3` on the stack profile.
- **Held:** `test/support/stack/seed-stack.test.ts::C-dac2edea seedStack seeds and repeats`, `test/support/stack/seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps` and U62b's `test/support/stack/seed-stack.test.ts::C-d8fca0bb The seed leaves invoices and erp with their credentials in the E2E tenant only`: U62b adds `"models"` to `EXCLUDED_PARTS`, so this unit edits no test of that file.
- **Rulings:** D33 (no deploy in the seed), D93 (the `EXCLUDED_PARTS` edit is U62b's), D48 (the stack profile registers through the UI), D56 (the split from `add-profile-editing`), D57 (the region is the provider's), D7 and D8 (no API code, no action).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

```ts
// test/support/e2e-stack/models-part.ts
export const modelsPart: E2eStackPart;
export const MODELS_SEED: { providerId: "fake_llm"; modelAlias: "haiku-fast"; profiles: readonly ["default", "fast", "careful"]; region: "eu" };
export function modelsApi(handles: ReadonlyMap<string, PartHandle>): typeof MODELS_SEED;
```

`E2eStackPart` and `PartHandle` are `test/support/e2e-stack/part.ts`'s.

**Interfaces taken:** the merged names and the in-plan names of `delivered-shapes.md`: `databaseApi`, `egressApi`, `toolsApi`, `oidcApi`, `seedServiceId`, `provisionCredentialTx`, `createVaultWriter`, `withTenantTx`, `currentPolicySet` (merged); `llmApi`, `FAKE_LLM_ORIGIN`, `registerLlmProviderTx`, `registerLlmProvider`, `listLlmProviders`, `getLlmProvider`, `listProviderCredentials`, `createModelAliasTx`, `getModelAlias`, `createProfileVersionTx`, `moveProfileAliasTx`, `listProfiles`, `getProfile`, `resolveProfile`, `createAliasGrantTx`, `listAliasGrants`, `compileAliasGrant`, `aliasGrantDeployed` (in plan).

## Out of scope

A second provider or alias (a test that needs one creates it); a policy deploy (D33); the stack profile's seed plan (D48); a real key; a change to any store, route or migration; the Models and Profiles pages and the journey that reads this data (`add-web-llm-admin`, `add-web-llm-profiles`, `add-web-llm-runs`).
