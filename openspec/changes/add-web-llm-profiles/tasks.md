Values: `test-plan.md` and `test-plan-calls.md`; steps: `test-plan-browser.md`. No `src/`, API, migration or OpenAPI change, and no existing test changes. Each task writes its tests first (red), then the code (green), and runs `pnpm run test <path>`. Each Node test file holds one `test()` per scenario, and the rows of that scenario are asserted in sequence inside it, so no row can pass at red on its own. Each Node test begins with `assert.equal(typeof <function>, "function")` for the names it imports from the file its Interfaces header names, wraps a call that reaches a stub in `assert.doesNotThrow` (`assert.doesNotReject` for a promise, or `settle`), uses `node:assert/strict`, records every argument in its fakes, is named with the C-id of its scenario then the scenario name (no `.`, `[` or `::` in the name) and imports nothing from an `index.ts`. A test takes `moveBody`, `moveLines` and `MoveResultView` from `web/src/llm/models.ts` (U70d, earlier in the plan); no red test imports `common.ts`. A sources test reads a file through a helper that gives `""` for a missing one, so it fails by assertion. The runtime half of a browser criterion is the verifier's, and its C-id stays out of `criteria_ids`.

## 1. The entry, the tables and the access

- [x] 1.1 Write `web/src/llm/profile-pages.test.ts` ("The Profiles entry, the tables, the access rules and the search values are fixed" (`C-7aac531c`), rows Q1 to Q5) first, then in `web/src/llm/pages.ts` append `admin-profiles` to `LLM_PAGES`, add the three entries to `LLM_TABLES` and implement `profilesAccess`, `profileFromSearch`, `flowFromSearch` and `reviewHref`; U70's `pages.test.ts` and `web/src/app/nav-group-map.test.ts` stay green and unedited; run `pnpm run test web/src/llm/profile-pages.test.ts`

## 2. Profiles

- [x] 2.1 Write `web/src/llm/profiles.test.ts` ("A profile is read strictly and the version, new-profile and alias-move forms become bodies" (`C-bea7b368`), rows P1 to P7) first, then implement the parsers, checks, bodies, rows and texts of `web/src/llm/profiles.ts` (the four call functions stay stubs); run `pnpm run test web/src/llm/profiles.test.ts`

## 3. Confirmations

- [ ] 3.1 Write `web/src/llm/confirmations.test.ts` ("A confirmation is read strictly, sent with its head version and described in its dialog" (`C-f1d56654`), rows C1 to C4) first, then implement `parseConfirmation`, `confirmBody`, `confirmRows` and `confirmDialogText`; run `pnpm run test web/src/llm/confirmations.test.ts`

## 4. Calls and messages

- [ ] 4.1 Write `web/src/llm/profile-calls.test.ts` ("The profile and confirmation calls use their routes and each refusal has its fixed text" (`C-b22a6cce`), rows L1 to L11, E1 to E5; it calls `registerLlmMessages()` twice first) first, then implement the seven call functions of the two files and add the branches of E1 to E4 to `llmErrorMessage` without changing an existing branch; run `pnpm run test web/src/llm/profile-calls.test.ts`

## 5. The names

- [ ] 5.1 Write `web/src/llm/profile-names.test.ts` ("The profile names are fixed and the sources hold the markup the rules require" (`C-de173ea4`), rows N1 and N2) first, then add the keys of N1 to `LLM_NAMES`; run `pnpm run test web/src/llm/profile-names.test.ts`

## 6. The Profiles page

- [ ] 6.1 Write `web/src/llm/profile-sources.test.ts` (`C-de173ea4`, rows N3 and the banned tokens over `web/src/llm/`; it reads the files through `existsSync(p) ? readFileSync(p, "utf8") : ""`, so a missing file fails by assertion) first, and `e2e/test_m9_llm_profiles.py` in the same red step (a red step cannot run `e2e/`: three tests, proving "An admin of an empty tenant creates a profile and binds its first alias in the browser" (`C-9ee3f7b3`), "A confirmation sends the shown head, a moved head is reported with the new state and a refusal is shown" (`C-8e23f0e0`) and "The Profiles page needs edit_profile and the confirm button needs edit_flow" (`C-6b891688`)), then create `web/src/features/69-admin-profiles.tsx`, `ProfilesPage.tsx`, `ProfilePanel.tsx` and `PendingSection.tsx` (design 1 to 6); run `pnpm run test web/src/llm/profile-sources.test.ts`
