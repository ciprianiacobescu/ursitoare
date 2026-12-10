# llm-provider-region Specification

## Purpose
A provider's region: an audited admin action that takes effect at once for new runs, reported with the flows it affects. Residency is the provider's alone (D57); aliases inherit it and authors never set it.

## Requirements

### Requirement: A provider's region changes once, with its event
`changeProviderRegionTx` SHALL update the region of an existing provider, append `llm_provider.region_changed` and answer `{ from, to }`; the same region SHALL change and append nothing; an unknown provider SHALL answer `null`; a region outside `^[a-z][a-z0-9-]{0,31}$` SHALL throw `LlmError` `LLM_REQUEST_INVALID` `{ field: "region", reason: "bad_value" }`. The event payload SHALL list at most `AUDITED_FLOWS_MAX` (50) flows and the full `count`, because an audit payload is capped at 32,768 bytes.

#### Scenario: A provider's region changes once, with its event, and an unknown provider changes nothing
- **WHEN** rows G1 to G5 of `test-plan-region.md` § Region rows run in tenants A and B
- **THEN** G1 answers `{ from: "eu", to: "us" }` with one event; G2 `{ from: "us", to: "us" }` with none; G3 `null` twice; G4 throws three times and keeps `us`; G5 lists 50 of 60 flows with `count` 60 and a rollback restores both

### Requirement: A provider's region changes at once for new runs and is reported
`PUT /api/v1/llm-providers/{id}/region` (`manage_credentials`, body `{ region }`, optional `Idempotency-Key`) SHALL, inside one `respondIdempotent` transaction and in this order: validate the body (400 `VALIDATION_FAILED`); take `lockMovesTx`; read the provider's current region (`NOT_FOUND` for an unknown provider and for another tenant's); answer a region equal to the current one with `authorityChange` false and no flow, writing nothing; run `usedBy` for `{ kind: "provider_region", providerId, from, to }` (a held flow is judged by its held version); call `changeProviderRegionTx` with the affected list; and answer `{ providerId, from, to, authorityChange, affectedFlows }` with `{ flowId, flags, diffHash }` per flow, `authorityChange` being true when any listed flow carries `widens_residency`. It SHALL write no confirmation row. A later run SHALL pin the new region and an earlier pin keeps the old one. A principal without the action SHALL get 403 and one `authz.denied` event; without a pool the route SHALL answer 503 `AUTHZ_UNAVAILABLE`.

#### Scenario: A provider's region changes at once for new runs and is reported with the flows it affects
- **WHEN** rows R1 to R9 of `test-plan-routes.md` § Region route rows run
- **THEN** R1 answers `eu` to `us` with `rf-1-core` and `triage-reads` flagged (`DR`), no row, one event; R2 pins `us` then and `eu` earlier; R3 answers `from` equal to `to` with no event and lists no flow for `us_llm`; R4 answers 404 twice; R5 answers 400 three times; R6 refuses alice and walt; R7 shows the request waiting on the advisory lock before it answers; R8 replays the answer by key and refuses a changed body; R9 answers 503

### Requirement: Main registers the region route and the OpenAPI document lists the new members
`src/main.ts` SHALL call `registerProviderRegionRoute(server, deps)` with the same `EditingApiDeps` as the model routes. `docs/api/openapi.json` SHALL be the document the real engine serves and SHALL list the path `/api/v1/llm-providers/{id}/region` (`put`, operation id `put_api_v1_llm_providers_id_region`, action `manage_credentials`, errors `NOT_FOUND`, `VALIDATION_FAILED`, `IDEMPOTENCY_IN_PROGRESS`, `IDEMPOTENCY_KEY_REUSED`), the optional `basePath` member of the provider view and of the register body.

#### Scenario: Main registers the region route and the document lists it with the new provider members
- **WHEN** rows A1 to A4 of `test-plan-routes.md` § Main rows run (`main` without a database, then `docs/api/openapi.json`)
- **THEN** A1 finds `PUT /api/v1/llm-providers/:id/region` (`manage_credentials`) among the routes of `llm-providers` and `unregisteredRouteErrors` `[]`; A2 finds the region path with the method `put`, its operation id and the four errors and the five-property answer; A3 finds the eleven-property view (`basePath` not required) and the register body's `basePath` `{ type: "string", minLength: 1, maxLength: 128 }`; A4 finds the committed text equal to the served text
