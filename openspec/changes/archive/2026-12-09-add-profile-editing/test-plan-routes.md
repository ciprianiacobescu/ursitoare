# Test plan: model routes, moves, confirmations and the document

Fixtures, `D*` hashes and `CLOCK` are those of `test-plan.md`.

## Rig

As `src/api/credential-routes.test.ts`: `seedTwoTenants`, `seedEditingWorld`, `createTestSession` per actor (`carol`, `alice`, `bob`, `walt`, `ada`; `mallory` for B), `buildServer`, `installPep` over `createPolicyEngine({ srcDir: defaultSrcDir() })`, the two `register...` functions with `{ pool: db.appPool, clock: CLOCK, engineKey: 64 × "k", catalogueFor: async () => editingCatalogue() }`, requests by `server.inject` with the cookie, `x-csrf-token` on writes and an optional `idempotency-key`. The pool holds 4 connections: a request holds one for its transaction and one at a time for the diff's reads, so two at once need 4. `PIN(ref, flow)` is a pin read as in `test-plan.md`; `STATE()` is `{ rows, events }` read as there. `MR(...)` is a `MoveResult`; `AF(flow, flags, needs, hash)` is `{ flowId, flags, needsConfirmation: needs, diffHash: hash }`.

## Model rows (`A`)

| Row | Request | Answer |
|---|---|---|
| A1 | `GET /api/v1/models` as carol, alice and walt; as ada; as mallory | 200 `{ items: [{ alias: "haiku-fast", currentVersion: 1, providerId: "fake_llm", region: "eu", model: "fake-haiku", snapshot: "fake-haiku-2026-12-01", price: P1, retireOn: null, versions: 5, updatedBy: carol, updatedAt: U0 }], next_cursor: null }` three times; 403 `FORBIDDEN`; 200 `{ items: [], next_cursor: null }` |
| A2 | alice `POST /api/v1/models` `{ alias: "sonnet-big", providerId: "fake_llm", model: "fake-sonnet", snapshot: "fake-sonnet-2026-12-01", price: P1, retireOn: "2027-03-01" }` | 201 `{ alias: "sonnet-big", currentVersion: 1, providerId: "fake_llm", region: "eu", model: "fake-sonnet", snapshot: "fake-sonnet-2026-12-01", price: P1, retireOn: "2027-03-01", versions: 1, updatedBy: alice, updatedAt: U0, firstBinding: [] }`; one event `llm.model_alias_created` |
| A3 | the A2 body with `region: "us"`; with `alias: "haiku-fast"`; with `providerId: "nope"`; after `UPDATE ursitoare.llm_provider SET state = 'disabled' WHERE llm_provider_id = 'us_llm'` as the owner pool (as `add-model-profiles` row Z6); with `alias: "Bad"`; with `price.currency: "usd"`; with `retireOn: "2026-02-30"` | 400 `VALIDATION_FAILED` fields `[{ field: "body/region", message: "must NOT have additional properties" }]`; 409 `ALREADY_EXISTS` details `{ kind: "model_alias", name: "haiku-fast" }`; 404 `NOT_FOUND` details `{ providerId: "nope", reason: "missing" }`; 422 `OPERATION_REFUSED` details `{ reason: "provider_disabled", providerId: "us_llm" }`; 400 with field `body/alias`; 400 with field `body/price/currency`; 400 with `[{ field: "body/retireOn", message: "bad_value" }]`; after each the aliases and events are as before |
| A4 | alice `POST /api/v1/models/haiku-fast/versions` `{ providerId: "us_llm", model: "fake-haiku", snapshot: "us-haiku-2026-12-20", price: P1 }`; the same for `nope` | 201 `{ alias: "haiku-fast", version: 6 }`, the head still 1, one event `llm.model_alias_version_added`; 404 `NOT_FOUND` details `{ modelAlias: "nope" }` |
| A5 | the A2 request twice with `idempotency-key` `k1`; then with `k1` and another `snapshot` | 201 twice, the second with header `Idempotent-Replayed: true` and the same body; one alias and one event; 422 `IDEMPOTENCY_KEY_REUSED` |
| A6 | after A2, `GET /api/v1/models?limit=1`, then its `next_cursor` | the item `haiku-fast` with a cursor; then `sonnet-big` with `next_cursor` `null` |

## Move rows (`T`; each starts on a fresh seeded world unless it says "after Tn"; carol moves)

| Row | Request | Answer and state |
|---|---|---|
| T1 | `PUT /api/v1/models/haiku-fast/current` `{ version: 2 }` | 200 `MR("haiku-fast", "haiku-fast", "model_alias", from 1, to 2, authorityChange true, guardsConsequential false, [AF("rf-1-core", ["widens_residency"], true, D12), AF("triage-reads", ["widens_residency"], true, D12)])`, no other flow; rows `rf-1-core` and `triage-reads`, both `model_alias`, `haiku-fast`, 1, `D12`, carol; events `llm.model_alias_moved` (`{ alias: "haiku-fast", from: 1, to: 2 }`), `llm.confirmation_held` for `rf-1-core` then `triage-reads` (payload `{ kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12 }`); `PIN(default@production, rf-1-core)` and `triage-reads` `[1, "fake_llm", "eu"]`, `pay-once` `[2, "us_llm", "us"]`, flow `null` `[2, "us_llm", "us"]` |
| T2 | `{ version: 4 }` | 200 `from` 1, `to` 4, `authorityChange` false, `guardsConsequential` false, `[AF("rf-1-core", [], false, D14), AF("triage-reads", [], false, D14)]`; no row; one event (`llm.model_alias_moved`); `PIN(..., rf-1-core)` `[4, "fake_llm", "eu"]` |
| T3 | `{ version: 5 }` | `authorityChange` false, `guardsConsequential` true, `[AF("rf-1-core", ["guards_consequential"], true, D15), AF("triage-reads", [], false, D15)]`; one row, `rf-1-core` held 1; `PIN(..., rf-1-core)` `[1, "fake_llm", "eu"]`, `triage-reads` `[5, "fake_llm", "eu"]` |
| T4 | after T1, `{ version: 1 }` | `from` 2, `to` 1, `authorityChange` false, `guardsConsequential` false, `[AF("rf-1-core", [], false, D21), AF("triage-reads", [], false, D21)]`; no row; new events `llm.model_alias_moved` and two `llm.confirmation_released` (system actor `profile-editing`, payload `{ kind: "model_alias", ref: "haiku-fast", version: 1 }`) |
| T5 | after T1, `{ version: 4 }` (judged from held version 1: same provider and region) | `from` 2, `to` 4, flags `[]`, `needsConfirmation` false, `D24` for both; no row; two `llm.confirmation_released` |
| T6 | after T1, `{ version: 3 }` | `from` 2, `to` 3, both `AF(..., ["widens_residency"], true, D23)`; both rows unchanged (held 1, `D12`); no new hold or release event; `PIN(..., rf-1-core)` `[1, "fake_llm", "eu"]` |
| T7 | `{ version: 1 }` on head 1 | 200 `from` 1, `to` 1, `authorityChange` false, `guardsConsequential` false, `affectedFlows` `[]`; no row and no event |
| T8 | `{ version: 9 }`; `{ version: 0 }`; alias `nope`; body `{ version: 2, x: 1 }` | 404 `NOT_FOUND` details `{ modelAlias: "haiku-fast", reason: "version" }`; 400 `VALIDATION_FAILED`; 404 details `{ modelAlias: "nope" }`; 400 field `body/x`; head, rows and events unchanged |
| T9 | the T1 request twice with `idempotency-key` `k2` | the same `MR` twice, the second with `Idempotent-Replayed: true`; two rows and one `llm.model_alias_moved` |
| T10 | a server whose `catalogueFor` rejects `new Error("catalogue down")`, the T1 request | 500 `INTERNAL`; the head is 1, no row, no new event |

## Confirm rows (`U`, after T1 unless it says otherwise)

| Row | Request | Answer and state |
|---|---|---|
| U1 | alice `POST /api/v1/flows/rf-1-core/llm-confirmations` `{ kind: "model_alias", ref: "haiku-fast", to: 2 }` | 200 `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 2 }`; one row left (`triage-reads`); one event `llm.confirmed`, actor alice, target `{ kind: "flow", id: "rf-1-core" }`, payload `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 2, diffHash: D12 }` |
| U2 | after U1, the pins | `rf-1-core` `[2, "us_llm", "us"]`, `triage-reads` `[1, "fake_llm", "eu"]` |
| U3 | after U1, carol `PUT .../current` `{ version: 3 }` | `from` 2, `to` 3, `authorityChange` true, `[AF("rf-1-core", [], false, D23), AF("triage-reads", ["widens_residency"], true, D23)]`; one row, `triage-reads` held 1; pins `rf-1-core` `[3, "us_llm", "us"]`, `triage-reads` `[1, "fake_llm", "eu"]` |
| U4 | bob (author of `ops`) and walt `POST` for `triage-reads` (`to: 2`) | 403 `FORBIDDEN` each, with one `authz.denied` event each; the row is kept |
| U5 | alice `POST` for `rf-1-core` again; for `nope`; kind `alias`; `ref` `Bad ref`; `to` missing (all with `to: 2` but the last) | 422 `OPERATION_REFUSED` details `{ reason: "nothing_pending" }`; 404 `NOT_FOUND`; 400 field `body/kind`; 400 field `body/ref`; 400 field `body` |
| U6 | carol `PUT .../current` `{ version: 3 }` (as T6); alice `POST` for `rf-1-core` with `to: 2`; then with `to: 3` | 409 `IN_USE` details `{ reason: "head_moved" }`, both rows kept, no new event; 200 `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 3 }`, one row left (`triage-reads`), one event `llm.confirmed` (actor alice, payload `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 3, diffHash: D13 }`) |

## List rows (`N`)

| Row | Request | Answer |
|---|---|---|
| N1 | after T1, alice `GET /api/v1/flows/rf-1-core/llm-confirmations` | 200 `{ items: [{ kind: "model_alias", ref: "haiku-fast", heldVersion: 1, headVersion: 2, flags: ["widens_residency"], heldBy: carol, heldAt: U0 }] }` |
| N2 | after U1, the same | 200 `{ items: [] }` |
| N3 | alice for `nope`; mallory for `rf-1-core` | 404 `NOT_FOUND` twice |
| N4 | bob and carol (not of the owner team) for `rf-1-core` | 403 `FORBIDDEN` twice |

## Race rows (`X`)

| Row | Step | Result |
|---|---|---|
| X1 | the test opens a transaction with `lockMovesTx` for A and keeps it; carol sends the T1 request; poll `pg_locks` (bounded 20 s, 50 ms apart) for an advisory lock with `granted = false`; commit the test's transaction; await the response | the lock is seen waiting before the response exists; the answer equals T1's `MR`; rows and events as T1 |
| X2 | after T1, alice's confirmation of `rf-1-core` (`to: 2`) and carol's `{ version: 1 }` move sent together, repeated 5 times on fresh worlds | each run ends with exactly one of: confirmation 200 `{ from: 1, to: 2 }`, move 200, one row `rf-1-core`, `model_alias`, `haiku-fast`, held 2; or confirmation 422 `nothing_pending`, move 200, no `rf-1-core` row; the head is 1 and `triage-reads` has no row in both |

## Document rows

| Row | Step | Result |
|---|---|---|
| Q1 | `docs/api/openapi.json` and the served text | equal; four new paths `/api/v1/models`, `/api/v1/models/{alias}/versions`, `/api/v1/models/{alias}/current`, `/api/v1/flows/{flowId}/llm-confirmations`; operation ids `get_api_v1_models`, `post_api_v1_models`, `post_api_v1_models_alias_versions`, `put_api_v1_models_alias_current`, `get_api_v1_flows_flowId_llm_confirmations`, `post_api_v1_flows_flowId_llm_confirmations`; actions `read_registry` (`get_api_v1_models`), `edit_profile` (the three model writes), `read_flow`, `edit_flow`; `x-ursitoare-errors` of `post_api_v1_models` hold `ALREADY_EXISTS`, `IDEMPOTENCY_IN_PROGRESS`, `IDEMPOTENCY_KEY_REUSED`, `OPERATION_REFUSED`, `NOT_FOUND`, `VALIDATION_FAILED`; no schema property is named `prompt`, `value`, `serviceId`, `secret` or `token` |
| Q2 | `main` with `database: { app: null, owner: null }`: `listDefinedRoutes(servers.public)` filtered to the four paths; `unregisteredRouteErrors` | the six method and path pairs with their actions; `[]` |
