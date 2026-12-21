Values: `test-plan.md`, `test-plan-calls.md`; steps: `test-plan-browser.md`. Each task writes its tests first (red), then the code (green), and runs `pnpm run test <path>`. Each Node test file holds one `test()` per scenario, with its rows asserted in sequence. Each Node test begins with `assert.equal(typeof <function>, "function")` for each name it imports from the file its Interfaces header names, wraps a call that reaches a stub in `assert.doesNotThrow` (`assert.doesNotReject` for a promise, or `settle`), uses `node:assert/strict`, is named with the C-id of its scenario then the scenario name (no `.`, `[` or `::`), and imports nothing from an `index.ts`. The browser file is written in a red step from `test-plan-browser.md`; a red step cannot run `e2e/`, so its criteria stay out of `criteria_ids` and the verifier checks them.

## 1. The entry and the navigation

- [x] 1.1 Write `web/src/context/pages.test.ts` ("The entry, the title, the tables and the search value are fixed" (`C-fcfd47ec`), rows Q1 to Q3) and `web/src/app/nav-context.test.ts` ("The map covers every navigation id and nothing else" (`C-e722bbf4`), row Q4, test name `C-e722bbf4 the map holds twelve ids and admin-context-sources closes the admin group`) first, and change in place `web/src/app/nav-group-map.test.ts::C-e722bbf4 the map holds exactly the ten navigation ids with their groups` (as `design.md` § Frozen tests says; keep the title) and `web/src/app/nav-models.test.ts::C-e722bbf4 the map holds eleven ids and admin-models closes the admin group` (same; keep the title), then fill `pages.ts` and add `"admin-context-sources": "admin"` to `NAV_GROUP_OF` in `web/src/app/nav-groups.ts`; run `pnpm run test web/src/context/pages.test.ts`, `pnpm run test web/src/app/nav-context.test.ts`, `pnpm run test web/src/app/nav-group-map.test.ts` and `pnpm run test web/src/app/nav-models.test.ts`, then the held `pnpm run test web/src/app/nav-groups.test.ts` (`C-4ef0679b`), `pnpm run test web/src/app/features.test.ts`, `pnpm run test web/src/app/routes.test.ts` and `pnpm run test web/src/app/reserved-roots.test.ts`

## 2. Reading the views

- [x] 2.1 Write `web/src/context/sources.test.ts` ("A list item carries names only, the detail adds the digest and the versions, and an unreadable answer is refused" (`C-48482c34`), rows P1 to P7) first, then implement the types, `parseContextSource`, `parseContextDetail`, `loadContextSources` and `loadContextDetail` in `sources.ts`; run `pnpm run test web/src/context/sources.test.ts`

## 3. The forms

- [ ] 3.1 Write `web/src/context/forms.test.ts` ("Each bad input has its field message and a valid form becomes the body" (`C-d36b2f23`), rows F1 to F4) first, then implement `checkRegisterForm` and `checkVersionText` (the owner team goes through `checkOwnerTeam`); run `pnpm run test web/src/context/forms.test.ts`

## 4. Calls and messages

- [ ] 4.1 Write `web/src/context/calls.test.ts` ("The calls use their routes and each refusal has its fixed text" (`C-209335d2`), rows C1 to C3, X1 to X6, E1 to E21; it calls `registerContextMessages()` twice first) first, then implement `registerContextSource`, `addContextVersion`, `retireContextSource`, `registerContextMessages` and `contextErrorMessage`; run `pnpm run test web/src/context/calls.test.ts`

## 5. Rows and names

- [ ] 5.1 Write `web/src/context/views.test.ts` and `web/src/context/names.test.ts` ("The table rows, the facts, the dialog text, the names and the sources are fixed" (`C-98dea1f4`), rows V1 to V6 and N1, N2) first, then implement `sourceRows`, `versionRows`, `sourceFacts`, `currentText`, `panelHeading` and `retireDialogText` and fill `CONTEXT_NAMES`; run `pnpm run test web/src/context/views.test.ts` and `pnpm run test web/src/context/names.test.ts`

## 6. The page

- [ ] 6.1 Write `web/src/context/context-sources.test.ts` (same scenario, rows N3 and N4; it reads the feature file and the three `.tsx` files through `existsSync(p) ? readFileSync(p, "utf8") : ""`, so a missing file fails by assertion) first, change in place `web/src/runs/llm-run-page.test.ts::C-6fd6c518: A mocked run page shows the calls, and a failed read is confined` (as `design.md` § Frozen tests says; keep the title: it lists 18 `.tsx` files), and write `e2e/test_m10_context.py` in the same red step (six tests proving `C-fc7bb860`, `C-a9b67144`, `C-2bb9d443`, `C-6f8c7061`, `C-4cd7c4f2` and `C-150e8372`), then create `web/src/features/72-admin-context-sources.tsx` and `ContextSourcesPage.tsx`, `SourcesSection.tsx` and `SourcePanel.tsx` (design decisions 3 to 9); run `pnpm run test web/src/context/context-sources.test.ts`, `pnpm run test web/src/runs/llm-run-page.test.ts`, then the held `pnpm run test web/src/visual-pages.test.ts`, `pnpm run test web/src/app/home-steps.test.ts`, `pnpm run test web/src/runs/ui-foundation-sources.test.ts` and `pnpm run test web/src/tools/pages.test.ts`
