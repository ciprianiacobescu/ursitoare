Every test file starts with `assert.equal(typeof <function under test>, "function")`, wraps a stub call (`try`/`catch`) so a stub's throw fails by assertion, and has no `.`, `[` or `::` in test names. Red tests import from the file the Interfaces header names (`types.ts`, `facts.ts`, `diff.ts`), never from `index.ts`; `module.test.ts` alone reads and imports `index.ts`, after `existsSync`. Fixtures are inline; values are in `test-plan.md`. No frozen test is edited. Run a test with `pnpm run test <path>`.

## 1. The hash

- [x] 1.1 Write `src/authority/diff-hash.test.ts` (scenario "Prefix, swapped hashes, the four kinds, member order and the diff's own hash": rows H1 to H5) first, then implement `diffHash` in `src/authority/diff.ts` (design decision 9)

## 2. The addition flags and the output shape

- [x] 2.1 Write `src/authority/diff-flags.test.ts` first (scenario "Each flag takes the added items, sorted, and a removed or read item sets nothing": rows T1 to T9; each row also asserts `Object.keys(flags)` against the literal ten names), then give the two constants their values in `src/authority/types.ts` and implement in `diffAuthority` (`src/authority/diff.ts`) the flags `widens_tools`, `widens_effects`, `widens_egress`, `widens_credentials` and `widens_skills_or_context`, the ten-key `flags`, `details`, `widens`, `needsOwnerConfirmation`, the copied sorted `reconfirmations` and `diffHash` (design decisions 2, 7 and 8)

## 3. Residency and grants

- [x] 3.1 Write `src/authority/diff-residency-grants.test.ts` first (scenarios "A new pair, a replaced region, a removed pair and sorted items": rows R1 to R4, and "Grant ids, new nodes, both groups, and a removed node": rows G1 to G5), then implement `widens_residency` and `widens_grants` in `diffAuthority` (design decision 7)

## 4. Guards, and the whole diff

- [x] 4.1 Write `src/authority/diff-guards.test.ts` (scenario "A changed digest, a new guard, a removed guard and an id with two digests": rows U1 to U5), `src/authority/diff-whole.test.ts` (scenarios "The ten names, the two reserved flags and a diff that widens everything": the constants and row ALL; "Equal facts, narrowed facts and an empty before": rows A1, T4 and E1) and `src/authority/diff-order.test.ts` (scenario "Permuted and duplicated inputs give byte-equal outputs, frozen inputs are untouched, the subject changes only the hash": rows O1 to O4) first, then implement `guards_consequential` in `diffAuthority` (design decision 7)

## 5. The facts walk

- [x] 5.1 Write `src/authority/facts.test.ts` first (scenario "Hooks, agent tools, skills and context are walked and the node kinds that take no hooks add none": row X2; scenario "Empty and malformed flows, an unknown tool, and a throwing lookup": rows X4 to X6), then implement `authorityFactsOf` in `src/authority/facts.ts` with `guards` always `[]` (design decisions 3 to 5)

## 6. The guards of a flow

- [ ] 6.1 Write `src/authority/facts-guards.test.ts` first (scenarios "`rf-1-core` gives four tools, three effects, two consequential nodes, one guard and one pair": row X1, which reads `loadTestFlow("rf-1-core")` from `test/support/catalogue/flows.ts`; and "Reach through a switch and through a hook route, no guard for a read, a write or a loop, and the digest rule": rows X3 and M1 to M8), then implement the guard walk and the digest in `authorityFactsOf` (design decision 6)

## 7. The module

- [ ] 7.1 Write `src/authority/module.test.ts` first (scenario "Import scan, index exports, and calls with the clock and the random source made to throw": rows P1 to P3; it reads `test/arch/sources.ts`), then create `src/authority/index.ts` with the value export lines for `AUTHORITY_FLAG_NAMES`, `RESERVED_AUTHORITY_FLAGS`, `authorityFactsOf`, `diffAuthority` and `diffHash` and the type-only `export type` line for the nine other names; then run `pnpm run test test/arch/modules.test.ts` and `pnpm run test test/arch/repo.test.ts`, which hold with no edit
