# Test plan: add-models-seed

Every value below was run in a scratch copy of main@65a542e3 with stand-ins for the in-plan code this unit reads (`design.md` § Verification), except rows D1 to D3 (file names and the one-line file, true by construction), N2 (zero by construction) and M1 (the README read as written; its `e2e-stack/` row counted once). Every test file opens with `assert.equal(typeof <function under test>, "function")` per function it calls, wraps each call to code this unit adds in `attempt` (sync) or `settle` (async) so that a stub's throw becomes a value and fails by assertion, closes parts, pools and temp directories in `finally`, and has no `.`, `[` or `::` in its test names; a test is named with the C-id of its scenario, then the scenario name. Run with `pnpm run test <path>`.

## Constants

- `PRICE` = `{ inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }`. `TENANT_A` = `ten_00000000-0000-7000-8000-000000000001` (the default tenant named `E2E tenant`); `TENANT_B` = `tenant_b` (name `Tenant B`, `reviewProfile` `solo`); `TENANT_C` = `tenant_c`.
- `KEY_A` = `ac48eded-13ac-8beb-ba80-03bb2a146c4d` and `KEY_B` = `c910b37a-811d-805b-898f-36bcd88ada73`: `seedServiceId` of `("ten_00000000-0000-7000-8000-000000000001", "llm:fake_llm")` and of `("tenant_b", "llm:fake_llm")` (computed with the function's own text; the same text gives `1b62133b-f0cc-8a7a-9a3c-fa9f7cd93c22` for `("ten_…001", "acme")`, the value `tool-servers-part.test.ts` pins).
- `EVENTS` = `llm_provider.registered`, `credentials.provisioned`, `llm.model_alias_created`, then `llm.profile_version_created` and `llm.profile_alias_moved` three times over, then `llm.alias_grant_created`: ten types.
- `ctxOf(name, dataDir, handles)` builds a `PartContext` as `tool-servers-part.test.ts` does (`engineOrigin` `http://127.0.0.1:39080`, `controlOrigin` `http://127.0.0.1:39081`, `env` `{}`, a copy of `handles`).

## Harness (a helper local to each database test file)

`startHarness({ tenantB })` makes a `mkdtemp` root, starts and seeds the database part, starts and seeds the oidc part, opens an owner pool on `databaseApi(handles).ownerUrl`, reads tenant A with `ensureDefaultTenant(pool, "E2E tenant")`, and, when `tenantB` is true, inserts tenants B and C and routes B with `provisionTenantIdp(pool, B, { issuer: oidcApi(handles).fake.issuer, organization: "org-b" })`. It then starts the egress, tools and llm parts in that order and the models part, keeps every handle in one map and returns `{ handles, pool, a, b, c, seed, close }` where `seed()` runs `modelsPart.seed` on `ctxOf("models", dir, handles)`. `close` closes the handles in reverse order, the pool and the root. Events are read with the owner pool inside `withTenantTx(pool, ctx, …)`: `SELECT event_type FROM ursitoare.audit_event WHERE tenant_id = $1 AND actor->>'id' = 'e2e-seed' ORDER BY seq`.

## Part rows (task 1: `test/support/e2e-stack/models-part.test.ts`)

The parts for P1 to P4 are the real ones, started in the order of the row and closed in `finally`.

| # | Step | Result |
|---|---|---|
| P1 | `modelsPart.start(ctxOf("models", dir, new Map()))` | rejects `E2eStackError`, code `STACK_PART_MISSING`, `details` `{ part: "database" }` |
| P2 | the database part started, then `modelsPart.start` | rejects with `details` `{ part: "egress" }` |
| P3 | database and egress started, then `modelsPart.start` | rejects with `details` `{ part: "tools" }` |
| P4 | database, egress and tools started, then `modelsPart.start` | rejects with `details` `{ part: "llm" }` |
| P5 | `modelsApi(new Map())`; then `modelsApi(handles)` with the four parts started | the first throws `STACK_PART_MISSING` `{ part: "database" }`; the second returns an object that deep-equals `MODELS_SEED` |
| P6 | the llm part started too, `handle = await modelsPart.start(ctx)`, `handle.env`, `modelsPart.name` | `{}`, `models`; `await handle.close()` resolves |
| D1 | `(await discoverParts()).map((p) => p.name)` | holds `llm`, `models`, `internal`; `indexOf("llm") < indexOf("models")` and `indexOf("models") < indexOf("internal")` |
| D2 | `existsSync` then `readFileSync("test/support/e2e-stack/parts/66-models.ts", "utf8").trim()` | true; `export { modelsPart as part } from "../models-part.ts";` |
| D3 | `MODELS_SEED` | deep-equals `{ providerId: "fake_llm", modelAlias: "haiku-fast", profiles: ["default", "fast", "careful"], region: "eu" }` |

## Seed rows (task 2: `test/support/e2e-stack/models-seed.test.ts`)

One harness with `tenantB: true`; the test first asserts `typeof modelsPart.seed` is `function`, then calls `seed()` once before A1. Records are compared member by member except the time stamps (`registeredAt`, `provisionedAt`, `createdAt`, `updatedAt`), which are checked against `/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{6}Z$/`, and ids, which are checked against the pattern given.

| # | Read | Result |
|---|---|---|
| A1 | `listLlmProviders(pool, ctx)` for A, B and C | A and B: one record `{ id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", local: false, region: "eu", state: "active", noKeyNeeded: false, registeredBy: "e2e-seed" }`; C: `[]` |
| A2 | `listProviderCredentials(pool, ctx)`; `listCredentials(pool, ctx)` for A | A: one record `{ toolServerId: null, llmProviderId: "fake_llm", serviceId: KEY_A, authScheme: "API_KEY_HEADER", headerName: "x-api-key", targetOrigin: "https://llm.fake.test", keyVersion: 1, provisionedBy: "e2e-seed", rotatedAt: null }` with an id that starts `cred_`; B: the same with `KEY_B`; C: `[]`; the tool-server list of A is `[]` (no tool-servers part started) |
| A3 | `getModelAlias(pool, ctx, "haiku-fast")` | A and B: `{ alias: "haiku-fast", currentVersion: 1, updatedBy: "e2e-seed", versions: [{ version: 1, providerId: "fake_llm", region: "eu", model: "fake-haiku", snapshot: "fake-haiku-2026-12-01", price: PRICE, retireOn: null, createdBy: "e2e-seed" }] }`; C: `null` |
| A4 | `listProfiles(pool, ctx)`, sorted by name | A and B: the names `careful`, `default`, `fast`; each has `versions` `[{ version: 1, modelAlias: "haiku-fast", params: {}, schemaRetries: 2, onJournalMismatch: "fail", notes: null, createdBy: "e2e-seed" }]` and `aliases` `[{ alias: "production", version: 1, updatedBy: "e2e-seed" }]`; C: `[]` |
| A5 | `listAliasGrants(pool, ctx)` | A and B: one record `{ subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast", state: "active", createdBy: "e2e-seed", revokedAt: null }` whose id matches `^alias_grant_[0-9a-f]{12}$`; C: `[]` |
| A6 | the events query; `egress.credentials()`; the secret search | A and B: `EVENTS`; C: `[]`; the vault: two entries, `serviceId` `KEY_A` and `KEY_B`, each `keyVersion` 1, `targetUrl` `https://llm.fake.test`, `headerName` `x-api-key`, `callerActorId` `e2e-seed`; `JSON.stringify` of the A1 to A5 answers for A and B and of every `payload` in `ursitoare.audit_event` (owner pool) does not match `/[0-9a-f]{32}/` |
| R1 | `resolveProfile({ pool }, a, { kind: "profile_alias", name: "default", alias: "production" }, null)` | deep-equals `{ ref: "default@production", profileName: "default", profileAlias: "production", profileVersion: 1, modelAlias: "haiku-fast", modelVersion: 1, providerId: "fake_llm", model: "fake-haiku", snapshot: "fake-haiku-2026-12-01", region: "eu", price: PRICE, retireOn: null, params: {}, schemaRetries: 2, onJournalMismatch: "fail" }` |
| R2, R3 | the same for `fast` and `careful` | R1's object with `ref` `fast@production` (`careful@production`) and `profileName` `fast` (`careful`) |
| N1 | `currentPolicySet(pool, ctx)` for A and B | `null`, `null` |
| N2 | the events query for A with `event_type = 'policy.deployed'` added | zero rows |
| N3 | A's grant from A5: `aliasGrantDeployed(a.tenantId, grant, [])`; `compileAliasGrant(a.tenantId, grant)` | `false`; an object whose `id` is the grant's id and whose `text` is the three lines joined by line feeds `@id("<the grant's id>")`, `permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)` and `when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };` |
| X1 | `POST <brokerUrl>/v1/issue` (header `x-mintkey-service-token` = `egress.brokerServiceToken`, body `{ agent_id: "ursitoare-engine", service_id: KEY_A, tenant_id: mintkeyTenantId(a.tenantId), scope: "call", ttl_seconds: 60 }`) then `POST <proxyUrl>/KEY_A/v1/messages` with `authorization: Bearer <token>`, `content-type: application/json`, `anthropic-version: 2023-06-01` and the body `{"model":"fake-haiku","max_tokens":8,"messages":[{"role":"user","content":"INVOICE INV-1001"}]}` | the issue answer is 200 with a string `token`; the call answers 200; `llmApi(handles).llm.calls()` has one entry whose `shape`, `host`, `authSeen`, `ruleId` and `status` are `anthropic_messages`, `llm.fake.test`, `x-api-key`, `extract-inv-1001` and `200`; `egress.requests()` has one entry whose `headers["x-api-key"]` is `[credential]`; `JSON.stringify` of both lists, each entry without its `bodySha256` member (a SHA-256 of 64 hex digits), does not match `/[0-9a-f]{32}/` |

## Repeat rows

E1 and E2 are task 3 (`test/support/e2e-stack/models-seed-repeat.test.ts`); E3 and E4 are task 2 (`test/support/e2e-stack/models-seed-reset.test.ts`, one harness each); K1 is task 2 (`test/support/e2e-stack/models-crash.test.ts`); M1 is task 4.

| # | Step | Result |
|---|---|---|
| E1 | harness with `tenantB: true`, `seed()`, a snapshot of A1 to A5 for A and B plus both event lists and `egress.credentials()` key versions, `seed()` again, the same snapshot | the two snapshots are deep-equal (credential and grant ids included); the events are `EVENTS` for each tenant before and after; the key versions are `[1, 1]` before and after |
| E2 | harness with `tenantB: false`; `registerLlmProvider(pool, a, { id: "fake_llm", kind: "anthropic", origin: "https://llm.fake.test", region: "us" }, { kind: "user", id: "u_carol" }, { clock: systemClock })`; `seed()` | the provider stays `{ region: "us", registeredBy: "u_carol", kind: "anthropic", origin: "https://llm.fake.test" }`; A holds one provider credential, alias `haiku-fast` at version 1, three profiles (each one version and one alias) and one grant; the events (all of A's, in order) are `llm_provider.registered` by `u_carol` and then the nine types of `EVENTS` after the first, each by `e2e-seed`; the vault holds `[1]` |
| E3 | harness with `tenantB: true`, `seed()`, the grant id kept, then `databasePart.seed` and `oidcPart.seed` on their contexts (the reset), `seed()` | A's credential has `serviceId` `KEY_A` and `keyVersion` 2; the vault entry for `KEY_A` has `keyVersion` 2; A's one grant has an id that matches `^alias_grant_[0-9a-f]{12}$` and differs from the kept one; `listLlmProviders(pool, b)` is `[]` |
| E4 | harness with `tenantB: false` and no seed yet; with the owner pool `CREATE FUNCTION ursitoare.seed_probe_fail() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'seed probe'; END $$` and `CREATE TRIGGER seed_probe BEFORE INSERT ON ursitoare.llm_alias_grant FOR EACH ROW EXECUTE FUNCTION ursitoare.seed_probe_fail()`; `seed()`; the reads of A1 to A5 and the events for A; `egress.credentials()`; `DROP TRIGGER seed_probe ON ursitoare.llm_alias_grant`; `seed()` again; the reads again | the first `seed()` rejects and `String(error)` contains `seed probe`; then A has `[]` providers, `[]` provider credentials, no alias, `[]` profiles, `[]` grants and no event by `e2e-seed`; the vault holds one entry for `KEY_A` with `keyVersion` 1; after the second seed the A1 to A5 answers are those of the seed rows (credential `keyVersion` 2), the events are `EVENTS` and the vault entry has `keyVersion` 2 |
| K1 | `withDedicatedCluster(async (cluster) => …)` as in `tool-servers-part.test.ts` PT5: a pool on `cluster.ownerUrl` (`max: 1`), `ensureDefaultTenant(pool, "E2E tenant")`, then `getLlmProvider`, `listProviderCredentials`, `getModelAlias`, `listProfiles`, `listAliasGrants` | the provider's `region` is `eu`; one credential with `serviceId` `KEY_A`, `keyVersion` 1 and `provisionedBy` `e2e-seed`; the alias's `currentVersion` is 1; the profile names (sorted) are `careful`, `default`, `fast`; one grant, `state` `active`, `modelAlias` `haiku-fast` |

**Row M1** (task 4): `readFileSync("test/support/README.md", "utf8")` split into lines holds exactly one line that starts with the text of a table row for `e2e-stack/models-part.ts` owned by `add-models-seed` (the cells `` `e2e-stack/models-part.ts` `` and `` `add-models-seed` ``, in that order, separated by a pipe) and contains `66-models`, and exactly one line equal to the unchanged row of `e2e-stack/` owned by `add-e2e-stack` (the line that starts the cell `` `e2e-stack/` ``).

## Frozen tests changed (red step of task 2; each named `path::full title` in `tasks.md`)

| Test | Change | Why it changes |
|---|---|---|
| `test/journeys/m6-grants.test.ts::C-6d6e45b6 alice and carol take acme from pending to a stubbed payment` | line 212: `before.pendingGrants` is 3 (was 2); line 217 stays 0 | the seeded grant is one more pending change on the fake stack until carol's deploy, which includes it |
| `e2e/test_m6_grants.py::test_alice_is_denied_then_reads_and_stubs` (`C-02d224b2`) | line 168: the text is `3 grant changes are not deployed.` when `e2e_profile` is `fake` and `2 grant changes are not deployed.` when it is `stack` | the stack profile does not run the part |
| `e2e/test_m7_tools.py::test_carol_sets_up_three_servers_and_alice_dry_runs` (`C-eba5ac9e`) | the function takes `e2e_profile: str`; line 288: `4 grant changes are not deployed.` on `fake`, `3 grant changes are not deployed.` on `stack` | the same |

Run on the scratch copy: the journey row fails with 3 against 2 before the edit and passes after it; `seed-stack.test.ts` fails with `credentials: ['acme', null]` unless `EXCLUDED_PARTS` names `models` (U62b's edit, D93). The two Python journeys are not run (the copy has no `e2e/`).

## STACK-ONLY

None. The stack profile does not run part `66` (its seed plan holds no LLM rows, D48); the real-proxy half of the seeded key is carried by `add-exit11-ladder`'s ladder and by the journey of `add-web-llm-runs`.
