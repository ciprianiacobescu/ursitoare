# llm-providers Specification

## Purpose
Admin-registered LLM providers: the table, the audited store, the routes and the placeholder credential of a key-less local Ollama.

## Requirements

### Requirement: A provider is stored per tenant with its pinned origin and its region
Migration `0630_llm_provider.sql` SHALL create `ursitoare.llm_provider` (design.md decision 1): id, kind (`anthropic`, `openai_responses`, `openai_chat`, `ollama`), a host-only `http` or `https` origin, `local`, a region `^[a-z][a-z0-9-]{0,31}$`, state `active` or `disabled`, `no_key_needed` (kind `ollama` only), `registered_by` and `registered_at`, with primary key `(tenant_id, llm_provider_id)`, forced row level security and the isolation policy of `0480_credentials.sql`. The app role SHALL hold SELECT, INSERT and UPDATE of `(state, region)` and nothing else: no route of this unit changes the region.

#### Scenario: Migration 0630 stores providers and constrains them
- **WHEN** rows M1 to M13 of `test-plan.md` § Migration rows run on the migrated database
- **THEN** M1 finds version 630 named `llm_provider`, `checkTenancyCatalog` `[]` and ten columns; M2 inserts with defaults `local` false, `state` `active`, `no_key_needed` false; M3 fails `23505` `llm_provider_pkey`; M4 to M9 fail `23514` on the listed checks; M10 inserts; M11 changes `state` and `region` as the app role (1 row each) and fails `42501` for `origin`, `kind` and DELETE; M12 fails `42501` for another tenant's row; M13 `tenant_b` counts 0 where `tenant_a` counts 3

### Requirement: A provider is registered with its audit event in one transaction
`registerLlmProviderTx(tx, ctx, input, actor, deps)` SHALL check, in this order, `id`, `kind`, `region` (`LLM_REQUEST_INVALID` `{ field, reason: "bad_value" }`), the origin with `validateOrigin(origin, { local: input.local === true })` (`LLM_ORIGIN_REFUSED` `{ reason }`) and `noKeyNeeded` (`LLM_REQUEST_INVALID` `{ field: "noKeyNeeded", reason: "no_key_needs_ollama" }` unless the kind is `ollama`); insert the row with the normalised origin; map a duplicate id to `LLM_PROVIDER_EXISTS` `{ id }`; and append `llm_provider.registered` (target `{ kind: "llm_provider", id }`, payload `{ kind, origin, region, local }`) in `tx`. `registerLlmProvider` SHALL do it in one tenant transaction. `listLlmProviders` SHALL return the tenant's providers ordered by id (`C` collation) and `getLlmProvider` one record or `null`; another tenant's provider is absent from both.

#### Scenario: A provider is registered with its audit event, rolled back with it and read per tenant
- **WHEN** rows S1 to S8 of `test-plan.md` § Store rows run with tenants A and B
- **THEN** S1 to S3 return the records listed (`P3`'s origin is `https://api.openai.com`, the slash dropped; `registeredAt` `2026-12-01T10:00:00.000000Z`); S4 finds three `llm_provider.registered` events with the listed payloads; S5 (a transaction that registers `gone` and throws `abort`) leaves 3 providers and 3 events; S6 lists `["claude","gpt","ollama_local"]` for A and `[]` for B; S7 reads `gpt` for A and `null` for B and `nope`; S8 reads the regions `us`, `eu`, `local`

#### Scenario: A registration is refused with its code and writes nothing
- **WHEN** rows R1 to R13 of `test-plan.md` § Store rows run after S1
- **THEN** R1 to R7 throw `LLM_ORIGIN_REFUSED` with reasons `scheme`, `path`, `scheme`, `loopback`, `credentials`, `not_url`, `scheme`; R8 to R11 `LLM_REQUEST_INVALID` with `noKeyNeeded`/`no_key_needs_ollama` and `id`, `kind`, `region`/`bad_value`; R12 `LLM_PROVIDER_EXISTS` `{ id: "claude" }`; none adds a provider or an event; R13 is accepted

### Requirement: LlmError carries a code and a string map
`LlmError` SHALL extend `Error` with `name` `LlmError`, a `code` of `LlmErrorCode` and `details` as a map of strings. `LlmErrorCode` SHALL be the thirteen codes `LLM_DENIED`, `LLM_CREDENTIAL_MISSING`, `LLM_ADAPTER_MISSING`, `LLM_REQUEST_INVALID`, `LLM_PROVIDER_REFUSED`, `LLM_RATE_LIMITED`, `LLM_PROVIDER_ERROR`, `LLM_STREAM_INVALID`, `LLM_UNAVAILABLE`, `LLM_ORIGIN_REFUSED`, `LLM_PROVIDER_EXISTS`, `LLM_PROVIDER_NOT_FOUND` and `LLM_CAPABILITY_MISSING`. This unit raises `LLM_ORIGIN_REFUSED`, `LLM_REQUEST_INVALID` and `LLM_PROVIDER_EXISTS`; later units raise the others. None is an API error code.

#### Scenario: Each of the thirteen codes builds an LlmError
- **WHEN** rows E1 to E13 of `test-plan.md` § Error rows build `new LlmError(code, "m", { a: "1" })` for each code and E14 builds one without details
- **THEN** each value is an `Error` and an `LlmError` with `name` `LlmError`, the given `code`, `message` `m` and `details` `{ a: "1" }`, and E14 has `details` `{}`

### Requirement: The provider routes register, list and read providers for the right roles
`POST /api/v1/llm-providers` (201, `manage_credentials`, optional `Idempotency-Key`) SHALL take `{ id, kind, origin, local?, region, noKeyNeeded? }` (no other member) and answer the view `{ id, kind, origin, local, region, state, noKeyNeeded, registeredBy, registeredAt, credential }`, `credential` being `null` or `{ id, authScheme, headerName, keyVersion, rotatedAt }`. `GET /api/v1/llm-providers` (a page) and `GET /api/v1/llm-providers/{id}` (`read_registry`) SHALL answer views of the caller's tenant. `LLM_ORIGIN_REFUSED` and `no_key_needs_ollama` SHALL map to 422 `OPERATION_REFUSED` `{ reason }`, another `LLM_REQUEST_INVALID` to 400 `VALIDATION_FAILED` with one `body/<field>` entry, `LLM_PROVIDER_EXISTS` to 409 `ALREADY_EXISTS` `{ id }`. A caller without the action SHALL get 403 `FORBIDDEN` and one `authz.denied` event. Without a pool every route SHALL answer 503 `AUTHZ_UNAVAILABLE`.

#### Scenario: Carol registers and reads, others are refused, each answer is exact
- **WHEN** rows H1 to H16 of `test-plan-routes.md` § Provider rows run with the real fragments `roles.cedar`, `credentials.cedar` and `blocks.cedar` and the sessions carol (`tenant_admin`), alice (`author`), ada (`auditor`) and mallory (`tenant_admin` of tenant B)
- **THEN** each row answers as listed: H1 201 `VIEW(P1)` with `credential` null, H2 its replay with `Idempotent-Replayed: true`, H3 422 and H4 409, H5 to H8 422 `OPERATION_REFUSED` with reasons `scheme`, `path`, `loopback`, `no_key_needs_ollama`, H9 400 `VALIDATION_FAILED`, H10 and H11 403 (one `authz.denied` event) and 401, H11 also 503 `AUTHZ_UNAVAILABLE` on a server with `pool: null`, H12 201 `VIEW(P3)`, H13 to H16 the lists, the pages, the reads, 404 and 400, mallory seeing none of carol's providers

### Requirement: The key routes put and rotate a provider's credential and answer 503 without a vault
`POST /api/v1/llm-providers/{id}/credential` (201, `manage_credentials`, optional `Idempotency-Key`) SHALL take `{ authScheme, headerName?, value }` (`value` `writeOnly`), run `provisionCredentialTx` for the provider with a replay digest that never holds the value and answer `{ id, serviceId, authScheme, headerName, targetOrigin, keyVersion }`. `POST /api/v1/llm-providers/{id}/credential/rotate` (200) SHALL take `{ value, authScheme?, headerName? }`, find the provider's credential and call `rotateCredential` with `{ kind: "llm_provider", id }`. Rotate SHALL answer 422 `OPERATION_REFUSED` `{ reason: "no_key_needed" }` for a provider registered with `noKeyNeeded`, and its placeholder stays unchanged. Both SHALL answer 503 `EGRESS_UNAVAILABLE` `{ reason: "vault_not_configured" }` without a vault and `{ reason: "unavailable" }` when it fails, leaving no row. An unknown or another tenant's provider, and a provider without a credential (rotate), SHALL be 404 `NOT_FOUND` `{ llmProviderId }`; a second credential 409 `ALREADY_EXISTS` `{ llmProviderId }`. `POST /api/v1/credentials/{id}/rotate` SHALL answer 404 for a provider's credential and `GET /api/v1/credentials` SHALL not list it.

#### Scenario: A key is put once, rotated, replayed by key and refused with exact answers
- **WHEN** rows K1 to K19 of `test-plan-routes.md` § Key rows run with a recording writer over the fake vault, after carol registers `claude`, `gpt` and `ollama_local`
- **THEN** K1 answers 201 with the credential result (`keyVersion` 1, `targetOrigin` `https://api.anthropic.com`), K2 its replay with no second vault call; K3 to K10 answer 422, 409, 404, 403 and 400 as listed; K11 and K12 rotate to `keyVersion` 2 and 3; K13 to K17 are 404 and 403 (the generic route included, and its list empty); K18 is 503 `unavailable` for a closed vault and `vault_not_configured` without one, leaving 2 credential rows; K19 is 422 `no_key_needed`

### Requirement: A key-less local provider is stored with a placeholder credential through the same path
When `noKeyNeeded` is true (kind `ollama` only), `POST /api/v1/llm-providers` SHALL, in the registration's transaction, run `provisionCredentialTx` with scheme `API_KEY_HEADER`, header `PLACEHOLDER_HEADER` (`x-ursitoare-placeholder`), a value of 32 random bytes as 64 lowercase hex digits and service id `seedServiceId(tenantId, "llm:" + id)`; the value SHALL go to the vault only. A failure of either write SHALL roll both back; without a vault the answer SHALL be 503 `vault_not_configured` with no provider row; a registration without `noKeyNeeded` needs no vault. Every provider call, a local one included, takes the brokered path.

#### Scenario: The placeholder is provisioned with the provider and injected on a proxied call
- **WHEN** rows N1 to N6 of `test-plan-routes.md` § Placeholder rows run (N6 against the fake egress routed to an echo upstream)
- **THEN** N1 answers 201 with the placeholder `credential` (header `x-ursitoare-placeholder`, `keyVersion` 1) and the recorder saw one put (64 hex digits, service `dbf4ff83-3b23-8efb-bf3d-22a5bc18b179`); N2 no second put; N3 and N4 503 and no provider, no credential; N5 201; N6 shows the echo upstream seeing the header equal to the value and `[credential]` in the fake's records

### Requirement: A key value reaches no log, row, audit payload, response or fake record
Across register, put, rotate, replay, refusal and vault failure, a provider key and the placeholder value SHALL appear in no log line, table column (the idempotency table included), audit event, HTTP body or recorded fake request, event or token; the stored idempotency digest SHALL differ from the digest of the plain body.

#### Scenario: A canary key and the placeholder are found in no sink
- **WHEN** row Z1 of `test-plan-routes.md` § Sink row puts, replays and rotates the keys `llm-secret-3b9d`, `llm-secret-8e2b`, `llm-secret-aa` and `llm-secret-bb`, registers a placeholder provider and refuses with a closed vault, and searches the sinks of the plan
- **THEN** each of the five values (four keys and the placeholder read from the recorder) occurs 0 times in every sink while the control (the bytes the recorder received) holds each at least once, and the stored `request_digest` of the put key is not the `requestDigestOf` of the plain body

### Requirement: Main registers the provider routes and the OpenAPI document lists them
`src/main.ts` SHALL register the provider routes after the credential routes, with the pool of the PEP, `vault` from `createVaultWriter` over `config.egress.vault` when set, else null, `ids` `systemIds`, the PEP clock and `config.engineKey`. `docs/api/openapi.json` SHALL be the document the real engine serves and SHALL list the four paths and five operations with the action of each and `value` `writeOnly` in the two key bodies.

#### Scenario: The public server defines five routes and the document lists them
- **WHEN** rows A1 to A4 of `test-plan-routes.md` § Main rows run (`main` without a database, `docs/api/openapi.json`, `main` over a database with and without a vault)
- **THEN** the public server defines the five routes of A1 with their actions; the document includes the four `/api/v1/llm-providers` paths with exactly the methods of A2, the ten-property view, the six-property credential result and the `writeOnly` `value` of A2 and equals the served text; with a vault `noKeyNeeded` is 201 and the fake vault holds one entry; without one it is 503 `vault_not_configured` and a plain registration 201
