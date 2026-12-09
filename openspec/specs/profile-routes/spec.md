# profile-routes Specification

## Purpose
Saving profile versions and moving profile aliases with the same judgment, hold and confirmation as a model alias move, and the first binding of an alias.

## Requirements

### Requirement: A first binding is recorded with its flows and an event lists at most fifty of them
`recordFirstBindingTx` SHALL append `llm.first_binding` (actor the caller, target `{ kind: "node_profile", id: name }`, payload `{ name, alias, version, flows, count }`) in the caller's transaction for a non-empty flow list and append nothing for an empty one; `flows` SHALL hold at most `AUDITED_FLOWS_MAX` (50) entries, the first ones in the given order, and `count` the full number; a rollback SHALL remove the event.

#### Scenario: A first binding is recorded with its flows and an event lists at most fifty of them
- **WHEN** rows B1 to B3 of `test-plan.md` § First-binding store rows run
- **THEN** B1 appends one event listing two flows with `count` 2; B2 appends one event listing `f-01` to `f-50` with `count` 51; B3 appends none for an empty list and none after a rollback

### Requirement: Profile versions are saved and aliases move, a first binding at once
`GET /api/v1/profiles` and `GET /api/v1/profiles/{name}` (`read_registry`) SHALL answer as design.md decision 1; `POST /api/v1/profiles/{name}/versions` (`edit_profile`) SHALL store the next version (a new name creates the profile and moves no alias) and answer 201 `{ name, version }`; `PUT /api/v1/profiles/{name}/aliases/{alias}` (`edit_profile`) SHALL, in one transaction under `lockMovesTx`, move the head and settle each flow that names `name@alias` as `settleMoveTx` does (a row for the old head when the diff has `needsOwnerConfirmation`, released when the new head equals the held version or the diff needs none), answering a `MoveResult` with `kind` `profile`, `authorityChange` (any `widens_residency`), `guardsConsequential` (any `guards_consequential`) and `affectedFlows`; a move to the current head SHALL change and list nothing. When the alias is absent (a first binding) the move SHALL take effect at once, write no row, answer `from: null` and list each flow that names the ref with its flags, `needsConfirmation` false and `firstBinding` true, and `recordFirstBindingTx` SHALL append the event. Store refusals SHALL map as design.md decision 1; a principal without the action SHALL get 403 `FORBIDDEN` and one `authz.denied` event; no body holds a key, a prompt or a reference.

#### Scenario: Profile versions are saved, aliases move, a first binding takes effect at once and a guard change is held
- **WHEN** rows P1 to P8 of `test-plan.md` § Profile rows run on the seeded world
- **THEN** P1 lists `careful`, `default`, `fast`; P2 reads `default` with two versions and 404 for `nope`; P3 answers 201 `{ name: "default", version: 3 }` and `{ name: "brand-new", version: 1 }` with `production` still at 1; P4 moves `careful` to 2 with `affectedFlows` `[]`; P5 moves `default` to 2, holds `rf-1-core` at 1 for `guards_consequential` (`DP`) and lists `triage-reads` with no flag and no row; P6 binds `fast@production` with `from: null`, `triage-named` flagged `widens_residency` with `firstBinding: true`, no row and one `llm.first_binding` event, and binds `default@candidate` with `affectedFlows` `[]` and no such event; P7 answers 404, 404, 400, 404 and 400 as listed and writes nothing; P8 answers 403 twice

### Requirement: A profile row is listed and confirmed like a model alias row
The confirmation list and the confirmation route of `add-profile-editing` SHALL list and confirm a row of kind `profile` and ref `name@alias` written by a profile move: the list SHALL show the flags of the diff from the held version to the head, the confirmation, whose body is `{ kind, ref, to }`, SHALL delete the row, append `llm.confirmed` with the hash of that diff and answer `{ kind, ref, from, to }`, and the flow SHALL then resolve to the head.

#### Scenario: A profile row is listed and confirmed by the owner team like a model alias row
- **WHEN** row K1 of `test-plan.md` § Confirm rows runs after P5
- **THEN** the list shows the `profile` row with `["guards_consequential"]`, the confirmation answers `{ from: 1, to: 2 }` with `DP` in its event and leaves no row, the list is then empty and `rf-1-core` pins profile version 2 with `params` `{ temperature: 0.2 }`

### Requirement: A profile alias move waits for the tenant's move lock
The profile alias move SHALL take `lockMovesTx` before any write, so it runs one at a time with every other move and confirmation of the tenant.

#### Scenario: A profile alias move waits for the tenant's move lock
- **WHEN** row X3 of `test-plan.md` § Lock rows runs
- **THEN** the move is seen waiting on a not-granted advisory lock while the test holds it, and its answer after release equals P5's

### Requirement: The public document lists the four profile paths and the routes are defined without a database
`main` SHALL register `registerProfileRoutes` beside the model routes, defining the four operations of design.md decision 1 whether or not a database is configured, and `docs/api/openapi.json` SHALL list the four paths with those operations, actions and errors and no property named `prompt`, `value`, `serviceId`, `secret` or `token`.

#### Scenario: The public document lists the four profile paths and the routes are defined without a database
- **WHEN** rows Q1 and Q2 of `test-plan.md` § Document rows run
- **THEN** Q1 finds the served and committed documents equal, the four paths and operation ids, `read_registry` twice, `edit_profile` twice and the five errors of the alias move; Q2 finds the four method and path pairs on a `main` with no database and `[]` from `unregisteredRouteErrors`
