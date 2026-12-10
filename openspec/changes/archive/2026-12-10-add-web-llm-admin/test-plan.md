# Test plan: page, provider and key rows

Node tests with `node:assert/strict`, no DOM. Rows were run on a scratch prototype of `pages.ts`, `providers.ts`, `models.ts` and `messages.ts` (Node 24.22.2); the values are its output, except the rows added by the review (the `.` segment values `/a/./b` of B4 and `/./x` of P2 and the text of `MBP`), which follow U64b's rule "no `.` or `..` segment" and were checked by a probe of that rule alone. A recording fake `api` has `get`, `post` and `put`, appends `{ method, path, body?, opts }` per call and answers its list in order, the last answer repeating; an `Error` in the list is thrown. `ApiRequestError` is built as `new ApiRequestError(status, code, "m", { details })`. `settle(p)` is `p.then((v) => ({ ok: v }), (e) => ({ err: e }))`.

## Fixtures

- `PV1` `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", local: false, region: "us", state: "active", noKeyNeeded: false, registeredBy: "u_carol", registeredAt: "2026-12-01T10:00:00.000000Z", credential: null }`.
- `PV2` `{ id: "router", kind: "openai_chat", origin: "https://openrouter.ai", basePath: "/api/v1", local: false, region: "eu", state: "active", noKeyNeeded: false, credential: { id: "cred_1", authScheme: "BEARER_TOKEN", headerName: null, keyVersion: 2, rotatedAt: null } }`.
- `PV3` `{ id: "ollama_local", kind: "ollama", origin: "http://ollama:11434", basePath: null, local: true, region: "local", state: "active", noKeyNeeded: true, credential: { id: "cred_2", authScheme: "API_KEY_HEADER", headerName: "x-ursitoare-placeholder", keyVersion: 1 } }`.
- `DP` draft `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", basePath: "", region: "us", local: false, noKeyNeeded: true }`.
- Messages: `MREG` "Enter a region of 1 to 32 characters: lower-case letters, digits and hyphens, starting with a letter."; `MVAL` "Enter the key: 1 to 4096 printable ASCII characters, no spaces."; `MBP` "Enter a path such as /api, without a trailing slash or a . or .. segment."

## Page rows (`Q`, `pages.test.ts`; Q5 in `nav-models.test.ts` and `nav-group-map.test.ts`)

The base scenario "Entries are grouped, ordered and passed through" keeps its rows G1 to G9 unchanged in `web/src/app/nav-groups.test.ts`; its "T2" is the base plan's, not this file's.

| Row | Step | Result |
|---|---|---|
| Q1 | the entry `LLM_PAGES.find(id === "admin-models")`; `LLM_TITLES.models` | `{ id: "admin-models", file: "68-admin-models.tsx", path: "/admin/models", navLabel: "Models", capability: "edit_profile" }`; `Models · Ursitoare` |
| Q2 | `LLM_TABLES.providers` | caption `Provider list`; columns (key, header): `provider` `Provider` (rowHeader), `kind` `Kind`, `origin` `Origin`, `region` `Region`, `state` `State`, `key` `Key`; empty title `No providers` |
| Q3 | `modelsAccess` of `{read_registry, manage_credentials, edit_profile}`, `{read_registry, edit_profile}`, `{read_registry}`, `{}`, `{manage_credentials}` | `{ readProviders, manageProviders, editModels }`: true true true; true false true; true false false; false false false; false true false |
| Q4 | `providerIdFromSearch` of `?provider=claude`, `?provider=Bad`, `""`, `?alias=haiku-fast&provider=x_y` | `claude`, null, null, `x_y` |
| Q5 | `NAV_GROUP_OF` keys and values; the ids with a `navLabel` in `ADMIN_PAGES`, `TOOL_PAGES`, `LLM_PAGES`, `FLOW_PAGES`, `RUN_PAGES` plus `home`; `navGroups` of carol's ten items plus `admin-models` last | 11 keys: `home` `home`; `flows`, `runs` `build`; `admin-users`, `admin-roles-teams`, `admin-group-mappings`, `admin-audit`, `admin-tool-servers`, `admin-grants`, `admin-policies`, `admin-models` `admin`; the gathered ids sorted equal the keys sorted; the `admin` group lists the eight ids in input order, `admin-models` last; `flow-editor` and `run` are no keys |

## Provider rows (`P` and `B`, `providers.test.ts`)

| Row | Step | Result |
|---|---|---|
| P1 | `parseProvider(PV1)`, `(PV2)`, `(PV3)` | `{ id, kind, origin, basePath, local, region, state, noKeyNeeded, credential }`: `PV1` `basePath` null, `credential` null; `PV2` `basePath` `/api/v1`, `credential` `{ id: "cred_1", authScheme: "BEARER_TOKEN", headerName: null, keyVersion: 2 }`; `PV3` `basePath` null, `credential` `{ id: "cred_2", authScheme: "API_KEY_HEADER", headerName: "x-ursitoare-placeholder", keyVersion: 1 }`; `registeredBy` and `rotatedAt` are not kept |
| P2 | `parseProvider` of: `"x"`; null; `[]`; kind `gemini`; origin 5; region `US`; state `gone`; local `"yes"`; basePath `/a/`, `/../x`, `/./x`, 5; credential 5; credential `keyVersion` 0, `authScheme` `X`, `headerName` `bad header`; id `Bad`; `noKeyNeeded` removed | null for each of the 18 |
| P3 | `loadProviders` over `[{ items: [PV1], next_cursor: "c1" }, { items: [PV1 with id gpt], next_cursor: null }]` | two views `claude`, `gpt`; two `get` calls on `/llm-providers` with `opts` `{ query: { limit: 200 } }` then `{ query: { limit: 200, cursor: "c1" } }` |
| P4 | `loadProviders` over `[{ items: [PV1, 5], next_cursor: null }]`; `[{ items: [], next_cursor: 5 }]`; `[{ items: [], next_cursor: "c" }]` (repeats); `[ApiRequestError(500, "INTERNAL")]`; `[{ items: [], next_cursor: null }]` | rejects `INVALID_RESPONSE` 200 three times (the third after 50 calls); rejects 500 `INTERNAL`; resolves `[]` |
| B1 | `providerBody(DP)` | `{ ok: true, body: { id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", region: "us" } }` (the ticked `noKeyNeeded` is dropped for `anthropic`) |
| B2 | `providerBody({ ...DP, id: "router", kind: "openai_chat", origin: " https://openrouter.ai ", basePath: "/api/v1", region: "eu" })` | body `{ id: "router", kind: "openai_chat", origin: "https://openrouter.ai", basePath: "/api/v1", region: "eu" }` |
| B3 | `providerBody({ ...DP, id: "ollama_local", kind: "ollama", origin: "http://ollama:11434", region: "local", local: true })` | body `{ id: "ollama_local", kind: "ollama", origin: "http://ollama:11434", local: true, region: "local", noKeyNeeded: true }` |
| B4 | `providerBody` of `DP` with: id `Bad`; kind `""`; origin `ftp://x`, `api.x.com`; basePath `/api/v1/`, `/a/../b`, `/a/./b`, `api`, `/` plus 128 `a`; region `""`, `US`, `a_b`, 33 `e` | `ok` false with field and message: `id` "Use 1 to 32 characters: lower-case letters, digits and underscores, starting with a letter."; `kind` "Choose a kind."; `origin` "Enter an origin such as https://api.example.com." twice; `basePath` `MBP` five times; `region` `MREG` four times |

## Key rows (`K`, `keys.test.ts`)

| Row | Step | Result |
|---|---|---|
| K1 | `keyBody` of (`anthropic`, `sk-test-123`, header `""`); (`openai_chat`, `sk-test-123`, `""`); (`ollama`, `k`, `""`); (`openai_chat`, `k`, ` api-key `) | `{ authScheme: "API_KEY_HEADER", headerName: "x-api-key", value: "sk-test-123" }`; `{ authScheme: "BEARER_TOKEN", value: "sk-test-123" }`; `{ authScheme: "BEARER_TOKEN", value: "k" }`; `{ authScheme: "API_KEY_HEADER", headerName: "api-key", value: "k" }` |
| K2 | `keyBody` of (`anthropic`, `a b`), (`anthropic`, `""`), 4,097 `x`, (`anthropic`, `k`, `Authorization`), (`anthropic`, `k`, `bad header`); 4,096 `x` | `ok` false, `value` `MVAL` three times; `headerName` "That header name is reserved."; `headerName` "Enter a header name of 1 to 64 letters, digits and hyphens."; `ok` true for 4,096 |
| K3 | `rotateBody({ value: "sk-new", headerName: "ignored" })`; `rotateBody({ value: "a b", headerName: "" })` | `{ ok: true, body: { value: "sk-new" } }`; `{ ok: false, field: "value", message: MVAL }` |
| K4 | `keyAction`, `keyText`, `keyDetail`, `providerRows` over the views of `PV1`, `PV2`, `PV3` | `store`, `rotate`, `none`; `No key stored.`, `A key is stored (version 2).`, `No key needed.`; `null`, `Bearer token`, `null`; rows `{ id, kind, origin, region, state, key }`: `claude`, `anthropic`, `https://api.anthropic.com`, `us`, `active`, `No key stored.`; `router`, `openai_chat`, `https://openrouter.ai/api/v1`, `eu`, `active`, `A key is stored (version 2).`; `ollama_local`, `ollama`, `http://ollama:11434`, `local`, `active`, `No key needed.` |
