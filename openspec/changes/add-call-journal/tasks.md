Tests follow `test-plan.md` (price, id, migration, journal) and `test-plan-routes.md` (route, main). Every test file starts with `assert.equal(typeof <function under test>, "function")`, builds the journal inside `assert.doesNotThrow`, wraps a stub call so a throw fails by assertion (async: `p.then((v) => v, (e: unknown) => e)`), closes what it opens in `finally`, and has no `.`, `[` or `::` in test names. Red tests import from the file the Interfaces header names (`src/llm/price.ts`, `src/llm/journal.ts`, `src/api/llm-call-routes.ts`), never from `src/llm/index.ts` or `src/api/index.ts`. A database test asserts the ledger row first. Journal tests set up rows with `begin` and `complete` and read them through the owner pool (`test-plan.md` § Fixtures); no test sleeps. Only the frozen tests a task names are edited. Each task ends by running `pnpm run test <path>` for each test file it names or changes.

## 1. The price

- [x] 1.1 Write `src/llm/price.test.ts` (scenario "Cost is exact, rounded up and refused when it cannot be stored": rows P1 to P9) first, then implement `priceOf` in `src/llm/price.ts` (BigInt, `ceil`, `RangeError`).

## 2. The call id and the error class

- [x] 2.1 Write `src/llm/call-id.test.ts` (scenario "A key gives one id and a bad part gives a field name": rows I1 to I14) first, then implement `callId` and `JournalError` in `src/llm/journal.ts` (design decisions 2 and 7; the `Price` re-export line).

## 3. The migration

- [x] 3.1 Write `src/llm/journal-schema.db.test.ts` (scenarios "Migration 0660 stores calls, constrains them and keeps identity" and "The trigger refuses seventeen of the twenty-five pairs and partitions carry it": rows M1 to M7 and T1 to T4) first, change in place `test/support/stack/reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals`, `test/support/stack/reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose`, `test/support/stack/reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start` (23 becomes 24, five lines) and `src/db/prepare.test.ts::C-58e0ebf0 prepareDatabase migrates first and then creates the partition window` (`partitionWindow()` gains `...monthNames("llm_call")`); each fails at red. Then create `src/db/migrations/0660_llm_call.sql` (design decision 1's SQL, word for word).

## 4. begin on a new, sent or reissued key

- [x] 4.1 Write `src/llm/journal-begin.db.test.ts` (scenarios "A new key is committed at once, with extracted among its labels" and "A second issue keeps both attempts and a mismatched model is refused": rows B1, B2, E1 to E4, X1, B8, B9 and B11) first, then implement `createLlmJournal` with `begin` for no row and for a `sent` or `reissued` row, the validation, the family lock, the labels and the error mapping in `src/llm/journal.ts` (design decisions 3, 4, 6 and 7); the other four methods stay stubs.

## 5. complete and fail

- [x] 5.1 Write `src/llm/journal-end.db.test.ts` (scenario "Usage, cost and sums are stored and a repeat is a no-op": rows C1 to C8, B10, B12 and X2) first, then implement `complete`, `fail` and the retry of a `failed` row in `begin` (design decision 5).

## 6. begin on a received row

- [x] 6.1 Write `src/llm/journal-received.db.test.ts` (scenario "Reuse, mismatch and the live path keep one row per call id": rows B3 to B7) first, then add the `received` and `superseded` rules to `begin` (reuse, `JOURNAL_MISMATCH`, the `live` generation, the family lock over the whole family).

## 7. Reads and refusals

- [ ] 7.1 Write `src/llm/journal-read.db.test.ts` (scenarios "A run's calls are ordered and paged, and a bad page names its field" and "A closed database is unavailable, a bad context is not wrapped and tenants stay apart": rows L1 to L5 and X3 to X5) first, then implement `get` and `listForRun`.

## 8. The route

- [ ] 8.1 Write `src/api/llm-call-routes.db.test.ts` (scenarios "Alice reads the calls of her run, page by page, with exact views" and "The route refuses a stranger, a bad cursor and a missing key or pool": rows H1 to H9) first, then implement `toLlmCallView` and `registerLlmCallRoutes` in `src/api/llm-call-routes.ts` (design decision 9) and add the value export lines `registerLlmCallRoutes` and `toLlmCallView` to `src/api/index.ts` and `callId`, `createLlmJournal`, `JournalError` and `priceOf` to `src/llm/index.ts`, with the type-only `export type` line for the journal and price types (those of `src/api/index.ts` are scaffolded).

## 9. Main and the document

- [ ] 9.1 Write `src/main.llm-calls.test.ts` (scenario "The public server defines one llm-calls route and the document lists it": rows A1 to A3) first and change in place `src/main.runs.test.ts::C-6b84132d main defines the run routes and documents them` (`RUN_ROUTES` and `RUN_OPENAPI_PATHS` gain the llm-calls route), `src/main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves` and `src/api/people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes` (61 becomes 62 paths, the messages too); each fails at red. Then register `registerLlmCallRoutes(server, { pool: database?.appPool ?? null, engineKey: config.engineKey })` after `registerRunDecisionRoutes` in `src/main.ts` and regenerate `docs/api/openapi.json` with `pnpm run test test/support/openapi-docs.ts`.
