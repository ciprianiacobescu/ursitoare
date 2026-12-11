Values: `test-plan.md` and `test-plan-calls.md`; steps: `test-plan-browser.md`. No `src/`, API, migration or OpenAPI change, and no existing test changes. Each task writes its tests first (red), then the code (green), and runs `pnpm run test <path>`. Each Node test file holds one `test()` per scenario, and the rows of that scenario are asserted in sequence inside it, so no row can pass at red on its own (row N2 would otherwise pass over an empty `LLM_NAMES`). Each Node test begins with `assert.equal(typeof <function>, "function")` for the names it imports from the file its Interfaces header names, wraps a call that reaches a stub in `assert.doesNotThrow` (`assert.doesNotReject` for a promise, or `settle`), uses `node:assert/strict`, records every argument in its fakes, is named with the C-id of its scenario then the scenario name (no `.`, `[` or `::` in the name) and imports nothing from an `index.ts`; no red test imports `common.ts`. A sources test reads a file through a helper that gives `""` for a missing one, so it fails by assertion. The runtime half of a browser criterion is the verifier's, and its C-id stays out of `criteria_ids`.

## 1. The table, the access rule and the grants

- [x] 1.1 Write `web/src/llm/grant-pages.test.ts` ("The grants table and the access rule are fixed" (`C-79672971`), rows Q1 and Q2) and `web/src/llm/grants.test.ts` ("An alias grant is read strictly, its form becomes a body and its row says whether it is deployed" (`C-1d57bde6`), rows G1 to G6) first, then in `web/src/llm/pages.ts` add the entry `grants` to `LLM_TABLES` and implement `canManageGrants`, and implement the parser, `grantBody`, the state, count and row functions of `web/src/llm/grants.ts` (the three call functions stay stubs); U70's `pages.test.ts` stays green and unedited; run `pnpm run test web/src/llm/grant-pages.test.ts` and `pnpm run test web/src/llm/grants.test.ts`

## 2. Calls and messages

- [x] 2.1 Write `web/src/llm/grant-calls.test.ts` ("The alias grant calls use their routes and each refusal has its fixed text" (`C-65d1102f`), rows L1 to L3 and E1 to E3; it calls `registerLlmMessages()` twice first) first, then implement `loadAliasGrants`, `createAliasGrant` and `revokeAliasGrant` and add the branches of E1 and E2 to `llmErrorMessage` in `web/src/llm/messages.ts` without changing an existing branch; run `pnpm run test web/src/llm/grant-calls.test.ts`

## 3. The names

- [ ] 3.1 Write `web/src/llm/grant-names.test.ts` ("The grant names are fixed and the sources hold the markup the rules require" (`C-a615a4bc`), rows N1 and N2) first, then add the keys of N1 to `LLM_NAMES`; run `pnpm run test web/src/llm/grant-names.test.ts`

## 4. The section

- [ ] 4.1 Write `web/src/llm/grants-sources.test.ts` (`C-a615a4bc`, row N3) first, and `e2e/test_m9_llm_grants.py` in the same red step (a red step cannot run `e2e/`: two tests of test-plan-browser.md, proving "A grant is created for a role and a user, revoked, and its row says whether the deploy happened" (`C-fc0964f4`) and "The grants section needs deploy_policy and read_registry" (`C-8d6ed0d4`)), then create `web/src/llm/GrantsSection.tsx` and add `<GrantsSection />` to `ModelsPage.tsx` after the model aliases and before "Open profiles" (design 1 and 3); U70's and U70d's tests stay green and unedited; run `pnpm run test web/src/llm/grants-sources.test.ts`
