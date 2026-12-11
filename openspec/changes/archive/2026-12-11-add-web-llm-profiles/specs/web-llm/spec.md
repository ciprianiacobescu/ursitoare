## Purpose

The Profiles page and the owner-team confirmations: a UI-only admin goes from a model alias to a profile, its first alias binding and the confirmation of a held change with no API-only step.

## ADDED Requirements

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
