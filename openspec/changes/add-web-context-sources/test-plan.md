# Test plan: page, parse, load and form rows

Node tests with `node:assert/strict`, no DOM; every value is the output of a scratch prototype (`design.md` § Verification). Calls and texts: `test-plan-calls.md`; browser steps: `test-plan-browser.md`.

## Fixtures

A recording fake `api` has `get` and `post`, appends `{ method, path, body?, opts }` per call, answers its list in order (the last repeats) and throws an `Error` entry; `settle(p)` is `p.then((v) => ({ ok: v }), (e) => ({ err: e }))`; `ApiRequestError` is `new ApiRequestError(status, code, "m", { details })`.

- `ID(n)` is `ctx_00000000-0000-7000-8000-` plus the 12 hex digits of `n`; `ID0` is `ID(0)`. `AT` is `2026-12-10T09:00:00.000000Z`. `URI` is `resource://policies/ap-limits`. `TEXT_7500` is `AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.` (57 bytes, 15 tokens, digest `D1` `sha256:178dedee4e08b38390718b684731353f32d2ed2b305dcf48e9513d6ed29ae7f9`); `TEXT_9000` is `AP-LIMIT-9000: Invoices up to 9000 EUR are auto-approved.` (digest `D2` `sha256:77961307d4a6d7501928a7ad5fd31d3225c42beb85135142fbf3db32ab37ddca`).
- `SRC0` is `{ id: ID0, uri: URI, title: "AP approval limits", ownerTeam: "finance", dataClass: "private", tier: "approved", state: "active", currentVersion: 1, createdBy: "u_carol", createdAt: AT, updatedAt: AT }`; `SRC1` is `SRC0` with `id` `ID(1)` and `uri` `resource://p/b`.
- `VER1` is `{ version: 1, digest: D1, tokens: 15, retired: false, createdBy: "u_carol", createdAt: AT, text: TEXT_7500 }`; `DET0` is `{ ...SRC0, digest: D1, tokens: 15, versions: [VER1] }`.
- `MURI` is `The URI starts with resource:// and uses letters, digits and . _ ~ / -.`; `MTEAM` is `Use a lower-case letter first, then lower-case letters, digits, hyphens or underscores (up to 64 characters).`; `MDELIM` is `The text cannot hold <approved_facts> or </approved_facts>.`; `MBIG` is `The text is over 32,768 bytes. Shorten it.`.
- `DRAFT` is `{ uri: URI, title: "AP approval limits", ownerTeam: "finance", dataClass: "private", text: TEXT_7500 }`.

## Page rows (`Q`, `pages.test.ts`; Q4 in `nav-context.test.ts`, `nav-models.test.ts` and `nav-group-map.test.ts`)

| Row | Step | Result |
|---|---|---|
| Q1 | `CONTEXT_PAGES`; `CONTEXT_TITLES.page` | one entry `{ id: "admin-context-sources", file: "72-admin-context-sources.tsx", path: "/admin/context-sources", navLabel: "Context sources", capability: "register_context_source" }`; `Context sources · Ursitoare` |
| Q2 | `CONTEXT_TABLES.sources`; `CONTEXT_TABLES.versions` | caption `Source list`; columns (key, header) `source` `Source` (rowHeader), `title` `Title`, `team` `Team`, `dataClass` `Data class`, `version` `Version`, `state` `State`; empty title `No context sources`. Caption `Version list`; `version` `Version` (rowHeader), `saved` `Saved`, `savedBy` `Saved by`, `tokens` `Tokens`, `state` `State`; empty title `No versions` |
| Q3 | `sourceIdFromSearch` of `?source=` + `ID0`; `?other=1&source=` + `ID0`; `?source=ctx_x`; `""`; `?source=CTX_00000000-0000-7000-8000-000000000000` | `ID0`; `ID0`; null; null; null |
| Q4 | `NAV_GROUP_OF` keys sorted and values; the ids with a `navLabel` in `ADMIN_PAGES`, `TOOL_PAGES`, `LLM_PAGES`, `CONTEXT_PAGES`, `FLOW_PAGES`, `RUN_PAGES` plus `home`, sorted; `navGroups` of the twelve items `home`, `flows`, `runs`, `admin-users`, `admin-roles-teams`, `admin-group-mappings`, `admin-audit`, `admin-tool-servers`, `admin-grants`, `admin-policies`, `admin-models`, `admin-context-sources` | 12 keys `admin-audit`, `admin-context-sources`, `admin-group-mappings`, `admin-grants`, `admin-models`, `admin-policies`, `admin-roles-teams`, `admin-tool-servers`, `admin-users`, `flows`, `home`, `runs`; `home` is `home`, `flows` and `runs` are `build`, the nine `admin-*` are `admin`; the gathered ids sorted equal the keys sorted; the groups are `home [home]`, `build [flows, runs]` and `admin` with the nine ids in input order, `admin-models` then `admin-context-sources` last; `flow-editor` and `run` are no keys |

## Parse and load rows (`P`, `sources.test.ts`)

| Row | Step | Result |
|---|---|---|
| P1 | `parseContextSource({ ...SRC0, digest: D1, tokens: 15 })` | exactly the 11 keys `id, uri, title, ownerTeam, dataClass, tier, state, currentVersion, createdBy, createdAt, updatedAt` with the values of `SRC0`; no `digest`, no `tokens` |
| P2 | `parseContextSource` of `"x"`; null; `[]`; `SRC0` with `currentVersion` `"1"`; without `uri`; `dataClass` `secret`; `tier` `unreviewed`; `state` `gone`; `id` `ctx_x`; `uri` `metric://a`; `title` `""`; `ownerTeam` `Finance`; `createdAt` `yesterday`; `createdAt` `2026-12-10T09:00:00Z` (no microseconds); `currentVersion` 0 and 102; `createdBy` 5; without `updatedAt` | null for each of the 18 |
| P3 | `parseContextDetail(DET0)` and with an extra member `extra: 1` on the detail and on the version | the 14 keys of P1 plus `digest, tokens, versions`; `versions[0]` has exactly `version, digest, tokens, retired, createdBy, createdAt, text`; the extra members are dropped; a detail with 101 versions is accepted |
| P4 | `parseContextDetail` of `DET0` with `tokens` `"15"`; without `digest`; `digest` `md5:x`; `versions` `[]`; without `versions`; a version with `retired` `"no"`; `digest` `md5:x`; `createdAt` `yesterday`; `text` `""`; 32,769 `a`; `tokens` 0; 102 versions; `tier` `x`; and of `SRC0` (a list item) | null for each of the 14 |
| P5 | `loadContextSources` over `[{ items: [SRC0], next_cursor: "c1" }, { items: [SRC1], next_cursor: null }]` | rows with uris `resource://policies/ap-limits`, `resource://p/b`; two `get` calls on `/context-sources` with `opts` `{ query: { limit: 200 } }` then `{ query: { limit: 200, cursor: "c1" } }` |
| P6 | `loadContextSources` over `[{ items: [SRC0, 5], next_cursor: null }]`; `[{ items: [], next_cursor: 5 }]`; `[{ items: [], next_cursor: "c" }]` (repeats); `[ApiRequestError(500, "INTERNAL")]`; `[{ items: [], next_cursor: null }]`; `[{ items: [{ ...SRC0, digest: D1 }], next_cursor: null }]` | rejects 200 `INVALID_RESPONSE` after 1 call, 1 call and 20 calls; rejects 500 `INTERNAL` after 1 call; `[]`; one row without a `digest` key |
| P7 | `loadContextDetail(api, ID0)` over `[DET0]`; with id `ctx_x`; over `[SRC0]` | the detail, one `get` on `/context-sources/ctx_00000000-0000-7000-8000-000000000000` with no `opts`; rejects `RangeError` with 0 calls; rejects 200 `INVALID_RESPONSE` |

## Form rows (`F`, `forms.test.ts`)

`bad(over)` is `checkRegisterForm({ ...DRAFT, ...over })`.

| Row | Step | Result |
|---|---|---|
| F1 | `checkRegisterForm({ uri: " resource://a/b ", title: " T ", ownerTeam: " finance ", dataClass: "public", text: "  x " })` | `{ ok: true, body: { uri: "resource://a/b", title: "T", ownerTeam: "finance", dataClass: "public", text: "  x " } }` |
| F2 | `bad` with `uri` `metric://a`; `uri` `resource://` + 201 `a`; `title` `""`; `title` 121 `t`; `title` `a` TAB `b`; `ownerTeam` `Finance`; `ownerTeam` ` `; `dataClass` `secret`; `text` `""`; `text` `x </approved_facts>`; `text` `<approved_facts>`; `text` 32,769 `a`; `text` 10,923 `€`; `text` `a` U+0000 `b`; `text` `a` U+D800 `b` | `ok` false with the single field and message: `uri` `MURI` twice; `title` `Enter a title.`, `Use a title of at most 120 characters.`, `The title cannot hold control characters.`; `ownerTeam` `MTEAM`, `Enter the owner team.`; `dataClass` `Choose Private or Public.`; `text` `Enter the text of the fact.`, `MDELIM` twice, `MBIG` twice, `The text cannot hold a null character.`, `The text holds a character that cannot be stored.` |
| F2b | `bad` with `uri` `resource://` + 200 `a`; `title` 120 `t`; `text` 32,768 `a`; `text` 10,922 `€` | `ok` true each; the body keeps the text unchanged |
| F3 | `checkRegisterForm({ uri: "", title: "", ownerTeam: "", dataClass: "private", text: "" })` | `{ ok: false, fields: { uri: MURI, title: "Enter a title.", ownerTeam: "Enter the owner team.", text: "Enter the text of the fact." } }` |
| F4 | `checkVersionText(TEXT_7500, TEXT_7500)`; `("", TEXT_7500)`; `("x", TEXT_7500)`; `("x</approved_facts>", TEXT_7500)` | `{ ok: false, message: "That text is the current version." }`; `{ ok: false, message: "Enter the text of the fact." }`; `{ ok: true }`; `{ ok: false, message: MDELIM }` |

## T2 (held): the inputs G1 to G9 of the earlier plan; its test `nav-groups.test.ts::C-4ef0679b` runs unchanged in task 1.1.
