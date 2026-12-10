# Test plan: aliases, region, calls and names

Node tests with `node:assert/strict`, no DOM. Rows were run on a scratch prototype of `models.ts` and the region functions (Node 24.22.2); the values are its output, except row A7 (`versionDraft`) and the text of `MBP`, which the review added and which are derived from A1 and from U64b's rule, not run. A recording fake `api` has `get`, `post` and `put`, appends `{ method, path, body?, opts }` per call and answers its list in order, the last repeating. `ApiRequestError` is built as `new ApiRequestError(status, code, "m", { details })`; `settle(p)` is `p.then((v) => ({ ok: v }), (e) => ({ err: e }))`.

## Fixtures

- `MA` `{ alias: "haiku-fast", currentVersion: 1, providerId: "claude", region: "us", model: "claude-haiku", snapshot: "claude-haiku-2026-12-01", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }, retireOn: null, versions: 5, updatedBy: "u_carol", updatedAt: "2026-12-01T10:00:00.000000Z" }`.
- `MR` `{ name: "haiku-fast", alias: "haiku-fast", kind: "model_alias", from: 1, to: 2, authorityChange: true, guardsConsequential: false, affectedFlows: [{ flowId: "rf-1-core", flags: ["widens_residency"], needsConfirmation: true, diffHash: "adh1_a" }, { flowId: "triage-reads", flags: [], needsConfirmation: false, diffHash: "adh1_b" }] }`; `FB` is `MR` with `name` `fast`, `alias` `production`, `kind` `profile`, `from` null, `to` 1, one flow `{ flowId: "triage-named", flags: ["widens_residency"], needsConfirmation: false, diffHash: "adh1_c", firstBinding: true }`.
- `RR` `{ providerId: "claude", from: "us", to: "eu", authorityChange: true, affectedFlows: [{ flowId: "rf-1-core", flags: ["widens_residency"], diffHash: "adh1_abc" }, { flowId: "triage-reads", flags: [], diffHash: "adh1_def" }] }`.
- `DP` draft `{ id: "claude", kind: "anthropic", origin: "https://api.anthropic.com", basePath: "", region: "us", local: false, noKeyNeeded: true }`; `DM` draft `{ alias: "haiku-fast", providerId: "claude", model: "claude-haiku", snapshot: "claude-haiku-2026-12-01", inputPrice: "1000000", outputPrice: "5000000", currency: "USD", retireOn: "" }`.
- Messages: `MREG` "Enter a region of 1 to 32 characters: lower-case letters, digits and hyphens, starting with a letter."; `MVAL` "Enter the key: 1 to 4096 printable ASCII characters, no spaces."; `MBP` "Enter a path such as /api, without a trailing slash or a . or .. segment."; `MMIC` "Enter a whole number of micro units, 0 or more."

(`DP` is only used for its draft `DM`.)

## Model rows (`A`, `models.test.ts`)

| Row | Step | Result |
|---|---|---|
| A1 | `parseModelAlias(MA)`; of `MA` with `retireOn` `2027-03-01` and `firstBinding: []`; `aliasRows([view of MA])` | the view equal to `MA` (no extra member); `retireOn` `2027-03-01`; one row `{ alias: "haiku-fast", head: "1 of 5", provider: "claude", region: "us", model: "claude-haiku", snapshot: "claude-haiku-2026-12-01", price: "1000000 in, 5000000 out USD", retires: "none" }` |
| A2 | `parseModelAlias` of 5; `MA` with alias `Bad`; `price.currency` `usd`; `price.inputMicrosPerMtok` -1; `price.outputMicrosPerMtok` 1.5; `retireOn` `2026-02-30`; `versions` 0; `region` `US`; `price` null; `currentVersion` `"1"` | null for each of the ten |
| A3 | `modelBody(DM)`; `modelBody({ ...DM, alias: null, retireOn: "2027-03-01" })`; `modelBody({ ...DM, inputPrice: " 0 " })`; `Object.keys(body)` for `{ ...DM, region: "eu" }` | body `{ alias: "haiku-fast", providerId: "claude", model: "claude-haiku", snapshot: "claude-haiku-2026-12-01", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" } }`; the same without `alias` and with `retireOn: "2027-03-01"`; `inputMicrosPerMtok` 0; keys `alias, providerId, model, snapshot, price` |
| A4 | `modelBody` of `DM` with: alias `""`, `Bad`; providerId `""`; model ` `; snapshot 129 `s`; inputPrice `1.5`, `-1`, `01`; outputPrice `""`; currency `usd`; retireOn `2026-02-30`, `2027-3-1` | field and message: `alias` "Use 1 to 64 characters: lower-case letters, digits, hyphens and underscores, starting with a letter." twice; `providerId` "Choose a provider."; `model` "Enter the model name, 1 to 128 characters."; `snapshot` "Enter the snapshot name, 1 to 128 characters."; `inputPrice` `MMIC` three times; `outputPrice` `MMIC`; `currency` "Enter three capital letters, such as USD."; `retireOn` "Enter a date as YYYY-MM-DD." twice |
| A5 | `moveBody` of 6, 0, 1.5, `NaN`, 2147483648 | `{ ok: true, body: { version: 6 } }`; `{ ok: false, message: "Choose a version number of 1 or more." }` four times |
| A6 | `parseMoveResult(MR)`, `moveText`, `moveLines`; the same for `FB`; `moveText` of `MR` with `to` 1; `moveLines` of `MR` with no flows; `parseMoveResult` of `MR` with `from` 0, `"1"`; `kind` `x`; a flow with `firstBinding` false; `needsConfirmation` `"yes"`; flags `["Bad Flag"]`; `to` 0; `affectedFlows` `"x"` | `MR` unchanged; "Moved haiku-fast from version 1 to 2."; `["rf-1-core: widens_residency, needs confirmation", "triage-reads: no flags"]`; `FB` unchanged with `from` null and `firstBinding` true; "Bound fast to version 1 (first binding)."; `["triage-named: widens_residency, first binding"]`; "haiku-fast is already at version 1."; `["No flow is affected."]`; null for each of the eight malformed |
| A7 | `versionDraft(parseModelAlias(MA))`; of `MA` with `retireOn` `2027-03-01` | `{ alias: null, providerId: "claude", model: "claude-haiku", snapshot: "claude-haiku-2026-12-01", inputPrice: "1000000", outputPrice: "5000000", currency: "USD", retireOn: "" }` both times (the retire date of an old version is not carried over) |

## Region rows (`G`, `region.test.ts`)

| Row | Step | Result |
|---|---|---|
| G1 | `regionBody` of ` eu `, `EU`, `""`, 33 `e` | `{ ok: true, body: { region: "eu" } }`; `{ ok: false, message: MREG }` three times |
| G2 | `changeProviderRegion(api, "claude", { region: "eu" }, "k4")` over `[{ providerId: "claude", from: "us", to: "eu", authorityChange: false, affectedFlows: [] }]` | resolves that view; one `put` `/llm-providers/claude/region`, body `{ region: "eu" }`, `opts` `{ headers: { "Idempotency-Key": "k4" } }` |
| G3 | `regionResultText` of `RR`; of `RR` with `from` `eu` and no flows | `{ summary: "Region of claude changed from us to eu.", lines: ["rf-1-core: widens_residency", "triage-reads: no flags"] }`; `{ summary: "Region of claude is already eu.", lines: ["No flow is affected."] }` |
| G4 | `changeProviderRegion` with id `Bad`; body `"str"`; key ` `; answer `{ junk: 1 }`; answer `RR` with `from` 1 | rejects `RangeError` with 0 calls three times; `INVALID_RESPONSE` 200 with 1 call twice |
| G5 | `parseRegionResult` of `RR` with `from` 1, with one flow lacking `flowId` | null twice |

## Call rows (`C`, `X`, `alias-calls.test.ts`)

| Row | Step | Result |
|---|---|---|
| C1 | `createModel(api, { alias: "haiku-fast" }, "k5")` over `[MA plus firstBinding: []]` | the view of `MA`; one `post` `/models`, body `{ alias: "haiku-fast" }`, `opts` `{ headers: { "Idempotency-Key": "k5" } }` |
| C2 | `addModelVersion(api, "haiku-fast", { providerId: "claude" }, "k6")` over `[{ alias: "haiku-fast", version: 6 }]` | 6; `post` `/models/haiku-fast/versions`, key `k6` |
| C3 | `moveModel(api, "haiku-fast", { version: 6 }, "k7")` over `[{ name: "haiku-fast", alias: "haiku-fast", kind: "model_alias", from: 1, to: 6, authorityChange: false, guardsConsequential: false, affectedFlows: [] }]` | that result; `put` `/models/haiku-fast/current`, body `{ version: 6 }`, key `k7` |
| C4 | `loadModels(api)` over `[{ items: [MA], next_cursor: null }]` | `[view of MA]`; one `get` `/models` with `opts` `{ query: { limit: 200 } }` |
| C5 | `loadModels(api)` over `[{ items: [MA], next_cursor: "c1" }, { items: [MA with alias sonnet-big], next_cursor: null }]` | aliases `haiku-fast`, `sonnet-big`; two `get` calls with `{ query: { limit: 200 } }` then `{ query: { limit: 200, cursor: "c1" } }` |
| X1, X2 | `moveModel(api, "Bad", { version: 1 }, "k")`; `addModelVersion(api, "Bad", { providerId: "c" }, "k")` | rejects `RangeError`, 0 calls each |
| X3, X4 | `createModel(api, "str", "k")`; `createModel(api, { alias: "x" }, " ")` | rejects `RangeError`, 0 calls each |
| X5 | over `[{ junk: 1 }]`: `createModel(api, { alias: "x" }, "k")`; `addModelVersion(api, "haiku-fast", { providerId: "c" }, "k")`; `moveModel(api, "haiku-fast", { version: 1 }, "k")`; `loadModels(api)` | rejects `INVALID_RESPONSE` 200, 1 call each |

## Alias error rows (`E`, `alias-calls.test.ts`; `llmErrorMessage`)

| Row | Error | Text |
|---|---|---|
| E1 | 409 `ALREADY_EXISTS` details `{ kind: "model_alias", name: "haiku-fast" }` | "A model alias with that name already exists. Choose another name." |
| E2 | 404 `NOT_FOUND` details `{ modelAlias: "x", reason: "version" }` | "That alias has no such version." |
| E3 | 404 `NOT_FOUND` details `{ modelAlias: "x" }` | "That model alias does not exist." |
| E4 | 422 `OPERATION_REFUSED` details `{ reason: "provider_disabled", providerId: "us_llm" }` | "That provider is disabled." |
| E5 | 409 `ALREADY_EXISTS` details `{ id: "claude" }`; 404 `NOT_FOUND` details `{ providerId: "x" }` | "A provider with that id already exists. Choose another id."; "That provider does not exist." (base texts unchanged) |

## Names rows (`N`)

- **N1** `LLM_TABLES.aliases` is `{ caption: "Model alias list", columns: [alias "Alias" (rowHeader), head "Head version", provider "Provider", region "Region", model "Model", snapshot "Snapshot", price "Price", retires "Retires on"], emptyTitle: "No model aliases" }` (columns as `{ key, header }`); `aliasFromSearch` of `?alias=haiku-fast&provider=x_y`, of `?alias=` plus 65 `a` and of `?alias=a&alias=b` gives `haiku-fast`, null, `a` (N3).
- **N2** `LLM_NAMES` includes (each `key = value` with the value in backticks, because `regionNote` holds a `;`; an extra key is allowed, no value a navigation label, none holds "Ursitoare"): regionForm = `Provider region`; changeRegion = `Change region`; newRegion = `New region`; regionApply = `Apply region change`; regionNote = `New runs use the new region; runs already started keep theirs.`; aliasesHeading = `Model aliases`; addAlias = `Add model alias`; aliasName = `Alias name`; provider = `Provider`; chooseProvider = `Choose a provider`; model = `Model`; snapshot = `Snapshot`; inputPrice = `Input price per million tokens (micro units)`; outputPrice = `Output price per million tokens (micro units)`; currency = `Currency`; retireOn = `Retires on`; regionFromProvider = `Region of this alias comes from its provider.`; aliasAdded = `Model alias added.`; aliasPanel = `Model alias {alias}`; addVersion = `Add version`; versionAdded = `Version {n} added.`; moveForm = `Move alias`; moveTo = `Move to version`; moveSubmit = `Move head`; affected = `Affected flows`; aliasMissing = `No model alias has that name.`
- **N4 sources** (`alias-sources.test.ts`): `AliasesSection.tsx` holds `<Section`, `<DataTable`, `<Form`, `<Field`; `ProviderPanel.tsx` holds `<ConfirmDialog` and `LLM_NAMES["regionApply"]`; `ModelsPage.tsx` holds `<AliasesSection`; no `.tsx` of `web/src/llm/` holds `disabled=`, `localStorage`, `sessionStorage`, `console.`, `dangerouslySetInnerHTML` or `style=`; `findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports` and `findRawColours` give `[]` on each `.tsx`.
