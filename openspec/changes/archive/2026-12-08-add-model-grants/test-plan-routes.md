# Test plan: routes, visibility and main

Values were produced by the scratch implementation of `design.md` § Verification. Files: `src/api/model-grant-routes.db.test.ts` (H, E, K, F, V), `src/main.model-grants.test.ts` (A). The migration, compile, store and policy rows are in `test-plan.md`; its fixtures (tenants, `CLOCK`, provider and aliases, `G(n)`, `U0`) apply here.

## Rig

`seedTwoTenants`; `seedFlowActors` for A (`alice` `author`, `bob` `approver`, `carol` `tenant_admin`, `ada` `auditor`) and B (`mallory` `tenant_admin`); `createTestSession` for each; provider `claude` and the aliases of the fixtures in A and B (A: `haiku-fast`, `opus-big`; B: `b-only`); `RT` made as in the policy rows of `test-plan.md` with `extraSources` the one provider `aliasGrantSources()`; `buildServer`, `installPep` over `RT.engine`, `registerPolicyRoutes` (`{ pool, runtime: RT, clock, extraSources }`) and `registerModelGrantRoutes` (`{ pool, clock, ids: sequentialIds(1), engineKey }` with `engineKey` a `KeyMaterial` revealing 64 `k`), the registration wrapped in `assert.doesNotThrow` and `aliasGrantSources()` evaluated through `attempt` with a `typeof` assertion before `RT` is built. One injected clock `NOW` serves the session check, the routes and the stores; it starts at `2026-12-01T10:00:00.000Z`, moves only as a row says and stays within five minutes of the sessions' start. Requests use `server.inject` with the session cookie and `x-csrf-token`. `ID(who)` is that actor's `userId`, `CAROL_ID` `ID("carol")`. `VIEW(n, over)` is `{ id: G(n), subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast", state: "active", createdBy: CAROL_ID, createdAt: U0, revokedAt: null, deployed: false }` with the named members changed. `ERR(code, details?)` is the error body read as `{ error: { code, details } }` (the message is not compared); `FIELDS(f, m)` is the 400 body `{ error: { code: "VALIDATION_FAILED", message: "Request validation failed", details: { fields: [{ field: f, message: m }] } } }`.

## Route rows (`H`, one test; clock `NOW` 10:00 until H7)

`ROLE` is `{ subject: { kind: "role", role: "author" }, modelAlias: "haiku-fast" }`; `USER` is `{ subject: { kind: "user", userId: ID("alice") }, modelAlias: "opus-big" }`; `V2` is `VIEW(2, { subject: { kind: "user", userId: ID("alice") }, modelAlias: "opus-big" })`.

| Row | Request | Answer |
|---|---|---|
| H1, H2 | carol `POST /api/v1/model-grants` `ROLE` with key `k1`; the same again | 201 `VIEW(1)`; 201 `VIEW(1)` with header `idempotent-replayed: true` |
| H3 | key `k1` with `ROLE` and alias `opus-big` | 422 `ERR("IDEMPOTENCY_KEY_REUSED")` |
| H4 | carol `POST` `USER` without a key | 201 `V2` |
| H5 | `GET /api/v1/model-grants` as carol, alice and bob | 200 `{ items: [VIEW(1), V2], next_cursor: null }` each |
| H6 | carol `GET ?limit=1`; then `?limit=1&cursor=<next_cursor>` | 200 `[VIEW(1)]` with a string `next_cursor`; 200 `[V2]` with `next_cursor` null |
| H7 | `NOW` 10:01; carol `POST /api/v1/model-grants/alias_grant_000000000001/revoke` | 200 `VIEW(1, { state: "revoked", revokedAt: "2026-12-01T10:01:00.000000Z", deployed: true })` (nothing was deployed, so nothing is in force) |
| H8 | `NOW` 10:02; the same request | 200, the body of H7 |
| H9 | carol revokes `alias_grant_000000000099`; mallory revokes `alias_grant_000000000002`; carol revokes `Bad` | 404 `ERR("NOT_FOUND", { id: "alias_grant_000000000099" })`; 404 `{ id: "alias_grant_000000000002" }`; 400 `FIELDS("params/id", 'must match pattern "^alias_grant_[a-z0-9-]{1,48}$"')` |
| H10 | mallory `GET` the list; tenant A's `llm.alias_grant%` events | 200 `{ items: [], next_cursor: null }`; `llm.alias_grant_created` for `G(1)`, `llm.alias_grant_created` for `G(2)`, `llm.alias_grant_revoked` for `G(1)` (target `{ kind: "alias_grant", id }`): the repeat of H8 wrote none |

## Refusal rows (`E`, one test; carol unless said; no grant exists at the start)

`POSTB(b)` is `POST /api/v1/model-grants` with body `b`.

| Row | Request | Answer |
|---|---|---|
| E1, E2 | `ROLE` with alias `nope`; with alias `b-only` | 404 `ERR("NOT_FOUND", { modelAlias: "nope" })`; `{ modelAlias: "b-only" }` |
| E3 | no `subject`; `{ kind: "role" }`; `{ kind: "user" }`; `{ kind: "user", userId: "u", role: "author" }`; `{ kind: "role", role: "author", userId: "u" }`; `{ kind: "group" }`; role `Admin`; alias `Haiku`; the member `extra` | 400 `FIELDS` with: `body/subject` `must have required property 'subject'`; `body/subject/role` `required`; `body/subject/userId` `required`; `body/subject/role` `not_allowed`; `body/subject/userId` `not_allowed`; `body/subject/kind` `must be equal to one of the allowed values`; `body/subject/role` `must match pattern "^[a-z][a-z0-9_]{0,31}$"`; `body/modelAlias` `must match pattern "^[a-z][a-z0-9_-]{0,63}$"`; `body/extra` `must NOT have additional properties`; the grant table holds 0 rows |
| E4 | 256 active rows `alias_grant_s0001` to `s0256` inserted for A; `POSTB(ROLE)` | 422 `ERR("OPERATION_REFUSED", { reason: "limit" })`; 256 rows |
| E5 | alice `POSTB(ROLE)`; bob `POST /api/v1/model-grants/alias_grant_s0001/revoke`; ada `GET` the list; no session `GET` | 403 `FORBIDDEN` with a string `details.decisionId` for the first three; 401 `UNAUTHENTICATED` for the last; 256 rows |
| E5 | `SELECT target, payload FROM audit_event WHERE event_type = 'authz.denied' ORDER BY seq` | three events: target `{ kind: "action", id: "deploy_policy" }`, payload `{ route: "/api/v1/model-grants", method: "POST", decisionId, resourceType: "Tenant" }`; target `deploy_policy`, route `/api/v1/model-grants/:id/revoke`, `POST`; target `read_registry`, route `/api/v1/model-grants`, `GET`; each `decisionId` equals the one in its answer |
| E6 | `GET ?limit=0`; `GET ?cursor=zzz` | 400 `FIELDS("querystring/limit", "must be >= 1")`; 400 `ERR("CURSOR_INVALID")` |
| E7 | a server built with `pool: null` (PEP and routes): carol `GET` the list, `POSTB(ROLE)`, revoke `G(1)` | 503 `ERR("AUTHZ_UNAVAILABLE")` each |

## Paging and failing-store rows (`K`, `F`, one test; routes built with `engineKey: null`; the routes' pool throws `store down` for a statement holding the text of the row while `failOn` is set)

| Row | Step | Answer |
|---|---|---|
| K1 | carol creates `ROLE` and the same with alias `opus-big` (201 each); `GET` the list | 200 with 2 items and `next_cursor` null (the rows fit the default limit) |
| K2, K3 | `GET ?limit=1`; `GET ?cursor=abc` | 503 `ERR("ENGINE_KEY_REQUIRED")` each |
| F1 | `failOn` `INSERT INTO ursitoare.llm_alias_grant`; `POSTB(ROLE)` | 500 `{ error: { code: "INTERNAL", message: "Internal server error" } }` |
| F2, F3 | `FROM ursitoare.llm_alias_grant`; `FROM ursitoare.policy_set`; `GET` the list | 500 the same body each |
| F4 | `UPDATE ursitoare.llm_alias_grant`; revoke `G(1)` | 500 the same body |
| F5 | `failOn` cleared; the grant rows, the `llm.alias_grant%` events; `GET` the list | 2 and 2 (F1 to F4 wrote nothing); 200 |

## Visibility rows (`V`, one test; carol unless said; `NOW` as stated)

`P()` is `GET /api/v1/policies` as carol; `L()` is `GET /api/v1/model-grants`, read as `[id, state, deployed]` per item; `CHK(alias)` is `[decision, reasons, errors]` of `RT.engine.check(invokeLlmRequest(...))` for alice (role `author`, tenant A, `userId` `ID("alice")`), request as C5 of `test-plan.md`. `DENY` is `["deny", [], []]`.

| Row | Step | Result |
|---|---|---|
| V1 | `NOW` 10:00; `P()`; `CHK("haiku-fast")` | `{ current: null, pendingGrants: 0 }`; `DENY` |
| V2 | `POST` `ROLE`; `P().pendingGrants`; `L()`; `CHK("haiku-fast")` | 201 with `deployed` false; 1; `[[G(1), "active", false]]`; `DENY` |
| V3 | `NOW` 10:01; `POST /api/v1/policies/deploy` `{ source: "" }`; `P()`; `L()`; `CHK("haiku-fast")`, `CHK("opus-big")` | 201 with `grantIds` `[]` and `source` `""`; `pendingGrants` 0 and `current.version` the record's `version`; `[[G(1), "active", true]]`; `["allow", [G(1)], []]`, `DENY` |
| V4 | `NOW` 10:02; revoke `G(1)`; `P().pendingGrants`; `L()`; `CHK("haiku-fast")` | 200 `state` `revoked`, `deployed` false; 1; `[[G(1), "revoked", false]]`; `["allow", [G(1)], []]` (the permit is still in force) |
| V5 | `NOW` 10:03; deploy `""`; `P().pendingGrants`; `L()`; `CHK("haiku-fast")` | 201; 0; `[[G(1), "revoked", true]]`; `DENY` |
| V6 | `NOW` 10:04; `POST` a grant for role `approver` and `opus-big` (id `G(2)`); `P().pendingGrants`; revoke `G(2)`; `P().pendingGrants`; `L()` | 1; 0; `[[G(1), "revoked", true], [G(2), "revoked", true]]` |
| V7 | tenant A's `policy.deployed` payloads in order; mallory's `P()` | `{ version: V3.version, grantIds: [], extraIds: [G(1)] }` and `{ version: V5.version, grantIds: [] }` (no `extraIds` member); `{ current: null, pendingGrants: 0 }` |

## Main rows (`A`, `src/main.model-grants.test.ts`, three tests)

| Row | Step | Result |
|---|---|---|
| A1 | `main` with `database: { app: null, owner: null }`; `listDefinedRoutes` of the public server restricted to urls starting `/api/v1/model-grants`, as `[method, url, auth.kind, action]` sorted; `unregisteredRouteErrors`; each route called without a database | `[["GET", "/api/v1/model-grants", "session", "read_registry"], ["POST", "/api/v1/model-grants", "session", "deploy_policy"], ["POST", "/api/v1/model-grants/:id/revoke", "session", "deploy_policy"]]`; `[]`; 503 with `AUTHZ_UNAVAILABLE` each |
| A2 | `docs/api/openapi.json`: the paths starting `/api/v1/model-grants`; their operations; the 201 schema of the `post` | exactly `/api/v1/model-grants` (`get`, `post`) and `/api/v1/model-grants/{id}/revoke` (`post`); `get_api_v1_model_grants` (`read_registry`), `post_api_v1_model_grants` (`deploy_policy`), `post_api_v1_model_grants_id_revoke` (`deploy_policy`); `x-ursitoare-errors` `AUTHZ_UNAVAILABLE, CURSOR_INVALID, ENGINE_KEY_REQUIRED, FORBIDDEN, UNAUTHENTICATED, VALIDATION_FAILED` for the `get`, `AUTHZ_UNAVAILABLE, CSRF_INVALID, FORBIDDEN, IDEMPOTENCY_IN_PROGRESS, IDEMPOTENCY_KEY_REUSED, NOT_FOUND, OPERATION_REFUSED, UNAUTHENTICATED, VALIDATION_FAILED` for the `post`, `AUTHZ_UNAVAILABLE, CSRF_INVALID, FORBIDDEN, NOT_FOUND, UNAUTHENTICATED, VALIDATION_FAILED` for the revoke; the eight properties of the scenario, all required; no other path is counted |
| A3 | `main` over the test database (one tenant `tenant_a`, carol `tenant_admin`, provider `claude` and alias `haiku-fast` made by the stores): carol `GET /api/v1/policies`; `POST /api/v1/model-grants` `ROLE`; `GET /api/v1/policies`; `POST /api/v1/policies/deploy` `{ source: "" }`; `GET /api/v1/policies`; `GET /api/v1/model-grants`; the `policy.deployed` payload | `{ current: null, pendingGrants: 0 }`; 201 with an id matching `^alias_grant_[0-9a-f]{12}$` and `deployed` false; `{ current: null, pendingGrants: 1 }`; 201; `pendingGrants` 0 and `current.version` the record's; one item `[<id>, true]`; `{ version, grantIds: [], extraIds: [<id>] }` |
