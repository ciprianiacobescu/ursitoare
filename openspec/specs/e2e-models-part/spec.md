# e2e-models-part Specification

## Purpose
The e2e part `models` seeds the fake LLM provider's data (provider, key, model alias, profiles and one alias grant) for every tenant routed to the fake issuer, so the M9 journey finds a usable model on the fake profile.

## Requirements

### Requirement: The models part starts only with the database, egress, tools and llm parts and sorts between llm and internal
The part `models` (`parts/66-models.ts`, the single line `export { modelsPart as part } from "../models-part.ts";`) SHALL, on `start`, require the database, egress, tools and llm parts in that order and return `env` `{}`. `modelsApi(handles)` SHALL make the same four checks and return `MODELS_SEED`. A missing part SHALL be an `E2eStackError` `STACK_PART_MISSING` whose `details` are `{ part }` naming the first missing one. `discoverParts()` SHALL list `models` after `llm` and before `internal`.

#### Scenario: The part refuses to start without its four parts and names the missing one
- **WHEN** rows P1 to P6 of `test-plan.md` § Part rows run: `modelsPart.start` with no part, with the database only, with the database and egress, with those and tools, and with all four; `modelsApi` with no part and with all four
- **THEN** P1 to P4 reject with `STACK_PART_MISSING` and `details` `{ part: "database" }`, `{ part: "egress" }`, `{ part: "tools" }` and `{ part: "llm" }`; P5 throws `STACK_PART_MISSING` `{ part: "database" }` for an empty map and returns `{ providerId: "fake_llm", modelAlias: "haiku-fast", profiles: ["default", "fast", "careful"], region: "eu" }` once the four parts have started; P6 returns a handle whose `env` is `{}` from a part named `models`

#### Scenario: Discovery lists models between llm and internal and the part file is one line
- **WHEN** rows D1 to D3 of `test-plan.md` § Part rows run: `discoverParts()` on the shipped directory, the text of `test/support/e2e-stack/parts/66-models.ts` and `MODELS_SEED`
- **THEN** the names include `llm`, `models` and `internal` with `llm` before `models` and `models` before `internal`; the file exists and its trimmed text is `export { modelsPart as part } from "../models-part.ts";`; `MODELS_SEED` deep-equals `{ providerId: "fake_llm", modelAlias: "haiku-fast", profiles: ["default", "fast", "careful"], region: "eu" }`

### Requirement: The seed gives each routed tenant the fake provider, its key, one alias, three profiles and an author grant
`seed` SHALL act, as actor `{ kind: "system", id: "e2e-seed" }`, on each tenant that has a `tenant_idp` row for the fake issuer (the guard of `tool-servers-part.ts`) and on no other. For such a tenant it SHALL write, in this order and each only when its row is absent: provider `fake_llm` (kind `anthropic`, origin `https://llm.fake.test`, region `eu`); its credential (scheme `API_KEY_HEADER`, header `x-api-key`, a random 32-digit hex value, service id `seedServiceId(tenantId, "llm:fake_llm")`); model alias `haiku-fast` version 1 (provider `fake_llm`, model `fake-haiku`, snapshot `fake-haiku-2026-12-01`, 1000000 and 5000000 micros per million tokens, `USD`, no region of its own); for `default`, `fast` and `careful` in that order profile version 1 (alias `haiku-fast`, the defaults) and the profile alias `production` at version 1; and an active alias grant for role `author` on `haiku-fast`. It SHALL deploy no policy set.

#### Scenario: A seed gives tenants A and B the provider, its key, the alias, three profiles and the author grant and tenant C nothing
- **WHEN** rows A1 to A6 of `test-plan.md` § Seed rows run: the parts database, oidc, egress, tools, llm and models started, tenant B routed to the fake issuer and tenant C not, `modelsPart.seed` a function and called once
- **THEN** each of tenants A (`ten_00000000-0000-7000-8000-000000000001`) and B holds the provider, the credential (service ids `ac48eded-13ac-8beb-ba80-03bb2a146c4d` and `c910b37a-811d-805b-898f-36bcd88ada73`, `keyVersion` 1), the alias at version 1, the three profiles each with `production` at 1, one active author grant, and ten events by `e2e-seed` in the order of A6; tenant C holds none of them and no event; the fake vault holds exactly those two credentials; no run of 32 hexadecimal digits appears in the rows read back or in any audit payload

#### Scenario: Each seeded profile resolves to the pin of the fake model
- **WHEN** rows R1 to R3 of `test-plan.md` § Seed rows run: `resolveProfile` for `default@production`, `fast@production` and `careful@production` in tenant A with no flow
- **THEN** each answers the pin of R1 whose `ref` and `profileName` carry the profile's own name: model alias `haiku-fast` version 1, provider `fake_llm`, model `fake-haiku`, snapshot `fake-haiku-2026-12-01`, region `eu`, price `{ inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }`, `retireOn` null, `params` `{}`, `schemaRetries` 2, `onJournalMismatch` `fail`

#### Scenario: The seed deploys no policy set and the grant waits for a deploy
- **WHEN** rows N1 to N3 of `test-plan.md` § Seed rows run after one seed
- **THEN** `currentPolicySet` is `null` for tenants A and B, tenant A's events hold no `policy.deployed`, and for the seeded grant `aliasGrantDeployed(tenantId, grant, [])` is `false` while `compileAliasGrant` returns the three lines `@id("<the grant's id>")`, `permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)` and `when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };` joined by line feeds

#### Scenario: A call through the fake egress with the seeded credential reaches the fake LLM with x-api-key
- **WHEN** row X1 of `test-plan.md` § Seed rows runs: a broker token for tenant A's service id, then a POST to `<proxyUrl>/<service id>/v1/messages` with the body of X1, with no credential header of its own
- **THEN** the answer is 200 and the fake LLM records one call `{ shape: "anthropic_messages", host: "llm.fake.test", authSeen: "x-api-key", ruleId: "extract-inv-1001", status: 200 }`; the egress records the request with its `x-api-key` header as `[credential]`, and no run of 32 hexadecimal digits appears in the recorded requests or calls once their `bodySha256` members are left out

### Requirement: A re-seed changes nothing and a seed after a database reset keeps the service id
A second `seed` SHALL change no row, no event and no vault entry. A row already present SHALL be kept as it is while the absent ones are written. After the database is reset and seeded again, the credential SHALL have the same service id and the vault's next key version for it.

#### Scenario: A second seed changes nothing and a row already present is kept
- **WHEN** rows E1 and E2 of `test-plan.md` § Repeat rows run: a second `seed`, and on a fresh stack a first `seed` after tenant A registered provider `fake_llm` itself (kind `anthropic`, origin `https://llm.fake.test`, region `us`, actor `u_carol`)
- **THEN** after the second seed the rows read back, the ten events and the vault's key versions `[1, 1]` equal those after the first; in E2 the provider stays `{ region: "us", registeredBy: "u_carol" }`, tenant A gains the credential, the alias, the three profiles and the grant, its events are `llm_provider.registered` by `u_carol` followed by nine by `e2e-seed`, and the vault holds `[1]`

#### Scenario: A seed after a database reset keeps the service id and takes the next key version
- **WHEN** row E3 of `test-plan.md` § Repeat rows runs: the database and oidc parts seeded again (the reset), then `seed`
- **THEN** tenant A's credential has service id `ac48eded-13ac-8beb-ba80-03bb2a146c4d` and `keyVersion` 2, the vault's entry for that service id has `keyVersion` 2, the grant has a new id that matches `^alias_grant_[0-9a-f]{12}$`, and tenant B (no longer routed) holds no provider

### Requirement: A tenant is seeded in one transaction
Every write of one tenant's seed SHALL happen in one tenant transaction, so a failure leaves that tenant with none of its seed rows and none of their audit events.

#### Scenario: A failure at the last write leaves the tenant with no row and no event and a retry seeds it
- **WHEN** row E4 of `test-plan.md` § Repeat rows runs: a trigger on `ursitoare.llm_alias_grant` that raises `seed probe` on insert, `seed`, the trigger dropped, `seed` again (tenant A only)
- **THEN** the first `seed` rejects with an error whose message contains `seed probe`; tenant A then has no provider, no provider credential, no alias, no profile, no grant and no event by `e2e-seed`, and the vault holds the failed attempt's put for its service id at `keyVersion` 1; the second `seed` gives tenant A the rows and ten events of the first seed's A1 to A6 and the credential's `keyVersion` 2

### Requirement: The crash cluster runs the part with no engine
The seed SHALL run in a crash cluster, whose parts start and seed with no engine, and give tenant A the rows of the fake profile.

#### Scenario: The crash cluster seeds the part
- **WHEN** row K1 of `test-plan.md` § Repeat rows runs: `withDedicatedCluster` over the discovered parts, then tenant A is read through the stores
- **THEN** tenant A's provider `fake_llm` has region `eu`, its one credential has service id `ac48eded-13ac-8beb-ba80-03bb2a146c4d`, `keyVersion` 1 and `provisionedBy` `e2e-seed`, the alias `haiku-fast` is at version 1, the profiles are `careful`, `default` and `fast`, and the one grant is active on `haiku-fast`

### Requirement: The test support README names the part
`test/support/README.md` SHALL hold exactly one line that starts with the cell `` | `e2e-stack/models-part.ts` | `add-models-seed` | `` and names part `66-models`, and its line for `e2e-stack/` SHALL stay as it is.

#### Scenario: The README names the part
- **WHEN** row M1 of `test-plan.md` § Repeat rows reads `test/support/README.md`
- **THEN** exactly one line starts with `` | `e2e-stack/models-part.ts` | `add-models-seed` | `` and it contains `66-models`; exactly one line equals the unchanged `e2e-stack/` row of `add-e2e-stack`
