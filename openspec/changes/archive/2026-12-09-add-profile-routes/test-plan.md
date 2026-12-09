# Test plan: profile routes, first binding and their confirmation

Files: `src/llm/first-binding.db.test.ts` (B), `src/api/profile-routes.db.test.ts` (P), `src/api/profile-confirm.db.test.ts` (K), `src/api/profile-lock.db.test.ts` (X3) and `src/main.profile-routes.test.ts` (Q). Values: hashes by `stableStringify` and sha256; flags by a scratch reference of the differ's rules over the real `rf-1-core.yaml` and the fixture flows (`design.md` § Verification).

## Fixtures

`seedEditingWorld(db, a, CLOCK)` of `add-profile-editing` (`test/support/profile-editing-seed.ts`) seeds tenant A and returns user ids; tenant B holds `mallory` (`tenant_admin`) only. `CLOCK` is `2026-12-01T10:00:00.000Z`, `U0` `2026-12-01T10:00:00.000000Z`. What the rows rely on:
- Actors: `carol` `tenant_admin`; `alice` `author` of team `finance`; `bob` `author` of `ops`; `walt` `approver`; `ada` `auditor`.
- Flows, all owned by `finance`: `rf-1-core` (validated; nodes `extract` and `classify`, no profile field, so `default@production`; `classify` guards `erp.create_payment@1` (`pay`) and `mail.send@1` (`send`)); `triage-reads` (v1 validated: decide with `profile: default@production` whose cases reach only an `end` node; v2 validated: no LLM node); `triage-named` (validated: extract with `model_profile: fast`); `draft-only` (draft); `pay-once` (no LLM node).
- Provider `fake_llm` (region `eu`); model alias `haiku-fast`, head 1 (`fake_llm`, model `fake-haiku`, snapshot `fake-haiku-2026-12-01`); profiles `default` v1 (defaults) and v2 (`params` `{ temperature: 0.2 }`) with `production` at 1; `careful` v1 (defaults) and v2 (`params` `{ max_tokens: 256 }`) with `production` at 1; `fast` v1 (defaults) with no alias.

`DP` is `adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c` (`profile_version` `default` `production` 1 to 2); `DF` is `adh1_275a1624008d3a5878fe6c0bfc58d5016ccbac128fa0049a73e417910a444a80` (`profile_version` `fast` `production` 0 to 1, the first binding). Rig as `src/api/credential-routes.test.ts`: `createTestSession` per actor, `buildServer`, `installPep` over `createPolicyEngine({ srcDir: defaultSrcDir() })`, `registerProfileRoutes` and the routes of `add-profile-editing` with `{ pool: db.appPool, clock: CLOCK, engineKey: 64 × "k", catalogueFor: async () => editingCatalogue() }`, requests by `server.inject` with the cookie and `x-csrf-token` on writes. `PIN(ref, flow)` is `[modelVersion, providerId, region]` of `resolveProfile({ pool: db.appPool, confirmations: createConfirmationReader(db.appPool) }, a, REF, FLOW)`; `PINP(ref, flow)` is `[profileVersion, params]` of the same pin. `STATE()` is `{ rows, events }`: rows from `SELECT flow_id, kind, ref, held_version, diff_hash, held_by FROM ursitoare.llm_flow_confirmation ORDER BY flow_id, kind, ref`, events from `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type LIKE 'llm%' ORDER BY seq`, after the seed's own events. `MR(...)` is a `MoveResult`; `AF(flow, flags, needs, hash)` is `{ flowId, flags, needsConfirmation: needs, diffHash: hash }`; `CAROL` and `ALICE` are `{ kind: "user", id: <their id> }`.

## First-binding store rows (`B`, `src/llm/confirm.ts`)

| Row | Step | Result |
|---|---|---|
| B1 | `recordFirstBindingTx` for `{ name: "fast", alias: "production", version: 1, flows: [{ flowId: "triage-named", flags: ["widens_residency"] }, { flowId: "rf-1-core", flags: [] }] }` by `ALICE` | one event `llm.first_binding`, actor `ALICE`, target `{ kind: "node_profile", id: "fast" }`, payload `{ name: "fast", alias: "production", version: 1, flows: [the two entries in that order], count: 2 }` |
| B2 | the same with 51 flows `f-01` to `f-51` (flags `["widens_residency"]`) | one event whose `flows` are `f-01` to `f-50` and `count` 51; `AUDITED_FLOWS_MAX` is `50` |
| B3 | the same with `flows: []`; then inside a transaction that throws `abort` after a call with one flow | no event; the rollback leaves no event |

## Profile rows (`P`)

| Row | Request | Answer and state |
|---|---|---|
| P1 | alice `GET /api/v1/profiles` | 200 items `careful` (`aliases` `[{ alias: "production", version: 1 }]`, `latestVersion` 2), `default` (same, 2), `fast` (`aliases` `[]`, 1) |
| P2 | `GET /api/v1/profiles/default`; `/nope` | 200 `{ name: "default", versions: [{ version: 1, modelAlias: "haiku-fast", params: {}, schemaRetries: 2, onJournalMismatch: "fail", notes: null, createdBy: carol, createdAt: U0 }, { version: 2, ..., params: { temperature: 0.2 } ... }], aliases: [{ alias: "production", version: 1 }] }`; 404 details `{ name: "nope" }` |
| P3 | alice `POST /api/v1/profiles/default/versions` `{ modelAlias: "haiku-fast", params: { max_tokens: 512 }, schemaRetries: 3, notes: "third" }`; `POST /api/v1/profiles/brand-new/versions` `{ modelAlias: "haiku-fast" }` | 201 `{ name: "default", version: 3 }`, `production` still 1, event `llm.profile_version_created` payload `{ name: "default", version: 3, modelAlias: "haiku-fast" }`; 201 `{ name: "brand-new", version: 1 }` with no alias |
| P4 | carol `PUT /api/v1/profiles/careful/aliases/production` `{ version: 2 }` | 200 `MR("careful", "production", "profile", from 1, to 2, authorityChange false, guardsConsequential false, [])`; no row; the pin of `careful@production` has profile version 2 and `params` `{ max_tokens: 256 }` |
| P5 | `PUT .../profiles/default/aliases/production` `{ version: 2 }` | `from` 1, `to` 2, `authorityChange` false, `guardsConsequential` true, `[AF("rf-1-core", ["guards_consequential"], true, DP), AF("triage-reads", [], false, DP)]`; one row `rf-1-core`, `profile`, `default@production`, 1, `DP`, carol; pins `rf-1-core` profile version 1 with `params` `{}`, `triage-reads` profile version 2 with `params` `{ temperature: 0.2 }` |
| P6 | alice `PUT .../profiles/fast/aliases/production` `{ version: 1 }`; then `PUT .../profiles/default/aliases/candidate` `{ version: 1 }` | 200 `from: null`, `to` 1, `authorityChange` true, `guardsConsequential` false, `affectedFlows` `[{ flowId: "triage-named", flags: ["widens_residency"], needsConfirmation: false, diffHash: DF, firstBinding: true }]`; no row; events `llm.profile_alias_moved` (`{ name: "fast", alias: "production", from: null, to: 1 }`) then `llm.first_binding` (target `{ kind: "node_profile", id: "fast" }`, payload `{ name: "fast", alias: "production", version: 1, flows: [{ flowId: "triage-named", flags: ["widens_residency"] }], count: 1 }`); the pin of `fast@production` is `[1, "fake_llm", "eu"]`; the second: `from: null`, `to` 1, `authorityChange` false, `affectedFlows` `[]`, no `llm.first_binding` |
| P7 | `PUT` of `default` `production` `{ version: 9 }`; of `nope`; of alias `Prod`; `POST .../default/versions` with `modelAlias: "nope"`, with `params: { temperature: 3 }` | 404 details `{ ref: "default@production", reason: "version" }`; 404 details `{ ref: "nope@production", reason: "version" }`; 400 field `params/alias`; 404 details `{ modelAlias: "nope" }`; 400 `[{ field: "body/params", message: "bad_value" }]`; nothing written |
| P8 | walt `PUT` of P4's request; ada `POST .../versions` | 403 `FORBIDDEN` twice with one `authz.denied` event each; no row, no event |


## Confirm rows (`K`)

| Row | Step | Result |
|---|---|---|
| K1 | after P5, alice `GET /api/v1/flows/rf-1-core/llm-confirmations`; then alice `POST` the same path `{ kind: "profile", ref: "default@production", to: 2 }`; then the GET again; `PINP(default@production, rf-1-core)` | 200 `{ items: [{ kind: "profile", ref: "default@production", heldVersion: 1, headVersion: 2, flags: ["guards_consequential"], heldBy: carol, heldAt: U0 }] }`; 200 `{ kind: "profile", ref: "default@production", from: 1, to: 2 }` with one event `llm.confirmed` (actor alice, target `{ kind: "flow", id: "rf-1-core" }`, payload `{ kind: "profile", ref: "default@production", from: 1, to: 2, diffHash: DP }`) and no row left; `{ items: [] }`; `[2, { temperature: 0.2 }]` |

## Lock rows (`X3`)

| Row | Step | Result |
|---|---|---|
| X3 | the test opens a transaction with `lockMovesTx` for A and keeps it; carol sends P5's request; poll `pg_locks` (bounded 20 s, 50 ms apart) for an advisory lock with `granted = false`; commit the test's transaction; await the response | the lock is seen waiting before the response exists; the answer equals P5's `MR`; rows and events as P5 |

## Document rows (`Q`)

| Row | Step | Result |
|---|---|---|
| Q1 | `docs/api/openapi.json` and the served text | equal; four new paths `/api/v1/profiles`, `/api/v1/profiles/{name}`, `/api/v1/profiles/{name}/versions`, `/api/v1/profiles/{name}/aliases/{alias}`; operation ids `get_api_v1_profiles`, `get_api_v1_profiles_name`, `post_api_v1_profiles_name_versions`, `put_api_v1_profiles_name_aliases_alias`; actions `read_registry` twice, `edit_profile` twice; `x-ursitoare-errors` of `put_api_v1_profiles_name_aliases_alias` hold `IDEMPOTENCY_IN_PROGRESS`, `IDEMPOTENCY_KEY_REUSED`, `NOT_FOUND`, `OPERATION_REFUSED`, `VALIDATION_FAILED`; no schema property is named `prompt`, `value`, `serviceId`, `secret` or `token` |
| Q2 | `main` with `database: { app: null, owner: null }`: `listDefinedRoutes(servers.public)` filtered to the four paths; `unregisteredRouteErrors` | the four method and path pairs with their actions; `[]` |
