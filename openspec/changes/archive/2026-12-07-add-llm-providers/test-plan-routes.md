# Test plan: routes, placeholder, sinks, main, architecture

Values: `design.md` § Verification; `tasks.md` names each group's test file.

## Rig (as `src/api/credential-routes.test.ts`)

`seedTwoTenants`; `seedFlowActors` for A (`carol` `tenant_admin`, `alice` `author`, `ada` `auditor`) and B (`mallory` `tenant_admin`); clock `2026-12-01T10:00:00Z`; `createTestSession`; `startFakeEgress`; a recording `createVaultWriter` (`seen`); `buildServer`, `installPep` over `createPolicyEngine` with copies of `roles.cedar`, `credentials.cedar` and `src/registry/policy/blocks.cedar`; `registerCredentialRoutes` (`sequentialIds(500)`) and `registerLlmProviderRoutes` (`sequentialIds(1)`), `engineKey` of 64 `k`; requests by `server.inject` with cookie, `x-csrf-token` on POST and an optional `idempotency-key`. `VIEW(P)` is provider P's record of `test-plan.md` with `registeredBy` `carol.userId`, `registeredAt` `2026-12-01T10:00:00.000000Z` and `credential`.

## Provider rows (`H`, one test)

| Row | Request (carol unless said) | Answer |
|---|---|---|
| H1, H2 | `POST /api/v1/llm-providers` `P1` key `k1`; the same again | 201 `VIEW(P1)` with `credential` null; 201 the same body and header `idempotent-replayed: true` |
| H3, H4 | key `k1` with region `eu`; `P1` key `k2` | 422 `IDEMPOTENCY_KEY_REUSED`; 409 `ALREADY_EXISTS` `{ id: "claude" }` |
| H5 to H8 | id `g1` to `g4`: origin `http://localhost:11434`; `https://x/y`; `http://localhost:11434` with `local: true`; kind `anthropic` with `noKeyNeeded: true` | 422 `OPERATION_REFUSED` `{ reason }`: `scheme`, `path`, `loopback`, `no_key_needs_ollama` |
| H9 | id `Bad`; kind `gemini`; region `EU`; member `extra`; no `region` | 400 `VALIDATION_FAILED`, one `details.fields` entry each: `body/id` `bad_value`; `body/kind` `must be equal to one of the allowed values`; `body/region` `bad_value`; `body/extra` `must NOT have additional properties`; `body/region` `must have required property 'region'` |
| H10 | alice `POST` `P3` | 403 `FORBIDDEN` with a string `details.decisionId`; the audit holds one `authz.denied` event: target `{ kind: "action", id: "manage_credentials" }`, payload `route` `/api/v1/llm-providers`, `method` `POST`, `resourceType` `Tenant` |
| H11 | ada `GET` the list; no session; a server with `pool: null`: carol `GET` the list and `POST` `P3` | 403 `FORBIDDEN`; 401 `UNAUTHENTICATED`; 503 `AUTHZ_UNAVAILABLE` each |
| H12 | `POST` `P3` | 201 `VIEW(P3)` (origin `https://api.openai.com`, region `eu`) |
| H13 | the list as carol and as alice | 200 `{ items: [VIEW(P1), VIEW(P3)], next_cursor: null }` |
| H14 | `?limit=1`, then `?limit=1&cursor=<next_cursor>` | `[VIEW(P1)]` with a string `next_cursor`; then `[VIEW(P3)]`, `next_cursor` null |
| H15 | mallory: the list; `GET /claude` | `{ items: [], next_cursor: null }`; 404 `NOT_FOUND` |
| H16 | carol `GET /claude`, `/nope`, `/Bad` | 200 `VIEW(P1)`; 404 `NOT_FOUND`; 400 `VALIDATION_FAILED` field `params/id`, message `must match pattern "^[a-z][a-z0-9_]{0,31}$"` |

## Key rows (`K`, one test)

Setup: carol registers `claude` (`P1`), `gpt` (`P3`), then `ollama_local` with `noKeyNeeded` (N1's body); the placeholder credential is `cred_00000000-0000-7000-8000-000000000001`. `KB` is `{ authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: "llm-secret-3b9d" }`; `CRED3` is `cred_00000000-0000-7000-8000-000000000003`, `SVC2` `00000000-0000-7000-8000-000000000002`.

| Row | Request | Answer |
|---|---|---|
| K1 | `POST /claude/credential` `KB` key `k4`; then `GET /claude` | 201 `{ id: CRED3, serviceId: SVC2, authScheme: "API_KEY_HEADER", headerName: "x-api-key", targetOrigin: "https://api.anthropic.com", keyVersion: 1 }`; the view's `credential` is `{ id: CRED3, authScheme: "API_KEY_HEADER", headerName: "x-api-key", keyVersion: 1, rotatedAt: null }` |
| K2, K3 | the same request and key; key `k4` with value `llm-secret-8e2b` | 201 the same body, `idempotent-replayed: true`, `seen` still 2 puts; 422 `IDEMPOTENCY_KEY_REUSED` |
| K4 to K6 | `KB` key `k5` on `claude`; on `ollama_local`; on `nope` | 409 `ALREADY_EXISTS` `{ llmProviderId: "claude" }`; 409 `{ llmProviderId: "ollama_local" }`; 404 `NOT_FOUND` `{ llmProviderId: "nope" }` |
| K7 | alice `POST /claude/credential` `KB` | 403 `FORBIDDEN` |
| K8 to K10 | `/gpt` with `{ authScheme: "BEARER_TOKEN", headerName: "x-k", value }`; `/gpt` with `{ authScheme: "API_KEY_HEADER", value }`; `KB` plus `serviceId: "x"` | 400 `body/headerName` `not_allowed`; `body/headerName` `required`; `body/serviceId` `must NOT have additional properties` |
| K11, K12 | `POST /claude/credential/rotate` `{ value: "llm-secret-8e2b" }`; `{ value: "llm-secret-aa", authScheme: "BEARER_TOKEN" }` | 200, K1's body with `keyVersion` 2; 200 with `authScheme` `BEARER_TOKEN`, `headerName` null, `keyVersion` 3 |
| K13 to K15 | rotate `/gpt` (no credential) and `/nope`; mallory rotates `/claude`; alice rotates `/claude` | 404 `{ llmProviderId: "gpt" }` and `{ llmProviderId: "nope" }`; 404 `{ llmProviderId: "claude" }`; 403 |
| K16, K17 | `POST /api/v1/credentials/{CRED3}/rotate` and `.../cred_00000000-0000-7000-8000-000000000001/rotate`; `GET /api/v1/credentials` | 404 `NOT_FOUND` `{ credentialId }` each; 200 `{ items: [], next_cursor: null }` |
| K18 | a server over a closed vault: `POST /gpt/credential` `{ authScheme: "BEARER_TOKEN", value }`; a server with `vault: null`: put and rotate `/claude` | 503 `EGRESS_UNAVAILABLE` `{ reason: "unavailable" }`; 503 `{ reason: "vault_not_configured" }` twice; `credential_ref` holds 2 rows |
| K19 | `POST /ollama_local/credential/rotate` `{ value: "llm-secret-cc" }` | 422 `OPERATION_REFUSED` `{ reason: "no_key_needed" }`; `seen` unchanged; the placeholder's `keyVersion` stays 1 |

## Placeholder rows (`N`)

| Row | Request | Answer |
|---|---|---|
| N1 | `POST` `{ id: "ollama_local", kind: "ollama", origin: "http://ollama:11434", local: true, region: "local", noKeyNeeded: true }` key `k3` | 201 `VIEW` with `noKeyNeeded` true and `credential` `{ id: "cred_00000000-0000-7000-8000-000000000001", authScheme: "API_KEY_HEADER", headerName: "x-ursitoare-placeholder", keyVersion: 1, rotatedAt: null }`; `seen` holds one put: a value matching `^[0-9a-f]{64}$`, service `dbf4ff83-3b23-8efb-bf3d-22a5bc18b179`, header `x-ursitoare-placeholder`, `targetUrl` `http://ollama:11434`, tenant `d7f4eeba-9f57-8892-b4bb-591d220496d4`, caller `carol.userId` |
| N2 | the same request and key | 201, the same body, `idempotent-replayed: true`, still 1 put |
| N3, N4 | N1's body on a server with `vault: null`; on a server over a closed vault; then `GET /ollama_local` on a working server | 503 `EGRESS_UNAVAILABLE` `{ reason: "vault_not_configured" }`; 503 `{ reason: "unavailable" }`; 404 (no provider or credential row remains) |
| N5 | `vault: null`: `{ id: "plain", kind: "openai_chat", origin: "https://api.openai.com", region: "eu" }` | 201, `credential` null |
| N6 | store level, as `src/credentials/echo.test.ts`: register `ollama_local` (kind `ollama`, origin `https://llm.fake.test`, region `local`), `provisionCredential` with `llmProviderId`, header `x-ursitoare-placeholder`, value `"0123456789abcdef".repeat(4)` and `serviceId` `seedServiceId("tenant_a", "llm:ollama_local")`; the fake egress routes `llm.fake.test` to `startEchoUpstream()`; `resolveProvider`, then `requestToken` and `send` `POST https://llm.fake.test/api/chat` body `{"a":1}`, tag `{ tenantId: "tenant_a", runId: "r_1", nodeId: "llm", attempt: 1 }` | the target is `{ serviceId: "dbf4ff83-3b23-8efb-bf3d-22a5bc18b179", origin: "https://llm.fake.test" }`; status 200; the echo's `x-ursitoare-placeholder` equals the value and `x-ursitoare-call` is `r_1:llm:1`; `fake.requests()` holds `[credential]`; `requests()`, `events()` and `issued()` hold no value |

## Sink row (`Z1`)

One test, log destination capturing every line at level `debug`: carol registers `claude`, `gpt`, `ollama_local` (`noKeyNeeded`), puts `llm-secret-3b9d` (key `k4`), replays it, retries with another value (refused), rotates to `llm-secret-8e2b`, `llm-secret-aa`, `llm-secret-bb`; a closed-vault server refuses one put. Searched: the JSON of the `audit_event`, `idempotency_key`, `credential_ref` and `llm_provider` rows (`SELECT *` as the app role), the log lines, `fake.requests()`, `events()` and `issued()`. Each of the five values (four keys, the placeholder from `seen`) occurs 0 times in each; the control (the recorder's decoded bytes) holds each; the stored `request_digest` of key `k4` is not `requestDigestOf` of the plain body.

## Main rows (`A`)

| Row | Check | Result |
|---|---|---|
| A1 | `main` with `database: { app: null, owner: null }`: `listDefinedRoutes(servers.public)` on `llm-providers`; `unregisteredRouteErrors` | includes `POST /api/v1/llm-providers`, `POST /api/v1/llm-providers/:id/credential` and `.../credential/rotate` (`manage_credentials`), `GET /api/v1/llm-providers` and `GET /api/v1/llm-providers/:id` (`read_registry`); `unregisteredRouteErrors` is `[]` |
| A2 | `docs/api/openapi.json` | the document includes `/api/v1/llm-providers` (`get`, `post`), `/api/v1/llm-providers/{id}` (`get`), `/api/v1/llm-providers/{id}/credential` (`post`) and `/api/v1/llm-providers/{id}/credential/rotate` (`post`), no other methods; operation ids `get_api_v1_llm_providers`, `post_api_v1_llm_providers`, `get_api_v1_llm_providers_id`, `post_api_v1_llm_providers_id_credential`, `post_api_v1_llm_providers_id_credential_rotate`; actions as A1; the view has the ten properties `credential`, `id`, `kind`, `local`, `noKeyNeeded`, `origin`, `region`, `registeredAt`, `registeredBy`, `state`, the credential result the six `authScheme`, `headerName`, `id`, `keyVersion`, `serviceId`, `targetOrigin`; both key bodies declare `value` as `{ type: "string", minLength: 1, maxLength: 4096, writeOnly: true }`; `post_api_v1_llm_providers` lists `EGRESS_UNAVAILABLE` and `OPERATION_REFUSED` in `x-ursitoare-errors`; the text equals the served text |
| A3 | `main` over the test database with the fake egress, its vault and an `engineKey`: carol posts N1's body | 201, `credential.id` matching `^cred_(?!00000000)[0-9a-f-]{36}$`; `fake.credentials()` holds one entry: tenant `d7f4eeba-9f57-8892-b4bb-591d220496d4`, service `dbf4ff83-3b23-8efb-bf3d-22a5bc18b179`, `targetUrl` `http://ollama:11434`, header `x-ursitoare-placeholder`, caller `carol.userId`; `GET /api/v1/llm-providers?limit=1` is 200 |
| A4 | `main` with `egress.vault` null, then with no `egress` | `noKeyNeeded` is 503 `EGRESS_UNAVAILABLE` `{ reason: "vault_not_configured" }` and the fake still holds one entry; a registration without it is 201 |

## Architecture rows (`test/arch/llm-edges.test.ts`)

`checkModuleGraph(snapshotOf(files))` over nine files under `src/llm/`, one import line each (line 1; `a.ts` has two): `a.ts` `import type { AuditEventInput } from "../audit/index.ts";` and `import { appendAudit } from "../audit/index.ts";`; `b.ts` `import { x } from "../grants/index.ts";`; `c.ts` `import type { y } from "../runs/index.ts";`; `d.ts` `import { z } from "../durable/index.ts";`; `e.ts` `import type { w } from "../interpreter/index.ts";`; `f.ts` `import { v } from "../authoring/index.ts";`; `g.ts` `import { u } from "../authority/index.ts";`; `h.ts` `import { t } from "../identity/index.ts";`; `i.ts` `import { s } from "../audit/append.ts";`. The result is the eight violations of the scenario in file order, each `{ code, file, line: 1, message }`; for `b.ts` the message is `llm may not import grants; allowed: core, db, tenancy, audit, gateway, pdp, credentials, registry, tools, observability (test/arch/modules.ts)`.
