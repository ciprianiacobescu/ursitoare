# profile-editing Specification

## Purpose
Editing model aliases without surprising a flow's owner: six routes, the differ at every move, an owner-team confirmation for what needs one, and the fragment for editing profiles.

## Requirements

### Requirement: Migration 0675 stores one held version per flow and ref, written once and deleted
Migration `0675_llm_confirmation.sql` SHALL create `ursitoare.llm_flow_confirmation` (design.md decision 1) with primary key `(tenant_id, flow_id, kind, ref)`, a foreign key to the flow, forced row level security and the isolation policy of `0480_credentials.sql`. The app role SHALL hold SELECT, INSERT and DELETE and no UPDATE.

#### Scenario: Migration 0675 stores one held version per flow and ref, written once and deleted
- **WHEN** rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
- **THEN** M1 finds version 675 named `llm_confirmation` and `checkTenancyCatalog` `[]`; M3 fails `23505`; M4 fails `23514` five times and accepts a 100-character ref; M5 fails `23503` twice; M6 fails `42501` four times and deletes 0 rows as B and 1 as A

### Requirement: A hold, a confirmation and a release each change one row and append one event
`holdTx` SHALL insert a row when the flow, kind and ref have none (`true`), keep an existing row (`false`) and append `llm.confirmation_held`. `confirmTx` SHALL delete the row, read the alias head in the same transaction, append `llm.confirmed` and answer `{ from, to }` (`null` and no event without a row). `releaseTx` SHALL delete the row when its held version equals the given version and append `llm.confirmation_released`. `createConfirmationReader` SHALL answer, through U67's `ConfirmationReader` and in one SQL statement, a flow's held version else the head read in that statement (`null` when neither exists). A bad kind, ref or version SHALL be `ProfileError` `PROFILE_INVALID` `{ field, reason: "bad_value" }` with no row and no event.

#### Scenario: A hold, a confirmation and a release each change one row and append one event, and the reader answers held versions only
- **WHEN** rows C1 to C10 of `test-plan.md` § Confirmation rows run in tenants A and B
- **THEN** C1 answers `true` then `false`; C2 and C3 read `1`, `2`, `null`, `null`, `1` and a two-flow map; C10 reads `1` and `1` across a release; C4 answers `{ from: 1, to: 2 }` then `null`; C5 answers `false` then `true`; C6 reads `2`, `1`, `null`, `null`, `null`; C8 rolls back row and event; C9 throws four `PROFILE_INVALID` and SQLSTATE `23503`; each event is as listed

### Requirement: The profiles fragment lets admins and authors edit profiles and nobody else
`src/llm/policy/profiles.cedar` SHALL hold the permits `llm-profiles-edit-admin` and `llm-profiles-edit-author` for `edit_profile`, roles `tenant_admin` and `author`, and SHALL contain no backslash, no `context` and no `args`. No shipped fragment SHALL permit `invoke_llm`.

#### Scenario: The profiles fragment lets admins and authors edit profiles and nobody else
- **WHEN** rows F1 to F5 of `test-plan.md` § Fragment rows run over the shipped fragments
- **THEN** F1 reads the exact text; F2 finds the platform source; F3 allows an admin and an author with their reason ids and denies an approver, an auditor and a user with no role; F4 denies `invoke_llm` to an author and an admin; F5 lists `edit_profile` for an author, finds no `\`, `context` or `args` and answers `false` from `usesWholeArgs` twice

### Requirement: The differ reads every non-draft version through the effective profile rule
A flow SHALL use profile ref `name@alias` when a version whose state is not `draft` holds an `llm.extract`, `llm.generate`, `llm.decide` or `agent` node with `effectiveProfileRef(node).key` equal to it (neither field means `default@production`); model alias `X` when such a ref resolves, through the flow's held version else the head, to a profile version over `X`; provider `Q` when that resolution reaches `Q`. `usedBy` SHALL list, in flow-id order, each flow that uses a change with the `AuthorityDiff` of each of its non-draft versions on its own, before and after, the change as subject and no reconfirmations, combined as the OR of the flags (and `widens`), the sorted union of the items and the OR of `needsOwnerConfirmation`, with the `diffHash` of the subject; `diffForFlow` SHALL answer that diff for one flow (all flags `false` for a flow that does not use it). An unresolved ref SHALL count as unresolved. `behaviourDigest` SHALL be the sha256 hex of the stable text of `{ modelAlias, model, params, schemaRetries, onJournalMismatch }`. A failing catalogue, tool list or reader SHALL reject with its own error.

#### Scenario: The differ reads every non-draft version through the effective profile rule and a failing dependency fails the move
- **WHEN** rows D1 to D9 of `test-plan.md` § Differ rows run
- **THEN** D1 gives the listed hosts, credentials, residency and digests `B1`, `B2`, `B3`; D2 lists `["rf-1-core", "triage-reads"]` or `[]` per change and never `draft-only`, `pay-once` or `triage-named`; D3 to D6 give the flags, items and hashes (`widens_residency` `["us_llm/us"]` `D12`; none `D14`; `guards_consequential` `["classify"]` `D15` and `DP`; `["fake_llm/us"]` `DR`); D7 judges a held flow from its held version; D8 rejects with the injected error object; D9 lists `split-residency` with `widens_residency` although its older version runs where the move sends the newer

### Requirement: Model aliases are listed, created and versioned with the provider's region read-only
`GET /api/v1/models` (`read_registry`) SHALL page the aliases as `{ alias, currentVersion, providerId, region, model, snapshot, price, retireOn, versions, updatedBy, updatedAt }` of the head, `region` being the provider's and `versions` a count. `POST /api/v1/models` (`edit_profile`) SHALL create version 1 and answer 201 with that item and `firstBinding: []`; its body schema SHALL refuse every member but `alias`, `providerId`, `model`, `snapshot`, `price` and `retireOn`, so a `region` is a 400. `POST /api/v1/models/{alias}/versions` (`edit_profile`) SHALL add a version and leave the head. Store refusals SHALL map to `VALIDATION_FAILED`, `ALREADY_EXISTS`, `NOT_FOUND` and `OPERATION_REFUSED` `provider_disabled`; a principal without the action SHALL get 403 `FORBIDDEN` and one `authz.denied` event; no body holds a key, a prompt or a reference.

#### Scenario: Model aliases are listed, created and versioned with the provider's region read-only
- **WHEN** rows A1 to A6 of `test-plan-routes.md` § Model rows run
- **THEN** A1 lists `haiku-fast` for carol, alice and walt (200), refuses ada (403) and lists `[]` for mallory; A2 creates `sonnet-big` (201); A3 answers 400, 409, 404, 422, 400, 400, 400 as listed and writes nothing; A4 answers 201 `{ alias: "haiku-fast", version: 6 }` with the head at 1 and 404 for `nope`; A5 replays and refuses by key; A6 pages two aliases

### Requirement: A model alias move holds what needs confirmation and clears what no longer does
`PUT /api/v1/models/{alias}/current` (`edit_profile`) SHALL, in one transaction under `lockMovesTx`, move the head and judge each flow that uses the alias from its effective version `E` (its held version, else the old head) to the new head `T`: no row and the diff has `needsOwnerConfirmation` gives a row holding the old head; a row stays while `T` differs from `E` and the diff needs confirmation, and is released with `E` when `T` equals `E` or the diff needs none; no row and no need gives none. It SHALL answer a `MoveResult` listing every flow that uses the alias with its flags, `needsConfirmation` (a row exists after the move) and the diff hash; a move to the current head SHALL change and list nothing; a failure SHALL change nothing. A run started afterwards SHALL pin a flow's held version, else the head.

#### Scenario: A model alias move holds what needs confirmation, clears what no longer does and reports every flow it affects
- **WHEN** rows T1 to T10 of `test-plan-routes.md` § Move rows run on the seeded world
- **THEN** T1 holds `rf-1-core` and `triage-reads` at version 1 (`widens_residency`, `D12`) and pins `[1, "fake_llm", "eu"]` for both; T2 writes no row; T3 holds only `rf-1-core` (`guards_consequential`); T4 and T5 release both rows, T6 keeps them; T7 lists nothing; T8 refuses four bodies; T9 replays; T10 answers 500 `INTERNAL` and changes nothing

### Requirement: A confirmation by the owner team ends a hold and later benign moves are not held
`POST /api/v1/flows/{flowId}/llm-confirmations` (`edit_flow` on the flow) with `{ kind, ref, to }` (`to` an integer from 1, the head the owner saw) SHALL, under `lockMovesTx`, delete the flow's row, append `llm.confirmed` with the hash from the held version to the head and answer `{ kind, ref, from, to }`; with no row it SHALL answer 422 `OPERATION_REFUSED` `{ reason: "nothing_pending" }`, and with a row but a head other than `to` 409 `IN_USE` `{ reason: "head_moved" }`, keeping the row and appending no event. The flow SHALL then resolve to the head. A principal outside the owner team SHALL get 403 and one `authz.denied` event; an unknown flow 404.

#### Scenario: A confirmation by the owner team ends a hold and a later benign move is not held
- **WHEN** rows U1 to U6 of `test-plan-routes.md` § Confirm rows run after T1
- **THEN** U1 answers `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 2 }` for alice; U2 pins version 2 for `rf-1-core` and 1 for `triage-reads`; U3 moves to version 3 with no row for `rf-1-core`; U4 refuses bob and walt (403); U5 answers 422, 404 and three 400s; U6 refuses `to: 2` with 409 `head_moved` at head 3, keeping the row, then confirms with `to: 3`

### Requirement: The confirmation list shows a flow's held changes
`GET /api/v1/flows/{flowId}/llm-confirmations` (`read_flow` on the flow) SHALL answer `{ items }` of `{ kind, ref, heldVersion, headVersion, flags, heldBy, heldAt }`, ordered by kind and ref, `flags` being the true flags of the diff from the held version to the head; an unknown flow SHALL be 404 and a principal outside the owner team 403.

#### Scenario: The confirmation routes list a flow's held changes and confirm one for the owner team only
- **WHEN** rows N1 to N4 of `test-plan-routes.md` § List rows run
- **THEN** N1 lists the `model_alias` row with `["widens_residency"]`; N2 lists `[]` after the confirmation; N3 answers 404 twice; N4 answers 403 for bob and carol

### Requirement: Moves and confirmations of a tenant run one at a time
`lockMovesTx` SHALL take `pg_advisory_xact_lock(hashtextextended('ursitoare:llm_confirm:' || tenant, 0))` first in every move and confirmation, so the final rows equal those of one serial order.

#### Scenario: Moves and confirmations of a tenant run one at a time
- **WHEN** rows X1 and X2 of `test-plan-routes.md` § Race rows run
- **THEN** X1 shows the move waiting on a not-granted advisory lock while the test holds it and answering as T1 after release; X2 ends five times with one of the two listed outcomes, the head at 1 and no `triage-reads` row

### Requirement: The public document lists the four paths and the routes are defined without a database
`main` SHALL register the two route files after the flow routes, defining the six operations of design.md decision 6 whether or not a database is configured, and `docs/api/openapi.json` SHALL list the four new paths with those operations, actions and errors and no property named `prompt`, `value`, `serviceId`, `secret` or `token`.

#### Scenario: The public document lists the four paths with their actions and the routes are defined without a database
- **WHEN** rows Q1 and Q2 of `test-plan-routes.md` § Document rows run
- **THEN** Q1 finds the served and committed documents equal, the four paths, six operation ids, the actions and the six errors of `post_api_v1_models`; Q2 finds the six method and path pairs on a `main` with no database and `[]` from `unregisteredRouteErrors`
