Tests follow `test-plan.md` and `test-plan-routes.md`. Every test file starts with `assert.equal(typeof <function under test>, "function")`, wraps a stub call so that a throw fails by assertion (async: `p.then((v) => v, (e: unknown) => e)`), closes what it opens in `finally` and has no `.`, `[` or `::` in test names. Red tests import from the file the Interfaces header names, never from `src/llm/index.ts`, `src/credentials/index.ts` or `src/api/index.ts`. A database test asserts the ledger row first. No frozen test other than those named in a task is edited. Each task ends by running `pnpm run test <path>` for each test file it names or changes.

## 1. The migration and the credential owner

- [x] 1.1 Write `src/llm/provider-schema.db.test.ts` (scenario "Migration 0630 stores providers and constrains them": rows M1 to M13) and `src/credentials/owner-schema.db.test.ts` (scenario "Migration 0630 lets a credential belong to a provider or to a tool server": rows O1 to O10) first, change in place `src/credentials/schema.test.ts::C-aebcc921 migration 0480 stores references and no value`, `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals`, `test/support/stack/reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose` and `test/support/stack/reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` (design.md § Frozen tests; each fails at red), then create `src/db/migrations/0630_llm_provider.sql` (design decision 1's SQL, word for word).

## 2. The error type, the provider store and the graph edge

- [x] 2.1 Write `src/llm/errors.test.ts` first (scenario "Each of the thirteen codes builds an LlmError": rows E1 to E14; the scaffold's `LlmError` sets nothing, so each assertion fails), then implement `LlmError` in `src/llm/errors.ts`.
- [x] 2.2 [test-infra] Write `src/llm/providers.db.test.ts` (scenarios "A provider is registered with its audit event, rolled back with it and read per tenant" and "A registration is refused with its code and writes nothing": rows S1 to S8, R1 to R13) and `test/arch/llm-edges.test.ts` (scenario "The llm row lists audit, the layers above stay refused and the store uses the edge"; its last assertion, that `src/llm/providers.ts` imports `../audit/index.ts` by value, fails at red) first, and in the same red step edit data file `test/arch/modules.ts` (`llm.allowed` gains `"audit"` after `"tenancy"`; green cannot change it); then in `src/llm/providers.ts` replace the stubs by the implementations of design decision 4 and create `src/llm/index.ts` with the export lines of `errors.ts` and `providers.ts`.

## 3. A provider's credential

- [x] 3.1 Write `src/credentials/provision-provider.db.test.ts` first (scenario "A provider owner is provisioned from the provider's pinned origin": rows V1 to V12, providers registered through `registerLlmProvider` of `src/llm/providers.ts`), then implement the provider owner in `src/credentials/validate.ts` (the `one_owner` rule), `src/credentials/types.ts` (`toolServerId: string | null` and `llmProviderId?: string` on `CredentialRecord`) and `src/credentials/provision.ts` (design decisions 2 and 3).

## 4. Rotation, the list and the resolver

- [ ] 4.1 Write `src/credentials/owner-rotate.db.test.ts` first (scenario "Rotation takes an owner and the list and the resolver know providers": rows T1 to T14), then add `CredentialOwner` and the seventh parameter in `src/credentials/rotate.ts`, filter `listCredentials` to tool-server rows and add `listProviderCredentials` in `src/credentials/store.ts`, add `resolveProvider` in `src/credentials/resolver.ts` (return type `ServiceResolver & ProviderServiceResolver`), declare `ProviderServiceResolver` in `src/credentials/types.ts` and add the export lines to `src/credentials/index.ts`.

## 5. The register, list and read routes and the placeholder

- [ ] 5.1 Write `src/api/llm-provider-routes.db.test.ts` (scenario "Carol registers and reads, others are refused, each answer is exact": rows H1 to H16) and `src/api/llm-provider-placeholder.db.test.ts` (scenario "The placeholder is provisioned with the provider and injected on a proxied call": rows N1 to N6) first, then add the keyword `export` to `vaultNotConfigured`, `apiErrorOf`, `actorOf`, `digestKeyOf` and `credentialDigestOf` in `src/api/credential-routes.ts`, implement the register, list and read routes of `registerLlmProviderRoutes` in `src/api/llm-provider-routes.ts` (design decisions 5 and 6) and add its export lines to `src/api/index.ts`.

## 6. The key routes

- [ ] 6.1 Write `src/api/llm-provider-keys.db.test.ts` (scenario "A key is put once, rotated, replayed by key and refused with exact answers": rows K1 to K19) and `src/api/llm-provider-secrets.db.test.ts` (scenario "A canary key and the placeholder are found in no sink": row Z1) first, then add the put and rotate routes to `src/api/llm-provider-routes.ts` and pass `{ kind: "tool_server" }` as the owner in the rotate handler of `src/api/credential-routes.ts`.

## 7. Main and the document

- [ ] 7.1 Write `src/main.llm-providers.test.ts` first (scenario "The public server defines five routes and the document lists them": rows A1 to A4) and change in place `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` (57 paths become 61; each fails at red), then register `registerLlmProviderRoutes` after `registerCredentialRoutes` in `src/main.ts` (with the credential routes' `vault`, `systemIds`, clock and `config.engineKey`) and regenerate `docs/api/openapi.json` with `pnpm run test test/support/openapi-docs.ts`.
