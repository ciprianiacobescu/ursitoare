# Test plan: model aliases, profiles, resolver and pins

Values were produced by the scratch implementation named in `test-plan.md`. Files: `src/llm/model-store.db.test.ts` (S, R, C1), `src/llm/profile-store.db.test.ts` (P, Q, C2), `src/llm/profiles.db.test.ts` (E, Z, K, N). A refusal is read as `{ code, name, details }`; `name` is `ProfileError`.

## Fixtures

Tenants A and B from `seedTwoTenants`. `CLOCK` is fixed at `2026-12-01T10:00:00.000Z`, `U0` is `2026-12-01T10:00:00.000000Z`; `CAROL` `{ kind: "user", id: "u_carol" }`, `ALICE` `{ kind: "user", id: "u_alice" }`. Providers are registered with `registerLlmProviderTx`: in A `claude` (`anthropic`, `https://api.anthropic.com`, `eu`) and `gpt` (`openai_chat`, `https://api.openai.com`, `us`); in B only `claude`. `P1` is `{ inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }`, `P2` `{ inputMicrosPerMtok: 2000000, outputMicrosPerMtok: 6000000, currency: "EUR" }`; `IN1` is `{ providerId: "claude", model: "claude-haiku", snapshot: "haiku-2026-12-01", price: P1 }`, `IN2` is `{ providerId: "gpt", model: "gpt-mini", snapshot: "mini-2026-12-02", price: P2, retireOn: "2027-03-01" }`. Events are read with `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type LIKE 'llm.model_alias%' ORDER BY seq` (`'llm.profile%'` for profiles) in the tenant's transaction. `bad(f)` is `{ field: f, reason: "bad_value" }`.

## Model rows

| Row | Step | Result |
|---|---|---|
| S1 | `createModelAliasTx(tx, a, "haiku-fast", IN1, CAROL, { clock: CLOCK })` | `{ alias: "haiku-fast", currentVersion: 1, updatedBy: "u_carol", updatedAt: U0, versions: [{ version: 1, providerId: "claude", region: "eu", model: "claude-haiku", snapshot: "haiku-2026-12-01", price: P1, retireOn: null, createdBy: "u_carol", createdAt: U0 }] }` |
| S2 | `addModelAliasVersionTx(..., "haiku-fast", IN2, ALICE, ...)` | `{ version: 2, providerId: "gpt", region: "us", model: "gpt-mini", snapshot: "mini-2026-12-02", price: P2, retireOn: "2027-03-01", createdBy: "u_alice", createdAt: U0 }`; head still 1 |
| S3 | `moveModelAliasTx` to 2 (ALICE), to 2 (CAROL), to 1 (CAROL) | `{ alias: "haiku-fast", from: 1, to: 2 }`, `{ ... from: 2, to: 2 }`, `{ ... from: 2, to: 1 }` |
| S4 | `getModelAlias(a)`; `listModelAliases` in A, B; `getModelAlias(b, "haiku-fast")`, `(a, "nope")` | `currentVersion` 1, `updatedBy` `u_carol`, versions `[[1, "claude", "eu"], [2, "gpt", "us"]]`; `["haiku-fast"]`, `[]`; `null`, `null` |
| S5 | events of A and B | A, target `{ kind: "model_alias", id: "haiku-fast" }`, in order: `llm.model_alias_created` (CAROL, `{ alias: "haiku-fast", version: 1, providerId: "claude" }`), `llm.model_alias_version_added` (ALICE, `{ alias, version: 2, providerId: "gpt" }`), `llm.model_alias_moved` (ALICE, `{ alias, from: 1, to: 2 }`), `llm.model_alias_moved` (CAROL, `{ alias, from: 2, to: 1 }`); B `[]` |
| S6 | in `withTenantTx`: `createModelAliasTx(..., "gone", IN1, ...)` then `throw new Error("abort")` | rejects with `abort`; `getModelAlias(a, "gone")` `null`; still four events |

Refusals R1 to R5 (second test; A holds `haiku-fast` from `IN1`; `gpt` is set `disabled` by `UPDATE ursitoare.llm_provider SET state = 'disabled'`). Each call throws the listed code and `details`:

| Row | Calls | Code and `details` |
|---|---|---|
| R1 | create `Bad`; create `x1` with `providerId` `Bad`; `snapshot` of 129; `inputMicrosPerMtok` -1; currency `usd`; `retireOn` `2026-02-30` | `PROFILE_INVALID`: `bad("alias")`, `bad("providerId")`, `bad("snapshot")`, `bad("price")` twice, `bad("retireOn")` |
| R2 | create `haiku-fast` again | `PROFILE_EXISTS` `{ kind: "model_alias", name: "haiku-fast" }` |
| R3 | create `x1` with provider `nope`; in B with provider `gpt`; with `IN2` | `PROVIDER_UNAVAILABLE`: `{ providerId: "nope", reason: "missing" }`, `{ providerId: "gpt", reason: "missing" }`, `{ providerId: "gpt", reason: "disabled" }` |
| R4 | `addModelAliasVersionTx` of `nope`; of `haiku-fast` with `IN2` | `MODEL_ALIAS_UNKNOWN` `{ modelAlias: "nope" }`; `PROVIDER_UNAVAILABLE` `{ providerId: "gpt", reason: "disabled" }` |
| R5 | `moveModelAliasTx` of `haiku-fast` to 9, to 0; of `nope` to 1 | `MODEL_ALIAS_UNKNOWN` `{ modelAlias: "haiku-fast", reason: "version" }`; `PROFILE_INVALID` `bad("version")`; `MODEL_ALIAS_UNKNOWN` `{ modelAlias: "nope" }` |

After R1 to R5 `listModelAliases(a)` gives alias `haiku-fast` with one version and one event is held. **C1**: two concurrent `addModelAliasVersionTx` of `haiku-fast` (`{ ...IN1, snapshot: "s-1" }` by CAROL, `"s-2"` by ALICE, each in its own transaction) give versions `[2, 3]` sorted and three events; removing the advisory lock fails C1.

## Profile rows (A and B hold provider `claude` and alias `haiku-fast` v1 from `IN1`)

| Row | Step | Result |
|---|---|---|
| P1 | `createProfileVersionTx(tx, a, "invoice-extract", { modelAlias: "haiku-fast", params: { temperature: 0.2, max_tokens: 512 }, schemaRetries: 3, onJournalMismatch: "live", notes: "first" }, CAROL, ...)` | `{ version: 1, modelAlias: "haiku-fast", params: { temperature: 0.2, max_tokens: 512 }, schemaRetries: 3, onJournalMismatch: "live", notes: "first", createdBy: "u_carol", createdAt: U0 }` |
| P2 | `createProfileVersionTx(..., "default", { modelAlias: "haiku-fast" }, CAROL, ...)` | `{ version: 1, modelAlias: "haiku-fast", params: {}, schemaRetries: 2, onJournalMismatch: "fail", notes: null, createdBy: "u_carol", createdAt: U0 }` |
| P3 | `moveProfileAliasTx(tx, a, "default", "production", 1, CAROL, ...)`; `getProfile(a, "default")` | `{ name: "default", alias: "production", from: null, to: 1 }`; aliases `[["production", 1]]` |
| P4 | `default` v2 (`{ modelAlias: "haiku-fast", notes: "second" }`, ALICE); `production` to 2 (ALICE); `candidate` to 2 (ALICE); `candidate` to 2 (CAROL) | `version` 2; `from: 1, to: 2`; `from: null, to: 2`; `from: 2, to: 2` |
| P5 | events of A (`llm.profile%`) | six, in order: `llm.profile_version_created` (CAROL, target `{ kind: "node_profile", id: "invoice-extract" }`, `{ name: "invoice-extract", version: 1, modelAlias: "haiku-fast" }`); the same for `default` v1; `llm.profile_alias_moved` (CAROL, `{ name: "default", alias: "production", from: null, to: 1 }`); `llm.profile_version_created` (ALICE, `default` v2); `llm.profile_alias_moved` (ALICE, `production` from 1 to 2); (ALICE, `candidate` from null to 2); no payload holds `params` |
| P6 | `getProfile(a, "default")`; `listProfiles` in A, B; `getProfile(b, "default")` | versions `[[1, null], [2, "second"]]` as `[version, notes]`, aliases `[["candidate", 2, "u_alice"], ["production", 2, "u_alice"]]`; `["default", "invoice-extract"]`, `[]`; `null` |
| P7 | `moveProfileAliasTx(tx, a, "invoice-extract", "production", 1, CAROL, ...)` then `throw new Error("abort")` | rejects with `abort`; `invoice-extract` has 0 aliases; still six events |

Refusals Q1 to Q4 (second test; A holds `default` v1 and no alias; calls in `withTenantTx`):

| Row | Calls | Code and `details` |
|---|---|---|
| Q1 | create `Bad`; create `x1` with `modelAlias` `Bad` | `PROFILE_INVALID` `bad("name")`, `bad("modelAlias")` |
| Q2 | create `x1` with `modelAlias` `nope`; in B with `modelAlias` `other` | `MODEL_ALIAS_UNKNOWN` `{ modelAlias: "nope" }`, `{ modelAlias: "other" }` |
| Q3 | create `x1` with `params` `{ temperature: 3 }`, `{ top_p: 1 }`; `schemaRetries` 6; `onJournalMismatch` `maybe`; `notes` `a` NUL `b` | `PROFILE_INVALID`: `bad("params")` twice, `bad("schemaRetries")`, `bad("onJournalMismatch")`, `bad("notes")` |
| Q4 | move `default` `production` to 9; `nope` `production` to 1; `default` alias `Prod` to 1; `production` to 0 | `PROFILE_UNKNOWN` `{ ref: "default@production", reason: "version" }`, `{ ref: "nope@production", reason: "version" }`; `PROFILE_INVALID` `bad("alias")`, `bad("version")` |

After Q1 to Q4 `listProfiles(a)` gives profile `default` with one version and no alias, and one event is held. **C2**: two concurrent `createProfileVersionTx` of `default` (notes `one` by CAROL, `two` by ALICE) give versions `[2, 3]` sorted and three events.

## Resolver rows (tenant A holds the providers and:)

Alias `haiku-fast` v1 `IN1` and v2 `{ providerId: "gpt", model: "gpt-mini", snapshot: "mini-2026-12-02", price: P2, retireOn: "2020-01-01" }` (head 1); profile `invoice-extract` v1 (`modelAlias: "haiku-fast"`, params `{ temperature: 0.2, max_tokens: 512 }`, `schemaRetries` 3, `onJournalMismatch` `live`) and `default` v1 (defaults), each bound to `production` at 1. `EXTRACT` is `{ kind: "profile_alias", name: "invoice-extract", alias: "production" }`; `PIN1` is `{ ref: "invoice-extract@production", profileName: "invoice-extract", profileAlias: "production", profileVersion: 1, modelAlias: "haiku-fast", modelVersion: 1, providerId: "claude", model: "claude-haiku", snapshot: "haiku-2026-12-01", region: "eu", price: P1, retireOn: null, params: { temperature: 0.2, max_tokens: 512 }, schemaRetries: 3, onJournalMismatch: "live" }`. `REC({ profile?, model?, before? })` is a reader that, after awaiting `before`, pushes `["modelVersion", tenantId, flowId, aliasName]` or `["profileVersion", tenantId, flowId, profileRef]` to `calls` and answers `model` or `profile` (null when absent).

| Row | Step | Result |
|---|---|---|
| E1, E2 | `resolveProfile({ pool: db.appPool }, a, EXTRACT, null)`; with `{ kind: "model_profile", name: "invoice-extract" }` | `PIN1` both times |
| E3 | `UPDATE ursitoare.llm_provider SET region = 'us' WHERE llm_provider_id = 'claude'`, then E1 | `{ ...PIN1, region: "us" }` |
| E4 | `moveModelAliasTx(tx, a, "haiku-fast", 2, CAROL, ...)`, then E1 | `{ ...PIN1, modelVersion: 2, providerId: "gpt", model: "gpt-mini", snapshot: "mini-2026-12-02", region: "us", price: P2, retireOn: "2020-01-01" }` (a past date does not refuse) |
| E5 | `default@production` | `params` `{}` |
| E6 | `{ pool, confirmations: REC({}) }`, flow id null | `modelVersion` 2 and `calls` `[]` |
| Z1 to Z3 | `nope@production`; `default@candidate`; `{ kind: "model_profile", name: "nope" }` | `PROFILE_UNKNOWN` `{ ref: "nope@production" }`, `{ ref: "default@candidate" }`, `{ ref: "nope@production" }` |
| Z4 | `ghost-profile@production` (a profile version naming model alias `ghost`, bound, inserted as the owner) | `MODEL_ALIAS_UNKNOWN` `{ ref: "ghost-profile@production", modelAlias: "ghost" }` |
| Z5 | `EXTRACT` in B | `PROFILE_UNKNOWN` `{ ref: "invoice-extract@production" }` |
| Z6 | `EXTRACT` after `UPDATE llm_provider SET state = 'disabled' WHERE llm_provider_id = 'claude'` | `PROVIDER_UNAVAILABLE` `{ ref: "invoice-extract@production", providerId: "claude", reason: "disabled" }` |

Confirmation rows (the model head is 2; `invoice-extract` has v2, `notes: "second"`, bound to `production` at 2; `EXTRACT` is resolved with a `REC`):

| Row | Reader, flow | Pin |
|---|---|---|
| K1 | `{ profile: 1, model: 1 }`, `rf-1-core` | `profileVersion` 1, `modelVersion` 1, `claude`; `calls` `[["profileVersion", "tenant_a", "rf-1-core", "invoice-extract@production"], ["modelVersion", "tenant_a", "rf-1-core", "haiku-fast"]]` |
| K2 | `{}` | 2, 2, `gpt` |
| K3 | `{ profile: 1, model: 1 }`, flow null | 2, 2; `calls` `[]` |
| K4 | model head moved back to 1; `before` moves it to 2; answers null | `modelVersion` 1 |
| K5 | model head 1; `profileVersion` moves `production` back to 1 and answers null | `profileVersion` 2 |
| K6 | `{ model: 9 }` | `MODEL_ALIAS_UNKNOWN` `{ ref: "invoice-extract@production", modelAlias: "haiku-fast" }` |

K4 and K5 fail if an answer is asked before its head is read.

## Pin rows (`pinsFor` with `REC({})`, flow `rf-1-core`, the E1 fixture before any move)

| Row | `refs` | Result |
|---|---|---|
| N1 | `[{ nodeId: "extract", field: "profile", text: "invoice-extract@production" }, { nodeId: "classify", field: "profile", text: "default@production" }, { nodeId: "gen", field: "model_profile", text: "invoice-extract" }]` | `v` 1; keys `["invoice-extract@production", "default@production"]`; the first equals `PIN1`; the answer equals its JSON round trip; `calls` four, all `tenant_a` and `rf-1-core`: `profileVersion` and `modelVersion` for `invoice-extract@production`/`haiku-fast`, then for `default@production`/`haiku-fast` |
| N2 | `extract` ok, then `classify` with `nope@production` | `PROFILE_UNKNOWN` `{ nodeId: "classify", ref: "nope@production" }` |
| N3, N4 | `{ nodeId: "gen", field: "profile", text: "fast" }`; text `a` NUL `b@c` | `PROFILE_UNKNOWN` `{ nodeId: "gen", ref: "unparsable" }` each |
| N5 | `nodeId` `A b` | `PROFILE_INVALID` `{ field: "nodeId", reason: "bad_value" }` |
| N6 | `[]` | `{ v: 1, profiles: {} }`; `calls` unchanged |
| N7 | `extract` with `invoice-extract@production`, no reader, in B | `PROFILE_UNKNOWN` `{ nodeId: "extract", ref: "invoice-extract@production" }` |
