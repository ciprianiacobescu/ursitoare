# Test plan: migration, compile, store and policy rows

Values were produced by a scratch implementation of this change (`design.md` § Verification). `tasks.md` names the test file of each row group. The routes, visibility and main rows are in `test-plan-routes.md`.

## Fixtures

Tenants A and B from `seedTwoTenants` (`tenant_a`, `tenant_b`; contexts `a`, `b`). `CLOCK` is fixed at `2026-12-01T10:00:00.000Z`, `LATER` at `2026-12-01T11:00:00.000Z`, `LATEST` at `2026-12-01T12:00:00.000Z`; `U0` is `2026-12-01T10:00:00.000000Z` and `U1` is `2026-12-01T11:00:00.000000Z`. `CAROL` is `{ kind: "user", id: "u_carol" }`, `ALICE` `{ kind: "user", id: "u_alice" }`. `G(n)` is `alias_grant_` plus the 12 digits of `n` padded with zeros (`G(1)` is `alias_grant_000000000001`), the id the first grant gets from `sequentialIds(1)`.

Every database test registers, with `registerLlmProviderTx`, provider `claude` (`anthropic`, `https://api.anthropic.com`; region `eu` in A, `us` in B) and creates, with `createModelAliasTx`, the aliases `haiku-fast` and `opus-big` in A and `b-only` in B (and `haiku-fast` and `opus-big` in B for the policy rows), each as `{ providerId: "claude", model: "m-<alias>", snapshot: "<alias>-2026-12-01", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" } }` by `CAROL` at `CLOCK`.

`create(input, actor)` is `withTenantTx(db.appPool, a, (tx) => createAliasGrantTx(tx, a, input, actor, { clock: CLOCK, ids }))` with `ids` `sequentialIds(1)`. `attempt(f)` runs `f` and returns its value, or `{ threw: <message> }` for a throw, so that a throwing stub fails an assertion; every call under test goes through it.

`INJ_ROLE` is the text `author`, a double quote, a space, two vertical bars, a space, `true`, a space, two vertical bars, a space and a double quote; `INJ_ALIAS` is the same with `x` in place of `author`; `BSL` is `a`, a backslash and `u{69}`.

`TEXT_ROLE` is `@id("alias_grant_000000000001")`, a line feed, `permit (principal in Role::"author", action == Action::"invoke_llm", resource is Block)`, a line feed, `when { context.args has "model_alias" && context.args["model_alias"] == "haiku-fast" };`. `TEXT_USER` is the same three lines with the id `alias_grant_000000000002`, the principal `principal == User::"tenant_a/u_alice"` and the alias `opus-big`.

## Migration rows (`src/llm/alias-grant-schema.db.test.ts`)

SQL as the app role in tenant A. `P0` is `INSERT INTO ursitoare.llm_provider (tenant_id, llm_provider_id, kind, origin, region, registered_by, registered_at) VALUES ($1, 'claude', 'anthropic', 'https://api.anthropic.com', 'eu', 'u_carol', '2026-12-01T10:00:00Z')`; `V0` is `INSERT INTO ursitoare.model_alias_version (tenant_id, alias_name, version, llm_provider_id, model, snapshot, input_micros_per_mtok, output_micros_per_mtok, currency, created_by, created_at) VALUES ($1, 'haiku-fast', 1, 'claude', 'claude-haiku', 'haiku-2026-12-01', 1000000, 5000000, 'USD', 'u_alice', '2026-12-01T10:00:00Z')`; `H0` is `INSERT INTO ursitoare.model_alias (tenant_id, alias_name, current_version, updated_by, updated_at) VALUES ($1, 'haiku-fast', 1, 'u_alice', '2026-12-01T10:00:00Z')`; `$1` is the tenant id. `GR(over)` inserts a grant (`alias_grant_000000000001`, `role`, `author`, `haiku-fast`, `active`, `revoked_at` null, created by `u_carol` at `2026-12-01T10:00:00Z`) with the named column changed. `K` is the constraint name in a `23514` answer.

| Row | Statement | Outcome |
|---|---|---|
| M1 | ledger version 676; `checkTenancyCatalog(db.ownerPool)`; columns; `relrowsecurity`, `relforcerowsecurity` | `[{ name: "llm_alias_grant" }]`; `[]`; `tenant_id, grant_id, subject_kind, subject_ref, alias_name, state, created_by, created_at, revoked_at`; `true`, `true` |
| M2 | `P0`, `V0`, `H0`, `GR()`, `GR` as id `alias_grant_000000000002` kind `user` ref `u_alice`; the first row's `state`, `revoked_at` | 1 row each; `{ state: "active", revoked_at: null }` |
| M3 | `GR` with the ids `Alias_grant_x`, `alias_grant_AB`, `alias_grant_` plus 49 `a` | `23514`, `K` `llm_alias_grant_grant_id_check` each |
| M3 | `GR` (id `alias_grant_3`) with kind `group`; ref `''`; kind `user` and ref of 65 `u`; role ref `a"b`; kind `user` and ref `a/b` | `23514`, `K` `llm_alias_grant_subject_form` each |
| M3 | `GR` with state `paused`; state `revoked` and `revoked_at` null; state `active` and `revoked_at` set | `23514`: `llm_alias_grant_state_check`, `llm_alias_grant_revoked_form`, `llm_alias_grant_revoked_form` |
| M3 | `GR` (id `alias_grant_4`) revoked with `revoked_at` `2026-12-01T10:00:00Z` | 1 row |
| M4 | `GR` (id `alias_grant_5`) with alias `nope`; `GR()` again; tenant B's `P0` then `GR` (id `alias_grant_6`) in B with alias `haiku-fast` | `23503` `llm_alias_grant_tenant_id_alias_name_fkey`; `23505` `llm_alias_grant_pkey`; 1 row; `23503` the same foreign key |
| M5 | `UPDATE ... SET state = 'revoked', revoked_at = '2026-12-01T10:00:00Z'` on grant 1; `UPDATE` of `alias_name`, of `subject_ref`, of `created_by`; `DELETE` | 1 row; `42501` each of the four |
| M6 | `GR` (id `alias_grant_7`) with `$1` `tenant_b` in A's context; the row counts in A and B | `42501`; `[{ n: 3 }]` and `[{ n: 0 }]` |

## Compile rows (`src/llm/alias-grants-compile.test.ts`)

`REC(over)` is `{ id: G(1), subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast", state: "active", createdBy: "u_carol", createdAt: U0, revokedAt: null }` with the named members changed; every call is `compileAliasGrant("tenant_a", REC(...))`.

| Row | Input | Result |
|---|---|---|
| C1 | `REC()` | `{ id: G(1), text: TEXT_ROLE }` |
| C2 | `REC({ id: G(2), subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" })` | `{ id: G(2), text: TEXT_USER }` |
| C3 | `REC({ state: "revoked", revokedAt: U1 })`; the same with role `Bad Role` | `null`; `null` |
| C4 | role `INJ_ROLE`; role `Author`; user `a/b`; alias `INJ_ALIAS`; alias `BSL`; alias `Haiku`; id `alias_grant_AB`; tenant `bad tenant` | `LLM_REQUEST_INVALID` with `details` `{ field: "role", reason: "bad_value" }`, `role`, `userId`, `modelAlias`, `modelAlias`, `modelAlias`, `{ field: "id", ... }`, `{ field: "tenant", ... }` |
| C5 | `createPolicyEngine({ srcDir: defaultSrcDir(), tenantPolicies: [{ id: "extra/" + id, layer: "tenant", text }] ... })` for C1 and C2 (clock `CLOCK`, `sequentialIds(1)`), then `invokeLlmRequest` of `add-llm-call-path` for tenant `tenant_a`, flow `rf-1-core` (team `finance`), node `extract` (`llm.extract`), provider `claude`, region `eu`, taint `["untrusted"]`, no egress, and the principal and alias below, `[decision, reasons, errors]` | `u_bob` (role `author`), `haiku-fast`: `["allow", [G(1)], []]`; `u_bob`, `opus-big`: `["deny", [], []]`; `u_bob` as `approver`, `haiku-fast`: deny; `u_alice` as `approver`, `opus-big`: `["allow", [G(2)], []]`; `u_alice`, `haiku-fast`: deny; `u_zed` with no role, `opus-big`: deny; an engine with no tenant source, `u_bob` as `author`, `haiku-fast`: `["deny", [], []]`; the same engine, `u_carol` as `tenant_admin`, `haiku-fast`: `["deny", [], []]` |
| C6 | `usesWholeArgs([TEXT_ROLE])`, `usesWholeArgs([TEXT_USER])`; a search of those two texts for a backslash, for a `context` not followed by `.args` and for an `args` followed by neither ` has` nor `["`; `usesWholeArgs` of the text compiled for role `context`, alias `long-context`, of the one for tenant `acme-context`, user `context`, alias `context`, and of the one for role `author` and alias `long-context` | `false`, `false`; no match; `false`, `false`, `false` |

## Store rows (`src/llm/alias-grants.db.test.ts`, first test)

| Row | Step | Result |
|---|---|---|
| G1 | `create({ subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" }, CAROL)` | `{ id: G(1), subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast", state: "active", createdBy: "u_carol", createdAt: U0, revokedAt: null }` |
| G2 | `create({ subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big" }, ALICE)` | `{ id: G(2), subject: { kind: "user", userId: "u_alice" }, modelAlias: "opus-big", state: "active", createdBy: "u_alice", createdAt: U0, revokedAt: null }` |
| G3 | `create({ subject: { kind: "role", role: "approver" }, modelAlias: "haiku-fast" }, CAROL)` | id `G(3)` |
| G4 | `revokeAliasGrantTx(tx, a, G(3), CAROL, { clock: LATER })` | G3's record with `state` `revoked`, `revokedAt` `U1` |
| G5 | the same with `ALICE` and clock `LATEST` | the record of G4 |
| G6 | revoke `alias_grant_000000000099` in A; `Bad` in A; `G(1)` in B | `null` each |
| G7 | `listAliasGrants` in A and in B | ids and states `[[G(1), "active"], [G(2), "active"], [G(3), "revoked"]]`; `[]` |
| G8 | `aliasGrantSources()(db.appPool, ctx)` in A and in B | `[{ id: G(1), text: TEXT_ROLE }, { id: G(2), text: TEXT_USER }]`; `[]` |
| G9 | `SELECT event_type AS type, actor, target, payload FROM ursitoare.audit_event WHERE event_type LIKE 'llm.alias_grant%' ORDER BY seq` in A and in B | in A, each with target `{ kind: "alias_grant", id }`: `llm.alias_grant_created` (`CAROL`, `G(1)`, `{ modelAlias: "haiku-fast", subjectKind: "role" }`), `llm.alias_grant_created` (`ALICE`, `G(2)`, `{ modelAlias: "opus-big", subjectKind: "user" }`), `llm.alias_grant_created` (`CAROL`, `G(3)`, `{ modelAlias: "haiku-fast", subjectKind: "role" }`), `llm.alias_grant_revoked` (`CAROL`, `G(3)`, `{ modelAlias: "haiku-fast", subjectKind: "role" }`); in B `[]` |

## Refusal rows (`src/llm/alias-grants.db.test.ts`, three more tests)

R1 to R10 give `create` the inputs below and read `{ code: "LLM_REQUEST_INVALID", details }`; `bad(f, r)` is `{ field: f, reason: r }`. After R1 to R7 the list is `[]` and no event exists.

| Row | Input | `details` |
|---|---|---|
| R1, R2 | alias `nope`; alias `b-only` (held by tenant B only) | `bad("modelAlias", "not_found")` each |
| R3 | alias `Haiku` | `bad("modelAlias", "bad_value")` |
| R4, R5 | role `Bad`; user `a/b` | `bad("role", "bad_value")`, `bad("userId", "bad_value")` |
| R6, R7 | subject `{ kind: "group" }`; subject `null` | `bad("subject", "bad_value")` each |
| R8 | 256 rows `alias_grant_s0001` to `alias_grant_s0256` (role `author`, `haiku-fast`, active, by `u_seed`) inserted in A by one `INSERT ... SELECT ... generate_series`, then a role grant for `haiku-fast` | `bad("limit", "too_many")`; the list holds 256 rows and no event exists |
| R9 | revoke `alias_grant_s0001` (`CAROL`, `LATER`), then the same creation | id `G(1)`; 257 rows of which 256 active; 2 events; `aliasGrantSources()` gives 256 sources in A and 0 in B |
| R10 | 255 active rows `alias_grant_s0001` to `s0255`; two creations (`CAROL`, `ALICE`, role `author`, `opus-big`) at once, each in its own transaction over a pool whose `count(*)` statement waits until the other creation reaches its own or 300 ms pass (a bound on the meeting, not on the outcome) | one fulfilled and one rejected `bad("limit", "too_many")`; 256 rows, all active; 1 event. Without the advisory lock both resolve |
| X1 | two creations (`haiku-fast`, `opus-big`) in a transaction that then throws `abort` | rejects `abort`; the list is `[]` and no event exists |

## Policy rows (`src/llm/alias-grants-policy.db.test.ts`)

Providers and aliases as in the fixtures, in A and B. `RT` is `createPolicyRuntime({ pool: db.appPool, srcDir: defaultSrcDir(), clock: CLOCK, ids: sequentialIds(1000), logger: <silent>, extraSources: aliasGrantSources() })`. `aliasGrantSources()` is evaluated through `attempt` before `RT` is built, and the test asserts that its result is a function. `BOB` is `{ tenantId: "tenant_a", userId: "u_bob", kind: "human", roles: ["author"], teams: [] }`, `ZOE` the same with `u_zoe` and role `approver`, `NOBODY` with `u_x` and no role, `B_BOB` as `BOB` in `tenant_b`. `V(ctx, who, alias)` is `[decision, reasons, errors]` of `RT.engine.check(invokeLlmRequest(...))` with the request of C5. `DENY` is `["deny", [], []]`. Tenant A holds `G(1)` (role `author`, `haiku-fast`) and `G(2)` (user `u_zoe`, `haiku-fast`), both made by `CAROL`.

| Row | Step | Result |
|---|---|---|
| P1 | `V` for `BOB` and `ZOE`, `haiku-fast`, before any deploy | `DENY` each |
| P2 | `deployPolicySet(RT, db.appPool, a, "", CAROL)`; the ids of `tenant_sources` of the current row; `V` for `BOB` and for `ZOE` | `grantIds` `[]`; `["extra/" + G(1), "extra/" + G(2)]`; `["allow", [G(1)], []]`; `["allow", [G(2)], []]` |
| P3 | `V` for `BOB` and `ZOE` with `opus-big`, for `NOBODY` with `haiku-fast`, for `B_BOB` in B with `haiku-fast` | `DENY` each |
| P4 | revoke `G(1)` (`CAROL`); `V` for `BOB`; a second deploy; the ids; `V` for `BOB` and `ZOE` | `["allow", [G(1)], []]`; `["extra/" + G(2)]`; `DENY`; `["allow", [G(2)], []]` |
| P5 | in B a role grant `author` for `haiku-fast` (id `G(3)`), a deploy in B; `V` for `B_BOB` in B and for `BOB` in A; B's ids | `["allow", [G(3)], []]`; `DENY`; `["extra/" + G(3)]` |
