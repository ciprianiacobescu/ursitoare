# Test plan: reference rule, migration and run pins

Every value was produced by a scratch implementation of this change on main@65a542e3 with `0630_llm_provider.sql` and `0660_llm_call.sql` and U63's provider store added (`design.md` § Verification). `tasks.md` names the test file of each row group; model, profile, resolver and pin rows are in `test-plan-stores.md`.

## Fixtures

Tenants A and B from `seedTwoTenants` (`tenant_a`, `tenant_b`; contexts `a`, `b`). `AT` is `2026-12-01T09:00:00.000Z`; `CLOCK` is fixed at `2026-12-01T10:00:00.000Z`; `CAROL` is `{ kind: "user", id: "u_carol" }`. `N64` is `a` plus 63 `b`, `N65` is `a` plus 64 `b`, `A32` is `p` plus 31 `q`.

## Reference rows (`src/llm/profile-ref.test.ts`)

| Row | Call | Result |
|---|---|---|
| F1 | `parseProfileRefCopy` of `invoice-extract@production` as `profile`; `fast` as `model_profile`; `N64@A32` as `profile` | `{ kind: "profile_alias", name: "invoice-extract", alias: "production" }`; `{ kind: "model_profile", name: "fast" }`; `{ kind: "profile_alias", name: N64, alias: A32 }` |
| F2 | as `profile`: `fast`, `A@b`, `a@b@c`, `a@1`, `a@b` plus a newline, `N65@b`, `a@` plus `A32` plus `q`; as `model_profile`: `fast@production`, `Fast`, the empty text | `undefined` each |
| F3 | `parseProfileRefCopy(5, "profile")` | `undefined` |
| F4 | `effectiveProfileKey` of `{}`, `{ model_profile: "fast" }`, `{ profile: "x@y", model_profile: "fast" }`, `{ profile: 5, model_profile: "fast" }`, `{ profile: "fast" }` | `default@production`, `fast@production`, `x@y`, `fast@production`, `fast` |

## Migration rows (`src/llm/profile-schema.db.test.ts`)

SQL as the app role in tenant A. `P0` inserts provider `claude` (`anthropic`, `https://api.anthropic.com`, `eu`); `MV(over)` a `model_alias_version` (`haiku-fast`, 1, `claude`, `claude-haiku`, `haiku-2026-12-01`, 1000000, 5000000, `USD`) with the named column changed; `PV(over)` a `node_profile_version` (`default`, 1, `haiku-fast`, retries 2, `fail`, notes null); `HD` the head `haiku-fast` at 1; `PA(name)` a `node_profile_alias` (`default`, name, 1).

| Row | Statement | Outcome |
|---|---|---|
| M1 | ledger version 670; `checkTenancyCatalog(db.ownerPool)`; column counts; `region`; `run.pins` | `[{ name: "model_profiles" }]`; `[]`; `model_alias` 5, `model_alias_version` 12, `node_profile_alias` 6, `node_profile_version` 10; no `region` column; `jsonb`, `NO`, `'{}'::jsonb` |
| M2 | `P0`, `MV()`, `HD`, `PV()`, `PA("production")`; the profile row's defaults | 1 row each; `{ params: {}, schema_retries: 2, on_journal_mismatch: "fail", notes: null }` |
| M3 | `MV` with alias `Bad`, version 0, snapshot of 129, input rate -1, currency `usd`; `PV` with name `Bad`, retries 6 (version 2), notes of 2001 (version 2); `PA` with a name of 33 | `23514` on `model_alias_version_alias_name_check`, `_version_check`, `_snapshot_check`, `_input_micros_per_mtok_check`, `_currency_check`; `node_profile_version_profile_name_check`, `_schema_retries_check`, `_notes_check`; `node_profile_alias_alias_name_check` |
| M4 | `MV` version 2 for provider `nope`; `MV()` again; `PV()` again; head to version 2; alias to version 2 | `23503` `model_alias_version_tenant_id_llm_provider_id_fkey`; `23505` `model_alias_version_pkey`; `23505` `node_profile_version_pkey`; `23503` `model_alias_tenant_id_alias_name_current_version_fkey`; `23503` `node_profile_alias_tenant_id_profile_name_version_fkey` |
| M5 | each head set back to 1 with `updated_by`, `updated_at`; then `UPDATE ursitoare.model_alias_version SET model = 'x'`, `UPDATE ursitoare.node_profile_version SET notes = 'x'`, `DELETE` of each of the four tables, `UPDATE model_alias SET alias_name`, `UPDATE node_profile_alias SET profile_name`, `UPDATE run SET pins` (nine statements) | 1 row each for the heads; `42501` for each of the nine |
| M6 | `MV()` with `tenant_b` in A's context; row counts of the four tables | `42501`; A 1, 1, 1, 1 and B 0, 0, 0, 0 |

## Run pin rows (`src/runs/store/run-pins.db.test.ts`, `test/support/profile-pins.db.test.ts`)

`PINS` is `{ v: 1, profiles: { "default@production": { ref: "default@production", profileName: "default", profileAlias: "production", profileVersion: 1, modelAlias: "haiku-fast", modelVersion: 1, providerId: "claude", model: "claude-haiku", snapshot: "haiku-2026-12-01", region: "eu", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }, retireOn: null, params: {}, schemaRetries: 2, onJournalMismatch: "fail" } } }`. `newRun(id, pins?)` is a `NewRun` of flow `rf-1-core`, hash `sha256:` plus 64 `a`, team `finance`, mode `stub`, principal `u_alice` (`human`), chain `["u_alice"]`, input `{ invoice: { id: "inv-1" } }`, no mocks, with `pins` when given, created at `AT`.

| Row | Step | Outcome |
|---|---|---|
| U1 to U3 | `runRepository.create` of `r_1` with `PINS`, `r_2` without, `r_3` with `{}` | `r_1.pins` equals `PINS`; `r_2`, `r_3` have no `pins` member |
| U4 | `SELECT run_id, pins FROM run ORDER BY run_id` | `r_1` `PINS`, `r_2` `{}`, `r_3` `{}` |
| U5 | `get` of `r_1`; `list` (limit 10, filter `TRUE`); `createRunStore` `createRun` and `getRun` of `r_4` with `PINS`; `get` of `r_1` in B | `PINS`; `r_1` has `pins`, `r_2` and `r_3` not; `PINS` twice; `null` |
| U6 | `transition` of `r_1` to `running`; `create` of `r_1` with `{ v: 1, profiles: {} }` | `pins` equals `PINS` in both |
| U7 | app role `UPDATE run SET pins = '{}'` | `42501` |
| U8 | `create` of `r_bad` with `pins` 5, `"x"`, `[1]`, `null` | `RUN_DATA_INVALID` each, on both stores |
| U9 | the memory store with U1 to U3 and U6, a mutation of the returned `pins.v`, then `getRun` | the same results; the stored `PINS` is unchanged |
| U10 | tenant A: provider `claude` (`eu`), alias `haiku-fast` (`claude-haiku`, `haiku-2026-12-01`, `P1` of the stores plan, `retireOn` `2027-03-01`), profile `default` (params `{ temperature: 0.5 }`) bound to `production`; `pinsFor` for `[{ nodeId: "classify", field: "profile", text: "default@production" }]`; `createRun("r_1", <the answer as plain JSON>)` on both stores; `UPDATE llm_provider SET region = 'us'`; `pinsFor` again; `getRun("r_1")`; `toRunView` | the first answer equals its JSON round trip and both stores return it; the second pin has region `us`, params `{ temperature: 0.5 }`, `retireOn` `2027-03-01`; `r_1` reads `eu`; the view has no `pins` member and its JSON holds no `claude-haiku` |
