# Test plan: calls, error texts, views and names

Same rig and fixtures as `test-plan.md` (recording fake `api`, `settle`, `ID0`, `SRC0`, `VER1`, `DET0`, `D1`, `TEXT_7500`). Values are prototype output (`design.md` § Verification).

## Call rows (`C` and `X`, `calls.test.ts`)

| Row | Step | Result |
|---|---|---|
| C1 | `registerContextSource(api, { uri: URI }, "k1")` over `[DET0]` | the parsed `DET0` (14 keys); one `post` `/context-sources`, body `{ uri: URI }`, `opts` `{ headers: { "Idempotency-Key": "k1" } }` |
| C2 | `addContextVersion(api, ID0, "t", "k2")` over `[DET0]` | the parsed detail; one `post` `/context-sources/ctx_00000000-0000-7000-8000-000000000000/versions`, body `{ text: "t" }`, key `k2` |
| C3 | `retireContextSource(api, ID0, "k3")` over `[DET0]` | the parsed detail; one `post` `/context-sources/ctx_00000000-0000-7000-8000-000000000000/retire`, body `{}`, key `k3` |
| X1 to X5 | `addContextVersion(api, "bad", "t", "k")`; `retireContextSource(api, "bad", "k")`; `registerContextSource(api, {}, " ")`; `addContextVersion(api, ID0, "t", "")`; `registerContextSource(api, "str", "k")` | each rejects `RangeError` (a rejected promise, never a throw) with 0 calls |
| X6 | over `[{ junk: 1 }]`: `addContextVersion(api, ID0, "t", "k")`; `retireContextSource(api, ID0, "k")`; `registerContextSource(api, {}, "k")` | each rejects `ApiRequestError` 200 `INVALID_RESPONSE` with 1 call |

## Error rows (`E`, `calls.test.ts`; `contextErrorMessage` after `registerContextMessages()` twice)

`E(status, code, details?)` is `new ApiRequestError(status, code, "sk-secret", { details })`.

| Row | Error | Text |
|---|---|---|
| E1 | 409 `ALREADY_EXISTS` details `{ uri: URI }` | `That URI is already registered, even if the source is retired. Choose another URI.` |
| E2 | 409 `CONTEXT_SOURCE_RETIRED` | `This source is retired. Its text can no longer change.` |
| E3 to E5 | 422 `OPERATION_REFUSED` reason `limit`; `versions`; `unchanged` | `The tenant already has 500 active sources. Retire one first.`; `This source already has 100 versions. Retire it and register a new source.`; `That text is the current version.` |
| E6, E7 | 422 `OPERATION_REFUSED` reason `__proto__`; no details | `The engine refused this operation.` twice |
| E8, E9 | 403 `FORBIDDEN` with `decisionId` `dec_1`; without | `You are not allowed to do this. If you think you should be, give the decision id to an administrator. Decision id: dec_1`; the same without the last sentence |
| E10, E11 | 404 `NOT_FOUND`; 413 `PAYLOAD_TOO_LARGE` | `That source does not exist.`; `The text is too large. Use at most 32,768 bytes.` |
| E12 | 400 `VALIDATION_FAILED` with a field `body/text` message `delimiter` | `Some of the information is not valid. Check it and try again.` |
| E13, E14 | 503 `AUTHZ_UNAVAILABLE`; 503 `ENGINE_KEY_REQUIRED` | `Authorization is unavailable right now. Try again in a moment.`; `Paging is unavailable because the engine key is not configured.` |
| E15, E16 | 500 `INTERNAL`; 401 `UNAUTHENTICATED` | `The engine hit an unexpected problem. Try again, and tell an administrator if it keeps happening.`; `You are not signed in, or your session has ended. Sign in and try again.` |
| E17, E18 | 403 `CSRF_INVALID`; 422 `IDEMPOTENCY_KEY_REUSED` | `This page is out of date. Reload it and try again.`; `Something went wrong. Try again, and tell an administrator if it keeps happening.` |
| E19, E20 | `ApiRequestError(0, "NETWORK_ERROR")`; `ApiRequestError(200, "INVALID_RESPONSE")` | `Cannot reach the engine. Check your connection and try again.`; `The engine sent an answer this page cannot read.` |
| E21 | `new Error("sk-secret")` | `Something went wrong. Try again, and tell an administrator if it keeps happening.` (no text of E1 to E21 holds `sk-secret`) |

## View rows (`V`, `views.test.ts`)

`D3` is `DET0` with `state` `retired`, `currentVersion` 3 and `digest` `D2`, holding `VER1`, `VER2` (`{ ...VER1, version: 2, digest: D2, text: TEXT_9000, createdAt: "2026-12-10T10:30:00.000000Z" }`) and `VER3` (`{ ...VER2, version: 3, retired: true, createdAt: "2026-12-11T08:05:59.123456Z" }`). `LONG` is `resource://` plus 200 `a`.

| Row | Step | Result |
|---|---|---|
| V1 | `sourceRows([SRC0, { ...SRC1, dataClass: "public", state: "retired", currentVersion: 3 }])` | `{ id: ID0, source: URI, title: "AP approval limits", team: "finance", dataClass: "Private", version: "1", state: "Active" }`; `{ id: ID(1), source: "resource://p/b", title: "AP approval limits", team: "finance", dataClass: "Public", version: "3", state: "Retired" }` (no `tokens` or `digest` key) |
| V2 | `versionRows(D3)`; `versionRows(DET0)` | `{ version: "3", saved: "2026-12-11 08:05 UTC", savedBy: "u_carol", tokens: "15", state: "Retired" }`, then version `2` `2026-12-10 10:30 UTC` `Earlier`, then version `1` `2026-12-10 09:00 UTC` `Earlier`; one row version `1` `Current` |
| V3 | `sourceFacts(DET0)` | the pairs `URI` `resource://policies/ap-limits`, `State` `Active`, `Version` `1`, `Tokens` `15`, `Digest` `D1`, `Data class` `Private`, `Team` `finance` |
| V4 | `currentText(D3)`; `currentText(DET0)` | `TEXT_9000`; `TEXT_7500` |
| V5 | `retireDialogText(URI)`; `retireDialogText(LONG)` with `confirmDialogModel` of each | `{ title: "Retire source?", description: "Retire resource://policies/ap-limits? Flows that name it fail validation and their runs fail.", action: "Confirm retire" }`; for `LONG` the description is `Retire resource://` + 68 `a` + `…? Flows that name it fail validation and their runs fail.` (144 characters); `confirmDialogModel` throws for neither |
| V6 | `panelHeading(URI)`; `panelHeading(LONG)` | `Source resource://policies/ap-limits`; `Source resource://` + 68 `a` + `…` |

## Names rows (`N`, `names.test.ts` and `context-sources.test.ts`)

- **N1 `CONTEXT_NAMES`** (29 keys; each `key = value` is present, an extra key is allowed): heading = Context sources; sourcesHeading = Sources; registerForm = Register a source; uri = Source URI; uriHint = For example resource://policies/ap-limits. A URI cannot be reused, even after the source is retired.; title = Title; ownerTeam = Owner team; dataClass = Data class; private = Private; public = Public; text = Text; registerSubmit = Register source; registered = Source registered. Open it to see its versions.; panelHeading = Source {uri}; currentText = Current text; versionForm = New version; versionSubmit = Add version; versionAdded = Version {n} added.; retire = Retire source; retireConfirm = Confirm retire; retireTitle = Retire source?; retireDescription = Retire {uri}? Flows that name it fail validation and their runs fail.; retiredDone = Source retired.; retiredNote = This source is retired. Its URI cannot be used again.; sourceMissing = No source has that id.; active = Active; retired = Retired; current = Current; earlier = Earlier.
- **N2** no value but `heading` is a navigation label (Home, Users, Roles and teams, Group mappings, Audit log, Tool servers, Grants, Policies, Flows, Runs, Models, Context sources); none holds `Ursitoare`.
- **N3 feature file** `web/src/features/72-admin-context-sources.tsx` holds the four values of Q1 as `id: "..."`, `path: "..."`, `navLabel: "..."` and `capability: "..."`, `registerContextMessages()` and `<ContextSourcesPage />`.
- **N4 sources**: `ContextSourcesPage.tsx` holds `PageHeader`, `sourceIdFromSearch(` and `document.title`; `SourcesSection.tsx` holds `<Section`, `<DataTable`, `<Form`, `<Field`, `useMyTeams(`, `ownerTeamSuggestions(`, `<datalist`, `checkRegisterForm(` and `crypto.randomUUID()`; `SourcePanel.tsx` holds `<Section`, `<DataTable`, `<Form`, `<Field`, `<ConfirmDialog`, `<pre`, `checkVersionText(`, `retireDialogText(` and `crypto.randomUUID()`; no `.tsx` of `web/src/context/` holds a bare `disabled=` (the attribute `aria-disabled=` is allowed), `dangerouslySetInnerHTML`, `innerHTML`, `style=`, `localStorage`, `sessionStorage` or `console.`, and no `.ts` of it holds `localStorage`, `sessionStorage` or `console.`; the five scanners of `web/src/ui/rules.ts` and `web/src/kit/contrast.ts` (`findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports`, `findRawColours`) give `[]` on each `.tsx`.
