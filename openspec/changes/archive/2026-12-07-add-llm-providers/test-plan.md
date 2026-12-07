# Test plan: migration, store, errors, credentials

Values: `design.md` § Verification; `tasks.md` names each group's test file.

## Fixtures

- `NOW` `2026-12-01T10:00:00Z` (`fixedClock`), `AT` `2026-12-01T10:00:00.000000Z`; tenants `a`, `b` from `seedTwoTenants` (A's vault tenant is `d7f4eeba-9f57-8892-b4bb-591d220496d4`); `CAROL` `{ kind: "user", id: "u_carol" }`, `DAVE` `{ kind: "user", id: "u_dave" }`; ids `sequentialIds(1)`: the first `svc` is `SVC1` `00000000-0000-7000-8000-000000000001`, the next `cred` `CRED2` `cred_00000000-0000-7000-8000-000000000002`.
- `P1` `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" }`; `P2` `{ id: "ollama_local", kind: "ollama", origin: "http://ollama:11434", local: true, region: "local", noKeyNeeded: true }`; `P3` `{ id: "gpt", kind: "openai_chat", origin: "https://api.openai.com/", region: "eu" }`.
- Key values are built as `"llm-secret-" + "3b9d"`. The vault rig is `startFakeEgress({ now })` and `createVaultWriter` over `fake.vaultUrl`, wrapped in a recorder that pushes each `PutCredentialInput` to `seen` and calls through (a refusing mode throws `GatewayError("GATEWAY_INVALID", "x", { reason: "vault_refused" })`). Owner-pool statements run in `withTenantTx(db.ownerPool, ctx, ...)`.
- The restated scenarios cite rows of the archived change `add-credentials`.

## Migration rows (`llm_provider`), tenant A

| Row | Statement | Outcome |
|---|---|---|
| M1 | ledger, catalog, columns | `{ version: 630, name: "llm_provider" }`; `checkTenancyCatalog(db.ownerPool)` `[]`; columns sorted `kind`, `llm_provider_id`, `local`, `no_key_needed`, `origin`, `region`, `registered_at`, `registered_by`, `state`, `tenant_id` |
| M2 | insert `okp` (anthropic, `https://api.anthropic.com`, `us`, `registered_by` `u_carol`, `registered_at` NOW) | succeeds; `local` false, `state` `active`, `no_key_needed` false |
| M3 | `okp` again | `23505` `llm_provider_pkey` |
| M4 to M9 | one change to M2's row each: id `Bad`; kind `gemini`; origin `https://x/y`; region `EU`; state `gone`; `no_key_needed` true on `anthropic` (new ids `k1` to `k5`) | `23514` on `llm_provider_llm_provider_id_check`, `llm_provider_kind_check`, `llm_provider_origin_check`, `llm_provider_region_check`, `llm_provider_state_check`, `llm_provider_check` |
| M10 | id `oll`, kind `ollama`, `no_key_needed` true | succeeds |
| M11 | as the app role on `okp`: `SET state = 'disabled'`, `SET region = 'ap'`, `SET origin = 'https://evil.test'`, `SET kind = 'ollama'`, `DELETE FROM ursitoare.llm_provider` | 1 row, 1 row, then `42501` three times |
| M12 | as the app role: insert `viaapp` for A; in B's context insert a row with `tenant_id` `tenant_a` | 1 row; `42501` |
| M13 | `SELECT count(*)` as the app role | A 3 (`okp`, `oll`, `viaapp`), B 0 |

## Owner rows (`credential_ref`)

Owner-pool setup: A has providers `claude`, `gpt` and tool server `acme` (fixture, `https://tools.fake.test`); B has provider `only_b`. Each insert has `API_KEY_HEADER`, header `x-k`, `target_origin` `https://api.anthropic.com`, `key_version` 1 and distinct service and credential ids.

| Row | `tool_server_id`, `llm_provider_id` | Outcome |
|---|---|---|
| O1, O2 | `acme`, NULL; NULL, `claude` | succeed |
| O3, O4 | `acme`, `gpt`; NULL, NULL | `23514` `credential_ref_one_owner` |
| O5, O6 | NULL, `nope`; NULL, `only_b` (A's row naming B's provider) | `23503` `credential_ref_provider_fkey` |
| O7 | NULL, `claude` again | `23505` `credential_ref_provider_key` |
| O8 | `acme`, NULL again | `23505` `credential_ref_server_key` |
| O9 | `information_schema.columns` | `is_nullable` `YES` for `tool_server_id` and `llm_provider_id`, `NO` for the other ten |
| O10 | as the app role: `SET llm_provider_id = 'gpt'`, `SET tool_server_id = NULL`, `SET key_version = 2 WHERE llm_provider_id = 'claude'`; counts | `42501`, `42501`, 1 row; A 2, B 0 |

## Store rows (`src/llm/providers.ts`)

S1 to S8 run in order, `registerLlmProvider(db.appPool, a, input, CAROL, { clock })`.

| Row | Call | Result |
|---|---|---|
| S1 to S3 | `P1`, `P3`, `P2` | the record with `state` `active`, `registeredBy` `u_carol`, `registeredAt` AT, the input's `id`, `kind`, `region`, `local` (false, false, true), `noKeyNeeded` (false, false, true) and the normalised `origin` (`https://api.anthropic.com`, `https://api.openai.com`, `http://ollama:11434`) |
| S4 | audit events of A | three `llm_provider.registered`, actor `{ kind: "user", id: "u_carol" }`, targets `{ kind: "llm_provider", id }` for `claude`, `gpt`, `ollama_local`, payload `{ kind, origin, region, local }` of each (S1 to S3 values) |
| S5 | in `withTenantTx(db.appPool, a, ...)`: `registerLlmProviderTx` for `gone` then `throw new Error("abort")` | rejects with `abort`; 3 providers and 3 `llm_provider.registered` events remain |
| S6 | `listLlmProviders` for A, for B | `["claude","gpt","ollama_local"]` (ids), `[]` |
| S7 | `getLlmProvider` | `gpt` for A (origin `https://api.openai.com`); `null` for B and for `nope` |
| S8 | `.region` of each provider read back | `us`, `eu`, `local` |

R1 to R13 run in a second test after S1; each calls `registerLlmProvider` with `P1`'s fields and a new id unless shown; the answer is an `LlmError`:

| Row | Change | Code, `details` |
|---|---|---|
| R1 to R7 | origin `http://localhost:11434`; `https://x/y`; `http://10.0.0.5`; `http://localhost:11434` with `local: true`; `https://u:p@x.com`; `not a url`; `ftp://x` | `LLM_ORIGIN_REFUSED` `{ reason }`: `scheme`, `path`, `scheme`, `loopback`, `credentials`, `not_url`, `scheme` |
| R8 | `noKeyNeeded: true` on `anthropic` | `LLM_REQUEST_INVALID` `{ field: "noKeyNeeded", reason: "no_key_needs_ollama" }` |
| R9 to R11 | id `Bad`; kind `gemini`; region `EU` | `LLM_REQUEST_INVALID` `{ field: "id" \| "kind" \| "region", reason: "bad_value" }` |
| R12 | id `claude` | `LLM_PROVIDER_EXISTS` `{ id: "claude" }` |
| R13 | id `x2`, kind `ollama`, origin `http://10.0.0.5`, `local: true` | accepted, origin `http://10.0.0.5` |

After R1 to R12 the list is `["claude"]`, one event; R13 makes two providers.

## Error rows

E1 to E13: for each code of the proposal's union, `new LlmError(code, "m", { a: "1" })` is an `Error` and `LlmError` with `name` `LlmError`, that `code`, `message` `m`, `details` `{ a: "1" }`. E14: `new LlmError("LLM_DENIED", "m").details` is `{}`.

## Provider provisioning rows (`provisionCredential`, one test)

Setup: A holds `claude`, `gpt`, `off` (set `disabled` by the owner pool), `fresh` (registered like `P1` and `P3`) and tool server `acme`; B holds none. `KV` is `{ authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: "llm-secret-3b9d" }`.

| Row | Input | Result |
|---|---|---|
| V1 | `{ llmProviderId: "claude", ...KV }` | `{ id: CRED2, toolServerId: null, llmProviderId: "claude", serviceId: SVC1, authScheme: "API_KEY_HEADER", headerName: "x-api-key", targetOrigin: "https://api.anthropic.com", keyVersion: 1, provisionedBy: "u_carol", provisionedAt: AT, rotatedAt: null }`; `seen` holds one put (`SVC1`, `x-api-key`, `targetUrl` `https://api.anthropic.com`, caller `u_carol`); the `credentials.provisioned` event (target `{ kind: "credential", id: CRED2 }`) has payload `{ serviceId: SVC1, authScheme: "API_KEY_HEADER", keyVersion: 1, targetOrigin: "https://api.anthropic.com", owner: "llm_provider" }` |
| V2 | `{ toolServerId: "acme", authScheme: "BEARER_TOKEN", headerName: null, value: "tool-secret-1" }` | `{ id: "cred_00000000-0000-7000-8000-000000000004", toolServerId: "acme", serviceId: "00000000-0000-7000-8000-000000000003", authScheme: "BEARER_TOKEN", headerName: null, targetOrigin: "https://tools.fake.test", keyVersion: 1, provisionedBy: "u_carol", provisionedAt: AT, rotatedAt: null }`, no `llmProviderId` key; the event payload has the four old keys and no `owner` |
| V3 | `{ llmProviderId: "gpt", authScheme: "BEARER_TOKEN", headerName: null, value: "llm-secret-5c1e" }` | `id` `cred_00000000-0000-7000-8000-000000000006`, `toolServerId` null, `llmProviderId` `gpt`, `serviceId` `00000000-0000-7000-8000-000000000005`, `targetOrigin` `https://api.openai.com`, `keyVersion` 1 |

V4 to V12 throw `CredentialsError`; V4 to V11 leave `seen`, the `credentials.provisioned` events and the `credential_ref` rows as after V3 (3, 3, 3):

| Row | Input | Code, `details` |
|---|---|---|
| V4, V5 | `claude` again; `nope` | `CREDENTIALS_EXISTS` `{ llmProviderId: "claude" }`; `CREDENTIALS_NOT_FOUND` `{ llmProviderId: "nope" }` |
| V6 | `claude` in B's context | `CREDENTIALS_NOT_FOUND` `{ llmProviderId: "claude" }` |
| V7, V8 | both owners (`gpt` and `acme`); neither | `CREDENTIALS_INVALID` `{ field: "owner", reason: "one_owner" }` |
| V9 | `llmProviderId: "Bad"` | `CREDENTIALS_INVALID` `{ field: "llmProviderId", reason: "bad_value" }` |
| V10 | `off` | `CREDENTIALS_REFUSED` `{ reason: "provider_disabled" }` |
| V11 | `fresh` with `serviceId: SVC1` | `CREDENTIALS_EXISTS` `{ serviceId: SVC1 }` |
| V12 | `fresh`, recorder refusing | `CREDENTIALS_VAULT` `{ reason: "vault_refused" }`; one put reached the recorder; still 3 rows and 3 events |

## Owner, list and resolver rows (a second test; its setup repeats the provisioning setup and V1 to V3 so that the ids match; recorder accepting)

| Row | Call | Result |
|---|---|---|
| T1 | `rotateCredential(deps, a, CRED2, "llm-secret-8e2b", DAVE, undefined, { kind: "llm_provider", id: "claude" })` | `keyVersion` 2, `rotatedAt` AT; event `credentials.rotated` payload `{ serviceId: SVC1, keyVersion: 2 }` |
| T2 to T5 | `CRED2` with `{ kind: "tool_server" }`; `CRED2` with `{ kind: "llm_provider", id: "gpt" }`; the tool-server row (`cred_00000000-0000-7000-8000-000000000004`) with `{ kind: "llm_provider", id: "claude" }`; `CRED2` in B's context, no owner | `CREDENTIALS_NOT_FOUND` `{ credentialId }`; key versions and event count unchanged |
| T6, T7 | the tool-server row with `{ kind: "tool_server" }`; `CRED2`, value `llm-secret-aa`, no owner | `keyVersion` 2; `keyVersion` 3 |
| T8 | `listCredentials(db.appPool, a)` | ids `["cred_00000000-0000-7000-8000-000000000004"]` |
| T9, T10 | `listProviderCredentials(db.appPool, a)`; with `"claude"` | `[CRED2, "cred_00000000-0000-7000-8000-000000000006"]` (key versions 3 and 1); `[CRED2]` |
| T11 | with `"nope"` for A; for B | `[]`; `[]` |
| T12 | `createServiceResolver(db.appPool).resolveProvider(a, "claude")` | `{ serviceId: SVC1, origin: "https://api.anthropic.com" }` |
| T13 | `resolveProvider` for `nope`; for B `claude`; for `acme`; `resolve(a, "claude")`; `resolve(a, "acme")` | `null` four times; `{ serviceId: "00000000-0000-7000-8000-000000000003", origin: "https://tools.fake.test" }` |
| T14 | `seedServiceId` for `("tenant_a", "llm:ollama_local")`, `("tenant_a", "llm:claude")`, `("tenant_b", "llm:ollama_local")` | `dbf4ff83-3b23-8efb-bf3d-22a5bc18b179`, `e33eddb1-3750-8af9-8079-03fc3005e6df`, `3ccf8148-5115-8d83-949a-04ead7a83372` |
