# Test plan: migration, validator, store

The rows are values this author checked as `design.md` § Verification says. `tasks.md` names each row group's test file. Run with `pnpm run test <path>`.

## Fixtures

- `NOW` `2026-12-01T10:00:00Z` (`fixedClock`), `AT` `2026-12-01T10:00:00.000000Z`; tenants `a` and `b` from `seedTwoTenants`; `CAROL` `{ kind: "user", id: "u_carol" }`. Providers are registered with `registerLlmProvider(db.appPool, a, input, CAROL, { clock })`. Owner-pool statements run in `withTenantTx(db.ownerPool, ctx, ...)`.
- `OR` `{ id: "or", kind: "openai_chat", origin: "https://openrouter.ai", region: "us", basePath: "/api" }`; `GQ` `{ id: "gq", kind: "openai_chat", origin: "https://api.groq.com", region: "us", basePath: "/openai" }`; `CL` `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" }`.
- `OK_PATHS` (eight): `/api`, `/openai`, `/zen`, `/a.b/c_d~e-f`, `/...`, `/.hidden`, `/a`, and `"/" + "a".repeat(127)` (128 characters).
- `BAD_PATHS` (eighteen): the empty string, `/`, `api`, `/api/`, `/api//v1`, `/a/../b`, `/..`, `/.`, `/a/./b`, `/../a`, `/a b`, `/a?x=1`, `/a#b`, `/a%2e%2e/b`, `/a\b` (one backslash), `/é`, `"/" + "a".repeat(128)` (129 characters) and `"/a\n"`.
- Both lists were run through the SQL check of design decision 2 and the rule of `isValidBasePath`: both accept the eight and refuse the eighteen.
- A base path is the prefix before the adapter's own path (`/v1/messages`, `/v1/chat/completions`, `/v1/responses`, `/api/chat`); the composed path is the two joined with nothing between.

## Migration rows (`M`, `src/llm/provider-base-path-schema.db.test.ts`, on the migrated database, tenant A)

| Row | Statement | Outcome |
|---|---|---|
| M1 | ledger, catalog, columns of `ursitoare.llm_provider` | `{ version: 645, name: "llm_provider_settings" }`; `checkTenancyCatalog(db.ownerPool)` `[]`; columns sorted `base_path`, `kind`, `llm_provider_id`, `local`, `no_key_needed`, `origin`, `region`, `registered_at`, `registered_by`, `state`, `tenant_id`; `is_nullable` `YES` for `base_path` and `NO` for the other ten |
| M2 | owner insert `okp` (`anthropic`, `https://api.anthropic.com`, `us`, `registered_by` `u_carol`, `registered_at` NOW) with no `base_path` | succeeds; `base_path` NULL |
| M3 | owner inserts `p1` to `p8`, one per `OK_PATHS` | each succeeds and reads back equal |
| M4 | owner inserts `q1` to `q18`, one per `BAD_PATHS` | each fails `23514` `llm_provider_base_path_check`; the table holds 9 rows (`okp`, `p1` to `p8`) |
| M5 | as the app role in A: insert `viaapp` with `base_path` `/api`; on `okp` `SET region = 'ap'`, `SET state = 'disabled'`, then `SET base_path = '/x'` | 1 row; 1 row, 1 row; `42501` |

## Validator rows (`V`, `isValidBasePath`, `src/llm/provider-base-path.db.test.ts`)

| Row | Input | Result |
|---|---|---|
| V1 | each of `OK_PATHS` | `true` (eight) |
| V2 | each of `BAD_PATHS` | `false` (eighteen) |
| V3 | `7`, `null`, `undefined`, `{}`, `["/a"]` | `false` (five) |
| V4 | `BASE_PATH_MAX` | `128` |

## Store rows (`B`, `src/llm/provider-base-path.db.test.ts`; B1 to B5 in order, tenants A and B)

| Row | Call | Result |
|---|---|---|
| B1 | register `OR` | `{ id: "or", kind: "openai_chat", origin: "https://openrouter.ai", local: false, region: "us", basePath: "/api", state: "active", noKeyNeeded: false, registeredBy: "u_carol", registeredAt: AT }` |
| B2 | register `CL` | `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", local: false, region: "us", state: "active", noKeyNeeded: false, registeredBy: "u_carol", registeredAt: AT }`, deep equal, and `Object.hasOwn(record, "basePath")` is `false` |
| B3 | register `GQ` | the record of `gq` with `basePath` `/openai` and origin `https://api.groq.com` |
| B4 | audit events of A | three `llm_provider.registered` (actor `CAROL`, targets `{ kind: "llm_provider", id }` for `or`, `claude`, `gq`); payloads `{ kind: "openai_chat", origin: "https://openrouter.ai", region: "us", local: false, basePath: "/api" }`, `{ kind: "anthropic", origin: "https://api.anthropic.com", region: "us", local: false }` (no `basePath` key) and `{ kind: "openai_chat", origin: "https://api.groq.com", region: "us", local: false, basePath: "/openai" }` |
| B5 | `listLlmProviders` for A and for B; `getLlmProvider` of `or` for A and for B | ids `["claude","gq","or"]` with `basePath` `undefined`, `/openai`, `/api` (the first has no own member); `[]`; the record of B1; `null` |
| B6 | after B3, register `CL`'s fields with id `x1` to `x18` and each of `BAD_PATHS`, then id `x19` and `basePath` `7` | `LlmError` `LLM_REQUEST_INVALID` `{ field: "basePath", reason: "bad_value" }` nineteen times; 3 providers and 3 events remain |
| B7 | `CL`'s fields with: id `y1`, region `EU`, `basePath` `/a/../b`; id `y2`, origin `https://x.com/api`, `basePath` `/a/../b`; id `y3`, `noKeyNeeded` `true`, `basePath` `/a/../b` | `LLM_REQUEST_INVALID` `{ field: "region", reason: "bad_value" }`; `LLM_ORIGIN_REFUSED` `{ reason: "path" }`; `LLM_REQUEST_INVALID` `{ field: "noKeyNeeded", reason: "no_key_needs_ollama" }` |
| B8 | id `z1`, origin `https://x.com`, `basePath` `/api` | accepted: `origin` `https://x.com`, `basePath` `/api`; 4 providers |
