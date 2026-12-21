# web-context Specification

## Purpose
The Context sources page of the admin web app: a tenant admin registers a named approved fact, reads its versions and text, adds a new version and retires it. The list shows names only; the digest, the token estimate and the text appear only in the source panel.

## Requirements

### Requirement: The Context sources page is one navigation entry gated by register_context_source
`CONTEXT_PAGES` SHALL hold the one entry `{ id: "admin-context-sources", file: "72-admin-context-sources.tsx", path: "/admin/context-sources", navLabel: "Context sources", capability: "register_context_source" }`; `CONTEXT_TITLES.page` SHALL be `Context sources · Ursitoare`; the feature file `72-admin-context-sources.tsx` SHALL register that id, path, label and capability with `<ContextSourcesPage />`. `CONTEXT_TABLES` SHALL hold the tables of test-plan.md Q2. `sourceIdFromSearch(search)` SHALL give the first `source` value when it has the form `ctx_` plus a lower-case UUID, else `null`.

#### Scenario: The entry, the title, the tables and the search value are fixed
- **WHEN** rows Q1 to Q3 of test-plan.md § Page rows run
- **THEN** Q1 finds the one entry and the title; Q2 finds `sources` (caption `Source list`, six columns, no `Tokens` and no `Digest`, empty title `No context sources`) and `versions` (caption `Version list`, five columns); Q3 gives `ctx_00000000-0000-7000-8000-000000000000` for that id as the first or a later query member, and `null` for `ctx_x`, `""` and the upper-case form

### Requirement: A source is read strictly from its views and the list is paged
`parseContextSource(raw)` SHALL return a `ContextSourceRow` with exactly the 11 members of a list item for a record whose values fit the engine's rules (`createdAt` and `updatedAt` match `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$`, as the engine writes them), and `null` otherwise; other members, a `digest` and a `tokens` among them, are dropped. `parseContextDetail(raw)` SHALL add a `digest`, a `tokens` count and 1 to 101 versions of 7 members each, and return `null` when any is missing or wrong (a version's `createdAt` follows the same date rule). `loadContextSources(api)` SHALL read `GET /context-sources` with `{ query: { limit: 200 } }`, then with the `cursor`, to the last cursor, and fail with `ApiRequestError` 200 `INVALID_RESPONSE` for an unreadable page, a refused item or a 20th page that still has a cursor. `loadContextDetail(api, id)` SHALL read `GET /context-sources/<id>`, fail the same way for an answer that is not a detail and reject `RangeError` before any call for an id without the `ctx_` form.

#### Scenario: A list item carries names only, the detail adds the digest and the versions, and an unreadable answer is refused
- **WHEN** rows P1 to P7 of test-plan.md § Parse and load rows run
- **THEN** P1 returns the 11 members although the input holds `digest` and `tokens`; P2 and P4 give `null` for each of 18 malformed items and 14 malformed details; P3 returns the 14 members of a detail; P5 reads two pages with `{ limit: 200 }` and `{ limit: 200, cursor: "c1" }`; P6 rejects `INVALID_RESPONSE` after 1, 1 and 20 calls and passes a 500 through; P7 reads one detail, rejects `RangeError` with 0 calls for `ctx_x` and `INVALID_RESPONSE` for a list item

### Requirement: A form becomes the registration body and each bad input is named before any request
`checkRegisterForm(form)` SHALL trim `uri`, `title` and `ownerTeam`, keep `text` as typed, and return `{ ok: false, fields }` with one fixed message per bad member (`uri` not `^resource://[A-Za-z0-9._~/-]{1,200}$`; `title` empty, over 120 code points or holding a control character or lone surrogate; `ownerTeam` failing the owner-team rule of the Flows page; `dataClass` neither `public` nor `private`; `text` empty, over 32,768 UTF-8 bytes, or holding U+0000, a lone surrogate, `<approved_facts>` or `</approved_facts>`), else `{ ok: true, body }`. `checkVersionText(text, current)` SHALL apply the text rules and refuse a text equal to `current`.

#### Scenario: Each bad input has its field message and a valid form becomes the body
- **WHEN** rows F1 to F4 of test-plan.md § Form rows run
- **THEN** F1 returns the trimmed body with `text` `"  x "` kept; F2 gives the field and message of its row for each of 15 bad values and F2b accepts the boundary values (a 200-character uri tail, 120-character title, 32,768 bytes, 10,922 `€`); F3 names `uri`, `title`, `ownerTeam` and `text` for an empty draft; F4 gives `That text is the current version.` for the current text and `{ ok: true }` for `x`

### Requirement: Each call uses its route and each refusal has its fixed text
`registerContextSource`, `addContextVersion` and `retireContextSource` SHALL send `POST /context-sources`, `POST /context-sources/<id>/versions` with `{ text }` and `POST /context-sources/<id>/retire` with `{}`, each with the header `Idempotency-Key`, and return the parsed detail; they SHALL reject `RangeError` before any call for a bad id, a blank key or a body that is not an object, and `INVALID_RESPONSE` 200 for an answer that is not a detail. `contextErrorMessage(error)` SHALL give the fixed texts of test-plan-calls.md § Error rows for `ALREADY_EXISTS`, `CONTEXT_SOURCE_RETIRED`, `NOT_FOUND`, `PAYLOAD_TOO_LARGE`, `OPERATION_REFUSED` (reasons `limit`, `versions`, `unchanged`) and `FORBIDDEN` (with its decision id), the kit text for every other code, and never the server's message. `registerContextMessages()` SHALL be callable twice.

#### Scenario: The calls use their routes and each refusal has its fixed text
- **WHEN** rows C1 to C3, X1 to X6 and E1 to E21 of test-plan-calls.md run against a recording fake
- **THEN** C1 to C3 record the routes, bodies and keys; X1 to X6 reject as listed with 0 or 1 calls; E1 to E21 give their texts, E8 ending ` Decision id: dec_1` and none holding `sk-secret`; `registerContextMessages()` twice does not throw

### Requirement: Rows, facts and the retirement text are fixed and the page sources follow the rules
`sourceRows`, `versionRows`, `sourceFacts`, `currentText`, `panelHeading` and `retireDialogText` SHALL give the texts of test-plan-calls.md § View rows: a list row has no token count, version rows run newest first, the panel heading and the dialog description clip a uri to 80 characters and the dialog title is the fixed `Retire source?`. `CONTEXT_NAMES` SHALL hold every name of test-plan-calls.md N1. `ContextSourcesPage.tsx`, `SourcesSection.tsx` and `SourcePanel.tsx` SHALL use the kit `Section`, `DataTable`, `Form`, `Field` and `ConfirmDialog`, show a text only as a child of `pre`, and use no bare `disabled=`, `dangerouslySetInnerHTML`, `style=`, `localStorage`, `sessionStorage` or `console.`; the five source scanners of the kit SHALL give `[]` on each `.tsx`.

#### Scenario: The table rows, the facts, the dialog text, the names and the sources are fixed
- **WHEN** `views.test.ts`, `names.test.ts` and `context-sources.test.ts` run rows V1 to V6 and N1 to N4 of test-plan-calls.md
- **THEN** V1 gives the row `resource://policies/ap-limits`, `AP approval limits`, `finance`, `Private`, `1`, `Active`; V2 the versions `3`, `2`, `1`; V3 seven facts; V5 the title `Retire source?` and, for a 211-character uri, a 144-character description that `confirmDialogModel` accepts; V6 `Source resource://` plus 68 `a` and `…`; N1 to N4 find the 29 names and the required and banned tokens of the sources

### Requirement: The navigation and the page follow the caller's capability
With `register_context_source` the navigation SHALL list "Context sources" last in the list "Admin" and the path SHALL show `h1` "Context sources", the section "Sources" with the table "Source list" and the form "Register a source" (submit "Register source"); without it the link SHALL be absent and the path SHALL show the kit's not-allowed alert.

#### Scenario: The entry shows for register_context_source only and an empty tenant shows the form
- **WHEN** the steps of test-plan-browser.md § Browser 1 run with `/api/v1/me` mocked for carol (`register_context_source`, `read_context`) and for bob (`read_context`), and with carol's list read answered 500 and an unknown source answered 404
- **THEN** carol's Admin list has the links `["Context sources"]` with `aria-current="page"`, the table shows `No context sources` and the form has `Source URI`, `Title`, `Owner team` (value `finance`, her one team), `Data class` (`Private` first and selected) and `Text`; bob's navigation has no such link, the page shows one alert containing `You are not allowed to do this.` and no table, and the list is not requested; with the failed read the section shows the kit's error panel and the register form; an unknown `?source=` shows `No source has that id.`

### Requirement: A source is registered after the checks and the list shows names only
A submit of the register form SHALL send nothing while `checkRegisterForm` refuses, showing each message under its field and keeping the draft; when it accepts, one `POST /context-sources` with the body and a fresh `Idempotency-Key` SHALL be sent, ignored while one is in flight; a success SHALL show `Source registered. Open it to see its versions.`, read the list again and empty the form. A row SHALL link its uri to `?source=<id>` and hold no token count; the panel SHALL show `Tokens`.

#### Scenario: A bad form sends nothing and a good one registers a source
- **WHEN** the steps of test-plan-browser.md § Browser 2 run on the Context sources page (the register form and the list)
- **THEN** `metric://a` with an empty text, `x </approved_facts>` and 32,769 `a` each show their messages with 0 posts and the typed values kept; the valid draft posts once its five members with a non-empty `Idempotency-Key`, the status shows, the row reads `resource://policies/ap-limits`, `AP approval limits`, `finance`, `Private`, `1`, `Active` under a table with no `Tokens` header, the list was read twice, and the panel shows `Tokens` `15` and the digest `sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9`

### Requirement: The panel shows the text as text and a new text is a new version
The panel `?source=<id>` SHALL show the facts of `sourceFacts`, the current text in a `pre` under "Current text" as a text node only, the table "Version list" and, for an active source, the form "New version" with `Text` prefilled with the current text. A text equal to the current one SHALL show `That text is the current version.` and send nothing; a different text SHALL send one `POST /context-sources/<id>/versions` with `{ text }`, show `Version <n> added.` and read the detail and the list again.

#### Scenario: A script text is shown literally and a new version adds a row
- **WHEN** the steps of test-plan-browser.md § Browser 3 run on a source whose current text is `<script>alert(1)</script>`
- **THEN** the `pre` text is exactly `<script>alert(1)</script>`, no `script` element holds it, no dialog opens and the `watch_csp` list is `[]`; the unchanged text shows the message with 0 posts; `AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.` posts `{"text": ...}` once, the status reads `Version 2 added.`, `Version list` has the rows `2` `Current` and `1` `Earlier`, and the facts show `Version` `2` and the digest `sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca`

### Requirement: Retiring a source needs a confirmation
"Retire source" SHALL open the kit `ConfirmDialog` titled `Retire source?` with the description `Retire <uri>? Flows that name it fail validation and their runs fail.`, the buttons `Confirm retire` and `Cancel` and no request; `Cancel` SHALL close it; `Confirm retire` SHALL send one `POST /context-sources/<id>/retire` with `{}` and a fresh key. A retired source SHALL show `This source is retired. Its URI cannot be used again.`, the state `Retired`, no form and no "Retire source" button.

#### Scenario: Retire waits for its confirmation and then shows the retired source
- **WHEN** the steps of test-plan-browser.md § Browser 4 run
- **THEN** "Retire source" shows the dialog with 0 posts and the focus on `Cancel`, `Cancel` closes it with 0 posts, `Confirm retire` posts `{}` once, the status reads `Source retired.`, the panel shows `Retired`, the sentence of the retired source, no form and no "Retire source" button, `Version list` has three rows with `Retired` on version 3, and the list row reads `Retired`

### Requirement: Each refusal shows its fixed text and keeps the draft
A refused or unreadable answer SHALL show the text of `contextErrorMessage` as the one alert of its form (register, new version) or of the panel (retire), keep the typed draft, never show the server's message and read nothing again; starting an action SHALL clear the earlier status and alerts of its scope.

#### Scenario: Each engine refusal shows its fixed text and nothing from the server
- **WHEN** the steps of test-plan-browser.md § Browser 5 answer the register post with 409 `ALREADY_EXISTS`, 403 with `decisionId` `dec_1` and a 201 body `{"junk": 1}`, the version post with 409 `CONTEXT_SOURCE_RETIRED` and the retire post with 404 `NOT_FOUND`
- **THEN** the alerts read the texts E1, E8 and E20 of test-plan-calls.md for the register form, E2 for the new-version form and E10 for the retire alert; the register draft is kept after each answer, `sk-secret` is on no page, and the list and the detail were read once in all

### Requirement: The page lays out and passes the accessibility checks at both sizes
At 1366x860 and at 390x844 the list page, the panel and the open retire dialog SHALL pass `assert_layout(page, 72)` and `assert_accessible(page)` with no CSP violation, for a 208-character uri of 18 segments, a 120-character title and a 600-character unbroken text, and the label of each control of the register form and of the new-version form SHALL match exactly one control within its form.

#### Scenario: Long values lay out at 1366x860 and 390x844
- **WHEN** the steps of test-plan-browser.md § Browser 6 run
- **THEN** at both sizes the three states pass both checks, the heading of the panel reads `Source ` plus the first 79 characters of the uri and `…`, the `pre` holds the 600 characters, `scrollWidth` does not exceed `innerWidth`, each label counts 1 inside its form, and the `watch_csp` list is `[]`
