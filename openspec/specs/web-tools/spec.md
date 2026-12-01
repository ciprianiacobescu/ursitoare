# web-tools Specification

## Purpose
A tenant admin reads tool servers and surfaces, approves a surface, manages grants, and validates and deploys the tenant's policy in the browser.

## Requirements

### Requirement: A tool server is parsed strictly, read as a row and explained by its state
`parseToolServer` SHALL return a `ToolServerView` for an object whose members match design.md § Parsing and `null` for anything else. The view's tools SHALL be those of the answer's `pendingSurface` when it holds one, else of its `approvedSurface`, else of the record's own `tools` (a list item and an approve answer hold no surface), with the defaults of design.md § Parsing. It SHALL ignore every other member and not change its input. `serverRowText` SHALL give `${id} · ${origin} · ${state}`, `toolRows` one `{ name, effect, block, result, call }` per tool (`block` the ref or "—", `result` "untrusted" or "trusted", `call` `<method> <path>` or "—"), and `stateNote` a text naming the short digests for `pending` and `drifted` and `null` for `approved`.

#### Scenario: Tool servers are parsed, ignored members stay out and the texts are fixed
- **WHEN** `parseToolServer` gets `RAW`, `APPROVED`, `DRIFT_RAW`, `LISTITEM` and the 23 malformed values of test-plan.md § Tool servers; `serverRowText`, `toolRows` and `stateNote` run on their views
- **THEN** `RAW` gives `VIEW` and stays unchanged; `DRIFT_RAW` gives `DRIFT_VIEW`, the pending surface's tools only (a changed effect, a new tool, no removed tool); `LISTITEM` gives `FLAT`; each malformed value gives `null`; texts and rows are the plan's

### Requirement: Approval compares the approver with the pending surface's submitter under the tenant's review profile
`approvalView(s, me)` SHALL return `{ canApprove: false, selfApproval: false, message: "Nothing to approve." }` when `s.pendingDigest` is null; else, when `s.pendingSubmittedBy` equals `me.userId`, `{ false, false, "Another admin must approve this surface." }` for `team` and `{ true, true, <a note that approving is recorded as a self-approval> }` for `solo`; else `{ true, false, null }`. It SHALL never read `registeredBy`; an unnamed submitter blocks nobody, the engine decides (design decision 2).

#### Scenario: Nothing pending, team, solo, drifted and an unknown submitter
- **WHEN** `approvalView` runs on the rows of test-plan.md § approvalView rows with `me` `u_carol`
- **THEN** each row gives the table's triple: `NONE` nothing to approve; `MINE` blocked in a team and a self-approval in a solo tenant; `OTHER`, `DRIFT` and `UNKNOWN` (no submitter) `true`, `false`, `null`

### Requirement: An approval is requested explicitly and its refusals are explained
`approveRequest(s, me, { ticked, ownSurface })` SHALL refuse with the `approvalView` message when `canApprove` is false, with the Tick message of design.md § Messages when the box is shown (`selfApproval` of the view, or `ownSurface`) and `ticked` is false, and otherwise return `{ ok: true, body: { digest: s.pendingDigest, selfApproval } }`, `selfApproval` being true exactly when the box is shown. `approveDialog` SHALL give the title `Approve surface <12 characters after sha256:>?`, a description and the action "Approve surface" (`null` with nothing pending). `approveFailure` SHALL give the `toolsErrorMessage`, `ownSurface` true exactly for `self_approval_required` and `reload` true exactly for `digest_mismatch` and `nothing_pending`. `toolsErrorMessage` SHALL give the text of design.md § Messages for the reason of a 422 `OPERATION_REFUSED`, else the kit's text for the code, and append " Decision id: <id>" to a 403 that carries one.

#### Scenario: Requests, dialog and failure texts
- **WHEN** `approveRequest`, `approveDialog`, `approveFailure` and `toolsErrorMessage` run on the rows of test-plan.md § Approval requests
- **THEN** `MINE` solo unticked gives the Tick message and ticked `selfApproval: true`; `UNKNOWN` solo gives `selfApproval: false`, and with `ownSurface` true the Tick message unticked; the dialog is `Approve surface 0123456789ab?` (`null` for `NONE`); the failure rows carry `ownSurface` and `reload` as the requirement says; each of the 13 reasons gives its text

### Requirement: A grant is parsed, read as a row and offers the actions its status allows
`parseGrant` SHALL read a list item `{ grant, status }` (the flat record with `status` beside it is malformed) into `{ id, subject, tool, scope, status }` (subject `role <name>` or `user <id>`; scope `any step` or `<flow> / <node>`) and return `null` for anything U49's API cannot return: a `status`, id, tool, role, user id, flow id or node id outside design.md § Parsing, a subject or scope of another `kind` or missing a member. It SHALL ignore the record's other members. `grantRowText` SHALL give `${subject} · ${tool} · ${scope} · ${status}`; `grantActions` SHALL allow revoke unless the status is `revoked` and confirm only for `needs_reconfirm`.

#### Scenario: Each subject and scope, the list item and the malformed items
- **WHEN** `parseGrant`, `grantRowText` and `grantActions` run on the rows of test-plan.md § Grants and its 17 malformed values
- **THEN** the item `{ grant: REC(), status }` gives the table's view, the flat `{ ...REC(), status }` gives `null`, the other rows give their views, row texts and actions; `GRANT_DONE` is `{ created: "Grant created.", revoked: "Grant revoked.", confirmed: "Grant confirmed for the newest version." }`; each malformed value gives `null`

### Requirement: A grant draft becomes the API body or names the field to fix
`grantBody` SHALL trim the subject, flow and step, check in order the subject, the tool (U49's stored-tool pattern) and, for the scope `node`, the flow and the step against the patterns of design.md § Parsing (those of `parseGrant`), and return the first failure as `{ ok: false, field, message }` with `field` `subject`, `tool`, `flowId` or `nodeId` (the form's field names). Otherwise it SHALL return `{ ok: true, body }` with `body` `{ subject: { kind: "role", role } | { kind: "user", userId }, tool, scope: { kind: "any_step" } | { kind: "node", flowId, nodeId }, args: [] }`; for `any_step` the flow and step are ignored.

#### Scenario: Role, user and node drafts and the refused fields
- **WHEN** `grantBody` runs on the rows of test-plan.md § grantBody
- **THEN** the bodies are the table's; a bad flow under an any-step scope is ignored; `acme.lookup_vendor@999999999` gives its body, `@1000000000` and `@01` the field `tool`; each refusal names its field and has the text of its row

### Requirement: Loading, failure, empty, busy and approve states are decided by pure models, not by the pages
`regionState(load, isEmpty?)` SHALL give `{ view, actionsDisabled }`: `loading` and `error` with `actionsDisabled` true; `ready`, or `empty` when `isEmpty(value)` (a policy not yet deployed is empty and can still be deployed), with it false; another phase is a `RangeError`. `actionState(a)` SHALL give `disabled` true only while `busy`, and for `done` or `failed` a `status` `{ role: "status" | "alert", text }`; an empty text or another phase is a `RangeError`. `approveControl(s, me, busy)` SHALL be disabled, without message or self-approval, while `s` or `me` is null; else it is `approvalView(s, me)` with `disabled` true when `busy` or not `canApprove`.

#### Scenario: Region, action and approve-control states
- **WHEN** `regionState`, `actionState` and `approveControl` run on the rows of test-plan.md § Page states
- **THEN** each row gives the table's result; the approve control is disabled for no server, no session, a team submitter, nothing pending and a request in flight; an unknown phase and an empty text are `RangeError`

### Requirement: The calls use the right routes and headers and refuse unreadable answers
The nine calls (`loadToolServer` to `deployPolicy`) SHALL call the client with the paths, bodies and options their frozen tests assert (paths without `/api/v1`); only `postGrant` and `deployPolicy` send an `Idempotency-Key` header, and the confirm sends `{}`, which means the newest version. An id outside its pattern, a blank key and an invalid draft SHALL reject with `RangeError` before a call (the functions are `async`: none throws synchronously); an answer a parser refuses SHALL reject with `ApiRequestError` status 200, code `INVALID_RESPONSE` (`approveToolSurface` reads the `server` of U47's answer, a record without surfaces; the three grant calls a record with a valid `id`). `loadToolRefs` SHALL resolve `{ refs, complete }`: the `ref` of each bound item of `GET /blocks` in the order read, following `next_cursor` for at most 100 pages of 100, with `complete` false exactly when the 100th page still has a non-null `next_cursor`; it SHALL never reject for that reason. `toolListNote(list)` SHALL give "Only the first 10,000 tools are listed." for an incomplete list and `null` for a complete one, and the grant form SHALL show it when it is not `null`.

#### Scenario: Calls of the three pages
- **WHEN** the nine calls run against a recording fake as the frozen `calls.test.ts` runs them, and `loadToolRefs` runs on rows T1 and T2 of test-plan.md § Tool list
- **THEN** the records, results and rejections are those the frozen tests assert; T1 resolves `{ refs: ["acme.lookup_vendor@1", "acme.create_payment@1"], complete: true }` over two requests, and for a cursor that is never null T2 makes 100 requests and resolves `acme.t1@1` to `acme.t100@1` with `complete: false`

#### Scenario: The tool list is read for up to 100 pages and says when it is cut off
- **WHEN** `loadToolRefs` and `toolListNote` run on rows T3 and T4 of test-plan.md § Tool list
- **THEN** T3 (the 100th page ends the list) is `complete: true` after 100 requests; T4 gives `{ refs: [], complete: true }`, the note and `null` of `toolListNote`, `INVALID_RESPONSE` for an unreadable item and the rethrown 500

### Requirement: The policy view, validation and deployment read as fixed texts
`parsePolicyView` SHALL read `{ current, pendingGrants }` into `{ version, source, pendingGrants }` and return `null` for a `pendingGrants` that is not a non-negative safe integer, or a `current` that is neither null nor `{ version, source }` with a 64-hex version and at most 65,536 code points. `validationText`, `deployText`, `currentText` and `pendingText` SHALL give the texts of test-plan.md § Policies (`validationText` writes "Not valid: " and the problems joined by `; `, each `<stage>`, ` <ids joined by ", ">` when there are ids and `: <message>` when the message is not empty; a problem without a string `message` is malformed); `checkPolicySource` SHALL refuse more than 65,536 code points; `policyErrorText` SHALL show a `policy_invalid` refusal through `validationText` (its problems read strictly) and any other error through `toolsErrorMessage`.

#### Scenario: Policy views and texts
- **WHEN** `parsePolicyView`, `validationText`, `deployText`, `currentText`, `pendingText`, `checkPolicySource` and `policyErrorText` run on the values of test-plan.md § Policies
- **THEN** `REC` gives `{ version: V, source: SRC, pendingGrants: 2 }`, each of the 11 malformed values `null`; texts are the plan's ("All grant changes are deployed." for 0); 65,536 `é` and 65,536 U+1F600 pass the source check, 65,537 `a` fail with "The policy must be at most 65,536 characters."

### Requirement: The pages carry fixed names, tables and links and use kit components and tokens only
`TOOL_PAGES`, `TOOL_TITLES`, `TOOL_TABLES` and `TOOL_NAMES` SHALL hold the values of test-plan.md § Pages and design.md § Roles and names. `serverLink(id)` SHALL be `/admin/tool-servers?server=${id}` (`RangeError` outside the id pattern), `serverIdFromSearch` the first `server` parameter that matches it, else `null`. The `.tsx` and `.css` files of `web/src/tools/` SHALL hold no raw colour, inline style or `dangerouslySetInnerHTML`, and the pages SHALL use `DataTable`, `Form` and `ConfirmDialog`. Each page file SHALL also contain the tokens of test-plan.md § Page sources.

#### Scenario: Names, tables, links and sources
- **WHEN** `tools/pages.test.ts` builds `dataTableModel` for the three tables, calls `serverLink` and `serverIdFromSearch` on test-plan.md § Pages, and reads `tools.css` and the page files
- **THEN** the cell tags are `th, td`, `th, td, td, td, td` and `th, td`; links and searches are the plan's; `findRawColours` and `findInlineStyleUse` give `[]` on the css and each page (a colour word is a hit), no page has `dangerouslySetInnerHTML`, every `var(--…)` of the css is a token of `kit/tokens.css`, the pages contain `DataTable`, `Form`, `ConfirmDialog`, their `TOOL_NAMES` keys and the tokens of § Page sources; `TOOL_NAMES` is design § Roles and names

### Requirement: Three feature files register the pages and gate the navigation by capability
`web/src/features/64-admin-tool-servers.tsx`, `65-admin-grants.tsx` and `66-admin-policies.tsx` SHALL each export `feature` with the string literals of the matching `TOOL_PAGES` row and call `registerToolMessages()`.

#### Scenario: Features and navigation
- **WHEN** `featureLiterals` reads the three feature files, `TOOL_PAGES` is registered in a fresh registry, and `visibleNav` runs for carol, alice, a `deploy_policy`-only state and `null`
- **THEN** the literals are `admin-tool-servers` / `/admin/tool-servers` / "Tool servers" / `register_tool_server`, `admin-grants` / `/admin/grants` / "Grants" / `deploy_policy` and `admin-policies` / `/admin/policies` / "Policies" / `deploy_policy`; each file contains `registerToolMessages();`; the labels are all three for carol, none for alice, "Grants" and "Policies" for the `deploy_policy`-only state, none for `null`

### Requirement: The pages show the loading, failure and outcome states of the API's answers
Each page SHALL render what `regionState` and `actionState` return, call the helper its control names and set its tab title to `TOOL_TITLES`. A control with `aria-disabled="true"` SHALL do nothing when clicked, with no request and no dialog: "Approve surface", "Validate" and "Deploy" while the server detail or policy view loads or has failed, "Create grant" while the tool list loads or has failed, "Revoke" and "Confirm for the newest version" while an action is busy. The link named a server id SHALL load that server in the page. An unticked needed box SHALL make "Approve surface" show the `approveRequest` message as an alert and open no dialog; the box SHALL be unticked each time a detail loads; a refusal SHALL be an alert, and the detail SHALL be read again when `approveFailure` says `reload` and after an approval. A refused create SHALL show its `toolsErrorMessage` on the field of design.md § Messages or as the form error and keep the draft and its `Idempotency-Key`; a created grant SHALL reset the form; a failed revoke or confirm SHALL be an alert; a created, confirmed or revoked grant SHALL show its `GRANT_DONE` text and reload the table "Grants" from page one; the select "Tool" SHALL offer the bound refs only; an accepted "Deploy" SHALL reload the policy view. Steps: test-plan-browser.md.

#### Scenario: The server detail loads, fails, is refused and is approved
- **WHEN** the steps of test-plan-browser.md § Servers 1 run: carol opens `/admin/tool-servers?server=acme` and clicks the `aria-disabled` "Approve surface"; the detail is held, 500, pending, pending with another digest, then approved; the approve route answers 422 `digest_mismatch`, then 200
- **THEN** "Loading", an alert, then the pending server with its tools; the click opens and posts nothing; the dialog posts `{ digest: DP, selfApproval: false }` and the refusal shows the `digest_mismatch` text and "Pending surface fedcba987654." (4 detail requests); the second approval reads the detail a fifth time and shows "Surface approved." and the approved tools with refs

#### Scenario: A server opened from its link is approved by its submitter
- **WHEN** the steps of § Servers 2 run in a solo tenant: carol follows the link `acme` (she is the submitter), clicks "Approve surface" unticked, ticks the box, reloads, ticks and approves; then opens a detail without a submitter, approves, is refused 422 `self_approval_required`, ticks the box that appears and approves
- **THEN** the link reads the detail once, with no page load; the unticked click shows the Tick alert and posts nothing; the box is unticked after the reload; the approvals post `selfApproval` `true`, `false`, `true`; the refusal shows its text and the box, with no detail request

#### Scenario: A grant is created, confirmed and revoked, and the table reloads
- **WHEN** the steps of § Grants 1 run: the list is 403, then ready and the tool list 500, then ready; the `aria-disabled` "Create grant" is clicked; a create (422 `user_unknown`, then 201), a confirm (422 `revoked`, then 200) and a revoke (500, then 200) are each clicked twice
- **THEN** the 403 is an alert with the decision id; a failed tool list leaves the select on "Choose a tool" and the click posts nothing, a ready one offers the bound refs only; the refused create shows "That user does not exist." beside "Role or user" and its retry has the same `Idempotency-Key`; a refused confirm or revoke is an alert with no table request; each success shows its `GRANT_DONE` text and is followed by a table request (the create also resets the form); the requests are the plan's, with no dialog

#### Scenario: The policy loads, validates and deploys
- **WHEN** the steps of § Policies run: `GET /policies` is held, 500, then `{ current: null, pendingGrants: 1 }`, then `{ current: REC, pendingGrants: 0 }`; carol clicks the `aria-disabled` "Validate" and "Deploy", validates `permit (` and `SRC`, and deploys twice (422 `policy_invalid` for `t-1`, then 201)
- **THEN** "Loading", an alert, "No policy deployed." and "1 grant change is not deployed."; the early clicks post nothing; the validations read "Not valid: parse: unexpected end of input" and "Valid."; the deploys read "Not valid: policy t-1" and, under a new `Idempotency-Key`, "Deployed version 599ac6e14025.", then "Current version 599ac6e14025" and "All grant changes are deployed." after a fourth request

### Requirement: The three tool pages are built from PageHeader, Section and the page widths
`ServersPage.tsx`, `GrantsPage.tsx` and `PoliciesPage.tsx` SHALL each render `PageHeader` with its current `h1` text, no `<h1`, no `style=`, no `tools.css` import and no colour word or hex (`findRawColours` `[]`), and keep the C-ba990588 substrings. Roots SHALL be `cn("tools-page", PAGE_WIDTHS.list)` for Servers and Grants and `cn("tools-page", PAGE_WIDTHS.form)` for Policies. The surface block SHALL be `<Section title={TOOL_NAMES["surfaceHeading"] ?? "Surface"}>`, the grant form `<Section title={label("grantForm")}>`; Grants SHALL pass `description={label("deployHint")}`. Servers SHALL call `useDisplayNames(` and `personLabel(` once each; Grants and Policies SHALL import nothing from `web/src/people/`. `tools.css` SHALL stay token-only, hold no `max-width`, no `.tools-section` and no `.tools-form` rule, and give `.tools-feedback[role="status"]` the success pair and `.tools-feedback[role="alert"]` the danger pair.

#### Scenario: The tool sources use the layout parts and keep their pins
- **WHEN** `tools/tools-pages-restyle.test.ts` reads the three page sources and `tools.css` with `tokens.css` (test-plan.md T3)
- **THEN** every T3 row holds: `<PageHeader` once per page, `findRawColours` `[]`, `findInlineStyleUse` `[]`, `findCssImports` `[]`, the five C-ba990588 substrings per page, `data-tone="primary"` once in Servers (the approve button) and once in Policies (Deploy) and not in Grants, `<ConfirmDialog` once in Servers without `destructive`, none in Grants (no confirm for "Revoke"), `xl:grid-cols-[20rem_minmax(0,1fr)]` in Grants, `people/` imported by Servers only, `className="tools-feedback"` on the message `<p` of all three; `tools.css` has `findRawColours` `[]`, every `var(--…)` defined in `tokens.css`, `.tools-feedback[role="status"]` with `--ui-color-success-text` on `--ui-color-success-surface`, `.tools-feedback[role="alert"]` with `--ui-color-danger-text` on `--ui-color-danger-surface`, no `max-width`; three mutated texts (`#fff` added, `style="x"` added, `destructive` added to Servers) fail the checker

### Requirement: The tool server detail names who registered the server outside the Surface region
With `?server=<id>` the page SHALL show the line `Registered by <personLabel>` after the servers table and before the region "Surface", never inside it, and SHALL send one `/people` request for `registeredBy`. The list and the Surface line SHALL be `serverRowText` with the state in a `Badge` of tone `serverStateTone(state)`, the composed text unchanged. "Approve surface" SHALL carry `data-tone="primary"`, and its confirm dialog, not being destructive, SHALL keep `data-tone="primary"`.

#### Scenario: Registered by Carol Example sits outside the region and the row text is unchanged
- **WHEN** `test_tool_servers_show_who_registered_outside_the_surface_region` opens `/admin/tool-servers?server=acme` at 1366 by 860 with the server `acme` pending, `registeredBy` `u_carol`, and `/people` answering `u_carol` as "Carol Example" (test-plan-browser.md), then clicks "Approve surface"
- **THEN** the region "Surface" contains "acme · https://tools.fake.test · pending" and has one `[data-slot="badge"]` with text "pending" and `data-tone` `warning`; the text "Registered by Carol Example" (`exact=True`) is visible and the same text inside the region has count 0; the `/people` queries are exactly `ids=u_carol`; the caption of "Tool servers" has the class `ui-table-caption ui-visually-hidden`; the button "Approve surface" has background `rgb(29, 78, 216)`; the dialog's heading is "Approve surface 0123456789ab?" and its confirm has `data-tone` `primary` and `rgb(29, 78, 216)`; `assert_layout`, `assert_accessible` and `watch_csp` (`[]`) pass

### Requirement: The Grants page keeps its errors, options and subject ids and shows status badges
Grants SHALL keep exactly 2 `alert`s when the tools and the grants both fail, the select "Tool" with the single option "Choose a tool" and the disabled "Create grant". With rows it SHALL show `grantRowText` with the status in a `Badge` of tone `grantStatusTone(status)`, the subjects as ids (`user u_bob`, `role author`), the hint "A role, for example author, or a user id from the Users page." under "Role or user", no `/people` request, no dialog, and the "New grant" card left of the table from 1280 px.

#### Scenario: Grants in the error state and with rows
- **WHEN** `test_grants_error_state_has_two_alerts_and_one_option` answers `/blocks` and `/grants` with 403 and a `decisionId`, and `test_grants_rows_keep_subject_ids_and_show_status_badges_beside_the_form` answers one active user grant, one `needs_reconfirm` role grant scoped to `pay-run` / `pay`, one block and `/people` (test-plan-browser.md), both at 1366 by 860
- **THEN** the first test finds 2 `alert`s, the options of "Tool" are exactly `["Choose a tool"]`, "Create grant" has `aria-disabled` `true`; the second finds the rows containing `user u_bob · acme.lookup_vendor@1 · any step · active` (badge `data-tone` `success`) and `role author · acme.lookup_vendor@1 · pay-run / pay · needs_reconfirm` (badge `warning`), the buttons "Revoke" and "Confirm for the newest version" visible, the caption of "Grants" hidden, the right edge of the region "New grant" at most the left edge of the table, and an empty `/people` hit list; both pass `assert_layout`, `assert_accessible` and `watch_csp` (`[]`)

### Requirement: The Policies page keeps one editor, bounded to the form width
Policies SHALL show its two status sentences in the header, the "Hand-written Cedar" editor in a `Card` at most 768 px wide, "Deploy" with `data-tone="primary"`, no `status` once loaded, and no heading other than the `h1`.

#### Scenario: Policies with no deployed policy
- **WHEN** `test_policies_page_has_no_status_once_loaded_and_a_bounded_editor` opens `/admin/policies` at 1366 by 860 with `/policies` answering `{ "current": null, "pendingGrants": 1 }` (test-plan-browser.md)
- **THEN** the texts "No policy deployed." and "1 grant change is not deployed." (both `exact=True`) are visible, the editor "Hand-written Cedar" is at most 768 px wide, "Deploy" has background `rgb(29, 78, 216)`, `status` has count 0, and `assert_layout`, `assert_accessible` and `watch_csp` (`[]`) pass

### Requirement: The Grants page keeps its errors, options and subject ids and shows status badges — regression 2
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: the Grants page is open at 1366 by 860 with the rows and with the error state of its two e2e test...
- **WHEN** the Grants page is open at 1366 by 860 with the rows and with the error state of its two e2e tests, and the Roles and teams, Group mappings, Audit log and Tool servers pages are open as in their tests in e2e/test_m6b_admin.py
- **THEN** in each of the regions "New grant", "Create team", "Map a group", "Chain verification", "Filter the audit log" and "Surface" the heading is on one line (its height is less than twice its font size) and every other child of the region starts at the heading's left edge within 1 px and at or below the heading's bottom edge.

### Requirement: A registration draft becomes the API request or names the field to fix
`mcpRegistration`, `previewRequest`, `openApiRegistration`, `codeRegistration` and the replacement builders `openApiReplacement` and `codeReplacement` (paths `/tool-servers/<id>/openapi` and `/tool-servers/<id>/code`, bodies `{ document, overlay }` and `{ tools }`, a `RangeError` for an id outside the server pattern) SHALL check a draft in this order, first failure winning, and return it as `{ ok: false, field, message }`: `id` "Enter a server id: lowercase letters, digits and underscores, starting with a letter, up to 32 characters."; `url` "Enter a full URL, such as https://mcp.example.com/mcp." or `origin` "Enter a full origin, such as https://tools.example.com." (or, off https, `Use https, or tick "Local network server" for an http address.`); `document` "Paste the OpenAPI document as a JSON object." and, with no effect chosen, `document` "Choose an effect for at least one operation."; `input` "Enter the input schema as a JSON object." and `output` "Enter the output schema as a JSON object." for a code block, else `{ ok: true, path, body }`, never changing the draft. The overlay SHALL hold, for each effect that is not `""`, `overlayEntry("openapi", effect, trust, carried)` of the operation's entries in the optional `OpenApiDraft.trust` and `carried` (keyed by operationId, read with `Object.hasOwn`, absent meaning `DEFAULT_TRUST` and `{}`), so default trust and nothing carried give `{ effect }` and pinned bodies are unchanged; a `dataClass` outside `public` and `private` SHALL throw `RangeError`.

#### Scenario: The three drafts become the registration requests or name the field to fix
- **WHEN** `register.test.ts` runs unedited
- **THEN** `openApiRegistration` with origin `https://Tools.Fake.Test/` and effects `createPayment` `pay`, `get-vendor.v1` `read` gives origin `https://tools.fake.test` and an overlay of exactly those two `{ effect }` entries; every other pinned row gives its path and body or its `field` and text, the first failing field wins and no draft is changed

#### Scenario: A draft with trust and carried fields builds the overlay with only the members that differ
- **WHEN** `register-trust.test.ts` runs rows RG0 to RG2 (test-plan.md § Draft rows)
- **THEN** RG0 equals the frozen overlay; RG1 gives `createPayment` four members, `getVendor` `{ effect: "read", name: "get_it", data_class: "public" }`, `toString` `{ effect: "read" }` and no `listVendors`; RG2 throws `RangeError`

### Requirement: A preview is read strictly, the calls use their routes and a refusal lands on the form
`parsePreview` SHALL return `{ basePath, operations }` of `{ operationId, name, method, path, excluded }` for a preview answer and `null` for anything else. `previewOperations` and `registerServer` SHALL post the request's body to its path (`registerServer` with the header `Idempotency-Key`) and read the new id from `server.id` for the MCP path, else from `id`; `replaceServer` SHALL `PUT` the body of a replacement request and read `id`; `prefillEffects` SHALL give each non-excluded operation whose `name` is a given tool's name that tool's effect, keyed by `operationId`; `codeDraftOf` SHALL read the one code tool of a surface into a draft whose schemas are `JSON.stringify(x, null, 2)` and give `null` for any other surface, and `loadCodeDraft` SHALL read `GET /tool-servers/<id>` and use its pending surface, else its approved one; a path of another call and a blank key SHALL reject with `RangeError` before a call, an unreadable answer with `ApiRequestError` 200 `INVALID_RESPONSE`. `registrationFormErrors` SHALL return the form errors of design.md § Messages (Answers), reading an engine reason as its `REGISTER_REASONS` sentence and a 413 as its text.

#### Scenario: Previews, calls and refusals
- **WHEN** `parsePreview` gets `PV` and the 8 malformed values, and rows K1 to K6 and E1 to E4 of test-plan.md § Preview, calls and answers run
- **THEN** `PV` gives three rows with their `name`, without `version`, and stays unchanged, each malformed value `null`; K1 to K6 give the plan's records, ids (K2 `{ id: "crm" }` from the MCP answer's `server`), effects, drafts, `RangeError`s and `INVALID_RESPONSE` rejections; E1 to E4 give the plan's form errors (E2 `source` and `name` from `body/tools/<i>/<k>`, E4 the sentence of each of the 14 reasons, an unknown one unchanged, the 413 text)

### Requirement: A credential is read without its secret, and its body, texts and refusals are fixed
`parseCredential` SHALL return the five members of `CredentialView` for a credential record and `null` for anything else, reading no other member. `credentialBody` SHALL check the header (API key only), then the value, as design.md § Messages (Credentials) says, omit `headerName` for a bearer token and throw `RangeError` for an id outside the server pattern; no message SHALL hold the value. `credentialText` and `credentialErrors` SHALL give the texts of that section.

#### Scenario: A credential view never carries a secret and its body, texts and refusals are fixed
- **WHEN** `parseCredential` gets `CREC()`, the hostile record with `value` and `secret` and the 8 malformed values, and rows B1, B2, T1 and T2 of test-plan.md § Credentials run
- **THEN** the views are `CV()`, `CV()` (its `JSON.stringify` has no `s3cr3t`) and `null`; B1 and B2 give the plan's bodies, refusals (`VAL_T` never holding `s3`) and `RangeError`; T1 and T2 give the plan's texts, among them "Code blocks need no credential." for a code-block server whatever is stored

### Requirement: The credential calls page the list and send the secret only in the body
`loadServerCredential` SHALL read `GET /credentials` (`limit` 200, the cursor, at most 50 pages) and resolve the first credential of the server or `null`; `storeCredential` SHALL post the body to `/credentials` with `Idempotency-Key`, `rotateServerCredential` `{ value, authScheme }` and, for an API key, `headerName` to `/credentials/<id>/rotate` with no header, checking its draft as `credentialBody` does. A bad id, a blank key, a body that is not an object and a bad value SHALL reject with `RangeError` before a call, its message without the value; an unreadable page or answer, and a 50th page that still has a cursor, with `ApiRequestError` 200 `INVALID_RESPONSE`.

#### Scenario: The credential calls page the list and send the secret only in the body
- **WHEN** rows L1, L2, S1 and S2 of test-plan.md § Credentials run against a recording fake (S2 rotates with the scheme)
- **THEN** L1 resolves `CV()` over two requests; L2, S1 and S2 give the plan's results, records and rejections (`INVALID_RESPONSE` also after exactly 50 requests); no record or message holds a secret except the bodies of S1 and S2

### Requirement: A step id of the grant form is at most 128 characters
`parseGrant` SHALL refuse a node scope whose `nodeId` is over 128 characters, and `grantBody` a step over 128 characters after trimming, with the field `nodeId` and the step-id text it already has; 128 characters SHALL pass both.

#### Scenario: A step id of 128 characters is accepted and one of 129 is refused
- **WHEN** `parseGrant` and `grantBody` run on the rows of test-plan.md § Step ids
- **THEN** `ID128` gives its scope and body (also with spaces around it); `ID129` and `ID1024` give `null` and `{ ok: false, field: "nodeId", … }`

### Requirement: A server whose tools carry a call is parsed and listed
`parseToolServer` SHALL read a surface tool with a `call` and no `http` (U47b's MCP, code-block and HTTP/OpenAPI tools) as `http` null with its other members, ignoring the `call`; a present `http` that is not `{ method, path }` of strings SHALL still make the answer malformed. `cursorPageFetcher` with it SHALL list servers of every adapter.

#### Scenario: Servers of every adapter parse and list
- **WHEN** `parseToolServer` runs on `S_MCP`, `S_CODE` and the malformed `S_MCP` of test-plan.md § Servers, and `cursorPageFetcher` reads the page `[S_FIX, S_MCP, S_CODE]`
- **THEN** the tools of `S_MCP` and `S_CODE` have `http: null`, their own flags and a "—" Call, the malformed one is `null`, and the page holds `acme`, `crm`, `snips` with `next_cursor` null

### Requirement: The registration page carries fixed names, one feature file and kit components only
`REGISTER_PAGE`, `REGISTER_NAMES` and `CREDENTIAL_NAMES` SHALL hold the values of design.md § Messages (Names). The feature file `web/src/features/67-admin-tool-register.tsx` SHALL export `feature` with the literals of `REGISTER_PAGE` and no `navLabel`, call `registerToolMessages()` and add no navigation item. `RegisterPage.tsx` SHALL render `PageHeader` ("Register a tool server") over its form in a `Card` at `PAGE_WIDTHS.form`; the link of that name SHALL sit in `ServersPage.tsx`'s `PageHeader` `actions`; "Credential" and "Change registration" SHALL be kit `Section`s after "Surface" and the grant-form note a plain `<p>` in "New grant" (no `alert`). The new pages SHALL import no CSS, hold no palette utility, colour or inline style (`findCssImports`, `findPaletteUtilities` and `findInlineStyleUse` `[]`), the pages no `console.`, `localStorage`, `sessionStorage` or `dangerouslySetInnerHTML`, and the secret field `type="password"`; `GrantsPage.tsx` SHALL call `toolListNote(`.

#### Scenario: The registration page carries fixed names and its own feature file
- **WHEN** `tools/register-pages.test.ts` reads the constants, the feature file, a registry holding `TOOL_PAGES` and `REGISTER_PAGE`, and the sources of § Names
- **THEN** the constants are those of design § Messages (29 and 11 values), `featureLiterals` of the feature file is `null`, `visibleNav` for carol lists "Tool servers", "Grants", "Policies", every required token is present and no banned one

### Requirement: The registration and credential pages show the states of the API's answers
The registration page SHALL check the draft before any request, show a refusal on the field it names and any other failure as the form's alert, keep one `Idempotency-Key` per draft until a field changes and navigate to `serverLink(id)` after a registration. The Credential section SHALL show `credentialText`, keep its button `aria-disabled` while the list is pending or failed, offer no credential entry and make no credential request for a code-block server, empty the secret field after any answer, never show the secret and read the list again after a store or rotation that succeeds (not after a refusal). Rotation SHALL show the scheme controls, pre-filled from the stored credential, and send them. For an OpenAPI or code-block server the detail SHALL offer "Replace document" or "Edit code": the form pre-filled (the effects by tool name, the code from the surface), saved by the `PUT` route, then the detail read again. Steps: test-plan-browser.md.

#### Scenario: An MCP server is registered and a code-block server shows no credential form
- **WHEN** the steps of test-plan-browser.md § Register 1 run (an `http:` URL refused locally, the engine's 400 and 409 on the MCP form, a 201 for a changed URL, the detail of a code-block server)
- **THEN** the local refusal posts nothing; the 400 and 409 are field errors under one `Idempotency-Key` and the changed URL has another; the success lands on `?server=crm` ("No credential stored."); a code-block server's detail reads "Code blocks need no credential." with no form and no credential request

#### Scenario: An OpenAPI document is previewed, given effects and registered
- **WHEN** the steps of § Register 2 run (a 500 and then a preview of five operations, no effect, two effects and a 400 on the origin, then a 201)
- **THEN** the table "Operations" holds three rows with a combobox and two with "Excluded: …"; no effect posts nothing; the 400 shows under "Origin" with the overlay of two entries; the retry's 201 lands on `?server=ledger`

#### Scenario: A credential is stored and rotated and its secret never shows
- **WHEN** the steps of § Credential run on `crm` (the list 500, then two pages; a store refused 409 and accepted 201 echoing a `value`; a rotation 200)
- **THEN** nothing posts while the list failed; the 409 is an alert; the stored credential reads "Credential stored (key version 1)." with "Rotate credential" and the scheme controls pre-filled, then "(key version 2)" after a rotation that sends the scheme; after every answer the field is empty, page text and console never hold a secret, the store requests carry different keys and the rotation none

#### Scenario: A document and a code block are replaced from the server detail
- **WHEN** the steps of § Replace run (an approved OpenAPI server: "Replace document", a pasted document and a preview, "Save changes"; an approved code-block server: "Edit code", a changed source, "Save changes")
- **THEN** `createPayment` is `pay` after the preview; the PUT bodies are the plan's; each save reads "Document replaced." or "Code saved." and the detail then reads "drifted"

### Requirement: A surface is read for review with each tool's call, flags and the server's hints
`parseReviewTools(surface)` SHALL return one `ReviewTool` per tool in surface order, or `null` for a surface that design.md decision 3 refuses, with `call`, `hints` and `serverName` (the `mcp` call's `name`, else `null`) as it says. `callRows(tools)` SHALL give each tool's `name`, `call`, `effect`, `retry` (`unsafe to retry` or `safe to retry`), `result` (`untrusted` or `trusted`) and `hints`; `readNote(tools)` SHALL give the sentence of test-plan.md C2 when a tool is `read`, else `null`. A server's hints SHALL never change `effect`, `untrusted_result` or `unsafe_to_retry`.

#### Scenario: Call texts, hints and flags are read from a surface and a malformed one is refused
- **WHEN** rows R1 to R3, C1 and C2 of test-plan.md § Review rows run
- **THEN** R1 gives five tools (`mcp find_vendor (2026-07-28)`, `code (54 characters)`, hints `read-only`); R2 gives `—`, `read-only, not destructive, idempotent` and `destructive`; each of the 15 malformed surfaces is `null`; C1 and C2 give their row and the sentence

### Requirement: The drift diff compares the approved and the pending surface by tool name
`surfaceDiff(approved, pending)` SHALL return, sorted by name, `added` for a tool only in `pending`, `removed` for one only in `approved` and `changed` with the differing fields in the order `effect`, `description`, `input`, `output`, `untrusted_result`, `unsafe_to_retry`, `data_class`, `call`, `hints`, `untrusted_fields` (design 4); an unreadable side gives `[]`. An `added` item SHALL carry `description` `{ old: null, new }` and `input`, and a `changed` item whose fields include `description` the `description` `{ old, new }` (the full texts or `null`, D17a), one whose fields include `input` the new side's `input`: `{ property, text }` for each property of `input.properties` with a string `description` (C7). `changeText` SHALL give `added x`, `removed x` or `changed x: effect, call`. `changesView(approved, pending)` SHALL compare an absent approved surface as no tools, so a first approval lists every tool as `added`, and SHALL give `{ text, items }`: the text "No pending surface to compare." for an absent pending surface, "The surface could not be read." for an unreadable one, "No changes." for an empty diff, else `text` null and one item `{ text, lines }` per change, `text` the `changeText` and `lines`: `Description: <text>` for an `added` item, `Description before: <old>` and `Description after: <new>` for a description change, then one `Input <property>: <text>` per `input` entry, at most 50, then `(N more properties)`. Each text is `(none)` for `null`, a line feed shown as `↵`, every other character of category Cc, Cf, Co, Cn, Zl or Zp (`/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Zl}\p{Zp}]/gu`, so the zero-width, bidi, TAG and soft-hyphen characters) as `?`, and shown in full up to 2,000 characters (U53 and U54 bound a description there), else cut with ` (N more characters)`; the admin reads what reaches the agents as plain text (C6, C7). A change of the server's hints alone SHALL read `changed <tool>: hints`.

#### Scenario: The diff names added, removed and changed tools and the fields that changed
- **WHEN** rows D1 to D9 and the `changeText` and `changesView` rows V1 to V13 of test-plan.md § Diff rows run
- **THEN** D1 is `changed find_vendor: hints` alone; D2 `["effect", "description", "call"]` with the description `{ old: null, new: "d" }` and a removal; D8 both texts in full; D3 an addition with its description and no input; D9 the `input` of an added and of a changed tool; D4 and D7 `[]`; D5 five fields; D6 `["call"]` twice; V1 lists the first approval's tool as `added` with `Description: (none)`; V2 to V6 give the texts and item lists of their rows; V7 to V13 the lines: `↵`, `?` for a TAG run (28 `?`), a word joiner, a soft hyphen and a zero-width joiner, 2,500 `a` cut to 2,000 and ` (500 more characters)`, input lines, `(2 more properties)` and an input line cut at 2,000

### Requirement: Effect settings become the overlay body and a discovery answer names every tool left out
`DiscoverDraft` SHALL hold `effects` (`""`, `read`, `write`, `send`, `pay` or `skip` per server tool name), optional `names` and optional `trust` and `carried` (keyed by server tool name). `initialDraft(tools)` SHALL give each tool with a `serverName` (not `__proto__`) the effect `""` for `write` and its effect otherwise, and a name when its tool name differs from the server's (a tool not in `tools` has no entry, so the body leaves it to the proposal). `discoverBody(draft)` SHALL return `{ tools }` holding per tool `{ skip: true }` for `skip`, else `overlayEntry("mcp", effect or null, trust, carried plus the name)` when it has a member and no entry otherwise, none for `__proto__` (it defaults); every lookup by a server tool name SHALL use `Object.hasOwn`; it SHALL throw `RangeError` for a key (of `effects`, `names`, `trust` or `carried`) outside `^[A-Za-z0-9_.-]{1,128}$`, an effect outside the list, a name outside `^[a-z][a-z0-9_]{0,63}$`, a data class outside `public` and `private` and more than 100 keys. `parseDiscovery(raw)` SHALL return `{ protocolVersion, era, count, excluded }` for a `{ server, era, protocolVersion, excluded }` answer, `count` being the length of `server.tools` (at most 100), `era` `modern` or `legacy`, `protocolVersion` one of `2026-07-28`, `2025-11-25`, `2025-06-18`, `2025-03-26`, and `excluded` at most 1,000 entries of a string `name` and a `reason` `^[a-z][a-z0-9_]{0,63}$`; anything else is `null`. `discoveryText(d)` SHALL be `Discovered ${count} tools over MCP ${protocolVersion}.` and, when any tool was left out, ` Left out: ` plus `<name> (<reason>)` joined by `, `, a name neutralised as the descriptions are (C6) and cut to 79 characters and `…` when over 80; an entry with reason `description` reads `<name> (description dropped, tool kept)`.

#### Scenario: Settings become the body and a discovery is worded with every tool left out
- **WHEN** `review-discover.test.ts` runs unedited
- **THEN** `initialDraft` of `find_vendor` (`read`) and `log_note` (`write`) gives effects `{ find_vendor: "read", log_note: "" }`; `discoverBody` gives `{ tools: {} }` and `{ find_vendor: { effect: "read" } }` and throws `RangeError` five times; `parseDiscovery` gives `null` for 11 answers; `discoveryText` ends " Left out: route_ticket (x_mcp_header), has space? (name_invalid)"

#### Scenario: A settings draft with trust and carried fields builds the overlay body
- **WHEN** `review-trust.test.ts` runs rows DB0 to DB6 (test-plan.md § Draft rows)
- **THEN** DB1 gives `find_vendor` `{ effect: "read", untrusted_result: false, data_class: "private" }` and `"Log.Note"` `{ name: "note", unsafe_to_retry: false }`; DB2 drops `unsafe_to_retry` when `Log.Note` goes to `send`; DB3 to DB5 give the skip, name, key-only, `__proto__` and `toString` bodies; DB6 throws `RangeError` three times and passes 100 keys

### Requirement: The discovery call and the review load use their routes and each refusal is worded
`discoverTools(api, serverId, body, key, signal?)` SHALL post `body` to `/tool-servers/<id>/discover` with the header `Idempotency-Key` and resolve `parseDiscovery` of the answer, rejecting `RangeError` before a call for an id outside `^[a-z][a-z0-9_]{0,31}$`, a blank key or a body that is not `{ tools }` of an object, and `ApiRequestError` 200 `INVALID_RESPONSE` for an unreadable answer. `loadServerReview(api, serverId, signal?)` SHALL read `GET /tool-servers/<id>` once and resolve `{ server, approved, pending }`: `server` the `parseToolServer` view (`INVALID_RESPONSE` when `null`), the raw `approvedSurface` and `pendingSurface` each `null` when absent. `discoveryErrorText(error)` SHALL give the text of test-plan.md § Calls and errors for the `details.reason` of a 422 `OPERATION_REFUSED` (for `no_tools` with the tools left out, for `name_collision` with `details.names`, for `discovery_failed` with a status of `401` or `403` as a refused credential) and of a 503 `EGRESS_UNAVAILABLE`, else `toolsErrorMessage(error)`; `collidingNames(error)` SHALL give the names of a `name_collision` (two or more tool names of `^[A-Za-z0-9_.-]{1,128}$` joined by commas), else `[]`.

#### Scenario: The calls use their routes and each refusal has its text
- **WHEN** rows K1 to K3 and E1 to E9 of test-plan.md § Calls and errors run against a recording fake
- **THEN** K1 records the post and resolves P1's value; K2 rejects `RangeError` eight times and `INVALID_RESPONSE` twice; K3 records one `GET`; E1 to E8 give their texts (E3 for statuses 500, 401 and 403, E5 with and without the tools left out, E8 with and without names), E9 the `toolsErrorMessage` of seven errors

### Requirement: The review names are fixed, the page uses kit components and the messages stay untouched
`REVIEW_NAMES` SHALL hold the 23 values of test-plan.md § Names, none a navigation label (Home, Users, Roles and teams, Group mappings, Audit log, Tool servers, Grants, Policies, Flows, Runs) and none containing "Ursitoare". `ServersPage.tsx` SHALL contain `loadServerReview(`, `<ReviewSections`, `DataTable` and `aria-disabled` and not `loadToolServer(`; `ReviewSections.tsx` SHALL contain `<Section`, `discoverTools(`, `changesView(`, `callRows(`, `readNote(`, `DataTable` and `aria-disabled`, no `data-tone="primary"` and no `tools-feedback` beyond its two messages; both files SHALL pass `findInlineStyleUse`, `findPaletteUtilities`, `findCssImports`, `findBannedImports` and `findRawColours` (`[]`) and hold no `dangerouslySetInnerHTML`, and `ServersPage.tsx` keep one `className="tools-feedback"`; `review.ts` SHALL contain no `console.`, `localStorage`, `sessionStorage` or `registerMessages`; `messages.ts` SHALL not change.

#### Scenario: The review names are fixed and the page reads as the rules say
- **WHEN** `tools/review-pages.test.ts` reads `REVIEW_NAMES`, `ServersPage.tsx`, `ReviewSections.tsx`, `review.ts` and `messages.ts`
- **THEN** the 23 values are those of the plan and none is a navigation label or holds "Ursitoare", every required token is present and every banned one absent, the five scanners give `[]` on both `.tsx` files and `messages.ts` holds no discovery reason

### Requirement: The server page shows discovery, settings, changes and calls
For an MCP server the page SHALL show a region named by `h2` "Discovery" with the button "Discover tools" (`aria-disabled` and inert while the detail loads, has failed or a discovery runs), which posts `discoverBody` of `initialDraft(tools)` with the `trust` and `carried` of `discoverSettings` of the approved surface and a fresh `Idempotency-Key`, `tools` being those of the approved surface (`[]` when it has none or is unreadable), so a rediscovery keeps the effects and the stored trust and `{ tools: {} }` is posted before any approval; with a readable pending surface, or after a `name_collision` refusal (the rows are then the colliding names at default trust, nothing carried), it SHALL show the table "Tool settings" with per row a textbox "Tool name of <server tool name>" (empty unless `initialDraft` gives a name), a combobox "Effect of <server tool name>" (options "Proposed", "read", "write", "send", "pay", "Skip", starting at `initialDraft`), a checkbox `Result of <server tool name> is trusted` and a combobox `Data class of <server tool name>` (both start at the pending surface's values), then the `TRUST_WARNING` paragraph, a checkbox `I accept the warning for <name>` for each key of `ackStatus.shown` and the button "Discover again with these settings", which posts `discoverBody` of the draft (an effect change recomputes that tool's carried values with `carriedAfterEffect`) or, with a tick missing, shows `ackStatus.message` as the Discovery alert and posts nothing; each loaded detail resets the draft. A success SHALL show `discoveryText` as a status and read the detail again; a refusal SHALL show `discoveryErrorText` as an alert and not read it. Every server SHALL show `h2` "Changes" with the list "Changes" (each item its text, then its lines, a changed tool's last lines being its `valueChangeLines`) or the `changesView` text, and the table "Calls" of the pending surface, else the approved one, then the `readNote` sentence when it is not `null`.

#### Scenario: An MCP server is discovered, given a setting and discovered again
- **WHEN** `e2e/test_m7_tool_review.py::test_discovery_settings_and_calls` runs unedited (its four discoveries)
- **THEN** the third post is `{"tools": {"Find.Vendor": {"name": "find_vendor_2"}}}` and the fourth `{"tools": {"find_vendor": {"effect": "read"}, "log_note": {"skip": true}}}`; no body holds a trust member

#### Scenario: The Changes list and the Calls table of a drifted server
- **WHEN** `e2e/test_m7_tool_review.py::test_changes_and_calls_of_a_drifted_server` runs unedited
- **THEN** "Changes" lists `changed find_vendor: hints` and `changed log_note: effect, description`; "Discover tools" posts `{"tools": {"find_vendor": {"effect": "read"}}}`

#### Scenario: Tool settings carries the trust controls, Discover keeps the stored trust and Changes shows the value lines
- **WHEN** the steps of test-plan-browser.md § Tool settings run on a drifted server whose pending surface trusts `log_note` (`public`, stored `unsafe_to_retry` `false`) and `find_vendor` (`private`)
- **THEN** the table has six column headers and "Changes" holds `Result: untrusted → trusted`; "Discover tools" posts the approved surface's trust and `log_note`'s `unsafe_to_retry: false`; trusting `ping` and moving `log_note` to `send` and pressing "Discover again with these settings" shows `Accept the warning for: ping.` with no post; after the tick the second post holds three trust entries and no `unsafe_to_retry`

#### Scenario: The Tool settings sources hold the trust controls and keep the page rules
- **WHEN** `trust-review-pages.test.ts` reads `ReviewSections.tsx` and `messages.ts` (test-plan.md § Source rows)
- **THEN** each token is present, `ReviewSections.tsx` has at most two `tools-feedback` and no `data-tone="primary"`, and the five scanners give `[]`

### Requirement: The tools journey works against the real engine
The Node journey SHALL run the web logic on the e2e stack's engine: carol registers an MCP, an OpenAPI and a code-block server, reviews and approves them; alice's dry run calls one tool of each kind through main's wiring.

#### Scenario: Carol registers three servers and alice dry-runs through all three adapters
- **WHEN** `test/journeys/m7-tools.test.ts` starts the stack (asserting the handles `durable`, `egress`, `tools`, `tool-servers`, `mcp`) and runs steps 1 to 6 of test-plan-journey.md § Node journey
- **THEN** the values are those of the steps: `route_ticket` left out, `find_vendor` `write` despite `readOnlyHint`, then `read`, the first surface listed as `added`; the `ledger` credential stored (`keyVersion` 1); four discovery permits equal to the fake's `bodySha256`; the dry run `completed` with `find` through the fake MCP (`W1`, `<run>:find:1`), `score` local with `permit` null, `vendor` through the fake tools (`<run>:vendor:1`), `pay` stubbed, two tokens in all

### Requirement: The M7 journey proves tool registration, review and a dry run in a browser
`e2e/test_m7_tools.py` SHALL show carol registering an MCP, an OpenAPI and a code-block server, discovering and setting the MCP tools, approving the three surfaces and granting three tools, and alice's dry run reading `find` through the fake MCP, running `score` locally and stubbing `pay`, with `assert_accessible(page)` and `assert_layout(page)` on every page and an empty `watch_csp` list. With the Node journey it proves the batch outcome: an admin adds an HTTP/OpenAPI, MCP or code-block tool, approves its surface and stores its credential; a flow calls it (F9).

#### Scenario: Carol sets up three tool servers and alice's dry run reads, runs and stubs
- **WHEN** steps 1 to 5 of test-plan-browser.md § Journey run in two browser contexts (carol, alice)
- **THEN** the values are those of the steps: "Discovered 2 tools over MCP 2026-07-28.", `find_vendor` `read` in "Tools" and in the exact Effect cell of "Calls", the exact cells `unsafe to retry` (`create_payment`) and `safe to retry`, `trusted` (`risk_score`), "Surface approved." three times, the `ledger` credential stored; the run `State: completed` with the items `find · allow · POST mcp.fake.test/mcp`, `score · allow` (no Service detail) and `pay · allow · stubbed · POST tools.fake.test/blocks/erp.create_payment@1`, outputs `V-ACME`, `low`, `P-7`, and the Taint row `none` for `pay`, `untrusted` for `done`

### Requirement: The journey files carry the milestone marker, the M6b checks and no skip
`e2e/test_m7_tools.py` SHALL be marked `@pytest.mark.milestone("M7")`, set the viewport, call `watch_csp(` before its first `goto`, `assert_layout(` and `assert_accessible(` and use `exact=True` locators, with no `pytest.skip`, `xfail`, `skipif` or `time.sleep`; `test/journeys/m7-tools.test.ts` SHALL start the stack with `startE2eStack(` and assert the five handles. This Node-runnable check makes the unit's criteria fail at red, since both journeys are written after it.

#### Scenario: The journey sources read as the rules say
- **WHEN** `test/journeys/journey-sources.test.ts` reads `e2e/test_m7_tools.py` and `test/journeys/m7-tools.test.ts` (test-plan.md S1)
- **THEN** the Python file holds `@pytest.mark.milestone("M7")`, `set_viewport_size(`, `watch_csp(`, `assert_layout(`, `assert_accessible(`, `exact=True`, `browser.new_context(` and `def test_carol_sets_up_three_servers_and_alice_dry_runs`, and no `pytest.skip`, `xfail`, `skipif`, `time.sleep` or `page.wait_for_timeout`; the TypeScript file holds `startE2eStack(`, `"mcp"`, `"tool-servers"`, `mcpApi(`, `toolsApi(`, `egressApi(` and `demo-live`, and neither `.skip(` nor `.todo(`; four mutated copies (a required token removed, a skip call appended) each give a problem

### Requirement: Server page says 'Pending surface .' when there is no pending surface — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Server page says 'Pending surface .' when there is no pending surface
- **WHEN** a server in state pending has no pending surface yet (pendingDigest is null), as an MCP server has after registration and before its first discovery
- **THEN** the Surface card's state note mentions no digest and reads 'This server has not been approved. Its tools cannot be used yet. No surface has been submitted yet.'; with a pending digest it still ends with 'Pending surface ' and the 12-character digest

### Requirement: Server list keeps the old state after approve, replace or discovery — feedback FB-002
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Server list keeps the old state after approve, replace or discovery
- **WHEN** an admin approves a pending or drifted surface, replaces a server's document, or discovers its tools again on the tool servers page
- **THEN** the server list on the same page is loaded again and the server's row shows its new state (for example approved), as the Surface card does, without reloading the page

### Requirement: A stored surface is read for trust and the fields a replacement carries
`storedTools(surface)` SHALL return, for a raw `approvedSurface` or `pendingSurface`, a map by tool name of `StoredTool` (absent: `untrusted_result` `true`, `unsafe_to_retry` and `data_class` `null`; `serverName` the `name` of an `mcp` call, else `null`), and `null` for anything that is not a surface (design 2). `trustOf` SHALL give `{ trusted: !untrusted_result, dataClass }`, and `DEFAULT_TRUST` for `undefined`. `carriedFields(adapter, stored, next)` SHALL give `name` (the stored name, only when `next.derivedName` is not `null` and differs) and `unsafe_to_retry` (the stored value, only when the stored effect equals `next.effect`, the value is not `null` and it differs from the adapter's default for that effect: OpenAPI `effect !== "read"`, MCP `true`), so when the effect changes none is sent, the engine applies its default for the new effect and a `false` is never carried onto an operation whose effect changed to `write`, `send` or `pay`; it SHALL never carry a `description`. `carriedAfterEffect` SHALL apply the rule after the admin changes an effect (an MCP Proposed effect is `write`; a skipped OpenAPI operation carries nothing).

#### Scenario: A stored surface gives each tool's trust with the engine's defaults and a malformed one is refused
- **WHEN** `trust.test.ts` runs rows ST1 to ST5, TO1, TO2 (§ Stored surface rows)
- **THEN** ST1 gives four entries in order, ST3 an empty map, each of the 14 surfaces of ST4 `null`; TO1 is `DEFAULT_TRUST` itself, frozen

#### Scenario: A retry flag is carried only when the effect is unchanged
- **WHEN** `trust.test.ts` runs rows CF1 to CF14, CA1 to CA10 (test-plan.md § Carried rows)
- **THEN** CF1 (pay to pay, stored `false`) gives `{ unsafe_to_retry: false }`; CF2 (read stored `false` to `pay`) and CF3 (pay to `send`) give `{}`; CA1, CA3, CA4 give `{ unsafe_to_retry: false }`, CA2 and CA5 to CA10 `{}`

### Requirement: An overlay entry holds only the values that differ from the engine's defaults
`overlayEntry(adapter, effect, trust, carried)` SHALL return the members `effect` (unless `null`), `name`, `untrusted_result: false` (only when `trust.trusted`), `unsafe_to_retry` and `data_class` (only when set), in that order, and nothing for a default (trust off is absent from every body); it SHALL throw `RangeError` for an `openapi` entry without an effect, an effect outside `read`, `write`, `send`, `pay`, a `dataClass` outside `public` and `private` and a `name` outside `^[a-z][a-z0-9_]{0,63}$`. `prefillTrust(stored, operations)` SHALL pair each non-excluded operation that has an `operationId` and a `name` with the stored tool of that name, and `discoverSettings(stored)` each stored tool whose server name is not `__proto__`; each SHALL read a `null` map as an empty one and return `trust` and `carried` records of own keys (operationId, or server tool name), an entry only for a trusted or classed tool or one that carries something, so an untouched Replace sends the stored non-default values. A stored tool whose name the document does not derive is not paired (design 5).

#### Scenario: Overlay entries are built from trust and carried fields, and Replace and Discover prefill them
- **WHEN** `trust-overlay.test.ts` runs rows OE1 to OE7, PF1 to PF6 and DS1 to DS3 (test-plan.md § Overlay rows)
- **THEN** OE1 is `{ effect: "pay" }`, OE2 `{}`, OE4 has five members in order, OE7 throws `RangeError` four times; PF1 gives trust for three operations and carried flags for two, PF2 four entries equal to the stored values, PF3 and PF4 no `unsafe_to_retry`; DS1 gives one trust and one carried entry

### Requirement: Trusting a result needs the fixed warning and a tick for each tool
`TRUST_WARNING` and the eight values of `TRUST_NAMES` SHALL be the texts of § Names of test-plan.md. `ackStatus(trust, baseline, ticks)` SHALL list in `shown` the keys trusted now or with data class `public` that were not so in `baseline` (trust and class compared apart), in `missing` those not ticked (through `trustAckMissing`: trusted or `public`, not ticked), and give `message` `Accept the warning for: <keys joined by ", ">.` or `null`; un-trusting, a private class and a setting already in `baseline` need no tick. `fillName(template, key)` SHALL replace each `{key}` by `key` literally.

#### Scenario: The tick list, the refusal text and the fixed names are as the plan says
- **WHEN** `trust-ack.test.ts` runs rows AK1 to AK9 and NM1 (test-plan.md)
- **THEN** AK3 gives `missing` `["a", "c", "d"]` (`c` only public) and `Accept the warning for: a, c, d.`; AK6 `shown` `[]`; AK7 `["a"]`; AK8 keeps `$&`; NM1 holds the eight values and the 384-character warning

### Requirement: Changes shows the old and new value of each changed field
`valueChangeLines(approved, pending)` SHALL return, per tool present in both surfaces, the lines `Effect: <old> → <new>`, `Result: untrusted → trusted`, `Retry: unsafe → safe` and `Data class: <old> → <new>` (`not set` for none; a value neutralised and cut at 2,000 as descriptions are) in that order and only for a field that differs under the digest's defaults (`untrusted_result` `true`, `unsafe_to_retry` `false`, `data_class` null), and an empty map for an unreadable surface. `withValueLines(view, values)` SHALL append a tool's lines to its `changed <name>: ...` item after its own lines and change nothing else.

#### Scenario: Changed values read as fixed lines under their tool
- **WHEN** `trust-changes.test.ts` runs rows VL1 to VL7 (test-plan.md § Value-line rows)
- **THEN** VL1 gives `find_vendor` `Effect: write → read` and `Result: untrusted → trusted`, `log_note` `Retry: safe → unsafe`; VL2 and VL3 give empty maps; VL5 a 2,044-character line; VL6 appends lines to the two `changed` items only; VL7: a line exists exactly when the diff names the field

### Requirement: The OpenAPI forms carry the trust controls and a Replace keeps the stored values
The "Operations" table of the registration and Replace forms SHALL gain the columns "Result trusted" (a checkbox `Result of <operationId> is trusted`) and "Data class" (a `<select>` `Data class of <operationId>`: "Not set", "public", "private") per operation with an effect select, then under the table the `TRUST_WARNING` paragraph (the `aria-describedby` of every trust checkbox) and a checkbox `I accept the warning for <operationId>` for each key of `ackStatus.shown`. A submit with a missing tick SHALL, after the field refusals, show `ackStatus.message` as the form alert and send nothing. Replace SHALL prefill from `prefillTrust(storedTools(pending ?? approved), operations)`, recompute the carried values with `carriedAfterEffect` when an effect changes and show `replaceHint`.

#### Scenario: The OpenAPI form sources hold the trust controls and keep the page rules
- **WHEN** `trust-pages.test.ts` reads `trust.ts`, `TrustControls.tsx`, `RegisterPage.tsx`, `ReplaceSection.tsx` and `ServersPage.tsx` (test-plan.md § Source rows)
- **THEN** each token is present, `trust.ts` imports no value from `review.ts` or `register.ts`, `ServersPage.tsx` holds `surface={` once and no `useId`, and the five scanners give `[]`

#### Scenario: An OpenAPI server is registered with a trusted result after a tick
- **WHEN** the 3 steps of test-plan-browser.md § Register run
- **THEN** six column headers and the warning once show; "Register server" with `createPayment` trusted and `listVendors` public, both unticked, shows `Accept the warning for: createPayment, listVendors.` and posts nothing; after both ticks the post holds `createPayment: { effect: "pay", untrusted_result: false, data_class: "private" }` and `listVendors: { effect: "read", data_class: "public" }`

#### Scenario: A Replace keeps the stored trust and needs no tick
- **WHEN** the steps R2 and R3 of test-plan-browser.md § Replace run on an approved server whose `create_payment` is trusted, `private` and `unsafe_to_retry` `false`
- **THEN** the hint, the checked box and the value `private` show, with no tick box; the PUT overlay is `createPayment: { effect: "pay", untrusted_result: false, unsafe_to_retry: false, data_class: "private" }` and `listVendors: { effect: "read" }`

#### Scenario: A Replace drops a retry flag when the effect changes
- **WHEN** the steps R2 and R4 run (`createPayment` to `send`, `listVendors` to `pay`)
- **THEN** the PUT overlay is `createPayment: { effect: "send", untrusted_result: false, data_class: "private" }` and `listVendors: { effect: "pay" }`, with no `unsafe_to_retry`

### Requirement: Effect settings become the overlay body and a discovery answer names every tool left out — regression 1
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: discoverBody neither validates nor emits keys that appear only in a draft's carried map
- **WHEN** a DiscoverDraft holds a carried entry under a key that is in none of effects, names or trust
- **THEN** discoverBody treats that key like a key of the other three maps: a key outside ^[A-Za-z0-9_.-]{1,128}$ or one that brings the total over 100 throws RangeError, and otherwise the tool gets the overlay entry built from its carried fields.

### Requirement: The server page shows discovery, settings, changes and calls — regression 1
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Page trust lookups read inherited Object.prototype members instead of Object.prototype-safe defaults
- **WHEN** an operationId or server tool name that is also an Object.prototype member name, such as toString or constructor, has no own entry in a page's trust record
- **THEN** the page shows it at DEFAULT_TRUST and, after the admin trusts or classes it and ticks, submits the same overlay entry as for any other name without an error.

### Requirement: A changed ref is found by tool name and worded as old to new
`changedRefs(before, after)` SHALL return one `RefChange` `{ tool, from, to }` for each tool name present in both views whose `ref` is non-null in both and differs, sorted by `tool`, with `effect` `{ from, to }` only when the tool's effect changed (`from` the entry of the optional `effectsBefore` map, else the before view's, `to` the after view's); a tool in one view only, a `null` ref and an equal ref SHALL give none, so a first approval gives `[]`. `approvedEffects(surface)` SHALL map each tool name of a readable raw approved surface to its effect, and be empty otherwise. `refNoticeText(changes)` SHALL be `null` for `[]`, else `Refs changed: ` followed by `<from> → <to>` joined by `, ` and `. Grants and flows still name the old refs.`.

#### Scenario: Changed refs are found by tool name and worded as old to new
- **WHEN** rows CH1 to CH8, AE1 and NT1 to NT3 of test-plan.md § Ref rows run
- **THEN** CH1 gives one change, `create_payment` from `ledger.create_payment@1` to `@2`; CH2 gives `create_payment` then `list_vendors` whatever the order of `after`; CH3 and CH4 (a first approval) give `[]`; CH5 (an added and a removed tool) and CH6 (a `null` ref) give the one bumped tool; CH7 adds `effect` `{ from: "read", to: "pay" }` from the approved effects, CH8 none without them; AE1 gives the map and two empty ones; NT1 is `null`, NT2 and NT3 are the two texts of the plan

### Requirement: A grant is read with its arguments and every page of grants and tool servers is read
`parseGrantRecord(raw)` SHALL read one `{ grant, status }` item of `GET /grants` with the bounds of `parseGrant` and at most 8 `args` `{ arg, op, value }` (`arg` `^[a-z][a-z0-9_]{0,63}$`, `op` `eq`, `lte` or `gte`, `value` a string of at most 256 characters, a finite number or a boolean), and give `null` for anything else. `loadAllGrants(api, signal?)` and `loadAllToolServers(api, signal?)` SHALL read `GET /grants` and `GET /tool-servers` with `limit` 100 and each page's cursor, at most 100 pages, and give `{ grants, complete }` and `{ servers, complete }`, `complete` false only when the 100th page still has a cursor; a page or an item they cannot read SHALL reject `ApiRequestError` 200 `INVALID_RESPONSE` with no item returned, and a failed request SHALL reject with its own error.

#### Scenario: A grant record keeps its arguments and malformed ones are refused
- **WHEN** rows GR1 to GR4 of test-plan.md § Read rows run
- **THEN** GR1 gives the role grant with its three args and no `fingerprints` member; GR2 the user grant scoped `pay-run` / `pay` with status `needs_reconfirm`; each of the 23 variants of GR3 is `null`; GR4's five boundary values are not

#### Scenario: Every page is read, a hundred pages are the bound and a bad item rejects
- **WHEN** rows LG1 to LG6 and TS1 to TS4 of test-plan.md § Read rows run
- **THEN** LG1 gives `grant_1`, `grant_2`, `grant_3` and `complete` `true` after two calls (`limit` 100, then with `cursor` `c2`, both with the signal); LG2 and TS3 make 100 calls and give `complete` `false`; LG3, LG5 and TS2 reject `INVALID_RESPONSE`; LG4 rejects with the `ApiRequestError` 500 it was given; LG6 passes an `AbortSignal`; TS1 gives `ledger` and `acme` after two calls; TS4 rejects `ApiRequestError` 401 `UNAUTHENTICATED` after one fetch of `/api/v1/tool-servers?limit=100`

### Requirement: The plan copies any step grants and lists node grants as update the flow first
`copyPlan(grants, changes)` SHALL put each non-revoked grant whose `tool` equals a change's `from` into `copy` when its scope is `any_step` and into `flowFirst` when it is `node`, each with the change's `to`, in the order of `grants`, except that a grant on a change that has an `effect` goes into `effectChanged` with that effect, whatever its scope (D49: it is never copied); no other grant is listed. `copyGrantBody(grant, to)` SHALL return `{ subject, tool: to, scope: { kind: "any_step" }, args }` with fresh copies of the subject and every argument, and throw `RangeError` for a `to` that is not a tool ref.

#### Scenario: The plan copies any step grants and lists node grants as update the flow first
- **WHEN** rows CP1 to CP4 and CB1 to CB3 of test-plan.md § Copy rows run
- **THEN** CP1 gives `copy` `grant_1`, `grant_2`, `grant_6` and `flowFirst` `grant_3` (not the revoked `grant_4`, the unrelated `grant_5` or the new `grant_7`); CP2 and CP3 give empty lists; CP4 puts `grant_1` and `grant_3` (any step and node) in `effectChanged`, `grant_6` in `copy`; CB1 and CB2 give the two bodies of the plan, CB1's sharing nothing with the grant; CB3 throws `RangeError`

### Requirement: A copy is one request per grant, in order, and every refusal is reported
`copyGrants(api, plan, keyOf)` SHALL send one `POST /grants` for each `plan.copy` entry, in order, with the body of `copyGrantBody` and the header `Idempotency-Key` `keyOf(grantId, to)`, and give one `CopyOutcome` each: `ok: true` with `newId` for an answer holding a grant id, else `ok: false` with `reason` the `details.reason` of a 422 `OPERATION_REFUSED` when it matches `^[a-z][a-z0-9_]{0,63}$`, else the error code when it is upper-case words, else `request_failed`, and `INVALID_RESPONSE` for an answer without a readable id; it SHALL send nothing for an unusable key (`request_failed`) and never reject. `carryKeys(newKey)` SHALL return a `keyOf` that calls `newKey` once for each distinct `(grantId, to)` and repeats that key, and throws `RangeError` for a key that is not 1 to 128 characters of `!` to `~`.

#### Scenario: A copy sends one request per grant and reports a refusal without stopping
- **WHEN** rows CG1 to CG4 and CK1 to CK3 of test-plan.md § Copy rows run against a recording fake
- **THEN** CG1 records three posts in order with the keys `k-grant_1-ledger.create_payment@2`, `k-grant_2-…`, `k-grant_6-…` and gives `ok` (`newId` `grant_n1`), `arg_unknown`, `ok`; CG2 gives `OPERATION_REFUSED` twice, `role_unknown`, `IDEMPOTENCY_KEY_REUSED`, `INTERNAL`, `FORBIDDEN`, `request_failed` and `INVALID_RESPONSE` twice; CG3 sends nothing for three bad keys; CG4 gives `[]`; CK1 gives `n1`, `n1`, `n2`, `n3` after three `newKey` calls, CK2 throws `RangeError` three times, CK3 gives two keys

### Requirement: The carry result lines, notes and run are fixed
`REF_CARRY_NAMES` SHALL hold the ten texts of test-plan.md § Names and `REF_MARKERS` the two markers, both frozen. `fillRefText(template, values)` SHALL replace each `{key}` that is an own key of `values`, once and literally. `carryView(plan, outcomes, complete)` SHALL give `lines`: one `copied` or `refused` line per outcome, then one `flowFirst` line (`{tool}` the new ref) per `flowFirst` entry, then one `effectChanged` line (`Effect changed: {old} → {new}; grant it again on the Grants page: {grant} ({tool}).`) per `effectChanged` entry, `{grant}` being `grantLabel` (`role author · any step`, `user u_bob · pay-run / pay`); `empty` the `none` text when there is no line, else `null`; `incomplete` the `incomplete` text when `complete` is false, else `null`; `deploy` true when an outcome is `ok`; it SHALL throw `RangeError` unless the outcomes follow `plan.copy`. `carryGrants(api, changes, keyOf, signal?)` SHALL read all grants, plan, copy and give that view, rejecting only when the grants cannot be read, before any post.

#### Scenario: The lines, notes and the whole carry read as fixed texts
- **WHEN** rows FT1 to FT3, GL1, CV1 to CV5 and CR1 to CR4 of test-plan.md § View rows run
- **THEN** FT2 keeps `$& {to} $1` literal; CV1 gives four lines ("Created ledger.create_payment@2 for role author · any step.", "Not created for user u_bob · any step: arg_unknown.", a second "Created …", "Update the flow first: role author · pay-run / pay (ledger.create_payment@2).") and `deploy` `true`; CV2 gives no line and `empty` "No grant names the old refs."; CV3 gives `incomplete` "Only the first 10,000 grants were read." and `deploy` `false`; CV4 throws `RangeError` twice; CV5 gives two lines "Effect changed: read → pay; grant it again on the Grants page: <grant> (ledger.create_payment@2).", no copy line and `deploy` `false`; CR1 gives CV1 after two reads and three posts, CR2 rejects with the 403 and makes no post, CR3 gives CV2 with no post, CR4 posts once, for `list_vendors`, and lists the two grants on `create_payment` as effect changed

### Requirement: A grant's ref is current, superseded or waiting by the server that lists its tool
`refState(tool, servers)` SHALL read the server id as the text before the first `.` and the tool name as the text between it and the last `@`, and give `null` unless a listed server whose state is not `pending` lists a tool of that name with a non-null ref; then, for an `approved` server, `current` for an equal ref and `superseded` otherwise, and for a `drifted` server `waiting` for an equal ref and `superseded` otherwise. `REF_MARKERS` SHALL give "superseded" and "waiting for approval".

#### Scenario: A ref is current, superseded or waiting by the server that lists it
- **WHEN** rows RS1 and RS2 of test-plan.md § Ref rows run
- **THEN** `ledger.create_payment@2` is `current` and `@1` `superseded` on the approved `ledger`; `acme.lookup_vendor@1` is `waiting` and `@2` `superseded` on the drifted `acme`; `crm.find_customer@1`, a pending, an unlisted and a null-ref server's tool, `plain@1`, `ledger.create_payment`, `.x@1`, `ledger.@1`, `ledger.create.payment@2`, `__proto__.x@1` and any ref against `[]` are `null`

### Requirement: The carry panel is thin and the Servers page keeps its pins
`RefCarryPanel.tsx` SHALL call `carryGrants(`, `carryKeys(` and `refNoticeText(`, use `tools-note` paragraphs, `aria-disabled` on its button, a `ul` named by `aria-label` `REF_CARRY_NAMES["listName"]`, `ErrorPanel` and a `Link`, and hold no `tools-feedback`, `data-tone`, `useId` or `surface`. `ServersPage.tsx` SHALL hold `<RefCarryPanel`, one `className="tools-feedback"`, one `data-tone="primary"`, one `<ConfirmDialog`, `surface={` once, no `useId` and no `loadToolServer(`; `ref-carry.ts` SHALL import neither `react` nor `./grants.ts`; the sources SHALL pass the five scanners (`[]`).

#### Scenario: The panel and the Servers page source keep every pin
- **WHEN** `ref-carry-pages.test.ts` reads the sources of test-plan.md § Source rows SP1, SP2, SP5 and SP6
- **THEN** SP1, SP2 and SP5 hold, the scanners give `[]` on `RefCarryPanel.tsx` and `ServersPage.tsx`, and a `ServersPage.tsx` copy with a second `className="tools-feedback"` is found

### Requirement: The ref marker is thin and the Grants page keeps its pins
`RefMarker.tsx` SHALL be a `span` with `data-slot="ref-marker"`, `data-state` and `REF_MARKERS[`, never a `data-slot="badge"` element, `Badge` or `data-tone`. `GrantsPage.tsx` SHALL hold `<RefMarker`, `refState(` and `loadAllToolServers(createApiClient()` (never `browserSession.api`, so a 401 does not end the session), keep `grantTextWithBadge(`, `<div className="min-w-0">` and one `className="tools-feedback"`, and hold no `data-tone="primary"`, `people/` or `ConfirmDialog`; both files SHALL pass the five scanners.

#### Scenario: The marker and the Grants page source keep every pin
- **WHEN** `ref-marker-pages.test.ts` reads the sources of test-plan.md § Source rows SP3, SP4 and SP6
- **THEN** SP3 and SP4 hold, the scanners give `[]` on `RefMarker.tsx` and `GrantsPage.tsx`, and a `RefMarker.tsx` copy with `data-slot="badge"` is found

### Requirement: The server page offers the copy after an approval that changed refs
After a successful approval, when `refNoticeText(changedRefs(view, answer, approvedEffects(approvedSurface)))` is not `null`, the region "Surface" SHALL show that text as a paragraph (class `tools-note`, never a second `tools-feedback`), the button "Create the same grants for the new refs" and, after a press, the list "Copied grants" of the `carryView` lines, its `empty` and `incomplete` notes and, when `deploy` is true, the link "Deploy on Policies" to `/admin/policies`; a failed grants read SHALL show the `ErrorPanel` alert and create nothing. Nothing SHALL be requested before the press and no grant SHALL be revoked or edited; an approval that changed no ref (a first approval is one) SHALL show none of this. Steps: test-plan-browser.md.

#### Scenario: Approving a bumped surface offers the copy and reports one line per grant
- **WHEN** the steps of test-plan-browser.md § Approve run (the drifted `ledger` whose two tools bump, `list_vendors` from `read` to `write`, an approval, then the button over six grants; a first approval of a pending server; a 403 on `GET /grants`)
- **THEN** after "Surface approved." the paragraph reads the NT3 text, the button shows, the list "Copied grants" has 0 matches and `GET /grants` 0 hits; after the press the list has four lines in order (created `create_payment@2`, `arg_unknown`, update the flow first, "Effect changed: read → write; grant it again on the Grants page: role author · any step (ledger.list_vendors@2)."), `POST /grants` has 2 hits with the two bodies and two distinct keys, none for `ledger.list_vendors@2`, no `DELETE`, `PUT` or `PATCH` was sent and the link "Deploy on Policies" has `href` `/admin/policies`; a first approval shows no "Refs changed" text or button and no `GET /grants`; the 403 shows one alert containing "dec_1" and no list, link or `POST /grants`

### Requirement: The Grants list marks superseded and waiting refs without a second badge or a new alert
The Grants page SHALL read `GET /tool-servers` (all pages) beside its other reads and, after the status `Badge` of a row, show `RefMarker` for `refState(grant.tool, servers)` `superseded` or `waiting` with the text of `REF_MARKERS`; when that read fails (a 401 included, which SHALL NOT end the session) it SHALL show no marker and no `alert` and leave every other part of the page as it is. The status `Badge` SHALL stay a row's only `[data-slot="badge"]`.

#### Scenario: Superseded and waiting refs are marked beside the one badge
- **WHEN** the steps of test-plan-browser.md § Grants markers and failed reads, `test_superseded_and_waiting_refs_are_marked_beside_the_badge` (four grants, `/tool-servers` in two pages)
- **THEN** the row of `ledger.create_payment@1` has one `[data-slot="badge"]` (`data-tone` `success`) and one `[data-slot="ref-marker"]` reading "superseded"; the row of `acme.lookup_vendor@1` one marker reading "waiting for approval"; the rows of `ledger.create_payment@2` and `crm.find_customer@1` no marker; `/tool-servers` has 2 hits, both with `limit` `100`, the second with `cursor` `s2`

#### Scenario: A failed server read leaves the Grants page as it was
- **WHEN** the steps of test-plan-browser.md § Grants markers and failed reads run with `/tool-servers` answering 403 (`test_a_failed_server_read_shows_no_marker`), then 500 with `/blocks` and `/grants` also failing (`test_a_failed_server_read_adds_no_alert`), then 401 with no session (`test_an_unanswered_server_read_does_not_end_the_session`)
- **THEN** the rows show their text and one badge each, `[data-slot="ref-marker"]` has 0 matches, the page has 0 alerts and the URL still ends `/admin/grants`; in the error state the page has exactly 2 alerts, the options of "Tool" are exactly `["Choose a tool"]` and "Create grant" has `aria-disabled` `true`

### Requirement: Trust table controls shrink until their values cannot be read — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Trust table controls shrink until their values cannot be read
- **WHEN** the Register page's operations table is shown at 1366x860, or the operations table or the Tool settings table is shown at 390x844
- **THEN** every Effect select, Data class select and Tool name input in that table is at least 128 px wide, so its chosen value (Not set, public, private, Proposed, Skip, a tool name) reads in full; the table may scroll sideways inside its own box, and the page itself still has no horizontal scroll
