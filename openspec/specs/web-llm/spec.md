# web-llm Specification

## Purpose
The Models page of the admin web app: LLM providers with their region, optional base path and write-only key. Model aliases and the region change are `add-web-llm-models`; a UI-only admin registers a provider and stores its key here.

## Requirements

### Requirement: The Models page is one navigation entry gated by edit_profile
`LLM_PAGES` SHALL include the entry `{ id: "admin-models", file: "68-admin-models.tsx", path: "/admin/models", navLabel: "Models", capability: "edit_profile" }`; `LLM_TITLES.models` SHALL be `Models · Ursitoare`; the feature file `68-admin-models.tsx` SHALL register that id, path, label and capability. `modelsAccess(capabilities)` SHALL set `readProviders` for `read_registry`, `manageProviders` for `manage_credentials` and `editModels` for `edit_profile`, each from its own member only. `providerIdFromSearch(search)` SHALL give the first `provider` value when it matches the id rule, else `null`. `LLM_TABLES` SHALL include the table `providers` of test-plan.md Q2.

#### Scenario: The Models entry, the access and the search values are fixed
- **WHEN** rows Q1 to Q4 of test-plan.md § Page rows run
- **THEN** Q1 finds the one entry and the title; Q2 finds the table with its caption, columns and empty title "No providers"; Q3 gives all three members true, then true, false, true, then true, false, false, then all false, then false, true, false; Q4 gives `claude`, `null`, `null` and `x_y`

### Requirement: A provider is read strictly from its view
`parseProvider(raw)` SHALL return a `ProviderView` for an object with an id `^[a-z][a-z0-9_]{0,31}$`, one of the four kinds, a printable `origin` of 1 to 2,048 characters, `local` and `noKeyNeeded` booleans, a region `^[a-z][a-z0-9-]{0,31}$`, `state` `active` or `disabled`, `basePath` absent, `null` or a valid base path (D73, D86: no `.` or `..` segment) and `credential` `null` or `{ id, authScheme, headerName, keyVersion }` of a valid shape, and `null` for anything else; members it does not name are ignored and an absent `basePath` reads `null`. `loadProviders(api)` SHALL read `GET /llm-providers?limit=200` page by page to the last cursor (at most 50 pages) and fail with `ApiRequestError` 200 `INVALID_RESPONSE` for an unreadable page or item.

#### Scenario: A provider view is read strictly and the list is paged
- **WHEN** rows P1 to P4 of test-plan.md § Provider rows run
- **THEN** P1 returns the three views of the plan (`basePath` `null`, `/api/v1`, `null`; a credential `null`, bearer and a placeholder header); P2 gives `null` for each of 18 malformed values; P3 gives the two pages' two providers after reads with `{ limit: 200 }` and `{ limit: 200, cursor: "c1" }`; P4 rejects `INVALID_RESPONSE` for a null item, a bad cursor and 50 pages that never end, and passes a 500 `INTERNAL` through

### Requirement: A provider form becomes the registration body with its region and optional base path
`providerBody(draft)` SHALL check, in order, `id`, `kind`, `origin` (`^https?://\S+$`, at most 2,048 characters), `basePath` (empty, else `^(/[A-Za-z0-9._~-]+)+$` of at most 128 characters with no `.` or `..` segment, D73, D86) and `region` (`^[a-z][a-z0-9-]{0,31}$`), and return `{ ok: false, field, message }` for the first failure, else `{ ok: true, body }` with `id`, `kind`, the trimmed `origin` and `region`, plus `basePath` when not empty, `local: true` when ticked and `noKeyNeeded: true` only when ticked for kind `ollama`; no other member is ever sent.

#### Scenario: A provider form becomes the body and each bad field is named
- **WHEN** rows B1 to B4 of test-plan.md § Provider rows run
- **THEN** B1 sends no `basePath`, `local` or `noKeyNeeded` for `anthropic` even with the box ticked; B2 sends `basePath` `/api/v1` and the trimmed origin; B3 sends `local` and `noKeyNeeded` for `ollama`; B4 names `id`, `kind`, `origin` twice, `basePath` five times and `region` four times with their messages and sends nothing

### Requirement: A key is shaped by the provider kind and never kept
`keyBody(kind, draft)` SHALL check `headerName` (empty, else `^[A-Za-z0-9-]{1,64}$` and not one of the reserved names of `web/src/tools/credentials.ts`) and then `value` (1 to 4,096 visible ASCII characters), and answer a body with `authScheme` `API_KEY_HEADER` and the typed header name, else for `anthropic` `API_KEY_HEADER` with `x-api-key`, else `BEARER_TOKEN` with no `headerName`. `rotateBody(draft)` SHALL answer `{ value }` for a valid value. `keyAction(view)` SHALL be `none` for `noKeyNeeded`, `store` without a credential and `rotate` with one; `keyText` SHALL be `No key needed.`, `No key stored.` or `A key is stored (version N).`, and `keyDetail` `Header name: <h>`, `Bearer token` or `null`. A key SHALL be read from an uncontrolled input, cleared at the submit whatever the answer, and sent once in one body; the page SHALL show no copy of it and map every key error through `llmErrorMessage` only.

#### Scenario: A key body follows the kind and the key texts follow the credential
- **WHEN** rows K1 to K4 of test-plan.md § Key rows run
- **THEN** K1 gives the three bodies and the typed-header body; K2 refuses a space, an empty value, 4,097 characters, a reserved and a malformed header and accepts 4,096; K3 gives `{ value }` and refuses a space; K4 gives `store`, `rotate`, `none`, the three texts, the three details and the three table rows

### Requirement: Each call uses its route and each refusal has its text
`registerProvider`, `storeProviderKey` and `rotateProviderKey` SHALL send `POST /llm-providers`, `POST /llm-providers/<id>/credential` and `POST /llm-providers/<id>/credential/rotate` with the given body and the header `Idempotency-Key`, and return the parsed answer (the view, `keyVersion`), rejecting `RangeError` before any call for a bad id, a body that is not an object and a blank key, and `INVALID_RESPONSE` 200 for an unreadable answer. `llmErrorMessage(error)` SHALL give the fixed texts of test-plan.md § Error rows for `ALREADY_EXISTS` of a provider or a key, `NOT_FOUND` of a provider, `FORBIDDEN` (with the decision id), `OPERATION_REFUSED` with a reason of the plan and `EGRESS_UNAVAILABLE`, and the kit text otherwise, and never the server's own message or a value of the request. `registerLlmMessages()` SHALL register nothing the admin messages do not hold and be callable twice.

#### Scenario: The calls use their routes and each refusal has its fixed text
- **WHEN** rows C1 to C3, X1 to X6 and E1 to E20 of test-plan-calls.md § Call rows and § Error rows run against a recording fake
- **THEN** C1 to C3 record the routes, bodies and keys of the plan; X1 to X6 reject as listed with the fake called 0 or 1 times; E1 to E20 give their texts, E7 ending " Decision id: dec_1", and `registerLlmMessages()` twice does not throw

### Requirement: The names are fixed and the page sources follow the rules
`LLM_NAMES` SHALL include each key and value of test-plan-calls.md N1, no value a navigation label except `heading`, none holding "Ursitoare". `ModelsPage.tsx`, `ProvidersSection.tsx` and `ProviderPanel.tsx` SHALL use the kit `Section`, `DataTable`, `Form`, `Field` and `useSession(`, and no `disabled=`; the key input SHALL be `type="password"` with `autoComplete="off"`; no file of `web/src/llm/` SHALL use `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML` or `style=`, and the five scanners of `web/src/ui/rules.ts` and `web/src/kit/contrast.ts` SHALL give `[]` on every `.tsx` of it.

#### Scenario: The names are fixed and the sources hold the markup the rules require
- **WHEN** `names.test.ts` and `llm-sources.test.ts` read `LLM_NAMES`, the sources of `web/src/llm/` and `web/src/features/68-admin-models.tsx` (test-plan-calls.md § Names rows N1 to N4)
- **THEN** each of the 27 keys of N1 is present with its value (an extra key is allowed), no value but `heading` is a navigation label and none holds "Ursitoare"; every required token is present, the key input has `type="password"` and `autoComplete="off"` and no `value=`, every banned token is absent and the scanners give `[]`

### Requirement: A UI-only admin registers a provider, stores its key and reaches Profiles
At `/admin/models` with `read_registry`, `manage_credentials` and `edit_profile` the page SHALL show `h1` "Models", the section "Providers" with the table "Provider list" (empty title "No providers") and the form "Register provider" (fields `Provider id`, `Kind`, `Origin`, `Base path` with its help, `Region`, and the boxes `Local origin (http or a private address)` and, for kind `ollama` only, `No key needed (local Ollama)`) and the link "Open profiles" to `/admin/models/profiles`. A provider's name SHALL link to `?provider=<id>`, whose panel "Provider <id>" holds the key form (`API key`, `Header name` with its hint, `Store key` or `Rotate key`). Each success SHALL read the list again.

#### Scenario: An admin of an empty tenant registers a provider and stores its key in the browser
- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
- **THEN** the register post is `{"id":"claude","kind":"anthropic","origin":"https://api.anthropic.com","region":"us"}`; the key post is `{"authScheme":"API_KEY_HEADER","headerName":"x-api-key","value":"sk-test-123"}` once, the input is empty and neither the page text nor any input holds the value; the row reads `A key is stored (version 1).`; "Open profiles" has the href `/admin/models/profiles`; layout and accessibility checks pass and two screenshots are written

### Requirement: The sections and the navigation follow the caller's capabilities
With `edit_profile` the navigation SHALL list "Models" in the list "Admin"; without it the link SHALL be absent and the path SHALL show the kit's not-allowed alert. Without `manage_credentials` the page SHALL show the table "Provider list" and no register form or key form. An unknown `?provider=` SHALL show `No provider has that id.`

#### Scenario: Models appears only for edit_profile and the provider controls only for manage_credentials
- **WHEN** the steps of test-plan-browser.md § Browser 2 run with three mocked `/api/v1/me` answers
- **THEN** the first lists "Models" last in "Admin" and shows the register form; the second shows the table and none of the provider forms; the third shows no link and the alert with the kit's text; an unknown id shows its text

### Requirement: A key stays write-only whatever the answer
A key submit SHALL clear the input before the answer and show `Key stored.` or `Key rotated.` as the one `status` of the panel, or the `llmErrorMessage` text as the one `alert` of the key form; the page SHALL list the new `A key is stored (version N).` after the reload.

#### Scenario: A failed key submit leaves nothing behind
- **WHEN** the steps of test-plan-browser.md § Browser 3 run
- **THEN** a rotate answered 503 `vault_not_configured` leaves the input empty, shows "The key vault is not configured. Ask an operator." and no copy of `sk-rotate-9`; the retry shows "Key rotated." and "A key is stored (version 2)." and no copy of `sk-rotate-10`; the bodies are `{"value":"sk-rotate-9"}` and `{"value":"sk-rotate-10"}` once each
