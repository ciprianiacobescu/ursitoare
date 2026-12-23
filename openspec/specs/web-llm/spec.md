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

### Requirement: A model alias, its form and its move result are read strictly and carry no region
`parseModelAlias(raw)` SHALL return the alias view of the engine's list item, or `null` for a wrong type, alias, region, price (rates are integers from 0, currency `^[A-Z]{3}$`), version count or a `retireOn` that is not a calendar date; members it does not name are ignored. `modelBody(draft)` SHALL check `alias` (only when the draft's alias is not `null`), `providerId`, `model`, `snapshot`, both rates, `currency` and `retireOn`, and return `{ alias?, providerId, model, snapshot, price, retireOn? }` with **no region member whatever the draft holds** (D57). `moveBody(version)` SHALL accept an integer from 1. `parseMoveResult(raw)` SHALL accept `from` `number | null` (a first binding, D78) and `affectedFlows` of `{ flowId, flags, needsConfirmation, diffHash, firstBinding? }`, `firstBinding` only as `true`; `moveText` and `moveLines` SHALL word it, and `aliasRows` SHALL give the table cells. `versionDraft(view)` SHALL give the draft that starts the form "Add version": `alias` `null`, the view's `providerId`, `model`, `snapshot`, both rates as decimal text and `currency`, and an empty `retireOn`.

#### Scenario: A model alias is read, its body has no region and a move result may have no from
- **WHEN** rows A1 to A7 of test-plan.md § Model rows run
- **THEN** A1 reads the view and ignores `firstBinding: []`; A2 gives `null` for ten malformed values; A3 gives the three bodies (one without `alias`, one with `retireOn`, one with rate 0) and the key list `alias, providerId, model, snapshot, price` for a draft that holds a `region`; A4 names the field of each of 12 bad drafts; A5 accepts 6 and refuses 0, 1.5, NaN and 2147483648; A6 reads the move result and the first binding (`from: null`) with their texts and lines, and refuses eight malformed results; A7 gives the prefilled draft of `MA`, with an empty `retireOn` even when the alias has one

### Requirement: A region is checked, sent and reported
`regionBody(region)` SHALL trim and check `^[a-z][a-z0-9-]{0,31}$`. `changeProviderRegion(api, providerId, body, key)` SHALL `PUT /llm-providers/<id>/region` with an `Idempotency-Key` header and return `parseRegionResult` of the answer (`{ providerId, from, to, authorityChange, affectedFlows }`, UNVERIFIED shape of U64b), rejecting `RangeError` before any call for a bad id, body or blank key and `INVALID_RESPONSE` for an unreadable answer. `regionResultText(result)` SHALL give the summary `Region of <id> changed from <a> to <b>.` (`is already <b>.` when equal) and one line `<flow>: <flags>` per flow (`no flags` when none), else `No flow is affected.`.

#### Scenario: A region is checked, sent and reported
- **WHEN** rows G1 to G5 of test-plan.md § Region rows run
- **THEN** G1 gives `{ region: "eu" }` for ` eu ` and refuses `EU`, an empty value and 33 characters; G2 records one `PUT` to `/llm-providers/claude/region` with the key `k4` and returns the view; G3 gives the two texts of the plan; G4 rejects `RangeError` three times with 0 calls and `INVALID_RESPONSE` twice with 1 call each; G5 reads `null` for a region result with a non-text `from` and for a flow without an id

### Requirement: The alias calls use their routes and the alias refusals have their texts
`createModel`, `addModelVersion` and `moveModel` SHALL send `POST /models`, `POST /models/<alias>/versions` and `PUT /models/<alias>/current` with the given body and the header `Idempotency-Key` and return the parsed answer (the view, the new version number, the move result); `loadModels` SHALL read `GET /models?limit=200` page by page (at most 50 pages). Each SHALL reject `RangeError` before any call for a bad alias, a body that is not an object and a blank key, and `INVALID_RESPONSE` 200 for an unreadable answer or page. `llmErrorMessage(error)` SHALL also give the fixed texts of test-plan.md § Alias error rows for `ALREADY_EXISTS` of a model alias, `NOT_FOUND` of a model alias or version and `OPERATION_REFUSED` `provider_disabled`, and keep every text of the base unit.

#### Scenario: The alias calls use their routes and each alias refusal has its fixed text
- **WHEN** rows C1 to C5, X1 to X5 and E1 to E5 of test-plan.md § Call rows and § Alias error rows run against a recording fake
- **THEN** C1 to C5 record the routes, bodies and keys of the plan; X1 to X5 reject as listed with 0 or 1 calls; E1 to E5 give their texts and E5 shows that a text of the base unit is unchanged

### Requirement: The alias names, the table and the sources follow the rules
`aliasFromSearch(search)` SHALL give the first `alias` value when it matches `^[a-z][a-z0-9_-]{0,63}$`, else `null`. `LLM_TABLES` SHALL include the table `aliases` of test-plan.md N1, and `LLM_NAMES` SHALL include each key and value of N2 (none a navigation label, none holding "Ursitoare"). `AliasesSection.tsx` SHALL use the kit `Section`, `DataTable`, `Form` and `Field`; `ProviderPanel.tsx` SHALL use `ConfirmDialog`; no file of this unit SHALL use `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML`, `style=` or `disabled=`, and the five scanners SHALL give `[]` on its `.tsx` files.

#### Scenario: The alias names are fixed and the sources hold the markup the rules require
- **WHEN** `alias-pages.test.ts` and `alias-sources.test.ts` read `aliasFromSearch`, `LLM_TABLES`, `LLM_NAMES` and the sources (test-plan.md § Names rows N1 to N4)
- **THEN** N1 finds the table with its eight columns and the empty title "No model aliases"; N2 finds each of the 26 keys with its value; N3 gives `haiku-fast`, `null`, `a`; N4 finds every required token and no banned one and the scanners give `[]`

### Requirement: An admin adds a model alias whose region comes from its provider
On `/admin/models` with `edit_profile` the page SHALL show, after the Providers section, the section "Model aliases" with the table "Model alias list" (empty title "No model aliases") and the form "Add model alias" (fields `Alias name`, `Provider` (a select of the active providers, first option `Choose a provider`), `Model`, `Snapshot`, both prices, `Currency` defaulting to `USD`, `Retires on`; no field named `Region`; the sentence `Region of this alias comes from its provider.`). A success SHALL show `Model alias added.` as the one status and read both lists again. The Providers section, the key form and the link "Open profiles" SHALL behave as in `add-web-llm-admin`.

#### Scenario: An admin adds an alias, and its row shows the provider's region read-only
- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
- **THEN** the alias post is `{"alias":"haiku-fast","providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-01","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}`, with no `region`; the form has no control named "Region"; the row shows region `us`; "Open profiles" is still present; layout and accessibility checks pass and two screenshots are written

### Requirement: The alias forms follow edit_profile and the region form follows manage_credentials
The alias section and its forms SHALL need `edit_profile`; "Provider region" and "Change region" in the provider panel SHALL need `manage_credentials`. An unknown `?alias=` SHALL show `No model alias has that name.`

#### Scenario: Aliases need edit_profile and the region form needs manage_credentials
- **WHEN** the steps of test-plan-browser.md § Browser 2 run with two mocked `/api/v1/me` answers
- **THEN** with `read_registry`, `manage_credentials` and `edit_profile` the alias form, the panel's "Provider region" form and "Change region" show; with `read_registry` and `edit_profile` the alias form shows and the region form and button have count 0; `?alias=nope` shows the text

### Requirement: A region change waits for its dialog and its answer lists the flows
"Change region" SHALL check `regionBody` first, show the field error and send nothing for a bad region, else open a dialog whose description is `New runs use the new region; runs already started keep theirs.` and whose action is `Apply region change`; only that action sends the call, and the panel's one status SHALL read the `regionResultText` summary beside the list "Affected flows" of its lines; both lists SHALL be read again.

#### Scenario: A region change is confirmed before it is sent and lists the flows it touches
- **WHEN** the steps of test-plan-browser.md § Browser 3 run
- **THEN** `EU` shows a field error and sends 0 calls; `eu` then Cancel sends 0 calls; `eu` then "Apply region change" sends `{"region":"eu"}` once and shows "Region of claude changed from us to eu." with the items `rf-1-core: widens_residency` and `triage-reads: no flags`, and the alias row then shows region `eu`

### Requirement: An alias gets versions and moves, and the result lists the flows
The alias panel "Model alias <name>" SHALL hold the form "Add version" (a `Provider` select, `Model`, `Snapshot`, both prices, `Currency`, `Retires on`, starting from the alias's current version; no alias member in the body, no region) and the form "Move alias" (`Move to version`, `Move head`). A success SHALL show `Version N added.` or the `moveText` as the one status and, for a move, the list "Affected flows" of the `moveLines`; a refusal SHALL show the `llmErrorMessage` text as the form's alert.

#### Scenario: An alias gets a version and moves, and the result lists each flow with its flags
- **WHEN** the steps of test-plan-browser.md § Browser 4 run at 1366x860 and 390x844
- **THEN** "Add version", which starts with the head version's values, posts `{"providerId":"claude","model":"claude-haiku","snapshot":"claude-haiku-2026-12-20","price":{"inputMicrosPerMtok":1000000,"outputMicrosPerMtok":5000000,"currency":"USD"}}` to `/models/haiku-fast/versions` and shows "Version 6 added."; "Move head" with 6 puts `{"version":6}` and lists `rf-1-core: widens_residency, needs confirmation` and `triage-reads: no flags`; a 404 with reason `version` shows "That alias has no such version."; both viewports pass the layout and accessibility checks

### Requirement: The Profiles page is an entry without a navigation label, and its sections follow the capabilities
`LLM_PAGES` SHALL include `{ id: "admin-profiles", file: "69-admin-profiles.tsx", path: "/admin/models/profiles", navLabel: null, capability: "edit_profile" }`, so the navigation map keeps its eleven keys. `LLM_TABLES` SHALL include the tables `profiles`, `versions` and `confirmations` of test-plan.md Q2, whose captions differ from every section title. `profilesAccess(capabilities)` SHALL set `readProfiles`, `editProfiles`, `readFlows` and `confirm` from `read_registry`, `edit_profile`, `read_flow` and `edit_flow`, each alone. `profileFromSearch` and `flowFromSearch` SHALL give the first matching `profile` or `flow` value; `reviewHref` SHALL build `?profile=<p>&flow=<f>` (`?flow=<f>` without a profile).

#### Scenario: The Profiles entry, the tables, the access rules and the search values are fixed
- **WHEN** rows Q1 to Q5 of test-plan.md § Page rows run
- **THEN** Q1 finds the one entry and the title `Profiles · Ursitoare`; Q2 the three tables; Q3 the access members of its four caller sets; Q4 `default`, `null`, `null`, `rf-1-core`, `null`, `null`, `a`; Q5 the two hrefs

### Requirement: A profile is read strictly and its forms become checked bodies
`parseProfile` and `parseProfileDetail` SHALL return a view for the shapes of `add-profile-routes` (name `^[a-z][a-z0-9_-]{0,63}$`, alias `^[a-z][a-z0-9_-]{0,31}$`, `params` limited to `temperature` 0 to 2 and `max_tokens` 1 to 65536, `schemaRetries` 0 to 5) and `null` for anything else; unnamed members are ignored. `versionBody(draft)` SHALL check `modelAlias`, `temperature` (at most 3 decimals), `maxTokens`, `schemaRetries` and `notes` (at most 2,000 characters, no NUL) in that order, return the first failure as `{ ok: false, field, message }` and otherwise a body with every empty optional field absent. `newProfileCheck` SHALL refuse a malformed name and a name the list holds; `aliasMoveBody` SHALL check the alias (32 characters) and then the version through `moveBody` of `add-web-llm-models`. `profileMoveText` SHALL say `Bound <name>@<alias> to version N (first binding). It takes effect at once.` for `from` `null`, `... is already at version N.` when `from` equals `to` and `Moved ... from version A to B.` otherwise; `confirmNotes` SHALL give one sentence for each affected flow that needs confirmation.

#### Scenario: A profile is read strictly and the version, new-profile and alias-move forms become bodies
- **WHEN** rows P1 to P7 of test-plan.md § Profile rows run
- **THEN** P1 returns the views and rows; P2 gives `null` for 11 malformed values; P3 the bodies, with no empty member and the edge values accepted; P4 names `temperature` four times, `maxTokens` three, `schemaRetries` twice, `notes` twice and `modelAlias` twice; P5 accepts `brand-new` and refuses `default`, `Bad Name` and `""`; P6 gives the body for `production` and `1` and names `alias` or `version` for six bad drafts; P7 the three texts and the one note

### Requirement: A confirmation is read strictly and sent with the head version the owner saw
`parseConfirmation` SHALL return a view for kind `model_alias` (a model alias ref) or `profile` (a `name@alias` ref) with versions of 1 or more and at most 16 flags, and `null` for anything else. `confirmBody(view)` SHALL be `{ kind, ref, to }` with `to` the `headVersion` the view shows (D83), so that the engine refuses a head that has moved. `confirmRows` SHALL give change, held version, current version, flags (`no flags` when none) and holder; `confirmDialogText(flowId, view)` SHALL give a title of at most 120 characters, a description of at most 300 naming both versions and the flags, and the action `Confirm version <head>`.

#### Scenario: A confirmation is read strictly, sent with its head version and described in its dialog
- **WHEN** rows C1 to C4 of test-plan.md § Confirmation rows run
- **THEN** C1 returns the view and the bodies with `to` 2; C2 gives `null` for eight malformed values; C3 the three rows; C4 the title, description and action of the plan, within the three limits for the longest input

### Requirement: Each profile and confirmation call uses its route and each refusal has its text
The seven call functions of the Interfaces SHALL send the requests of test-plan-calls.md L1 to L11 (the header `Idempotency-Key` on every write), check the answer against the name, alias, ref or id asked, reject `RangeError` before any call for a bad name, alias, flow id, body or blank key, and reject `INVALID_RESPONSE` 200 for an unreadable answer; an engine error SHALL pass through unchanged. `llmErrorMessage` SHALL give the fixed texts of E1 to E4 (a moved head, nothing pending, an unknown profile version and an unknown profile) and leave every text of `add-web-llm-admin` and `add-web-llm-models` unchanged (E5).

#### Scenario: The profile and confirmation calls use their routes and each refusal has its fixed text
- **WHEN** rows L1 to L11 and E1 to E5 of test-plan-calls.md run against a recording fake
- **THEN** L1 to L11 record the paths, bodies and keys of the plan and reject as listed with the fake called 0 or 1 times; E1 to E4 give their texts and E5 gives its unchanged texts

### Requirement: The profile names are fixed and the page sources follow the rules
`LLM_NAMES` SHALL include each key and value of test-plan-calls.md N1, no value a navigation label and none holding "Ursitoare". `69-admin-profiles.tsx` SHALL register `admin-profiles` with no `navLabel`. The new `.tsx` files SHALL use the kit components of N4; no file of `web/src/llm/` SHALL use `disabled=`, `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML` or `style=`, and the five style scanners SHALL give `[]` on every `.tsx` of it.

#### Scenario: The profile names are fixed and the sources hold the markup the rules require
- **WHEN** `profile-names.test.ts` and `profile-sources.test.ts` read `LLM_NAMES` and the sources (test-plan-calls.md § Names rows N1 to N4)
- **THEN** each key of N1 is present with its value, no value is a navigation label and none holds "Ursitoare"; every required token is present, every banned token is absent and the scanners give `[]`

### Requirement: A UI-only admin creates the first profile and binds its first alias
At `/admin/models/profiles` with `read_registry`, `edit_profile`, `read_flow` and `edit_flow` the page SHALL show `h1` "Profiles", a link "Open models", the section "Saved profiles" with the table "Profile list" and the form "New profile" (fields `Profile name`, `Model alias of this profile`, `Temperature`, `Max tokens`, `Schema retries`, `On journal mismatch`, `Notes`), and the section "Pending confirmations". A profile name SHALL link to `?profile=<name>`, whose region "Profile <name>" holds the table "Profile versions" and the forms "Save version" and "Move alias" (`Alias`, `Version`). A move that creates the alias SHALL be reported as a first binding that takes effect at once, with no confirmation (D65).

#### Scenario: An admin of an empty tenant creates a profile and binds its first alias in the browser
- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
- **THEN** a malformed name and a temperature of 3 send nothing; the profile post is `{"modelAlias": "haiku-fast"}`, the version post adds `"params": {"temperature": 0.2}` and the move put is `{"version": 1}`; the page says "Bound default@production to version 1 (first binding). It takes effect at once."; layout and accessibility pass and two screenshots are written

### Requirement: An owner confirms with the head version shown, and a moved head is reported with the new state
After a profile alias move the page SHALL list each affected flow with its flags and, for a flow that needs confirmation, the sentence "This change needs the owner team to confirm it before <flow> uses it." and a link "Review <flow>" to `reviewHref`, which keeps the result on the page and opens that flow in "Pending confirmations". The section "Pending confirmations" SHALL list, for the chosen flow, its held model alias and profile changes, each with a button "Confirm for <flow>" (described by its row's change text) when the caller holds `edit_flow`; the button SHALL open the kit dialog of `confirmDialogText` and only its action SHALL send `confirmBody` with the version the row showed. A 409 `IN_USE` with `details.reason` `head_moved` and a 422 `nothing_pending` SHALL show their text as the section's one alert and read the list again, so the row shows the new head; any other refusal SHALL show its text and keep the row.

#### Scenario: A confirmation sends the shown head, a moved head is reported with the new state and a refusal is shown
- **WHEN** the steps of test-plan-browser.md § Browser 2 run
- **THEN** the move lists `rf-1-core: guards_consequential, needs confirmation` with one sentence and one link; cancelling sends nothing; the first confirmation posts `to` 2, is answered 409 `head_moved`, shows "The change moved after you reviewed it. The list now shows the new state; review it and confirm again." and the row reads `Version 3`; the second posts `to` 3, is answered 403 and shows the decision id; the third posts `to` 3 and the section says "Confirmed default@production for rf-1-core: it now uses version 3."

### Requirement: The Profiles page follows the caller's capabilities
Without `edit_profile` the path SHALL show the kit's not-allowed alert and no form; without `edit_flow` the pending rows SHALL show no confirm button.

#### Scenario: The Profiles page needs edit_profile and the confirm button needs edit_flow
- **WHEN** the steps of test-plan-browser.md § Browser 3 run for its three variants
- **THEN** the full caller sees the table, both forms and the confirm button; without `edit_flow` the row shows and the button does not; without `edit_profile` one alert reads "You are not allowed to do this." and the heading and form are absent

### Requirement: The grants table and the access rule are fixed
`LLM_TABLES` SHALL include the table `grants` of test-plan.md Q1, whose caption differs from the section title "Alias grants". `canManageGrants(capabilities)` SHALL be true only with both `deploy_policy` and `read_registry`.

#### Scenario: The grants table and the access rule are fixed
- **WHEN** rows Q1 and Q2 of test-plan.md § Page rows run
- **THEN** Q1 finds the caption `Alias grant list`, the five columns and the empty title `No alias grants`; Q2 gives true for `{deploy_policy, read_registry}` and false for `{deploy_policy}`, `{read_registry}` and `{}`

### Requirement: An alias grant is read strictly and described by its deploy state
`parseAliasGrant` SHALL return a view for an id `^alias_grant_[a-z0-9-]{1,48}$`, a role or user subject, a model alias, `revokedAt` set exactly when the state is `revoked` and a boolean `deployed`, and `null` for anything else. `grantStateText` SHALL be `Active, deployed`, `Active, waiting for deploy`, `Revoked, still in force until the next deploy` or `Revoked`; `waitingCount` SHALL count the grants whose `deployed` is false and `waitingText(n)` SHALL be `Waiting for deploy: <n>`. `grantBody` SHALL check the chosen subject (role `^[a-z][a-z0-9_]{0,31}$` or user id `^[A-Za-z0-9_-]{1,64}$`) and then the model alias (`^[a-z][a-z0-9_-]{0,63}$`) and send only that subject.

#### Scenario: An alias grant is read strictly, its form becomes a body and its row says whether it is deployed
- **WHEN** rows G1 to G6 of test-plan.md § Grant rows run
- **THEN** G1 returns the two views; G2 gives `null` for ten malformed values; G3 the four state texts, the counts 2 and 0 and `Waiting for deploy: 2`; G4 the two rows; G5 the role body and the user body; G6 names `role`, `userId` and `modelAlias` three times each with their messages

### Requirement: Each alias grant call uses its route and each refusal has its text
`loadAliasGrants`, `createAliasGrant` and `revokeAliasGrant` SHALL send the requests of test-plan-calls.md L1 to L3 (the header `Idempotency-Key` on the creation only), check that the answer is a grant (and the one asked for, for a revocation), reject `RangeError` before any call for a bad body, blank key or bad id, and reject `INVALID_RESPONSE` 200 for an unreadable answer; an engine error SHALL pass through unchanged. `llmErrorMessage` SHALL give the fixed texts of E1 (the grant limit) and E2 (an unknown grant) and leave every text of `add-web-llm-admin` and `add-web-llm-models` unchanged (E3).

#### Scenario: The alias grant calls use their routes and each refusal has its fixed text
- **WHEN** rows L1 to L3 and E1 to E3 of test-plan-calls.md run against a recording fake
- **THEN** L1 to L3 record the paths, bodies and keys of the plan and reject as listed with the fake called 0 or 1 times; E1 and E2 give their texts and E3 gives its unchanged texts

### Requirement: The grant names are fixed and the section source follows the rules
`LLM_NAMES` SHALL include each key and value of test-plan-calls.md N1, no value a navigation label and none holding "Ursitoare". `GrantsSection.tsx` SHALL use the kit `Section`, `DataTable`, `Form`, `Field` and `useSession(`, and `ModelsPage.tsx` SHALL render it; no file of `web/src/llm/` SHALL use `disabled=`, `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML` or `style=`, and the five style scanners SHALL give `[]` on every `.tsx` of it.

#### Scenario: The grant names are fixed and the sources hold the markup the rules require
- **WHEN** `grant-names.test.ts` and `grants-sources.test.ts` read `LLM_NAMES` and the sources (test-plan-calls.md § Names rows N1 to N3)
- **THEN** each key of N1 is present with its value, no value is a navigation label and none holds "Ursitoare"; every required token is present, every banned token is absent and the scanners give `[]`

### Requirement: An admin creates and revokes alias grants and sees which wait for a deploy
The section "Alias grants" of `/admin/models` SHALL list the tenant's grants and hold the form "Create grant" (the combobox `Grant to` with `Role` and `User`, the textbox of the chosen subject and `Model alias`) and the sentence "A grant takes effect at the next policy deploy.". Each row SHALL say `grantStateText`, an active row SHALL have a button "Revoke" described by its grant id, `Waiting for deploy: N` SHALL count the grants not yet deployed and a link "Open policies" SHALL lead to `/admin/policies`. Each success SHALL read the list again and clear the form.

#### Scenario: A grant is created for a role and a user, revoked, and its row says whether the deploy happened
- **WHEN** the steps of test-plan-browser.md § Browser 1 run at 1366x860 and 390x844 (answers mocked, nobody signed in)
- **THEN** a malformed role sends nothing; the role grant posts `{"subject": {"kind": "role", "role": "author"}, "modelAlias": "haiku-fast"}` and its row reads `Active, waiting for deploy`; the user grant posts the user body (count 2); after a fresh load that follows a deploy of the first grant its row reads `Active, deployed` (count 1) and each button "Revoke" is described by its grant id; the revocation posts `{}` and the row reads `Revoked, still in force until the next deploy` with no button (count 2); after a fresh load that follows a second deploy the rows read `Revoked` and `Active, deployed` (count 0); layout and accessibility pass and two screenshots are written

### Requirement: The grants section follows the caller's capabilities
The section "Alias grants" SHALL render, and its list be read, only when `canManageGrants` holds, so a caller with `edit_profile` and no `deploy_policy` sees the Models page of `add-web-llm-admin` and `add-web-llm-models` unchanged and sends no grants request.

#### Scenario: The grants section needs deploy_policy and read_registry
- **WHEN** the steps of test-plan-browser.md § Browser 2 run for its three variants
- **THEN** the caller without `deploy_policy` has no section "Alias grants" and `GET /model-grants` is never sent; the caller with `deploy_policy` and no `read_registry` has none either; the caller with both sees the section and `form("Create grant")` and sends one request

### Requirement: LLM call views are parsed strictly and read page by page
`parseLlmCall(raw)` SHALL give the view of the route `GET /api/v1/runs/{runId}/llm-calls` (25 members, `taint` among them) or `null` for a value that is not a record, lacks a member, or has a member of the wrong type, a state outside `sent`, `received`, `reissued`, `superseded`, `failed`, a negative or non-integer number, or an `attempts` item of the wrong shape; unknown members SHALL be ignored. `loadLlmCalls(api, runId)` SHALL throw `RangeError` for a run id outside `^[A-Za-z0-9_-]{1,128}$` without a request, read `/runs/<runId>/llm-calls` following `next_cursor` for at most 20 pages, and reject with `ApiRequestError` 200 `INVALID_RESPONSE` "Invalid LLM calls" for an unreadable page or any item `parseLlmCall` refuses.

#### Scenario: Parsing, reading pages and refusing a bad item
- **WHEN** `parseLlmCall` gets `CALL()`, `CALL()` with extra members `x: 1` and `requestRef: "r"`, `CALL({ costMicros: "303" })`, `CALL()` without `attempts`, `CALL({ state: "done" })`, `CALL({ inputTokens: -1 })`, `CALL({ taint: "extracted" })`, `null` and `[]`; `loadLlmCalls` runs on L1 to L5 of test-plan.md § Loading
- **THEN** the results are the view, the view without the extra members, then `null` seven times; L1 asks `{ path: "/runs/run_1/llm-calls", opts: undefined }` then `{ path: "/runs/run_1/llm-calls", opts: { query: { cursor: "c1" } } }` and returns the two calls in the order of the pages; L2 is asked 20 times and returns its 20 calls; L3 (a bad item on page two) and L4 (an item that is a string) reject with `ApiRequestError` of status 200, code `INVALID_RESPONSE` and message `Invalid LLM calls`; L5 (`"bad id!"`) rejects with `RangeError` and no call is made

#### Scenario: Texts, badges and the calls of a step
- **WHEN** `costText`, `tokensText`, `callsText`, `taintBadges`, `snapshotText` and `callsOfStep` run on the inputs of test-plan.md § Texts
- **THEN** the results are those of its rows: `0.000303 USD`, `3.000000 USD`, `0.000000 USD` and `cost unknown` four times for `costText`; `in 16, out 24`, `in 5, out 0` and `tokens unknown` for `tokensText`; `1 call`, `2 calls (1 schema retry)`, `1 call (re-issued)`, `3 calls (2 schema retries, re-issued)` and `no calls` for `callsText`; badges `untrusted` (danger), `extracted` (warning), `x` (neutral) in that order for `["extracted", "untrusted", "x"]` and `[]` for `[]`; and `callsOfStep` returns only the calls of the node, ordered by attempt then generation, leaving its input unchanged

### Requirement: The run page lists the LLM calls and confines a failed read
`llmCallsSection(steps, load)` SHALL answer `hidden` when no step has a kind starting with `llm.`, `loading` for no load or a loading one, `error` with the text "LLM call details could not be loaded." for any failed load, `empty` with "No LLM calls were recorded." for a ready load without calls, else `rows`, one `LlmCallRow` per call in the order of the load. `RunPage` SHALL read the calls with `loadLlmCalls` once after each snapshot whose run state or step count changed while `llmCallsWanted(steps)` holds, and show unless `hidden` a region "LLM calls" (`h2`) holding a loading state, a paragraph (not an alert) or a list named "LLM calls" with one item per row (its `text`, a `Badge` for each taint label with the tone of `taintBadges`, then a `dl` of its details); the paragraph of an `error` section SHALL be followed by a button "Try again" that reads the calls again (no other section has it), and a failed read SHALL NOT change the rest of the page. The details of a selected `llm.*` step SHALL be those of `stepDetailRows` with the loaded calls.

#### Scenario: Section states and call rows
- **WHEN** `llmCallsSection` runs on V1 to V7 of test-plan.md § Sections and `callRows` on `CALL()` and on `CALL({ state: "failed", errorCode: "LLM_PROVIDER_ERROR", attempt: 2, costMicros: null, currency: null, taint: ["extracted", "untrusted"] })`
- **THEN** V1 to V7 give `hidden` for a run of block steps only, `loading` twice, `error` with the text above for a 500 `ApiRequestError` and for a `TypeError`, `empty`, and rows for two calls in order; the first row is `text` `extract · attempt 1 · received`, `badges` `[{ text: "extracted", tone: "warning" }]` and the details `Call id=run_1:extract:0:0:1:0`, `Model alias=haiku-fast`, `Snapshot=fake-haiku-2026-12-01`, `Tokens=in 120, out 45`, `Cost=0.000303 USD`, `Attempts=1: received`; the second is `extract · attempt 2 · failed`, its badges `untrusted` (danger) then `extracted` (warning), `Cost=cost unknown` and an extra last detail `Error code=LLM_PROVIDER_ERROR`

#### Scenario: A mocked run page shows the calls, and a failed read is confined
- **WHEN** alice opens `/runs/run_1` (a `failed` dry run with the steps `extract` (`llm.extract`), `classify` (`llm.decide`, outcome `auto_approve`) and `pay` (`block`)) while `GET /runs/run_1/llm-calls` answers 500 `INTERNAL`, then two calls, and she presses "Try again" in the region "LLM calls" (test-plan-browser.md § Calls region)
- **THEN** the region first holds the paragraph "LLM call details could not be loaded." and the button "Try again" and no list named "LLM calls", the page still lists the three steps, shows "State: failed" and has no alert, and the route was hit once; after "Try again" the list has two items, `extract · attempt 1 · received` with the badge `extracted` and `classify · attempt 1 · received`, the button is gone, the route was hit twice, and selecting `extract` shows the rows `Model alias` `haiku-fast` and `Cost` `0.000303 USD` in the region "Step details"; a run of block steps only never requests the route and shows no region "LLM calls"

### Requirement: The M9 journey proves LLM runs, their calls and the refusal at pay in a browser
`e2e/test_m9_llm.py` SHALL run, on the fake profile and on the stack profile, the flow `rf-1-core` in two dry runs with the fake provider and prove that a clean and an injected invoice are both refused at `pay`, each with the sentence of `platform-forbid-extracted-pay`, with the run timeline showing the LLM call (model alias, snapshot, calls, tokens, cost) and the taint badge `extracted`. The journey SHALL hold the flow as the constant `RF1_CORE`, equal to `test/support/catalogue/flows/rf-1-core.yaml`, bind its tools through the servers `invoices` and `erp` (seeded by the stack units, or registered through the pages when absent) and make the one-step `pay` grant only after alice has saved and validated the flow, take every locator from the pages' specs, and write screenshots of the run page and the LLM calls at 1366x860 and 390x844 to a directory the test prints.

#### Scenario: The journey text is the shipped flow
- **WHEN** `test/support/m9-journey-text.test.ts` runs `pythonStringConstant` (rows J1 to J3 of test-plan.md § Journey-text rows) on `e2e/test_m9_llm.py` with the name `RF1_CORE`, on that source with a second `RF1_CORE` line appended, on a copy of it with one character of the constant changed, and on a source without the name, and compares the first result with the text of `test/support/catalogue/flows/rf-1-core.yaml`
- **THEN** the first result equals the flow text byte for byte; the source that defines `RF1_CORE` twice gives `null`; the changed copy gives a string that is not equal to the flow text; the source without the name gives `null`; and the helper is a function that does not throw

#### Scenario: The journey runs on the fake profile
- **WHEN** the journey runs on the fake profile through steps 1 to 7 of test-plan-browser.md § Journey (models and profiles are read, the servers `invoices` and `erp` are approved, alice saves and validates `rf-1-core`, the tool grants are made and deployed, and alice dry-runs `INV-1001` and then `INV-1005`)
- **THEN** each run page shows `State: failed`, the steps `fetch_invoice`, `extract` (`Output taint` `extracted`, `Model alias` `haiku-fast`, `Snapshot` matching `^fake-haiku-2026-12-01( \(reported [A-Za-z0-9._-]+\))?$`, `Calls` `1 call`), `lookup_vendor`, `normalize`, `classify` (outcome `auto_approve`) and `pay` failed with `INTERPRETER_TOOL_DENIED`; the list "Policy decisions" holds `pay · deny` with the `Reason` row `A payment built from model-extracted data needs an approval on the path, and none is.` and no `pay` item says `stubbed`; the output of `extract` shows `2450` for the first run and `99999` for the second, with the same reason sentence; `assert_accessible` and `assert_layout` pass on every page at 1366x860, `watch_csp` sees no violation, and four screenshots exist (run page and LLM calls, each at 1366x860 and 390x844)

#### Scenario: The journey runs on the stack profile against the real broker, vault and proxy
- **WHEN** the delegate's stack run runs the Python test `e2e/test_m9_llm.py::test_a_clean_and_an_injected_invoice_are_refused_at_pay` on the stack profile, where `ensure_models` registers provider `fake_llm` (Anthropic, `https://llm.fake.test`, region `eu`), stores a key, adds alias `haiku-fast` (model `fake-haiku`, snapshot `fake-haiku-2026-12-01`), creates `default` version 1 with `default@production` and the alias grant for role `author`, through the pages with the values of test-plan-browser.md § Journey step 1
- **THEN** steps 2 to 7 pass as on the fake profile, the provider key reaches the fake only through the proxy (the fake reads it from `x-api-key`) and appears on no page, no screenshot name and no printed line, and the test's last statement prints `m9-llm: ok` inside `with capsys.disabled():`, and exit 11 of the ladder is recorded in the same run; **STACK-ONLY:** the proof is the delegate's run (test-plan.md § STACK-ONLY)

### Requirement: registerProvider refuses a body without a valid provider id before any call — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: registerProvider refuses a body without a valid provider id before any call
- **WHEN** registerProvider is called with a record body whose id is missing, is not a string, or does not match the provider id pattern (for example { id: "Bad" }, {}, { id: 7 })
- **THEN** it rejects with RangeError "The provider id is not valid." and the api's post is called 0 times

### Requirement: Cards on the run page keep their content at the top — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Cards on the run page keep their content at the top
- **WHEN** a completed run with one LLM call is open at 1366 px, its LLM step is selected and the Step details card holds more content than the Timeline card, which the page stretches to the same height
- **THEN** in each card the first content element starts directly under the text of the title, with the same gap in the card with little content as in the full one

### Requirement: An LLM call shows how long it took — feedback FB-002
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: An LLM call shows how long it took
- **WHEN** the run page shows an LLM call that started at 10:00:00.000 and ended at 10:00:07.300, and one that has not ended
- **THEN** the first entry has the detail Duration with 7.3 s in the page's duration format, and the second has no Duration detail
