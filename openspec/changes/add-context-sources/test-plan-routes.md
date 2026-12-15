# Test plan: permits, routes and wiring

Fixtures (`CLOCK`, `URI`, `TEXT_7500`, `TEXT_9000`, `D1`, `D2`, `ID(n)`, `REG0`) as in `test-plan.md`.

## Harness

Tenants A and B from `seedTwoTenants`; actors as in `src/api/grant-routes.test.ts`: in A `alice` (`author`), `bob` (`approver`), `carol` (`tenant_admin`) and `nora` (no role), the first two in team `finance`; in B `mallory` (`author`) and `zed` (`tenant_admin`). The engine is `createPolicyEngine({ srcDir: defaultSrcDir(), clock, ids, logger })` over every shipped fragment; the server has `installPep`, `registerAuditRoutes` and `registerContextSourceRoutes(server, { pool: db.appPool, clock: CLOCK, ids: sequentialIds(0), engineKey: { reveal: () => "k".repeat(64) } })`. `call(who, method, url, payload?, headers?)` is `server.inject` with that actor's session cookie (and CSRF token for POST); `C(who)` is its `session.userId`. Each row group (T7, T8, T9 with T17 and T19c, T10a, T19a with T19b) runs in its own test on a fresh database, T18c in its own file; "after" continues from the rows before it in the group.

## Permit rows (`src/pdp/read-context.test.ts`, `src/registry/context-policy.test.ts`)

`P(tenant, user, roles)` is `{ tenantId, userId, kind: "human", roles, teams: [] }`; `ask(p, action, context, tenant = "tenant_a")` builds the request with `userEntity`, `tenantEntity` and `engine.check`. `TENANT_FORBID` is `@id("tenant-forbid-ap-limits")`, `forbid (principal in Role::"approver", action == Action::"read_context", resource)` and `when { context has source && context.source == "resource://policies/ap-limits" };` on separate lines, loaded as `{ id: "tenant/forbid", layer: "tenant", text }` over `defaultSrcDir()`.

| Row | Input | Expected |
|---|---|---|
| T8a | `ask(bob, "read_context", { source: URI, tier: "approved", digest: "sha256:" + 64 × "a" })` with `TENANT_FORBID` | `deny`, reasons `["tenant-forbid-ap-limits"]`, errors `[]` |
| T8b | `ask(bob, "read_context", { source: "resource://policies/other", tier: "approved", digest: D1 })`; `ask(bob, "read_context", {})`; `ask(nora, "read_context", {})` | `allow` each, reasons `["registry-context-read-members"]`, errors `[]` |
| T8c | `ask(mallory, "read_context", {}, "tenant_a")` with mallory `P("tenant_b", "mallory", ["author"])`; `allowedActions(bob, ["read_context", "register_context_source", "read_self"])`; the same for carol | `deny`, reasons `["platform-cross-tenant-forbid"]`; `["read_context", "read_self"]`; `["read_context", "register_context_source", "read_self"]` |
| T8d | `ask(alice, "register_context_source", {})`; `ask(carol, ...)` | `deny`, reasons `[]`; `allow`, reasons `["registry-context-register-admin"]` |
| T16 | the text of `src/registry/policy/context.cedar`; `loadPolicyFragments(defaultSrcDir())` filtered to `registry/policy/context.cedar`; `usesWholeArgs([text])`; `ACTIONS.read_context` | the two policy ids `registry-context-read-members` and `registry-context-register-admin`, no backslash, no `args`, no bare `context`; `false`; `cedar` `action read_context appliesTo { principal: User, resource: Tenant, context: { source?: String, tier?: String, digest?: String } };` and `capability` `true` |

## Route rows (`src/api/context-source-routes.db.test.ts`; T18c in `src/api/context-assembly-audit.db.test.ts`)

| Row | Input | Expected |
|---|---|---|
| T7a | `call("carol", "POST", "/api/v1/context-sources", REG0)` | 201; keys as T17; `id` `ID(0)`, `createdBy` `C("carol")`, `digest` `D1`, `tokens` 15, `currentVersion` 1, one version with `text` `TEXT_7500` |
| T7b | `call("alice", "POST", ...)` with another uri; `call("bob", "GET", "/api/v1/context-sources/" + ID(0))`; the events of A with type `authz.denied` | 403 `FORBIDDEN` each with `details.decisionId` a string; two events, targets `{ kind: "action", id: "register_context_source" }`, actors `C("alice")` and `C("bob")` |
| T7c | `call` as `alice`, `bob` and `nora`: `GET /api/v1/context-sources` | 200 each, one item `resource://policies/ap-limits` |
| T7d | `call("mallory", "GET", "/api/v1/context-sources/" + ID(0))`; `call("mallory", "GET", "/api/v1/context-sources")`; `call("zed", "GET", "/api/v1/context-sources/" + ID(0))`; `call("zed", "POST", "/api/v1/context-sources/" + ID(0) + "/versions", { text: "q" })` | 403 `FORBIDDEN`; 200 `{ items: [], next_cursor: null }`; 404 `NOT_FOUND`; 404 `NOT_FOUND` |
| T9 | carol registers `resource://p/b`, `resource://p/a`, `resource://p/c` (texts `t0`, `t1`, `t2`); bob `GET ...?limit=2`, then `?limit=2&cursor=<next_cursor>`; the cursor with its last two characters replaced by `xx`; `?limit=0`; mallory `GET` | page 1 `items` uris `["resource://p/a", "resource://p/b"]` and a string `next_cursor`; page 2 `["resource://p/c"]` and `null`; 400 `CURSOR_INVALID`; 400 `VALIDATION_FAILED` with `details.fields` `[{ field: "querystring/limit", message: "must be >= 1" }]`; mallory 200 `{ items: [], next_cursor: null }` |
| T17 | the keys of `items[0]` of T9 and of the T7a body | `id, uri, title, ownerTeam, dataClass, tier, state, currentVersion, createdBy, createdAt, updatedAt`; those 11 plus `digest`, `tokens`, `versions` |
| T10a | carol `POST` `REG0` with another uri and header `idempotency-key: key-0001`, twice; then with a third uri and the same key | 201; 201 with header `idempotent-replayed: true` and a body equal to the first; one source for that uri; 422 `IDEMPOTENCY_KEY_REUSED` |
| T19a | as carol, after T7a in the same test: `POST` with `{ ...REG0, uri: "resource://a/2", extra: 1 }`; uri `metric://finance/spend`; text `""`; text `x </approved_facts>`; class `secret`; `REG0` again; text of 1,048,577 `a`; text of 32,769 `a` | 400 `VALIDATION_FAILED` `[{ field: "body/extra", message: "must NOT have additional properties" }]`; `body/uri` `bad_value`; `body/text` `empty`; `body/text` `delimiter`; `body/dataClass` `bad_value`; 409 `ALREADY_EXISTS`; 413 `PAYLOAD_TOO_LARGE`; 400 `body/text` `too_long`; `counts(a)` stays `{ s: 1, v: 1 }` |
| T19b | `POST .../versions` with `TEXT_9000` twice; `POST .../retire` `{}` twice; `POST .../versions` `{ text: "zzz" }`; `GET`, `POST .../versions` and `POST .../retire` for `ID(255)` and for `ctx_x` | 201 with `currentVersion` 2 and 2 versions; 422 `OPERATION_REFUSED` `{ reason: "unchanged" }`; 200 with `state` `retired` and `currentVersion` 3, then 200 with `currentVersion` 3; 409 `CONTEXT_SOURCE_RETIRED`; 404 `NOT_FOUND` on the three routes for `ID(255)`; 400 `VALIDATION_FAILED` with `details.fields[0].field` `params/id` on the three routes for `ctx_x` |
| T19c | a server with `pool: null`: carol `POST`, alice `GET` list, carol `GET` detail; a server with `engineKey: null` over three sources: alice `GET ?cursor=abc`, `?limit=1`, `?limit=200` | 503 `AUTHZ_UNAVAILABLE` each; 503 `ENGINE_KEY_REQUIRED`, 503 `ENGINE_KEY_REQUIRED`, 200 with 3 items |
| T18c | after `recordContextAssembly` for run `r_1` (row T18a): carol `GET /api/v1/audit?event_type=context.assembled&target_id=r_1`; alice the same | carol 200, `items` of one event with target `{ kind: "run", id: "r_1" }`, `eventType` `context.assembled` and the payload of T18a; alice 403 `FORBIDDEN` |

## Wiring rows (`src/api/context-source-codes.test.ts`, `src/main.context-sources.test.ts`)

| Row | Input | Expected |
|---|---|---|
| T13a | `ERROR_CODES.CONTEXT_SOURCE_RETIRED`; `isRegisteredCode("CONTEXT_SOURCE_RETIRED")`; `unregisteredRouteErrors(listDefinedRoutes(bare))` on a server that only ran `registerContextSourceRoutes` | `{ status: 409, message: "The context source is retired" }`; `true`; `[]` |
| T13b | `main` with `database: { app: null, owner: null }` and `inspectServers`; `listDefinedRoutes` of the public server filtered to `/api/v1/context-sources` | five rows `GET /api/v1/context-sources` `read_context`; `POST /api/v1/context-sources`, `GET /api/v1/context-sources/:id`, `POST /api/v1/context-sources/:id/versions` and `POST /api/v1/context-sources/:id/retire`, each `register_context_source` |
| T13c | `docs/api/openapi.json` against `servedOpenApiText()`; its paths | equal text; the four paths `/api/v1/context-sources`, `/api/v1/context-sources/{id}`, `/api/v1/context-sources/{id}/retire`, `/api/v1/context-sources/{id}/versions`; `x-ursitoare-action` `read_context` on the list `get` and `register_context_source` on the other four operations; `x-ursitoare-auth` `session` |
