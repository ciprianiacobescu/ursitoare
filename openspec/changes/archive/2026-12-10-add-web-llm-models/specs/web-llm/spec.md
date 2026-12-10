## Purpose

The Models page of the admin web app: LLM providers with their region, optional base path and write-only key. Model aliases and the region change are `add-web-llm-models`; a UI-only admin registers a provider and stores its key here.

## ADDED Requirements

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
