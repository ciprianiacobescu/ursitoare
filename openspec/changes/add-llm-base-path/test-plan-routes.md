# Test plan: provider routes, region route, main

Run with `pnpm run test <path>`. Values for the base-path rows were checked as `design.md` § Verification says; the region rows come from the U67b author's plan (`add-profile-editing`), cut for this unit (D78), with the world restated below so this folder reads alone.

## Rig (provider rows, `src/api/llm-provider-base-path.db.test.ts`)

As `src/api/llm-provider-routes.db.test.ts` of `add-llm-providers`: `seedTwoTenants`; `seedFlowActors` for A (`carol` `tenant_admin`, `alice` `author`, `ada` `auditor`) and B (`mallory` `tenant_admin`), clock `2026-12-01T10:00:00Z`; `createTestSession`; `startFakeEgress`; a recording `createVaultWriter` (`seen`); `buildServer`; `installPep` over `createPolicyEngine` with copies of `roles.cedar`, `credentials.cedar` and `src/registry/policy/blocks.cedar`; `registerCredentialRoutes` and `registerLlmProviderRoutes`; requests by `server.inject` with the cookie, `x-csrf-token` on POST and an optional `idempotency-key`. `OR`, `CL`, `BAD_PATHS` are the fixtures of `test-plan.md`. `VIEW(P)` is the provider's record with `registeredBy` `carol.userId`, `registeredAt` `2026-12-01T10:00:00.000000Z` and `credential` `null`.

## Provider rows (`H`, one test)

| Row | Request (carol unless said) | Answer |
|---|---|---|
| H1 | `POST /api/v1/llm-providers` `OR` key `k1`; the same again | 201 `VIEW(OR)`: `{ id: "or", kind: "openai_chat", origin: "https://openrouter.ai", local: false, region: "us", basePath: "/api", state: "active", noKeyNeeded: false, registeredBy, registeredAt, credential: null }`; 201 the same body with `idempotent-replayed: true` |
| H2 | `POST` `CL` key `k2` | 201 `VIEW(CL)` and `Object.hasOwn(body, "basePath")` is `false` |
| H3 | `GET /api/v1/llm-providers/or`; the list as carol and as alice | 200 `VIEW(OR)`; 200 `{ items: [VIEW(CL), VIEW(OR)], next_cursor: null }` twice |
| H4 | `CL`'s fields with id `bad1` to `bad8` and `basePath` `api`, `/api/`, `/a/../b`, `/..`, `/a b`, the empty string, `"/" + "a".repeat(129)`, `7` | 400 `VALIDATION_FAILED`, one `details.fields` entry each, all field `body/basePath`: message `bad_value` six times (`7` is coerced to the string `"7"` by the server's validator, and the store refuses it); `must NOT have fewer than 1 characters`; `must NOT have more than 128 characters`; the list of H3 is unchanged |
| H5 | `CL`'s fields with id `bad9` and origin `https://openrouter.ai/api`, no `basePath` | 422 `OPERATION_REFUSED` `{ reason: "path" }` |
| H6 | alice `POST` `OR`'s fields with id `or2`; mallory `GET` the list and `GET /api/v1/llm-providers/or` | 403 `FORBIDDEN` with one `authz.denied` event (route `/api/v1/llm-providers`, method `POST`) and no `or2`; 200 `{ items: [], next_cursor: null }`; 404 `NOT_FOUND` |
| H7 | `POST /api/v1/llm-providers/or/credential` `{ authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: "llm-secret-" + "3b9d" }`; then `GET /api/v1/llm-providers/or` | 201 with `authScheme` `API_KEY_HEADER`, `headerName` `x-api-key`, `targetOrigin` `https://openrouter.ai`, `keyVersion` 1; `seen` holds one put with `targetUrl` `https://openrouter.ai`; the view has `basePath` `/api` and `credential.keyVersion` 1 |

The messages and the coercion of H4 were taken from a Fastify instance built with the options of `src/api/server.ts:43` over the body schema of design decision 7 (a number and `true` are coerced to strings, `null` to the empty string).

## Region world (restated from `add-profile-editing`, for rows R)

Tenants A and B from `seedTwoTenants`; `CLOCK` `2026-12-01T10:00:00.000Z`. `seedEditingWorld(db, a, CLOCK)` seeds for A the actors `carol` (`tenant_admin`), `alice` (`author` of team `finance`), `bob` (`author` of `ops`), `walt` (`approver`) and `ada` (`auditor`); flows owned by `finance`: `rf-1-core` (LLM nodes `extract` and `classify` with no profile, so `default@production`), `triage-reads` (version 1: a decide node on `default@production`; version 2: no LLM node), `triage-named` (profile `fast`), `draft-only` and `pay-once`; providers `fake_llm` (`anthropic`, `https://llm.fake.test`, region `eu`) and `us_llm` (`openai_chat`, `https://us-llm.fake.test`, region `us`); alias `haiku-fast` at head 1 (provider `fake_llm`) with version 2 on `us_llm`; profile `default` at `production` naming `haiku-fast`. So `rf-1-core` and `triage-reads` resolve through `fake_llm` and no flow resolves through `us_llm`. B holds `mallory` (`tenant_admin`) only.

- Rig: as the provider rig, with `registerModelRoutes` and `registerProviderRegionRoute` given `{ pool: db.appPool, clock: CLOCK, engineKey: "k".repeat(64), catalogueFor: async () => editingCatalogue() }` and the Cedar fragments the model routes need.
- `T1` is carol's `PUT /api/v1/models/haiku-fast/current` `{ version: 2 }`: afterwards each of the two flows is held at version 1, which still names `fake_llm`.
- `PIN(ref, flow)` reads `[modelVersion, providerId, region]` from `resolveProfile({ pool: db.appPool, confirmations: createConfirmationReader(db.appPool) }, a, ref, flow)`; `STATE()` is `{ rows, events }` (the confirmation rows and the audit events of type `llm%`, listed after the seed's own).
- `DR` is `adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db`: `adh1_` plus the sha256 of `stableStringify({ kind: "provider_region", providerId: "fake_llm", from: "eu", to: "us" })`. This author recomputed it and got the same value.

## Region route rows (`R`, `src/api/provider-region-route.db.test.ts`; each starts on a fresh world unless it says "after")

| Row | Request | Answer and state |
|---|---|---|
| R1 | carol `PUT /api/v1/llm-providers/fake_llm/region` `{ region: "us" }` | 200 `{ providerId: "fake_llm", from: "eu", to: "us", authorityChange: true, affectedFlows: [{ flowId: "rf-1-core", flags: ["widens_residency"], diffHash: DR }, { flowId: "triage-reads", flags: ["widens_residency"], diffHash: DR }] }`; no confirmation row; one event `llm_provider.region_changed` (actor carol, payload `{ from: "eu", to: "us", flows: [the two entries], count: 2 }`) |
| R2 | `PIN(default@production, rf-1-core)` read before R1 and after it | `[1, "fake_llm", "eu"]` before; `[1, "fake_llm", "us"]` after |
| R3 | after R1, the same body; then after T1 on a fresh world, `PUT .../us_llm/region` `{ region: "ca" }` | 200 `from` `us`, `to` `us`, `authorityChange` `false`, `affectedFlows` `[]`, no event; 200 `from` `us`, `to` `ca`, `authorityChange` `false`, `affectedFlows` `[]` (no flow resolves through `us_llm`), one event |
| R4 | provider `nope`; mallory for `fake_llm` | 404 `NOT_FOUND` twice; no event |
| R5 | region `US`; `a_b`; body `{ region: "us", x: 1 }` | 400 `VALIDATION_FAILED` three times (fields `body/region`, `body/region`, `body/x`); the region stays `eu` |
| R6 | alice and walt `PUT` | 403 `FORBIDDEN` twice with one `authz.denied` event each; the region stays `eu` |
| R7 | the test opens a transaction with `lockMovesTx` for A and keeps it; carol sends R1's request; poll `pg_locks` (bounded 20 s, 50 ms apart) for an advisory lock with `granted = false`; commit the test's transaction; await the response | the lock is seen waiting before the response exists; the answer, row and event equal R1's |
| R8 | R1's request with key `k9` twice; then `{ region: "ca" }` with `k9` | 200 and 200 with `idempotent-replayed: true` and one event; 422 `IDEMPOTENCY_KEY_REUSED` |
| R9 | a server with `pool: null`: carol `PUT` | 503 `AUTHZ_UNAVAILABLE` |

## Main rows (`A`, `src/main.provider-region.test.ts`)

| Row | Subject | Outcome |
|---|---|---|
| A1 | `main` with `database: { app: null, owner: null }`: `listDefinedRoutes(servers.public)` on `llm-providers`; `unregisteredRouteErrors` | includes `PUT /api/v1/llm-providers/:id/region` (`manage_credentials`); `unregisteredRouteErrors` is `[]` |
| A2 | `docs/api/openapi.json`, path `/api/v1/llm-providers/{id}/region` | exactly the method `put`; operation id `put_api_v1_llm_providers_id_region`; action `manage_credentials`; `x-ursitoare-errors` lists `NOT_FOUND`, `VALIDATION_FAILED`, `IDEMPOTENCY_IN_PROGRESS`, `IDEMPOTENCY_KEY_REUSED`; the 200 answer has the five properties `affectedFlows`, `authorityChange`, `from`, `providerId`, `to`, each `affectedFlows` item the three `diffHash`, `flags`, `flowId` |
| A3 | the same document, `/api/v1/llm-providers` and `/api/v1/llm-providers/{id}` | the view has the eleven properties `basePath`, `credential`, `id`, `kind`, `local`, `noKeyNeeded`, `origin`, `region`, `registeredAt`, `registeredBy`, `state` and `basePath` is not among its required members; the `post` body's `basePath` is `{ type: "string", minLength: 1, maxLength: 128 }` |
| A4 | the committed document and the one the real engine serves | the texts are equal |
