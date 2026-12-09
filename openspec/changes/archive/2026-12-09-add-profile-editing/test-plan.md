# Test plan: the migration, the stores, the fragment and the differ

Values were computed, not typed (`design.md` § Verification, Node 24.22.2). Routes: `test-plan-routes.md`.

## Fixtures

Tenants A and B from `seedTwoTenants`; `CLOCK` `2026-12-01T10:00:00.000Z`, `U0` `2026-12-01T10:00:00.000000Z`. `seedEditingWorld(db, a, CLOCK)` (`test/support/profile-editing-seed.ts`) seeds, for tenant A, actors by `seedFlowActors` (`carol` `tenant_admin`; `alice` `author` of team `finance`; `bob` `author` of team `ops`; `walt` `approver`; `ada` `auditor`) and returns their user ids (`CAROL` is `{ kind: "user", id: carol }`); then `seedMockRunFlows` (`pay-once` and `rf-1-core`, owner team `finance`); then the flows below, all owned by `finance`; then the data below through the `...Tx` functions of U63 and U67 with actor `CAROL`. Tenant B holds `mallory` (`tenant_admin`) and nothing else.

| Flow | Versions (state) | LLM nodes |
|---|---|---|
| `rf-1-core` | the seeded one (validated) | `extract` and `classify`, no profile field, so `default@production`; `classify` guards `erp.create_payment@1` (`pay`) and `mail.send@1` (`send`) |
| `triage-reads` | 1 (validated), 2 (validated) | v1: decide `triage` with `profile: default@production`, its cases reach only `end`; v2: one block node and no LLM node |
| `triage-named` | 1 (validated) | extract `read` with `model_profile: fast` |
| `draft-only` | 1 (draft) | extract with `model_profile: default` |
| `pay-once` | validated and draft | none |

The new flows validated on main@65a542e3 with `editingCatalogue()` (whose `modelProfile` also answers `default@production`, `careful@production` and `fast@production`) and gave the states above. With `I` = `{"type":"object","properties":{"invoice_id":{"type":"string"}},"required":["invoice_id"]}`, `G` = `{"invoice_id":"${{ inputs.invoice_id }}"}` and `S` = `{"type":"object","properties":{"vendor_name":{"type":"string"}},"required":["vendor_name"]}`, each document has `ursitoare` `"0.1"`, `version` `"1.0.0"` (`"2.0.0"` for `triage-reads` v2), `inputs` `I` and `nodes`:
`triage-reads` v1: `start` `fetch`; `fetch` `{"kind":"block","uses":"invoices.get@1","with":G,"next":"triage"}`; `triage` `{"kind":"llm.decide","profile":"default@production","input":{"text":"${{ nodes.fetch.output.raw_text }}"},"instructions":"Pick the queue for this invoice.","outcomes":["fast","slow"],"cases":{"fast":"done","slow":"done"}}`; `done` `{"kind":"end","status":"completed"}`. v2: `fetch` with `"next":"done"` and `done`.
`triage-named`: `start` `pull`; `pull` as `fetch` with `"next":"read"`; `read` `{"kind":"llm.extract","model_profile":"fast","input":{"text":"${{ nodes.pull.output.raw_text }}"},"instructions":"Extract the vendor name.","output_schema":S,"next":"done"}`; `done`. `draft-only`: `start` `read`; `read` the same with `"model_profile":"default"`, `"input":{"text":"${{ inputs.invoice_id }}"}` and `"next":"done"`; `done`; saved and not validated. Providers (A): `fake_llm` (`anthropic`, `https://llm.fake.test`, `eu`), `us_llm` (`openai_chat`, `https://us-llm.fake.test`, `us`). `P1` is `{ inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }`, `P3` is `{ inputMicrosPerMtok: 1500000, outputMicrosPerMtok: 5000000, currency: "USD" }`. Alias `haiku-fast`, head 1:

| Version | Provider | Model | Snapshot | Price |
|---|---|---|---|---|
| 1 | `fake_llm` | `fake-haiku` | `fake-haiku-2026-12-01` | `P1` |
| 2 | `us_llm` | `fake-haiku` | `us-haiku-2026-12-02` | `P1` |
| 3 | `us_llm` | `fake-haiku` | `us-haiku-2026-12-15` | `P3` |
| 4 | `fake_llm` | `fake-haiku` | `fake-haiku-2026-12-15` | `P3` |
| 5 | `fake_llm` | `fake-haiku-big` | `fake-haiku-big-2026-12-15` | `P3` |

Profiles: `default` v1 (`modelAlias` `haiku-fast`, defaults) and v2 (`params` `{ temperature: 0.2 }`), `production` at 1; `careful` v1 (defaults) and v2 (`params` `{ max_tokens: 256 }`), `production` at 1; `fast` v1 (defaults), no alias. A pin is read as `[modelVersion, providerId, region]` by `resolveProfile({ pool: db.appPool, confirmations: createConfirmationReader(db.appPool) }, a, REF, FLOW)`.

Digests (the subject of the change, hashed): `D12` `adh1_f54dbc27feec8003626e6292edf62acd9d7a7a22f6cca2593e4f8f5414273997` (`alias_move` `haiku-fast` 1 to 2); `D13` `adh1_9e6a92b04d3a396282039cac2eb14c433adc6e9844a9db0fcfd644cb5943934e` (1 to 3, row U6); `D14` `adh1_80c2e328249e0130f94a9661d3cd4c7df659744ef02d32923bff4501b7a4d8b4` (1 to 4); `D15` `adh1_38db0865dbe3c32ecd79818f29f22af5cdac6dd739f5fd4cd18da0d40c2e4b1b` (1 to 5); `D23` `adh1_b5a81dc82131f08a86eb2f5f181ae1f97319c8f29620827369cfa90d6ee7348d` (2 to 3); `D21` `adh1_8465e41cb0397ce18fcc3fe6c0c30363457d1bba00a9ad606eb82df5f89cc714` (2 to 1); `D24` `adh1_0d504b724c642a72d14e8eb3c7a2e0288b46cdf034371b164727f3ac4edc0467` (2 to 4); `DP` `adh1_dc421bd3bcd7e490b73271e38eda29a8d99287e18d4509e6c6c5f10949f2ee4c` (`profile_version` `default` `production` 1 to 2); `DR` `adh1_280dd2f95494490953392586a63d6b425100724bd3f327c0f31d5709665b59db` (`provider_region` `fake_llm` `eu` to `us`, used by the differ rows only). Behaviour digests: `B1` `b19b6e81b994249dc51e1a61e7c69a6ab9adcf252ab84ad6de70760d85589150` (`{ modelAlias: "haiku-fast", model: "fake-haiku", params: {}, schemaRetries: 2, onJournalMismatch: "fail" }`), `B2` `7d51cc1b253f472c218662acd20a0f309ad313ea843a67ee67b71b0622531912` (the same with `params` `{ temperature: 0.2 }`), `B3` `758b3b6d823201959f35a07fe5854d535cca342d5ca811860e5c54adfdb0134f` (the same as `B1` with model `fake-haiku-big`).

Events: `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type LIKE 'llm%' ORDER BY seq` in the tenant's transaction, after the seed's own (the rows list only the new ones). Rows are read with `SELECT flow_id, kind, ref, held_version, diff_hash, held_by FROM ursitoare.llm_flow_confirmation ORDER BY flow_id, kind, ref`.

## Migration rows (`M`, on the migrated database after `seedMockRunFlows` for A)

| Row | Step | Result |
|---|---|---|
| M1 | the ledger row of version 675; `checkTenancyCatalog` | `{ version: 675, name: "llm_confirmation" }`; `[]` |
| M2 | the app role inserts `(rf-1-core, model_alias, haiku-fast, 1, D12, u_alice, U0)` and `(rf-1-core, profile, default@production, 1, NULL, u_alice, U0)` | 2 rows |
| M3 | the first row again with `held_version` 2 | `23505` on `llm_flow_confirmation_pkey` |
| M4 | kind `alias`; ref `""`; ref of 101 characters; `held_version` 0; hash `adh1_AB`; ref of 100 characters | `23514` five times; the last is accepted |
| M5 | flow `nope`; tenant B inserting `rf-1-core` | `23503` twice |
| M6 | UPDATE of `held_version`; UPDATE of `held_by`; insert as A with `tenant_id` B; TRUNCATE; DELETE of the profile row as B; as A | `42501` four times; 0 rows; 1 row |

## Confirmation rows (`C`, `src/llm/confirm.ts`; alias `haiku-fast` head 2 by `moveModelAliasTx`, rows start empty)

| Row | Step | Result |
|---|---|---|
| C1 | `holdTx` `{ flowId: "rf-1-core", kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12, by: "u_carol" }`, then the same with `version` 2 | `true`, `false`; one row `held_version` 1, `held_by` `u_carol`, `held_at` `U0`; one event `llm.confirmation_held`, actor `{ kind: "user", id: "u_carol" }`, target `{ kind: "flow", id: "rf-1-core" }`, payload `{ kind: "model_alias", ref: "haiku-fast", version: 1, diffHash: D12 }` |
| C2 | the reader's `modelVersion(a, "rf-1-core", "haiku-fast")`, `(a, "triage-reads", "haiku-fast")` (no row: the head), `profileVersion(a, "rf-1-core", "haiku-fast")` (no `@`), and `modelVersion(b, "rf-1-core", "haiku-fast")` | `1`, `2`, `null`, `null` |
| C3 | `holdTx` of `triage-reads` (same alias, version 1, `D12`, `u_carol`) and of `rf-1-core` kind `profile` ref `default@production` (version 1, `DP`); `profileVersion(a, "rf-1-core", "default@production")`; `heldRowsTx(a, "model_alias", "haiku-fast")` | `true`, `true`; `1`; `Map` `rf-1-core` 1, `triage-reads` 1 in that order |
| C4 | `confirmTx` `{ flowId: "rf-1-core", kind: "model_alias", ref: "haiku-fast", diffHash: D12, by: { kind: "user", id: "u_alice" } }`, then again | `{ from: 1, to: 2 }`, then `null`; the row is gone; one event `llm.confirmed`, actor `u_alice`, payload `{ kind: "model_alias", ref: "haiku-fast", from: 1, to: 2, diffHash: D12 }`, none for the second |
| C5 | `releaseTx(tx, a, "triage-reads", "model_alias", "haiku-fast", 2)`, then with `1` | `false` and nothing changed; `true`, row gone, one event `llm.confirmation_released`, actor `{ kind: "system", id: "profile-editing" }`, payload `{ kind: "model_alias", ref: "haiku-fast", version: 1 }` |
| C6 | `headVersionTx` for `model_alias` `haiku-fast`, `profile` `default@production`, `profile` `default`, `profile` `nope@production`, `model_alias` `nope` | `2`, `1`, `null`, `null`, `null` |
| C7 | `listHeld(a, "rf-1-core")` after C3 and C5; `listHeld(b, "rf-1-core")` | one row `{ flowId: "rf-1-core", kind: "profile", ref: "default@production", heldVersion: 1, diffHash: DP, heldBy: "u_carol", heldAt: U0 }`; `[]` |
| C8 | `holdTx` of `triage-reads` kind `profile` ref `x@y` in a transaction that then throws `abort` | rejects with `abort`; no row and no event of it |
| C9 | `holdTx` with kind `alias`, ref `""`, version 0, version 1.5; flow `nope` | `ProfileError` `PROFILE_INVALID` `{ field: "kind", reason: "bad_value" }`, `{ field: "ref", ... }`, `{ field: "version", ... }` twice; rejects with SQLSTATE `23503` and no event |
| C10 | `holdTx` of `rf-1-core` `model_alias` `haiku-fast` at version 1 (the head is 2); the reader's `modelVersion(a, "rf-1-core", "haiku-fast")`; then in one transaction `moveModelAliasTx` to 1 and `releaseTx` with version 1; the reader again | `1`, then `1` (held, then head) |

## Fragment rows (`F`, an engine over `defaultSrcDir()` as `src/tools/policy.test.ts`)

| Row | Step | Result |
|---|---|---|
| F1 | `existsSync` then the text of `src/llm/policy/profiles.cedar` | exactly `@id("llm-profiles-edit-admin")` / `permit (principal in Role::"tenant_admin", action == Action::"edit_profile", resource);` / a blank line / `@id("llm-profiles-edit-author")` / `permit (principal in Role::"author", action == Action::"edit_profile", resource);`, each on its own line |
| F2 | `loadPolicyFragments(defaultSrcDir())` filtered to this id | `[{ id: "llm/policy/profiles.cedar", layer: "platform" }]` |
| F3 | `check` of `edit_profile` on the tenant for an admin, an author, an approver, an auditor and a user with no role | `allow` with reasons `["llm-profiles-edit-admin"]`, `["llm-profiles-edit-author"]`; `deny` three times with `reasons` `[]` |
| F4 | `check` of `invoke_llm` (context of `LlmArgs` with `model_alias` `haiku-fast`) for an author and an admin | `deny` twice, `reasons` `[]` (default-deny, no permit ships) |
| F5 | `allowedActions` for an author; `usesWholeArgs([text])`; `usesWholeArgs` over `PLATFORM_SOURCE.text` and every shipped fragment; the text searched for `\`, `context` and `args` | includes `edit_profile`; `false`; `false`; none found |

## Differ rows (`D`; `DEPS` is `{ pool: db.appPool, confirmations: createConfirmationReader(db.appPool), catalogueFor: async () => editingCatalogue() }`; the seeded world, no rows)

`D1` is pure (no database). `V1` is `{ modelAlias: "haiku-fast", model: "fake-haiku", providerId: "fake_llm", region: "eu", params: {}, schemaRetries: 2, onJournalMismatch: "fail" }`.

| Row | Step | Result |
|---|---|---|
| D1 | `factResolvers({ pins: Map { "default@production" => V1, "careful@production" => null }, servers: [{ id: "erp", origin: "https://erp.fake.test:8443", tools: [{ ref: "erp.lookup_vendor@1" }, { ref: null }] }, { id: "docs", origin: "https://docs.fake.test", tools: [{ ref: "docs.fetch@1" }] }], credentials: [{ id: "cred_1", toolServerId: "erp" }, { id: "cred_2", toolServerId: null }] })`; `egressHostsOf` of `erp.lookup_vendor@1`, `docs.fetch@1`, `nope@1`; `credentialOf` of the same three; `residencyOf` of a view `{ nodeId: "n", kind: "llm.extract", profile: null, modelProfile: null }`, with `profile` `careful@production`, with `modelProfile` `default`, with `profile` `x@y`; `behaviourOf` of the first view; `behaviourDigest` of `V1`, of `V1` with `params` `{ temperature: 0.2 }`, of `V1` with model `fake-haiku-big`, of `V1` with extra members `snapshot` `s` and `price` `P3` | `["erp.fake.test:8443"]`, `["docs.fake.test"]`, `[]`; `"cred_1"`, `null`, `null`; `{ provider: "fake_llm", region: "eu" }`, `null`, `{ provider: "fake_llm", region: "eu" }`, `null`; `B1`; `B1`, `B2`, `B3`, `B1` |
| D2 | `usedBy(DEPS, a, C)` as flow ids, for `C` = `alias_move` `haiku-fast` 1 to 2; `profile_version` `default` `production` 1 to 2; `profile_version` `careful` `production` 1 to 2; `provider_region` `fake_llm` `eu` to `us`; `provider_region` `us_llm` `us` to `ca`; `alias_move` `nope` 1 to 2 | `["rf-1-core", "triage-reads"]`, the same, `[]`, `["rf-1-core", "triage-reads"]`, `[]`, `[]`; `draft-only`, `pay-once` and `triage-named` appear in none |
| D3 | for `alias_move` 1 to 2: each entry's `diff.flags` (the true ones), `diff.details`, `diff.needsOwnerConfirmation`, `diff.widens`, `diff.diffHash`, `diff.reconfirmations` | both flows: `["widens_residency"]`, `[{ flag: "widens_residency", items: ["us_llm/us"] }]`, `true`, `true`, `D12`, `[]` |
| D4 | the same for 1 to 4 (a snapshot and a price) and for 1 to 5 (the model) | 1 to 4: no true flag, `details` `[]`, `false`, `false`, `D14`; 1 to 5: `rf-1-core` `["guards_consequential"]`, `[{ flag: "guards_consequential", items: ["classify"] }]`, `needsOwnerConfirmation` `true`, `widens` `false`, `D15`; `triage-reads` no true flag, `false`, `D15` |
| D5 | `usedBy` for `profile_version` `default` 1 to 2 (`params` `{ temperature: 0.2 }`) | `rf-1-core` `["guards_consequential"]` with items `["classify"]`, `needsOwnerConfirmation` `true`, `DP`; `triage-reads` no true flag (its decide guards no `send` or `pay`) |
| D6 | `usedBy` for `provider_region` `fake_llm` `eu` to `us` | both flows `["widens_residency"]` with items `["fake_llm/us"]`, `DR` |
| D7 | `holdTx` `rf-1-core` `model_alias` `haiku-fast` version 1 (`D12`, `u_carol`), `moveModelAliasTx` to 2, then `usedBy` for `alias_move` 2 to 3; `diffForFlow(DEPS, a, "pay-once", C)` for the same `C` | `rf-1-core`: `["widens_residency"]` with items `["us_llm/us"]` (held 1); `triage-reads`: no true flag (head 2); `pay-once`: no true flag, `details` `[]`, `needsOwnerConfirmation` `false`, `D23` |
| D8 | `usedBy` with `catalogueFor` rejecting `new Error("catalogue down")`; with `confirmations` throwing `new Error("reader down")`; the database closed mid-call is not simulated | rejects with that exact error object each time; no row and no event written |
| D9 | after `seedEditingWorld`, in this row only: alias `west-model` v1 (`us_llm`, `fake-west`, `us-west-2026-12-01`, `P1`); profile `careful` v3 over `west-model`, `careful@production` moved to 3; flow `split-residency` (owner `finance`, `inputs` as `triage-named`, saved and validated with `editingCatalogue()`): v1 (`1.0.0`) an `llm.extract` `read` with `profile: careful@production`, v2 (`2.0.0`) the same node with no profile field (`default@production`); `usedBy` for `alias_move` `haiku-fast` 1 to 2 | `split-residency`: `["widens_residency"]`, items `["us_llm/us"]`, `needsOwnerConfirmation` `true`, `D12` (v2 moves `fake_llm/eu` to `us_llm/us`; facts merged across versions would hide it); `rf-1-core` and `triage-reads` as in D3 |
