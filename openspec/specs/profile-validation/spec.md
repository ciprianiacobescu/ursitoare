# profile-validation Specification

## Purpose
The `profile: name@alias` rule of a flow node: one parse and one effective key in `authoring` and in `llm`, bound by one table, the L2 check, and the catalogue feed that gives both flow-validation sites the tenant's profile aliases.

## Requirements

### Requirement: The authoring rule and the llm copy agree on one vector table and on seeded probes
`test/support/profile-ref-vectors.ts` SHALL hold 21 parse rows and 9 effective rows. `parseProfileRefCopy` and `effectiveProfileKey` of `src/llm/profile-ref.ts` (U67) SHALL give the parse and the key of every row, and the answers of `parseProfileRef` and `effectiveProfileRef` on 2,021 texts, because `llm` may not import `authoring`.

#### Scenario: The llm copy and the authoring rule agree on the table and on seeded probes
- **WHEN** `test/support/profile-ref-parity.test.ts` runs rows V1 to V21 and W1 to W9 and the 2,021 texts of row Q1 through both rules
- **THEN** the copy equals the table on every row, the two rules agree on all 4,042 text-and-field pairs, and the two effective keys agree on every text

### Requirement: A profile alias reaches the catalogue at once and only in its own tenant
`profileCatalogueExtension` of `src/llm/profile-catalogue.ts` SHALL answer, for the tenant of its transaction, `name@alias` of every row of `node_profile_alias`, so that `loadRegistryCatalogue(pool, ctx, profileCatalogueExtension)` knows a profile alias from the moment `moveProfileAliasTx` stored it and does not know a profile that has versions and no alias, another tenant's alias or a binding that was rolled back.

#### Scenario: A profile alias reaches the catalogue at once and only in its own tenant
- **WHEN** rows X1 to X3 of `test-plan.md` § Extension rows run in tenants A and B
- **THEN** X1 answers `undefined` to `default@production`, `default`, `default@candidate` and `other@production` while `default` has a version and no alias; X2 answers `{ ref: "default@production" }`, `{ ref: "default" }`, `undefined`, `undefined` for A after the first binding; X3 answers `undefined` four times for B, also after a binding rolled back in B

### Requirement: Both flow-validation sites and the interpreter resolve profiles through one extension
`src/main.ts` SHALL build `profileAwareCatalogue(pool)` as `loadRegistryCatalogue(pool, ctx, profileCatalogueExtension)` and pass it as `catalogueFor` of `registerFlowRoutes` (`undefined` without a database) and of the interpreter.

#### Scenario: The validate route and the interpreter resolve a profile through the same extension
- **WHEN** rows A1 and A2 of `test-plan.md` § Main rows run: `main` without a database, and `main` with a database holding profile `default` bound to `production` and three versions of flow `profiled`
- **THEN** A1 defines the validate route; A2 answers `validated` for `profile: default@production` and for `model_profile: default`, `draft` with the one `L2_UNKNOWN_MODEL_PROFILE` error at `/nodes/n/profile` for `nope@production`, and the interpreter's catalogue answers `{ ref: "default@production" }` and `{ ref: "default" }` and `undefined` for `nope@production` and `default@candidate`

### Requirement: The format document states the profile syntax
`docs/authoring/format.md` SHALL state in its node-kinds section that an LLM node names its model with `profile: name@alias`, that `model_profile: name` stays accepted and means `name@production`, that a node naming neither uses `default@production` and that the format version stays `0.1`; `missingDocTerms` SHALL stay `[]`.

#### Scenario: format.md states the name@alias syntax, the legacy field and the default
- **WHEN** row D1 of `test-plan.md` § Document rows reads `docs/authoring/format.md` with its whitespace collapsed
- **THEN** it contains the four sentences of the row, the syntax sentence once, and `missingDocTerms` of the file is `[]`
