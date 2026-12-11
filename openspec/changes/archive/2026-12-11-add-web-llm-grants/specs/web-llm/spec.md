## Purpose

The Alias grants section of the Models page: an admin lets a role or a user call one model alias and sees, for each grant, whether the policy deploy that makes it take effect has happened.

## ADDED Requirements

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
