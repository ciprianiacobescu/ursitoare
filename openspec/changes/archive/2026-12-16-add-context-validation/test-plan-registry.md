# Test plan: stamps, stale versions, the catalogue feed and main

Values come from a scratch implementation (`design.md` § UNVERIFIED and verification); the feed rows ran on embedded Postgres with the tables of `add-context-sources`. The scenarios hold the THEN values.

## Fixtures

Tenants A and B from `seedTwoTenants` (contexts `a`, `b`); `CLOCK` is `fixedClock("2026-12-10T09:00:00Z")`; `CAROL` is `{ kind: "user", id: "u_carol" }`; `URI` is `resource://policies/ap-limits`. `reg(ctx, uri, dataClass)` is `withTenantTx(db.appPool, ctx, (tx) => registerContextSourceTx(tx, ctx, { uri, title: "t", ownerTeam: "finance", dataClass, text: "x" }, CAROL, { clock: CLOCK, ids }))` with `ids`, one `sequentialIds(0)` per test file; `retire(ctx, id)` is the same with `retireContextSourceTx`. The stale rows use the fixtures of the held tests they copy (`seedMockRunFlows(db, a, clock)`, `payOnceCatalogue()`, the owner-pool `UPDATE ursitoare.flow_version SET state = $2, validator_version = $3 WHERE content_hash = $1`).

## Stamp rows (`src/registry/flows/stale-v4.db.test.ts`)

`run(hash, catalogue)` is `validateVersion` in tenant A (actor the version's author) then `validatorVersionOf`; `force(hash, state, stamp)` is the owner `UPDATE`. T1 and T2: the `draft` version with `emptyCatalogue`, then `payOnceCatalogue()`; T3 and T4: `force(v, "validated", 1)` with `emptyCatalogue`, then `payOnceCatalogue()`; T5: `force(v, "reviewed", null)` with `emptyCatalogue`; T6: `validatorVersionOf` for hash `sha256:` plus 64 zeros, flow `ghost` and the `validated` hash in tenant B; T7: the `flow.version_validated` event of T2 and the version detail. "The staleness table" is the file's second test: `isValidationStale` on the 11 pairs of its THEN.

## Loader, round-trip and hole rows (`src/api/stale-loader-v4.test.ts`, `src/api/stale-routes-v4.test.ts`, `src/api/stale-hole-v4.test.ts`)

Each file copies the harness of the held test it restates (`src/api/test-run-loader-stale.test.ts`, `stale-round-trip.test.ts`, `stale-failing-validation.test.ts`) and runs the steps of its scenario in order: L1 to L9 (stamps 4, NULL, 1, 3, 4, 5, then `reviewed` with NULL, the `draft`, the three `null` loads and the renamed column), R0 to R6 (stamps NULL and 3, then the validate route) and H0 to H4 (`tested` with NULL, `emptyCatalogue`, `payOnceCatalogue()`). The loader's base record is `{ flowId, hash, state: "validated", ownerTeam: "finance", flow }`; the stamps are the literals of the scenarios, not `VALIDATOR_VERSION`.

## Catalogue rows (`src/registry/context-catalogue.db.test.ts`; Q1 to Q4 need no database)

`D1` is `{ uri: URI, tier: "approved", dataClass: "private" }`, `D2` is `{ uri: "resource://p/public", tier: "approved", dataClass: "public" }`; `ASKED` is `resource://other`, the empty text, `__proto__`, `constructor`, `toString`, 42; `ext(parts)` records its `(tx, ctx)` and answers `parts`. Q1: `registryCatalogue([], [], { profileRefs: [], contextSources: [D1, D2] })`, ask `URI`, `D2.uri` and each of `ASKED`, change a returned def and ask again. Q2: no extras, `{ profileRefs: [] }` and `{ profileRefs: [], contextSources: [] }`, each asked `URI` and each of `ASKED`. Q3: `contextSources: [{ ...D1, dataClass: "public" }, D1]`. Q4: `composeCatalogueExtensions(ext({ profileRefs: ["x@y", "a@b"] }), ext({ profileRefs: ["x@y"], contextSources: [D1] }))` run with a stub `tx`, then with a rejecting `ext` first. Q5: A holds `D1`, `D2` and `resource://p/retired` (registered, then retired), B holds `resource://b/only` (`public`); `loadRegistryCatalogue(db.appPool, ctx, compose(profileExt, contextCatalogueExtension))` for A and B (`profileExt` answers `["default@production"]`); `URI` retired and A loaded again; a plain load of A; an extension that throws `Error("down")`. Outcomes: the scenarios.

## Main rows (`src/main.context-validation.test.ts`)

The harness is a copy of `src/main.profiles.test.ts` (`main` over `withTestDatabase`, sessions for alice (`author` of `finance`) and carol (`tenant_admin`), the `bindInterpreter` hook).

| Row | Step | Outcome |
|---|---|---|
| M1 | A holds `D1` (via `reg`) and the flow `ctxflow` (team `finance`) with versions `known` (node `n`, an `llm.extract`, `context: [{ source: URI, tier: approved }]`) and `unknown` (`source: "resource://policies/none"`) (the copy's `flowText()` writes `flow: ctxflow`, because `saveFlowVersion` refuses a document whose `flow` is not the flow id: `src/registry/flows/versions.ts:114`, `FLOW_TEXT_INVALID` `name_mismatch`); alice validates each through `POST /api/v1/flows/ctxflow/versions/<hash>/validate`; `catalogueFor(a)` of the interpreter deps is asked `URI` and `resource://other`, `catalogueFor(b)` `URI`; carol retires the source with `retire`; alice validates `known` again | the outcomes of the scenario |
