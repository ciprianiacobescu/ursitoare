# Ursitoare Phase-1 roadmap: milestones, units and dependencies

This is the index of every Phase-1 unit of work. Each unit is one OpenSpec change under `openspec/changes/<id>/`,
implemented test-first by L4 as one pull request. Each milestone is an L4 batch.

Version 3 (2026-10-25), after a consistency check of version 2 (adjudication in the run log). Scope source: the
architecture v0.1-r5 (§13 Phase-1 plan and exit tests 1–23). Owner decisions:
`docs/decisions/0001-repo-and-toolchain.md`.

## How to read this

- **Unit ids** are OpenSpec change ids. `U07`-style numbers exist only on this page.
- **Depends on** lists the units whose code, tables, endpoints, fixtures or files this unit uses or changes. The
  evidence for each edge is in the unit's `proposal.md` (Impact). An edge never points to a later milestone.
- **Closing unit:** the last row of each milestone depends on every other unit of its milestone, so it runs last and
  its own verification runs the browser e2e suite on a tree that holds the whole milestone.
- **Independently testable:** every unit's tests run in the L4 gates against merged predecessors only, with embedded
  Postgres and the fakes of `test/support/`. No unit needs Docker, a secret, the network or a person in its gates.
  Evidence that only real services or a person can give is listed per milestone under "Outside L4".
- **Status:** `planned` (listed here), `drafted` (spec written), `reviewed` (passed the four-lens spec review),
  `ready` (passed `openspec validate --strict`, the plan validator and the L4 readiness review).

## Milestones

| M | Outcome a person can see | Units | Browser journey (fake profile) | Outside L4 |
|---|---|---|---|---|
| M0 | The engine serves the web app and reports a migrated database; supply-chain and architecture rules guard every later change | U01–U07 | `test_m0_skeleton.py` | — |
| M1 | A user signs in through OIDC into their tenant; every API call is authenticated, policy-checked and, when refused, audited | U08–U16 | `test_m1_sign_in.py` | — |
| M2 | An admin manages roles, teams and IdP group mappings and reads a verified audit log; the first admin is bootstrapped | U17–U21 | `test_m2_admin.py` | — |
| M3 | An author creates a flow from YAML, sees diagnostics and a read-only graph, and saves validated versions | U22–U29 | `test_m3_authoring.py` | — |
| M4 | An author test-runs a validated flow with mocked tools and follows each step on the run timeline; runs survive a kill | U30–U37, U35b | `test_m4_runs.py` | — |
| M5 | Flows with pure `code` nodes and pre/post hooks run durably; hook routes into effect nodes are rejected | U38–U44, U42b | `test_m5_code_hooks.py` | — |
| M6 | Admins register tool servers and grant tools per role and step; an attended dry run reads through the broker with a one-step token and shows each effect's permit while stubbing it | U45–U52, U40b, U49b, U52b | `test_m6_grants.py` | — |
| M6b | The web app is restyled on Tailwind CSS v4 and Radix primitives: grouped sidebar, home of recent work, flow workspace, schema-built run inputs, a readable run view and people's names; zero CSP violations | U15c, U18b, U15d, U07b, U21b, U07c, U28b, U37b, U37c, U52c | `test_m6b_ui.py` | the orchestrator's screenshot review |
| M7 | An admin adds an HTTP/OpenAPI, MCP or code-block tool, approves its surface and stores its credential; a flow calls it (F9) | U53–U56, U47b, U35c, U27b, U54b, U56b, U56c | `test_m7_tools.py` | — |
| M8 | `docker compose up` runs the six-container hobbyist stack; every journey so far passes against real Keycloak and Mintkey | U56d, U56e, U57, U59a, U58b, U58, U60, U59, U61, U61d, U61b, U61c | all so far | **first stack run**: journeys, contract suites against the real services, exit tests 10 (runtime), 12, 19; the delegate's stack runs at U59, U61, U61d, U61b and U61c |
| M9 | The RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed; a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown | U62–U70 (29 units incl. splits), batch `m9-llm` | `test_m9_llm.py` | stack run; exit 11 at the concurrency the broker allows |
| M10 | An author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes | U71–U73 (9 units incl. splits), batch `m10-assist` | `test_m10_assist.py` | stack run |
| M11 | A reviewed flow is published with `run_as`, started by a signed webhook, paused on an approval decided in the inbox, and then pays; a hobbyist completes first-run setup (F1, F8) | U74–U81 | `test_m11_publish.py`, `test_m11_solo.py`, `test_m11_first_run.py` | stack run (solo profile, the hobbyist default) |
| M12 | Pinned subflows, bounded `foreach` with one effect per item, and delegation to n8n; the full RF-1 runs; the integrated recovery suite passes | U82–U87 | `test_m12_composition.py` | stack run |
| M13 | `agent` nodes run a bounded loop under grants and taint; published flows are MCP tools for authorised MCP callers | U88–U90 | `test_m13_agents_mcp.py` | stack run; MCP client onboarding |
| M14 | Authors diff versions with flagged authority changes, fork runs without re-firing effects, and gate profiles with code-graded evals (F2, F3, F4) | U91–U95 | `test_m14_change.py` | stack run; exit 17 authoring eval with real models (person, reported) |
| M15 | Release readiness: observability, retention, the two-tenant sweep, SBOM and NOTICE, the load and footprint harness | U96–U100 | full suite | full stack run; exits 9 and 10 on the 2 CPU / 4 GB Linux host (person); exit 20 image SBOM |

Milestones run in order (each plan batch depends on the previous batch). Inside a milestone, units run in the
order of their edges, one at a time.

## Milestone protocol (smoke and end-to-end)

1. **Every unit (L4):** setup, build, lint, typecheck, unit and integration tests on embedded Postgres, and the whole
   browser e2e suite against the offline e2e stack (L4 runs the e2e gate in every unit's verification). Units that
   change `web/**` also get L4's generated browser checks.
   - Every task adds at least one Node test; a browser journey goes in a task that also adds Node tests (L4's red step
     runs only the test gate).
2. **Every merge to `main`:** `.github/workflows/e2e.yml` runs the browser suite on the merged tip (owner-owned).
3. **Every milestone (L4 batch acceptance, profile `milestone`):** build, lint, typecheck and test on the merged tip.
   L4 refuses an acceptance profile that lists e2e while the e2e gate serves an app, so the browser proof per
   milestone is step 1 in the closing unit plus step 2.
4. **Every milestone from M8 (outside L4):** `scripts/stack-e2e.sh` runs the same journeys with `E2E_PROFILE=stack`
   against the real compose stack, the contract suites of the fakes against the real services, and the milestone's
   "Outside L4" items. The result goes into the run log before the next plan is activated.
5. **Before activating a milestone's plan:** refresh its specs against the merged code of the previous milestone (names,
   signatures, files), then re-run `openspec validate --strict`, the plan validator and the L4 readiness review. Until
   L4 admits TypeScript stubs in red (`docs/decisions/0002`), a person also commits the milestone's signature-only
   scaffold, generated from its specs' Interfaces sections.
6. A milestone that fails stops the plan (`batch_failed`); the fix is feedback on the unit that broke it, or a new unit.

## Cross-cutting rules every spec follows

- **Security from the first unit:** every endpoint declares its authentication kind and PEP action (U13); every table is
  tenant-leading with forced RLS, or is on U03's closed allowlist of global routing tables; lookups before the tenant is
  known use U03's resolver and nothing else; every tool, LLM and delegate call is permit-first through the gateway
  (U50); only `src/identity` (OIDC) and `src/observability` (OTLP) make other outbound calls, and the architecture tests
  (U04) enforce it from M0; refusals are audited in their own transaction.
- **No real effect before publish.** Mocked test runs (U35) and attended dry runs (U51) never perform a `write`,
  `send` or `pay` effect; from M6 attended dry runs evaluate and record each effect's permit (mock runs never call the
  PEP, M4 D8 and M6 D5). Only published versions run live (U77).
- **External inputs are untrusted by default:** documents, tool and MCP results, webhook bodies (U78) and MCP caller
  arguments (U89) carry the `untrusted` label.
- **Shared files have one extension point.** The e2e stack grows only through part files under
  `test/support/e2e-stack/parts/`, discovered from the directory and started in file-name order (`10-database.ts`,
  `20-web.ts`, `25-oidc.ts`, and so on), so adding a part edits no shared file (U06). A part's code is
  `test/support/e2e-stack/<name>-part.ts`; the part file is a one-line re-export created with it, never a stub. The parts are the one boot recipe:
  a part returns the env and `*_FILE` paths the engine needs, and the crash harness (U32) boots its child engines from
  the same parts. The web app grows through feature files `web/src/features/NN-<name>.tsx` collected by `registerFeature` (U07) and `stepRenderers` (U37); the interpreter through
  `registerNodeRuntime` (U33); policy through per-module fragments `src/<module>/policy/*.cedar` (U11b); the CLI through
  its command registry (U20), where a unit adding CLI commands edits its group's index (`src/cli/<group>/index.ts`), or `src/cli/builtin.ts` for a new group, in a named task
  (`registry.registerCommand(name, command)`) and two such units in one milestone need a depends_on edge; architecture rules are added as `test/arch/<rule>.ts` with its test (U04's `Violation` with an `ARCH_*` code); the module graph lives in `test/arch/modules.ts` (U04); a unit that needs a new module or
  edge changes it in its red step and says why in its design. A unit that changes what the engine needs at boot, or what
  journeys need seeded, names the part file it adds.
- **Testability:** every requirement has scenarios for success, bad input, absence and dependency failure; time and
  ids are injected (DBOS timers are the stated exception: about 1 s with tolerance-bounded assertions); no sleeps.
  Logic lives in `.ts` modules that the Node test runner can run; `.tsx` stays thin and is proved in the browser.
- **Usability:** every UI unit states keyboard and screen-reader behaviour, empty, loading and error states, uses
  U15's kit and messages, and passes `assert_accessible(page)` in its journey. Every list endpoint uses U14's cursor
  contract; every error code is in U14's registry; every create endpoint honours `Idempotency-Key`.
- **Web styles (from M6b):** tokens only (no palette utilities such as `bg-red-500`); one stylesheet entry,
  `web/src/styles/app.css`, and no CSS import elsewhere (U15c's rule tests walk `web/src` and enforce both).
- **Web dialogs and selects (from M6b):** native `<dialog>` and `<select>`; no Radix primitive that injects a `<style>`
  element under the engine's CSP (Dialog, AlertDialog, Select, a modal DropdownMenu; M6b decision memo). Only the
  allowlisted primitives of U15c's `web/src/ui/` are used.
- **Browser tests watch the CSP and the layout (from M6b):** every new browser test calls `watch_csp(page)` and
  `assert_layout(page)` (U15c, `e2e/conftest.py`) and asserts that no Content Security Policy violation was raised.
- **Partition-ready:** tables that architecture §6 partitions are created partitioned, with the partition column in
  their key, plus a DEFAULT partition, by the unit that creates them. U02's `ensurePartitions(ownerPool, clock)` runs
  after `migrate` at boot as the owner role: it finds every partitioned table of schema `ursitoare` from the catalog
  (granularity from the table comment `partition: day|month`) and creates partitions for a window around the clock. Each
  creating unit tests an insert at `fixedClock` dates outside the current month. The app role has privileges on the
  parent only, never on a leaf partition (U03's catalog test). U97 moves rows out of the DEFAULT partition when it
  creates a range partition.
- **Origins:** one validator, `validateOrigin(url, { local })` (U47), checks every tool-server, provider (U63) and
  delegate (U84) origin: https by default; an admin-flagged local origin may use http and RFC 1918, ULA or host-gateway
  addresses; never loopback, link-local or metadata addresses, nor the stack's own service names (broker, vault,
  postgres, keycloak, engine). Fakes are reached by names under the reserved `fake.test` domain: fake-egress maps them
  to loopback upstreams, and the stack's fakes container carries them as network aliases.
- **Tool registration (from M7):** registration of non-fixture tool servers goes through
  `/api/v1/tool-registrations/<kind>` (`openapi`, `mcp`, `code`: U53, U54, U55); the generic `POST /api/v1/tool-servers`
  stays fixture-only.
- **Validator version (from M7):** a stricter validator change bumps `VALIDATOR_VERSION` (U27b, `src/authoring`) in its
  own unit; a non-draft version stamped with an older value is refused at run start (cause `validation_stale`) until it is
  validated again.
- **Capabilities:** a unit that extends a capability another change created writes ADDED requirements, never REMOVED,
  and does not contradict the earlier requirements. From M5, a unit may MODIFY an accepted requirement only by restating
  the whole requirement with its name and scenario names unchanged, as the one owner of that requirement in its
  milestone, with one new test that traces it.
- **Journeys seed through fixtures:** every journey uses `fresh_state` and the seed fixtures of `e2e/conftest.py`, never
  inline seeding, so the stack profile (U61b) changes the fixtures, not the journeys.
- **Stack-run steps (from M8):** the stack run is `scripts/stack-e2e.sh` plus the step files `scripts/stack-e2e.d/NN-*.sh`, run in file-name order under one step allow-list; the `9N` steps run from the exit trap after any outcome.
- **Token-bound internal routes (from M8):** a route that authenticates a service token resolves its tenant through tenant routes that hold only the token's hash (U59a binds them, U60 resolves them), never from the request body, and the engine holds no service token.
- **Migrations:** each unit that changes the schema adds one file `src/db/migrations/NNNN_<topic>.sql`. U02 owns
  `0001_base.sql` and U03 `0002_tenancy.sql`; from M1 a unit's version is 10 × its unit number, plus 5 for a `b` suffix and
  6 for `c` (U08 `0080_audit.sql`, U11b `0115_<topic>.sql`). Versions are unique, gaps are allowed, pending files apply in
  ascending order. Only `prepareDatabase` (U02: migrate, then ensurePartitions) applies them: the test global setup, the
  e2e database part, and the one-shot owner job (U59). The engine process never holds the owner credentials.
- **The DBOS schema** `dbos` is not a migration file: `prepareDurable(ownerUrl)` (U30) runs `DBOS.migrate` as the owner, next to `prepareDatabase`; the engine never migrates (M4 decision D1).
- **Public repository:** no secret, and no description of an unfixed vulnerability in any dependency, in any spec.

## Unit catalogue

**Cap** is the OpenSpec capability (`openspec/specs/<cap>/`); **Module** is the top-level `src/<module>` directory the
unit owns or adds code to (sub-directories are internal; — for none). **Seed** is the `seed/` subtree the unit ports.
All units start as `planned`.

### M0 Walking skeleton

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U01 | `add-engine-skeleton` | `engine-runtime`, `engine-config` | `core`, `config`, `observability`, `api` | `src/config`, `src/core`, `src/observability`, `src/api`: typed config from env and `*_FILE` secrets (an empty secret file refuses start), the engine key file, a redacting logger, `Clock`, `IdSource`, a no-op `Tracer` port, `buildServer` with the error envelope and request ids, the health-check registry (`/health` stays 200 and `ok` while every registered check passes), graceful shutdown. Replaces the bootstrap `src/main.ts` and `src/health.ts`; keeps `startServer(port, host)` | — | — | — | planned |
| U02 | `add-db-foundation` | `database`, `test-database` | `db` | `src/db`: `pg` pool, forward-only migrations with checksums and an advisory lock, roles `ursitoare_owner` and `ursitoare_app` (not superuser, no `BYPASSRLS`, owns nothing), a `db` health check registered only when a database is configured; `test/support/global-setup.ts` (embedded Postgres 18.4) and `test/support/pg.ts` (`withTestDatabase` with owner and app pools); `ensurePartitions(ownerPool, clock)` (cross-cutting rule); `.sql` migrations ship as source (the engine runs from source) | U01 | — | — | planned |
| U03 | `add-tenancy-foundation` | `tenancy`, `tenancy-catalog` | `tenancy` | `src/tenancy`: `tenant` (with `review_profile`, default `solo`), `TenantContext`, `withTenantTx`, `ensureDefaultTenant`; the global routing pattern (`tenant_route(kind, key_hash)`, SECURITY DEFINER `register_tenant_route` and `resolve_tenant`, `resolveTenantBy(pool, kind, key)`); a catalog test over schema `ursitoare` with a closed allowlist (`tenant`, `schema_migration`, `tenant_route`) and runtime-role assertions; `test/support/tenants.ts`; SECURITY DEFINER `unregister_tenant_route(p_kind, p_key_hash)` for expiring keys; the catalog test also checks that the app role has no privilege on any leaf partition | U02 | 18 (foundation) | — | planned |
| U04 | `add-architecture-fitness` | `architecture-rules`, `architecture-require-forms`, `architecture-tree-blockers` | — | `test/arch/`: the complete Phase-1 module graph in `modules.ts`, copied from the appendix 'Module graph' of this roadmap, import rules, the network rule (outbound APIs only in `src/gateway`, `src/identity` for OIDC and `src/observability` for OTLP), no `seed/` import, no `src`→`test` import, no `console`, `process.env` only in `src/config`, a secret-pattern scan of tracked files | U01 | 6 (foundation) | — | planned |
| U05 | `add-supply-chain-gate` | `supply-chain`, `install-time-code` | — | `test/arch/licences.test.ts`: every installed npm and Python dependency has an allowlisted licence; every `package.json` pins exact versions; `onlyBuiltDependencies` equals the reviewed list | — | 20 (lockfiles) | — | planned |
| U06 | `add-e2e-stack` | `e2e-stack` | — | `test/support/e2e-stack/`: `startE2eStack`, parts discovered from `parts/` in file-name order, each returning the env and `*_FILE` paths the engine needs, embedded Postgres, migrations, the tenant row, throwaway engine key and secret files; a loopback-only control listener (`POST /reset`, `POST /faults`) that the engine never has (arch test); `fresh_state` fixture in `e2e/conftest.py` | U01, U02, U03, U04 | — | — | planned |
| U07 | `add-web-shell` | `web-shell` | `api`, `web` | `web/src/app`: shell with landmarks, `registerFeature` route and nav registry, landing page with engine health, `ApiClient` for `/api/v1`; the engine serves `web/dist` for GET outside `/api` (unknown `/api/*` → 404 envelope) with exact security headers (CSP without `unsafe-inline`/`unsafe-eval` in `script-src`); journey `test_m0_skeleton.py`. **Closing** | U01–U06 | — | — | planned |

### M1 Sign-in and the policy core

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U08 | `add-audit-chain` | `audit` | `audit` | `src/audit`: `audit_event` partitioned by month, gapless `seq` through a per-tenant head row, one `canonicalize()` for writer and verifier, `appendAudit` and `appendAuditCommitted` (own transaction, for refusals), `verifyChain`, head anchors HMAC-signed with the engine key; the app role may only INSERT and SELECT (trigger rejects UPDATE); property test | U03 | — | — | planned |
| U09 | `add-fake-oidc` | `test-fake-oidc` | — | `test/support/fake-oidc/`: discovery, JWKS, accessible login form, code with PKCE, token, userinfo, end-session; organisations A and B; users alice (groups `ursitoare-authors`, `team-finance`), bob (`ursitoare-approvers`, `team-finance`), carol (`ursitoare-admins`), mallory (B; `ursitoare-authors`); clients `ursitoare-engine` and `ursitoare-mcp` (audience); a minting helper for bad tokens (aud, iss, alg, exp, nonce, two organisations); contract suite against a base URL | — | 19 (fixture) | `deploy/keycloak-footprint` | planned |
| U10 | `add-identity-model` | `identity` | `identity` | `src/identity`: `user`, `idp_link`, `tenant_idp` (resolved through route kind `idp`), `resolveTenantForToken(issuer, organizationClaim)` refusing unknown issuers and ambiguous organisations, `upsertUserFromClaims`; two-tenant tests; `idp` routes are registered only by provisioning code on the owner pool, never from a request; route kind `idp` is reserved: `register_tenant_route` refuses it unless the owner role calls it (U03), and this unit provisions through the owner pool | U03 | 18 | — | planned |
| U11 | `add-pdp-cedar` | `policy-engine` | `pdp` | `src/pdp`: port the Cedar engine; `PolicyRequest`, `Decision`, `Permit`; slices over 24 entities are an evaluation error, so deny; strict validation; `policy_set_version`; `policy_decision` partitioned by month; `createPdp`, `Pdp.check` | U03 | 6 (deny on error) | `policy-cedar` | planned |
| U11b | `add-policy-catalogue` | `policy-catalogue` | `pdp` | The Phase-1 action catalogue (§9.2, plus `manage_tenant`) with a typed context per action; the platform layer loaded from code by `@id` (cross-tenant forbid, untrusted-egress forbid covering write, send and pay, agent-consequential forbid) and an empty tenant layer; per-module policy fragments `src/<module>/policy/*.cedar`; `Pdp.allowedActions(principal, actions)` | U11 | 18 | `policy-cedar/policies` | planned |
| U12 | `add-oidc-login` | `identity-authn` | `identity` | `src/identity/oidc`: relying party (code, PKCE, state, nonce), `/auth/oidc/login`, `/callback`, `/logout`; server-side sessions found through route kind `session`; `HttpOnly`, `SameSite=Lax` cookie; CSRF token issued; refusals audited in their own transaction; e2e stack part `parts/25-oidc.ts`; sessions unregistered on logout and expiry through `unregister_tenant_route`; route kind `session` is registered from the app role; the login and callback routes are raw until U13 classifies them | U06, U08, U09, U10 | — | — | planned |
| U13 | `add-api-pep` | `api-authz` | `api` | `src/api`: `defineRoute` with the authentication union (`session`, `bearer(audience)`, `hmac(kind)`, `service_token`, `public(health \| oidc \| static \| well_known)`; unwired kinds refuse), `buildInternalServer`, resource loaders and the list-filter contract, CSRF and Origin enforced on non-GET session routes, 401 and 403 envelopes with the decision id (403s audited), a coverage test over every listener, `GET /api/v1/me` with capabilities | U07, U11b, U12 | 6 | — | planned |
| U14 | `add-api-conventions` | `api-conventions` | `api` | `src/api`: the cursor pagination contract, the error-code registry `error-codes.ts` with a test that every boundary code is registered, `Idempotency-Key` handling, `/api/v1/openapi.json` generated from route schemas with a committed copy and a drift test, a test that SPA routes and API routes never collide | U13 | — | — | planned |
| U15 | `add-web-ui-kit` | `web-kit` | `web` | `web/src/kit`: tokens and theme, capability filtering of U07's nav registry from `/me.capabilities`, Empty, Loading and Error panels using one `messages.ts` (decision id on 403), ConfirmDialog, live-region toasts; `assert_accessible(page)` (axe-core, offline) in `e2e/conftest.py`; adds `assert_accessible(page)` to `e2e/test_m0_skeleton.py` and every later journey | U07, U13 | — | — | planned |
| U15b | `add-web-data-kit` | `web-data-kit` | `web` | `web/src/kit`: DataTable on the cursor contract, Form and Field mapping envelope details, a JSON-Schema form renderer (`SchemaForm`) | U14, U15 | — | — | planned |
| U16 | `add-web-sign-in` | `web-auth` | `web` | Sign-in and sign-out, session expiry, user and tenant in the header, the CSRF header in `ApiClient`; `login(page, user)` in `e2e/conftest.py`; tenant B with mallory is seeded by its part `parts/27-tenant-b.ts`; journey `test_m1_sign_in.py` (tenant A and B isolation, 401 without a session). **Closing** | U08–U15 | — | — | planned |

### M2 Users, roles and the audit log

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U17 | `add-roles-and-memberships` | `identity-rbac` | `identity`, `api` | `role`, `team`, `membership`, `idp_group_map`; default roles at tenant bootstrap (`tenant_admin`, `author`, `approver`, `auditor`); the configured bootstrap admin group (default `ursitoare-admins`) mapped once, audited; token groups become memberships at sign-in; roles and teams as Cedar parents; memberships come from mapped IdP groups; a direct role grant exists only for service accounts (U18) and through the audited break-glass `grant-role` (U20); no self-elevation; e2e part `parts/30-rbac.ts` seeds the group mappings (`ursitoare-authors` → `author`, `ursitoare-approvers` → `approver`, `team-finance` → team `finance`) in tenants A and B | U10, U11b, U12 | 18 | — | planned |
| U18 | `add-admin-api` | `admin-api` | `api`, `identity` | `/api/v1/users`, `/service-accounts`, `/roles`, `/teams`, `/idp-group-map`, `/users/{id}/idp-links` under `manage_users_roles`; an audit event per action; `PUT /api/v1/tenant/review-profile` under `manage_tenant`, audited, returning a warning when a solo tenant has two or more human members | U08, U13, U14, U17 | — | — | planned |
| U19 | `add-audit-api` | `audit-api`, `audit-verification` | `api`, `audit`, `pdp` | `GET /api/v1/audit`, `/audit/verify`, `/policy-decisions` under `read_audit` | U08, U11b, U13, U14, U18 | — | — | planned |
| U20 | `add-admin-cli` | `ops-cli` | `cli`, `config` | `src/cli`: `ursitoare admin` with a command registry: `bootstrap-admin --group`, `grant-role`, `revoke-role`, `verify-audit`, `list-users`; owner-role connection only here; every command audited; the registry also holds top-level commands that need no database (`ursitoare init-secrets`) | U08, U17 | — | — | planned |
| U21 | `add-web-admin` | `web-admin` | `web` | Users, roles, teams, group mappings, the audit log with its verification status; journey `test_m2_admin.py` (carol maps a group; alice sees a 403 page with the decision id). **Closing** | U15–U20 | — | — | planned |

### M3 Flow authoring

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U22 | `add-flow-format-model` | `flow-format` | `authoring` | `src/authoring/format`: format v0 types with the v0.2 fields (`hooks`, `profile`, `skills`, `context`, `expose`), the full `Catalogue` interface (see Shared interfaces), safe YAML parsing (size, depth, alias limits), canonical JSON and `contentHash()`, the `${{ }}` reference parser; `docs/authoring/format.md` | — | — | `format/src` (types, io, canonical, refs) | planned |
| U23 | `add-taint-static` | `taint` | `authoring` | `src/authoring/taint`: the §8.7 algebra (labels, joins; `code` takes the union; `llm.extract` output is `extracted`), static propagation over the graph, `flowCapabilities(flow, catalogue)` (`reads_untrusted`, `reads_private`, `has_send_or_pay`) | U22 | 4 (foundation) | `policy-cedar/src/extractor.ts` | planned |
| U24 | `add-test-catalogue` | `test-catalogue` | — | `test/support/catalogue/`: the 20 mock blocks, RF-1, `rf-1-core` (no delegate; `pay → done`), `rf-1-core-approval`, and `test/support/hook-flows/`; a typed loader implementing `Catalogue`; `rf-1-core-approval` uses U17's default role `approver` (the seed's `finance-approver` is renamed) | U17, U22 | — | `shared/catalogue`, `shared/flows`, `node-hooks/flows` | planned |
| U25 | `add-flow-validator` | `flow-validation` | `authoring`, `cli` | `src/authoring/validate`: port L1–L3 onto `add-taint-static` (the seed's own lattice and its `code` relabelling are dropped), 47 error and 5 warning codes, the diagnostic shape, a generated `docs/authoring/diagnostics.md` with a test that every code is documented, `ursitoare flow validate --file <path>` | U20, U22, U23, U24 | — | `format/src`, `format/test` | planned |
| U26 | `add-block-registry` | `registry-blocks` | `registry` | `src/registry`: immutable block versions (schemas, `effect`, `data_class`, `untrusted_fields`, `untrusted_result`, `unsafe_to_retry`, an optional `binding`), `RegistryCatalogue`, audited catalogue import, `GET /api/v1/blocks`; `RegistryCatalogue` fills `block` and `role` (from U17's roles) | U03, U08, U13, U14, U17, U25 | — | — | planned |
| U27 | `add-flow-registry` | `flow-registry` | `registry` | `src/registry/flows`: `flow` (owner team) and `flow_version` (content hash per tenant; draft and validated; `author`, `requested_by`); create, validate, versions, reads; `edit_flow` and `read_flow` scoped to the owner team; audit | U08, U13, U14, U17, U25, U26 | — | — | planned |
| U28 | `add-web-flow-editor` | `web-flow-editor` | `web` | Flow list, a CodeMirror 6 YAML editor compatible with the CSP, diagnostics linking to the docs anchors, saving versions; stack part `parts/35-catalogue.ts` seeds the test blocks | U15, U16, U27 | — | — | planned |
| U29 | `add-web-flow-graph` | `web-flow-graph` | `web` | A pure layout function (tested), SVG with an accessible node list, a node detail panel; journey `test_m3_authoring.py`. **Closing** | U22–U28 | — | — | planned |

### M4 Runs, durability and the timeline

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U30 | `add-dbos-runtime` | `durable-runtime` | `durable` | `src/durable`: DBOS 5.3.0 on the same Postgres, constant `applicationVersion`, the `runs` WorkflowQueue, the role DBOS connects as (tested), RLS honoured inside DBOS steps, a guard that only the runtime and run-data repositories touch `dbos.*`; stack part `parts/40-durable.ts`; `prepareDurable` creates the `dbos` schema (D1); the stack's reset suspends and resumes the runtime and checks the `runs` queue (D3: `part.ts`, `reset.ts`, `global-setup.ts`) | U02, U03, U04, U06 | — | `core-dbos/src` | planned |
| U31 | `add-envelope-store` | `run-data` | `runs` | `src/runs/store`: `run`, `step_execution` partitioned by day (key includes the day), content-addressed `envelope_payload`, `event` partitioned by month; repositories with tenant checks | U03 | — | — | planned |
| U32 | `add-crash-harness` | `test-crash-harness` | `config` | `test/support/crash/`: `spawnEngine({ faultPoints })` booting child engines from the e2e stack's parts, `kill()`, `restart()`, `withDedicatedCluster()`; a `FaultPoints` port in `src/config` that production config cannot enable (arch test); child engines boot from the e2e stack's `discoverParts()` | U01, U02, U06, U30 | 1, 2 (harness) | `shared/harness` | planned |
| U33 | `add-interpreter-core` | `interpreter` | `interpreter` | `src/interpreter`: the node visit structure of the hooks spike (hook lists empty), `registerNodeRuntime(kind, runtime)` with a conformance kit, kinds `switch`, `wait`, `end` and `block` through `ToolInvoker`, the run's `EffectMode` (`live`, `mock`, `stub`), reference resolution, step records; starts only by registry id and hash | U22, U24, U27, U30, U31 | 1 (part) | `node-hooks/src/interpreter.ts`, `core-dbos/src` | planned |
| U34 | `add-effect-intents` | `idempotency` | `runs` | `src/runs/intents`: run lineage, `idem_key = idemKey(tenant, lineage, node, effect_seq, generation)` (`ik1_` + sha256, ADR-08, M4 decision D9), `effect_intent` before every consequential call; a kill between intent and done gives one effect | U31, U32, U33 | 2 (RT-8 foundation), 3 | — | planned |
| U35 | `add-mock-test-runs` | `flow-testing` | `api`, `interpreter` | `POST /api/v1/flows/{id}/versions/{hash}/test`: mock mode, every effectful node mocked or the test fails, never egresses; `test_flow` scoped to the owner team | U13, U14, U27, U33, U34, U36 | — | `shared/harness` | planned |
| U35b | `add-flow-test-cli` | `ops-cli` | `cli` | `ursitoare flow test --file <path> --mocks <path>`: offline and in-process with in-memory stores (M4 decisions D14, D15: split from U35); the default-registry scenario lists every command | U20, U33, U34, U35 | — | — | planned |
| U36 | `add-runs-api` | `runs-api` | `api`, `runs` | `GET /api/v1/runs` (filtered by `read_run`), `GET /runs/{id}`, steps, payloads, `POST /runs/{id}/cancel` (`debug_run`); `read_run` scoped to the owner team and the run principal | U13, U14, U31, U33 | — | — | planned |
| U37 | `add-web-run-timeline` | `web-runs` | `web` | Run list and the timeline with a `stepRenderers` registry, inputs and outputs, outcomes, decision links, polling; "Test run" with a mocks editor; journey `test_m4_runs.py`. **Closing** | U29, U30–U36 | — | — | planned |

### M5 Code nodes and hooks

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U38 | `add-code-sandbox` | `sandbox` | `sandbox` | `src/sandbox`: the hardened `WorkerSandbox` (QuickJS-in-Wasm workers with `env: {}`, memory ceilings per bucket, stack clamp, hard kill at timeout + 250 ms, typed non-retryable faults, pool sizing); the escape suite; an arch rule that `src/sandbox` imports no host I/O module other than `node:worker_threads` | U01, U04, U05 | 15 | `sandbox-quickjs` | planned |
| U39 | `add-code-node-runtime` | `node-code` | `interpreter` | `code` nodes inside their DBOS step, pure; sandbox faults not retried; memory and recursion bombs contained; conformance kit | U22, U24, U25, U30, U31, U33, U35, U38 | 15 | — | planned |
| U40 | `add-taint-runtime` | `taint` | `interpreter` | Runtime labels on step records with the static algebra; a property test that static taint includes runtime taint on the fixtures | U22, U23, U24, U25, U31, U33, U38, U39 | 4 (part) | — | planned |
| U41 | `add-hook-checker` | `hooks-static` | `authoring` | Hooks grammar v0.2; `H_SCHEMA`, `H_BLOCK`, `H_ROUTE_TARGET`, `H_ROUTE_HUMAN`, `H_RETRY_SCOPE`, `H_CYCLE`, `H_DOMINANCE`, `W_NO_MATCH`, and `H_ROUTE_EFFECT` (X3, accepted); no `allow_effect_retry` on `pay` | U22, U23, U24, U25 | 21 (static) | `node-hooks/src/check.ts`, `specs/node-hooks-spike-design.md` | planned |
| U42 | `add-hook-runtime` | `hooks-runtime` | `interpreter` | Pure code hooks fused into the node step, the action matrix, `ctx.next` and `ctx.from`, retries with a new effect key per attempt; scenarios S13 and S18c on the synthetic hook flows; the escape suite on hook code; the trace persists in U42b, and the SIGKILL proofs C1, C2 and C6 are U43's | U22, U23, U24, U25, U31, U33, U34, U38, U39, U40, U41 | 21 (part), 23 | `node-hooks/src/hooks.ts` | planned |
| U42b | `add-hook-trace` | `hooks-trace` | `runs`, `api`, `interpreter` | The hook trace on each step row (migration `0425`), `input_original` as a payload, `StepView.hooks`, the pure `approvalsOnPath(steps)` | U24, U31, U33, U36, U38, U39, U41, U42 | 21 (part) | `node-hooks` | planned |
| U43 | `add-block-hooks` | `hooks-block` | `interpreter` | Block hooks as their own steps through `ToolInvoker` (`phase`, `hookId`, invoke context `kind: hook`), `on_error: continue`, hooks in mock mode; the hook SIGKILL proofs C1, C2 and C6 | U06, U22, U24, U30, U31, U32, U33, U34, U35, U38, U39, U41, U42, U42b | 21 (part), 22 (part) | `node-hooks` | planned |
| U44 | `add-web-hooks-view` | `web-runs` | `web` | Hooks and hook routes on the graph; hook steps and fused results on the timeline; journey `test_m5_code_hooks.py`. **Closing** | U07, U15, U15b, U16, U24, U25, U27, U28, U29, U35, U36, U37, U38, U39, U40, U41, U42, U42b, U43 | — | — | planned |

### M6 Egress, tool registry, grants and dry runs

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U40b | `add-hook-taint-check` | `taint`, `flow-validation` | `authoring` | Static hook taint matches the M5 runtime: a hook's output widens the node's output and each field as U42 does, and an untrusted reference in the `with` of a non-`read` block hook is `L3_TAINT_TO_CONSEQUENTIAL` (hook edges are checked); a property test that static taint includes runtime taint on hooked runnable flows; it lands before U50's taint gate | U22, U23, U24, U25, U38, U39, U40, U41, U42, U43 | 4 (part) | — | planned |
| U45 | `add-fake-egress-proxy` | `test-fake-egress` | — | `test/support/fake-egress/`: broker token issue (service-token auth, TTL), proxy `/<service_uuid>/<path>` (bearer check, credential injection), per-service routing to loopback upstreams, streaming and redirect pass-through, recorded requests, audit-event emission to a configured sink, the vault write endpoint with identities; contract suite against a base URL; routes for names under `fake.test`; a credential-less route | U09 | 13 (fixture) | `deploy/mintkey-footprint` | planned |
| U45b | `add-fake-tools` | `test-fake-tools` | — | `test/support/fake-tools/`: port `seed/shared/mocks/mock-tools.mjs`: the 20 test-catalogue blocks as loopback handlers behind fake-egress routes (`tools.fake.test`), recorded calls, reset, per-route delay and failure; contract test; e2e part `parts/50-tools.ts` (registers its routes in the fake egress that U46's part started) | U06, U09, U24, U32, U45, U46 | — | `shared/mocks` (mock tools) | planned |
| U46 | `add-gateway-client` | `gateway` | `gateway`, `config`, `pdp` | `src/gateway`: `requestToken(permit, tag)` (the TTL is the permit's), never refreshed; `send(permit, request, token, tag)` refuses unless method, host, path and body digest equal the permit; manual redirects (a 3xx is returned, never followed); `X-Ursitoare-Call`; run and step ids in the trace; startup self-check (empty secret files, or a broker that issues a token to an unauthenticated caller, refuse start); the egress-site inventory (C2 scan) and the runtime check that a permit came from the PDP; stack part `parts/45-egress.ts` | U01, U04, U06, U11, U11b, U32, U45 | 6 (part), 12 (part), 13 | — | planned |
| U47 | `add-tool-registry` | `tool-registry` | `tools`, `api` | `src/tools`: `tool_server` with `validateOrigin` (cross-cutting rule 'Origins'), surface-digest approval (team: approver ≠ registrant; solo: explicit, audited self-approval), approval writes immutable `<server>.<tool>` block versions with their binding, drift disables; a `fixture` adapter that binds the test-catalogue blocks to `add-fake-tools` | U03, U08, U11, U11b, U13, U14, U17, U22, U24, U26, U45b | — | — | planned |
| U48 | `add-credentials` | `credentials` | `credentials`, `gateway`, `api` | `credential_ref` (egress target, Mintkey service id, pinned target origin; the target stored in Mintkey is the origin only, scheme, host and port, and the gateway sends the full upstream path), write-only `POST /api/v1/credentials` and rotate through the vault endpoint, `manage_credentials`, never logged; the `ServiceResolver` port; part `52-tool-servers`; API code `EGRESS_UNAVAILABLE` | U03, U06, U08, U11, U11b, U13, U14, U17, U32, U45, U45b, U46, U47 | 12 (part) | — | planned |
| U49 | `add-grants-model` | `grants` | `grants`, `api` | `src/grants`: `grant`, the compiler to static Cedar, node fingerprints, `reconfirmationsFor`, `/grants` | U08, U11, U11b, U13, U14, U17, U22, U26, U27, U41, U46, U47, U48 | 16 (part) | `policy-cedar/policies` | planned |
| U49b | `add-policy-deploy` | `policy-deploy` | `grants`, `api`, `pdp` | The tenant layer as stored policy sets (compiled grants plus optional hand-written Cedar); `POST /api/v1/policies/validate` and `/deploy` (tenant layer only; a platform `@id` collision fails); the per-tenant live policy runtime, swapped at deploy so every check uses the current set; `toCedarArgs` for U50 | U08, U11, U11b, U13, U14, U22, U26, U46, U47, U48, U49 | 16 (part) | — | planned |
| U50 | `add-tool-invocation` | `tool-invocation` | `runtimes`, `interpreter`, `pdp` | `src/runtimes/invoke`: PEP `invoke_tool` with the full context (taint, `approvalsOnPath`, fingerprint, `sod_excluded` from the initiator, `kind` node or hook) on the input after pre-hooks, then intent, token and send; result taint per `untrusted_result`; `EffectMode` honoured; request-equals-permit | U03, U11, U22, U24, U31, U33, U34, U35, U38, U39, U40, U41, U42, U42b, U43, U45, U45b, U46, U47, U48, U49, U49b | 1, 6 (part), 13, 16 (part), 21 (part) | — | planned |
| U51 | `add-dry-runs` | `flow-testing` | `api`, `interpreter`, `runtimes` | `POST /api/v1/flows/{id}/versions/{hash}/dry-run`: attended, the caller in the owner team, no `run_as` or trigger; reads live through the invoke path, `write`, `send` and `pay` evaluated, recorded and stubbed; per-node fakes; `dry_run_flow`; `GET /api/v1/runs/{runId}/decisions` | U11, U11b, U13, U14, U17, U27, U31, U33, U34, U35, U36, U41, U42b, U43, U45, U45b, U46, U47, U48, U49, U49b, U50 | — | — | planned |
| U52 | `add-web-grants` | `web-tools` | `web` | Tool-server and grant administration, re-confirmations, policy validation and deploy | U07, U15, U15b, U16, U21, U47, U49, U49b | — | — | planned |
| U52b | `add-web-dry-runs` | `web-runs` | `web` | The "Dry run" button (input and fakes), each effect's permit and "stubbed" on the run page; journey `test_m6_grants.py` (denied without a grant; granted, the read reaches the fake upstream; `pay` stubbed with its permit shown). **Closing** | U07, U15, U15b, U16, U28, U35, U36, U37, U40b, U44, U45, U45b, U46, U47, U48, U49, U49b, U50, U51, U52 | — | — | planned |

### M6b UI foundation

The owner's review of the live offline stack (2026-11-17) found the web app unusable by eye: about 17 KB of hand-written CSS, a 297 px bulleted nav, a home page that says only "Engine healthy", raw ids, a 4,634 px flow page and hand-typed JSON for runs. M6b restyles the web app and keeps the frozen pins of the M0 to M6 journeys. Plan `.l4/plans/m6b.json`, batch `m6b-ui`; it runs between M6 and M7, and M7's web specs are re-based on its delivered shapes before activation.

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U15c | `add-ui-foundation` | `web-design-system` (new); MODIFIED `web-runs` | `web` | Tailwind v4 build, the single stylesheet entry with cascade layers, token utilities, new tokens, `web/src/ui/` primitives, the design-system rule tests, `watch_csp` and `assert_layout` | U05, U07, U15, U15b, U16, U21, U28, U29, U37, U44, U52, U52b | — | — | planned |
| U18b | `add-people-lookup` | `people-directory` (new) | `identity`, `api`, `web` | `GET /api/v1/people` and `GET /api/v1/me/teams` (`read_self`), with the web name cache and hooks | U03, U07, U10, U11, U11b, U13, U14, U17, U21 | — | — | planned |
| U15d | `restyle-web-kit` | `web-kit`, `web-data-kit` | `web` | The kit restyled through its own CSS, with its API kept; `captionDisplay`; `PageHeader` and `Section` | U15, U15b, U15c | — | — | planned |
| U07b | `add-app-shell` | `web-shell` | `web` | Grouped left sidebar, compact banner, narrow-screen menu, sign-in and not-found pages | U07, U15, U15c, U16, U21, U28, U37, U52 | — | — | planned |
| U21b | `restyle-admin-pages` | `web-admin`, `web-tools` | `web` | The seven admin pages through the kit, with names instead of ids where nothing pins the id | U07b, U15c, U15d, U18b, U21, U52, U52b | — | — | planned |
| U07c | `add-home-dashboard` | `web-shell` | `web` | Recent runs, recent flows and next steps for a signed-in user; the public home unchanged | U07, U07b, U15, U15b, U15c, U15d, U16, U18, U18b, U21, U27, U28, U36, U37, U47, U49b, U52 | — | — | planned |
| U28b | `add-flow-workspace` | `web-flow-editor` (ADDED, MODIFIED ×1) | `web` | Two-column workspace, panel placement, jump links, owner-team suggestions, author names | U07b, U15c, U15d, U18b, U28, U29, U37, U52b | — | — | planned |
| U37b | `add-run-inputs-form` | `web-runs` | `web` | Input form from the flow's input schema, synced with "Input (JSON)"; per-node answer rows synced with the mocks and fakes JSON | U07b, U15b, U15c, U15d, U28, U28b, U29, U35, U37, U52b | — | — | planned |
| U37c | `add-run-view` | `web-runs` | `web` | Run header badge, durations, inline output previews, a two-column timeline and details; runs list with durations and names | U07b, U15, U15b, U15c, U15d, U18b, U36, U37, U44, U51, U52, U52b | — | — | planned |
| U52c | `add-visual-review` | `web-design-system` | `web` | Journey `test_m6b_ui.py`: every page per role, CSP, layout, axe, screenshots for the orchestrator's review by eye. **Closing** | U06, U07b, U07c, U09, U15c, U15d, U16, U18b, U21b, U28b, U37, U37b, U37c, U52b | — | — | planned |

### M7 Tool adapters (F9)

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U47b | `add-tool-adapters` | `tool-registry`, `tool-invocation` (ADDED, MODIFIED ×3) | `tools`, `runtimes`, `interpreter` | The one owner of the adapter seam (split from U53 to U55, M7 decision D1): `ToolCallSpec`, `CallAdapter` and `checkAdapterSurface`, call tools in the surface digest, store and directory, invoke dispatch to injected `calls` and `code` adapters, and `code` calls authorised with `permit: null` and sent nowhere (an `http` or `mcp` call without a permit is refused `permit_missing` before any token request); no route, migration or part | U03, U08, U11, U22, U26, U31, U33, U34, U46, U47, U48, U49b, U50, U51 | 13 | — | planned |
| U35c | `add-cli-sandbox` | `architecture-rules` (MODIFIED ×1), `ops-cli` | `cli` | `ursitoare flow test` runs `code` nodes and code hooks in a one-worker sandbox pool (carry-forward D5 of M5); the module graph row `cli` gains `sandbox` | U04, U20, U33, U35, U35b, U38, U39, U42 | — | — | planned |
| U27b | `add-validator-version` | `flow-validation`, `flow-format`, `flow-registry`, `interpreter`, `grants` | `authoring`, `registry`, `interpreter`, `api` | `validator_version` stored with each passing validation (migration `0275`); a non-draft version validated by an older validator is refused at run start with cause `validation_stale` (refuse, not re-validate); `VALIDATOR_VERSION`; the node id bound of 128 characters in L1, references, the grants API and the format document, as the first stricter validator change (carry-forward: stale validation) | U22, U25, U27, U33, U35, U47b, U49, U51 | — | — | planned |
| U54b | `add-fake-mcp` | `test-fake-mcp` | — | `test/support/fake-mcp/` (split from U54, M7 decision D2): a loopback fake MCP server for the 2026-07-28 and the legacy `initialize` eras (with and without `Mcp-Session-Id`), `FAKE_MCP_TOOLS`, request recording, failure and surface knobs, a contract suite for any base URL, and e2e part `parts/55-mcp.ts` routing `mcp.fake.test` through the fake egress | U06, U09, U32, U45, U46 | — | — | planned |
| U53 | `add-http-openapi-tools` | `tool-http` | `tools`, `api` | Uploaded (never fetched) OpenAPI 3.0 and 3.1 JSON documents with remote `$ref` off, operations to tools with an effect set only by an admin overlay (an operation the overlay does not name is not a tool), bindings to method and path template; routes `POST /api/v1/tool-registrations/openapi/preview`, `POST /api/v1/tool-registrations/openapi` and `PUT /api/v1/tool-servers/{id}/openapi`; the `http` adapter on U47b's seam | U08, U13, U14, U22, U26, U27b, U45, U46, U47, U47b, U48, U50 | 13 | — | planned |
| U54 | `add-mcp-client` | `tool-mcp`, `tool-invocation` (MODIFIED ×1) | `tools`, `api` | MCP client spoken by hand (2026-07-28 and the older `initialize` handshake; a server that needs a session is refused at discovery), discovery through the gateway under a recorded policy decision per request, `tools/list` to a surface digest, tool namespacing with collisions refused, a server's annotations never decide an effect, tools left out are reported, `tools/call` through the gateway, results untrusted; table `mcp_server` (migration `0540`); routes `POST /api/v1/tool-registrations/mcp` and `POST /api/v1/tool-servers/{id}/discover`; the fake and part `parts/55-mcp.ts` are U54b's | U03, U08, U11, U13, U14, U22, U26, U45, U46, U47, U47b, U48, U49b, U50, U53, U54b | 6 (part), 13 | — | planned |
| U55 | `add-code-block-tools` | `tool-code`, `credentials` (ADDED ×2, MODIFIED ×1) | `tools`, `runtimes`, `authoring`, `credentials`, `api` | `code_block` tool servers: blocks implemented as pure sandboxed code (effect `read`, origin `sandbox`, a source of at most 65,536 characters checked with `acorn`), surface digest over the source, run by `createCodeRunner` with `permit: null` and no token; routes `POST /api/v1/tool-registrations/code` and `PUT /api/v1/tool-servers/{id}/code`; a credential for a code-block server is refused (`no_credential_needed`); credential rotation takes an optional `authScheme` and `headerName` (migration `0550`) | U13, U14, U22, U25, U27b, U38, U39, U47, U47b, U48, U49, U49b, U50, U51, U53, U54 | — | — | planned |
| U56 | `add-web-tools` | `web-tools` (ADDED, MODIFIED ×1), `web-runs` | `web` | Register an MCP URL, an OpenAPI upload or a code block from the web; replace an OpenAPI document or edit a code block on the server detail; write-only credential entry and rotation (a code-block server has no credential form); grant-form hardening (a step id of at most 128 characters); the stale-validation refusal worded in the test-run and dry-run panels | U07, U07b, U15, U15b, U15c, U15d, U16, U18b, U21b, U27b, U37b, U47, U47b, U48, U49, U52, U52b, U53, U54, U55 | — | — | planned |
| U56b | `add-web-tool-review` | `web-tools` | `web` | MCP discovery from the web ("Discover tools", with a tool name and a skip option per tool), the surface review with a drift diff ("Changes": the first approval and each added tool show their descriptions in full, a changed description shows both texts), the "Calls" view with each tool's effect, retry, result and the server's hints; browser test `e2e/test_m7_tool_review.py` on mocked answers | U07, U07b, U15, U15b, U15c, U15d, U16, U21b, U27b, U28, U35c, U36, U37, U37b, U45, U45b, U46, U47b, U51, U52, U52b, U53, U54, U54b, U55, U56 | — | — | planned |
| U56c | `add-web-tool-journeys` | `web-tools` | — | Journey `test_m7_tools.py` in a browser, and a Node journey `test/journeys/m7-tools.test.ts` on the real e2e stack with at least one live call through `main`'s wiring for each adapter kind (F9 through a dry run); a source test of both journeys (split from U56b, M7 ruling S1). **Closing** | U06, U07, U07b, U07c, U15c, U15d, U16, U21b, U27b, U28, U28b, U36, U37, U37b, U37c, U45, U45b, U46, U47b, U51, U52, U52b, U53, U54, U54b, U55, U56, U56b | — | — | planned |

Re-based on M6b's delivered web shapes on 2026-11-21 (U56, U56b, U56c).

### M8 Hobbyist stack

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U56d | `add-web-tool-trust` | `web-tools` (ADDED, MODIFIED ×3) | `web` | Per-tool "Result trusted" and "Data class" on the OpenAPI registration and Replace tables and the MCP tool settings, with a fixed warning and a per-tool acknowledgement tick before submit; Replace and rediscovery carry the stored `untrusted_result`, `data_class`, `unsafe_to_retry` and `name` forward instead of resetting them (never `description`; a stored `unsafe_to_retry: false` only while the operation's effect is unchanged); "Changes" shows the old and new value of each changed field (`Result: untrusted → trusted`); no API, engine or migration change; code-block trust is out | U15, U15b, U15d, U16, U47, U52, U53, U54, U56, U56b, U56c | — | — | planned |
| U56e | `add-web-ref-carry` | `web-tools` (ADDED) | `web` | After an approval that changed tool refs: a notice ("Refs changed: old → new"), "Create the same grants for the new refs" (one `POST /grants` per `any_step` grant, a result line per grant; a node-scoped grant is listed as "update the flow first"; a grant whose tool's effect changed is listed, never copied), and the Grants markers "superseded" and "waiting for approval"; no auto-revoke, no flow edit, no API or engine change | U15, U15b, U15d, U16, U47, U49, U52, U56, U56b, U56c, U56d | — | — | planned |
| U57 | `add-init-secrets` | `deploy-secrets`; `ops-cli` (MODIFIED ×1) | `cli` | `ursitoare init-secrets --dir <path>`: `<dir>/secrets/` (mode 0700) with 15 files (0600) and `<dir>/.env` (0600, Keycloak's six values only), every value non-empty, never overwrites (a second run exits 1 `CLI_SECRETS_EXIST`; a failed write removes what the run wrote); the engine key and every token and password are 64 lowercase hex characters, `kek` and `signing_seed` exactly 32 raw random bytes (Mintkey reads them raw); no secret value is printed (the first user's one-time password is only in `secrets/first_user_password`); registered as a top-level command in U20's registry, which restates the registry requirement (first of two owners; U59a restates it after) | U01, U20 | 12 (part) | `deploy/mintkey-footprint/gen-secrets.sh` | planned |
| U59a | `add-tenant-bootstrap` | `ops-cli` (ADDED, MODIFIED ×1); `tenancy` (ADDED) | `cli`, `config`, `tenancy` | The owner-credential steps no production path had, as five idempotent top-level commands that U59's owner job runs: `db-roles` (roles and the engine database; recreates a dropped one), `db-prepare` (`prepareDatabase` and `prepareDurable`), `tenant-create --name`, `tenant-idp --tenant-name` and `tenant-sink --tenant-name` (binds the broker's and the proxy's sink tokens as two hash-only tenant routes, kinds `mintkey_sink_broker` and `mintkey_sink_proxy`); every tenant step names its tenant, so extra tenants never make a step ambiguous; `loadAdminDatabase`, `ensureTenant`, `findTenantByName`, `bindSinkTokens`; restates the `ops-cli` registry requirement (second owner) | U01, U02, U03, U10, U20, U30, U57 | — | — | planned |
| U58b | `add-oidc-backchannel` | `identity-authn` (ADDED, MODIFIED ×2) | `config`, `identity` | An optional back-channel origin (`URSITOARE_OIDC_BACKCHANNEL_URL`, an origin without a path): discovery, token and JWKS requests go to it while the issuer and every browser-facing URL stay on the issuer's origin (in a container the issuer's host is not Keycloak); a browser endpoint on another origin, or a token or JWKS endpoint on a third origin, fails discovery with `OIDC_PROVIDER_UNAVAILABLE` (`reason: origin`); unset means today's behaviour exactly; the compose wiring is U59's | U01, U09, U12 | — | — | planned |
| U58 | `add-keycloak-realm` | `deploy-keycloak` | — | The realm template `deploy/keycloak/import/ursitoare-realm.json` (six `${VAR}` placeholders that Keycloak resolves from its environment at import): realm `ursitoare` with the organisation, a one-page browser flow `browser-single-page` (the default flow is identity-first once organisations are on; the `organization` claim survives), the confidential `ursitoare-engine` client (PKCE, exact redirects) and the public `ursitoare-mcp` client, a group mapper emitting plain group names (full path off, as the fake provider does), and `ursitoare-admins`, `ursitoare-authors` and `team-default` holding the first user (one-time password); `deploy/postgres/initdb/10-keycloak.sh` creates Keycloak's role and database on a first Postgres start; static checks of both against the fake OIDC claim contract; the realm sets no hostname; `idp-external` is U59's | U09, U10, U12, U17, U57, U58b | 19 (part) | `deploy/keycloak-footprint` | planned |
| U60 | `add-audit-sink` | `audit-sink`; `engine-config` (ADDED); `policy-catalogue` (MODIFIED ×2) | `api`, `audit`, `config`, `pdp` | The internal listener (`buildInternalServer`, `service_token`): `POST /v1/internal/audit/emit` appends broker and proxy events with `origin = mintkey`, 2xx only after commit (an event it cannot map is recorded as `audit.sink_refused`; a secret-like payload key is redacted); the tenant comes from the token's binding, never the body: two hash-only tenant routes (`mintkey_sink_broker`, `mintkey_sink_proxy`, bound by U59a's `tenant-sink`), so the engine holds no service token; the new action `emit_audit`, permitted only to the sink principal `mintkey:sink` (fragment `audit-sink.cedar`); `URSITOARE_AUDIT_SINK` switches it on, and only the roles that serve the API open the port; e2e part `parts/70-internal.ts` configures and binds the sink but leaves the shared fake's sink off; no reconciliation job (U96) | U03, U08, U11, U11b, U13, U14, U45, U46, U49b, U59a | — | `deploy/mintkey-footprint/audit_sink.py` | planned |
| U59 | `add-hobbyist-compose` | `deploy-compose` | — | The engine image (`URSITOARE_ROLE`; runs from source with `src/db/migrations`; no test support or fakes inside, tested; `ursitoare/ursitoare:local`), `deploy/compose.yaml` with exactly six long-running containers (no proxy database, no route from the proxy to Postgres), the §4.3 limits, networks with egress only from the proxy, WAL volumes for the broker and the proxy, published ports (the engine at `127.0.0.1:8080` and Keycloak at `127.0.0.1:8180`, both movable through `deploy/.env`; the vault, broker, proxy and port 8090 are published to no host port); a static test of these rules (every reference to Keycloak's client secret, first user and password is `${NAME:?…}`; no whole-context `COPY`); `docs/deploy.md` (its first step generates the secrets without compose) and `docs/operations.md` (backup and restore of KEK, seed, vault file and `.env`; LAN access; TLS; upgrades; a live realm; rotation); a one-shot owner job runs U59a's `db-roles`, `db-prepare`, `tenant-create`, `tenant-idp` and `tenant-sink`, then `admin bootstrap-admin` (U20), before the engine starts and again with no change (the engine holds neither the owner's nor the sink's credentials); the engine container sets `URSITOARE_HOST=0.0.0.0` and `URSITOARE_AUDIT_SINK=enabled`, the back-channel to `keycloak:8080` (U58b); `deploy/compose.idp-external.yaml` drops Keycloak and points the stack at an external issuer | U02, U30, U46, U57, U58, U58b, U59a, U60 | 10 (static), 12 (part) | `deploy/mintkey-footprint` | planned |
| U61 | `add-stack-overlay` | `stack-overlay` | — | `deploy/compose.e2e.yaml` (a fakes container behind the real proxy, TLS from a test CA, network aliases under `fake.test`; a runner container where pytest, the browser and the Node steps run inside the compose network; no host port), `deploy/e2e/runner.Dockerfile`, `scripts/stack-e2e.sh` (project `ursitoare-e2e`, state in `.stack-e2e/`: up, the steps of `scripts/stack-e2e.d/` in order under one step allow-list, then stop; never a prune or an unscoped `down -v`; a volume wipe only behind `--wipe`, which backs up the old state; a state guard), the step `30-proxy-smoke.sh`; the fake vault client sends both header pairs (the fake vault header names carried from M7) | U45, U45b, U54b, U57, U59, U59a, U60 | — | — | planned |
| U61d | `add-stack-realm-reset` | `stack-overlay` (ADDED) | — | The test realm overlay applied through Keycloak's admin API, create-or-update, never a re-import (`10-overlay.sh`): the four journey users with their groups, organisations `org-a` and `org-b`, the exit-19 caller clients `e2e-mcp-caller` and `e2e-plain-caller`; the engine-database reset from a schema-only template kept current with the code's migrations, never touching the vault or Keycloak's database, with recovery from an interrupted reset (`20-reset.sh`, `resetEngineDatabase`); split from U61 (M8 decision D32) | U02, U30, U57, U58, U59, U59a, U61 | — | — | planned |
| U61b | `add-stack-seeding` | `e2e-stack-seeding`; `e2e-stack` (MODIFIED ×1) | — | A stack control server on the runner (`POST /reset`, `GET /seed`) that `fresh_state` and `users` call on the stack profile: a reset recreates the engine database (U61d) and seeds it (tenants `E2E tenant` and `Tenant B` through U59a's commands, the 20-block test catalogue through `importCatalogue`, and as `carol` the team, group maps, the pending tool server `acme` and its credential through the API); `login` through real Keycloak's one-page form with a role check after sign-in; tests that need the fake's control listener carry `fake_only` (the whole M4 Alice journey included); `scripts/stack-e2e.d/50-journeys.sh` runs the pytest journeys, and the Node journeys stay fake-only | U06, U12, U16, U17, U18, U19, U20, U24, U26, U45b, U47, U48, U56c, U57, U59, U59a, U61, U61d | — | — | planned |
| U61c | `add-stack-conformance` | `stack-conformance` | — | The fake contract suites (OIDC, egress) run against the real services; `e2e/test_stack_conformance.py` (exit 10 runtime count and limits, exit 12 Path B in production mode, exit 19 Keycloak caller audiences), marked `stack`; a credential write through the real vault; a check that a call to a name resolving to loopback is refused (asserted); Mintkey's real events reach the audit sink; filtered, secret-free snapshots and the steps `05-snapshot.sh`, `40-contracts.sh`, `60-conformance.sh` and `90-checks.sh`. **Closing** | U09, U45, U45b, U46, U54b, U57, U58, U58b, U59, U59a, U60, U61, U61b, U61d | 10, 12, 19 | — | planned |

Batch `m8-stack` (acceptance profile `none`): the rows are in plan order and the evidence is the delegate's stack runs at U59, U61, U61d, U61b and U61c; U61c closes it.

### M9 LLM nodes

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U69b | `add-arg-precision` | `policy-deploy` (ADDED ×3, MODIFIED ×3); `tool-invocation` (MODIFIED ×1) | `grants`, `api`, `runtimes` | A `decimal` tool argument is typed in a tenant's policy context only when a deployed policy names it (so `price: 12.34567` is authorised when no policy names `price` and refused when one does), the `args_unconvertible` refusal names the argument and its cause, and a policy deploy takes extra tenant policy sources from an optional provider that the pending count and the audit event also see (M9's alias grants use it); the computed policy-set literals replace the pinned ones | U11, U49, U49b, U50 | — | — | planned |
| U62 | `add-fake-llm-provider` | `test-fake-llm` | — | `test/support/fake-llm/`: a fake LLM provider that serves the Anthropic Messages, OpenAI Responses, OpenAI Chat Completions and Ollama chat wire shapes (SSE and NDJSON streaming, rule scripts, knobs) with a contract test, so every later LLM unit tests against it; nothing in `src/` | U45, U45b, U54b | 11 (fixture) | `shared/mocks` (mock LLM) | planned |
| U62c | `add-fake-llm-cassettes` | `test-fake-llm` (ADDED) | — | A cassette store for the fake LLM provider keyed by the request digest that fails closed on a miss, five committed sanitised transcripts that a contract replays, and a recorder that a person runs and that refuses to write a key into a transcript | U62 | — | `test/support/fake-llm` (cassettes, transcripts) | planned |
| U65 | `add-authority-differ` | `authority` | `authority` | `src/authority/`: a pure differ and a pure facts extractor: `authorityFactsOf` reads a flow into its tools, effects, egress hosts, credentials, skills and context, residency pairs and guards, and `diffAuthority` turns two fact sets into the ten `widens_*` and guard flags, the grant re-confirmation list and a `diffHash` (`adh1_` plus 64 hex digits); region belongs to the provider only; no table, route or migration | U22, U24, U27, U41, U49, U49b | 16 (part) | — | planned |
| U63a | `add-gateway-streaming` | `gateway` (ADDED ×5, MODIFIED ×2); `engine-config` (MODIFIED ×1) | `gateway`, `config` | The gateway gains a streaming call `sendStream` with engine-side idle and total bounds and a byte cap that is a config variable, and a caller can name the call-id header value; no new egress site | U46 | 6, 11, 13 | `test/support/gateway-kit.ts` | planned |
| U62b | `add-fake-llm-stack` | `test-fake-llm` (ADDED ×3); `stack-overlay` (MODIFIED ×3); `credentials` (MODIFIED ×1); `e2e-stack-seeding` (MODIFIED ×2) | — | The fake LLM provider on the stack (`llm.fake.test` behind the real proxy, its alias, TLS name and route, e2e part `parts/65-llm.ts`) and the seeds of the tool servers `invoices` and `erp` that let the M9 journey bind its tools | U45, U45b, U49, U61, U61b, U62 | 11 | fake LLM in the fakes container of `deploy/compose.e2e.yaml` | planned |
| U62d | `add-exit11-ladder` | `test-fake-llm` (ADDED ×5) | — | The exit-11 ladder: streaming calls at 1, 2, 4, 8 and 16 in flight through the real broker, vault and proxy, as the entry `test/support/stack/exit11.ts` and the step `45-exit11.sh`, with its verdict; split from U62b | U45, U46, U61, U61c, U62, U62b, U63a | 11 | `scripts/stack-e2e.d/45-exit11.sh` | planned |
| U63 | `add-llm-providers` | `llm-providers`; `credentials` (MODIFIED ×3); `architecture-rules` (ADDED ×1) | `llm`, `credentials`, `api` | `src/llm`: the `llm_provider` table (kind, pinned origin, region), a second credential owner kind for a provider, five provider routes with a write-only key, and the `llm` to `audit` module edge | U11b, U46, U47, U48, U50 | 11 | — | planned |
| U63c | `add-llm-call-path` | `llm-providers` (ADDED ×8); `tool-invocation` (MODIFIED ×1); `policy-catalogue` (MODIFIED ×1) | `llm`, `pdp` | The provider port, the SSE reader, the Anthropic adapter, `prepareCall` and `sendCall` with the `invoke_llm` check, and the one egress site of the LLM module; `LlmArgs` names `model_alias`; a denied call leaves its decision row only | U62, U63, U63a, U69b | 6, 13 | `test/support/fake-llm` | planned |
| U64 | `add-llm-openai-ollama` | `llm-openai-ollama` | `llm` | The OpenAI Chat Completions, OpenAI Responses and Ollama adapters, the NDJSON reader, a capability table per model, and the stack run's real-provider legs (`test/support/stack/real-provider.ts`, step `46-real-provider.sh`) | U62, U62d, U63, U63a, U63c | 11 | `test/support/stack/real-provider.ts` | planned |
| U66 | `add-call-journal` | `llm-journal` | `llm`, `api` | `llm_call` (partitioned by month) gives every call one journal row, committed before the provider is called, with its request and response digests, tokens, cost, output labels and every issue of the call, plus the price and cost function and a read route; a re-issue keeps both attempts | U63, U63a | 7 | — | planned |
| U67 | `add-model-profiles` | `node-profiles` | `llm`, `runs` | Model aliases and node profiles as versioned data, the strict resolver that pins an alias to a version at run start, and the run's `pins` column | U63, U66 | 16 (part) | — | planned |
| U67e | `add-profile-validation` | `profile-validation` (ADDED ×4); `registry-blocks`, `flow-format`, `flow-validation` (MODIFIED ×1 each) | `llm`, `authoring`, `registry` | The `profile: name@alias` rule with its L2 check, `effectiveProfileRef` and the profile-aware catalogue that both validation sites receive; split from U67 | U63, U67 | — | — | planned |
| U67c | `add-model-grants` | `model-grants` | `llm`, `api` | Alias grants as data with their compile function and store, the provider of extra policy sources behind U69b's seam, three routes, and the deploy state that shows a pending grant | U63, U63c, U66, U67, U69b | — | — | planned |
| U67d | `add-models-seed` | `e2e-models-part` | — | The e2e part `parts/66-models.ts` that seeds the fake provider, its key, a model alias, the profiles and the author grant (`MODELS_SEED`), for the fake and the stack profile | U62b, U63, U67, U67c, U67e | — | `parts/66-models.ts` | planned |
| U67b | `add-profile-editing` | `profile-editing` | `llm`, `api` | The `edit_profile` routes for model aliases, the differ call at every move with the flows it touches, and the owner confirmation that holds a move widening residency or changing a guarding decision until a member of the owner team confirms it | U63, U65, U66, U67, U67e, U69b | — | — | planned |
| U67f | `add-profile-routes` | `profile-routes` | `api` | The routes that read and save profile versions and move a profile alias, the first binding and its audit; split from U67b | U65, U67, U67b | — | — | planned |
| U68 | `add-llm-node-runtimes` | `node-llm`; `interpreter` (MODIFIED ×2); `flow-testing`, `flow-format`, `run-data` (MODIFIED ×1 each) | `interpreter`, `runs`, `authoring` | The three LLM node runtimes `llm.extract` (tool-less, typed), `llm.generate` and `llm.decide` (outcomes, `abstain_outcome`) behind a port the interpreter does not implement, with schema retry, call and cost budgets, pins at start, the step columns (migration `0680_step_llm`) and the node fields | U33, U40, U40b, U63, U67, U67e | 4 (part) | `test/support/llm-runtime/fixtures.ts` | planned |
| U68m | `add-llm-mock-runs` | `node-llm` (ADDED ×2); `flow-testing` (MODIFIED ×2); `hooks-runtime` (MODIFIED ×1) | `interpreter` | Mock runs of flows with LLM nodes: the mock checks, a mock port that answers from the run's stored mocks, the wiring in `main`, and hooks that fail closed on an `llm.*` node; split from U68 | U68 | — | `test/support/llm-runtime/mock-fixtures.ts` | planned |
| U68p | `add-llm-port` | `node-llm` (ADDED ×8); `run-data` (ADDED ×1) | `runtimes`, `runs` | The real LLM port: it asks the policy first, writes the journal row before anything is sent, sends the one brokered request, stores the request and the answer as run payloads and hands the runtime its outcome; the crash proof | U62, U63, U63c, U64, U66, U67, U67b, U68, U68m | 7 | `test/support/llm-port/rig.ts` | planned |
| U68b | `add-llm-decide` | `node-llm` (ADDED ×2); `test-fake-tools` (ADDED ×1); `flow-validation` (MODIFIED ×4); `taint` (MODIFIED ×4); `interpreter` (MODIFIED ×3); `flow-registry` (MODIFIED ×2) | `authoring` | The abstain check `L2_DECIDE_ABSTAIN_UNKNOWN`, validator version 3, the `extracted` label on generated values and on a decide's `outcome`, the marker oracle, and the injected invoice in the fake tools | U62, U62b, U67e, U68 | 4 | `test/support/taint-runs/markers.ts` | planned |
| U69 | `add-trifecta-gate` | `policy-trifecta`; `policy-catalogue` (MODIFIED ×1); `tool-invocation` (MODIFIED ×1) | `pdp`, `runtimes` | The two platform forbids (the trifecta activation forbid, and `invoke_tool` at effect `pay` denied when the call's taint holds `extracted` and no approval is on the path) and the proof that a clean, an injected and a generated amount all stop at `pay` (U74b proves the approval half) | U11b, U23, U50, U68, U68b, U68m, U69b | 4, 5 (part) | `test/support/invoke-runs` | planned |
| U64b | `add-llm-base-path` | `llm-providers` (ADDED ×5); `llm-provider-region` (ADDED ×3); `llm-openai-ollama` (ADDED ×1) | `llm`, `api` | A provider's optional base path that every call puts in front of the adapter's own path, and the provider's region change (store and route); migration `0645_llm_provider_settings` | U62, U63, U63c, U64, U67, U67b, U67f | — | `test/support/fake-llm` | planned |
| U70 | `add-web-llm-admin` | `web-llm` (ADDED ×9); `web-shell` (MODIFIED ×1) | `web` | The Models page where a UI-only admin registers a provider with its region and optional base path and stores its key without seeing it again, and its navigation entry `admin-models`; web feature `68-admin-models` | U37, U52, U63, U64b, U67b | — | — | planned |
| U70d | `add-web-llm-models` | `web-llm` (ADDED ×8) | `web` | The Model aliases section of the Models page (add an alias, add a version, move the head) and the provider's region change with its confirmation; split from U70 | U63, U64b, U67b, U67f, U70 | — | — | planned |
| U70a | `add-web-llm-profiles` | `web-llm` (ADDED ×8) | `web` | The Profiles page (create a profile, save versions, create or move a profile alias, the first binding at once) and the owner-team confirmations, which send `to`; web feature `69-admin-profiles` | U67b, U67f, U70, U70d | — | — | planned |
| U70e | `add-web-llm-grants` | `web-llm` (ADDED ×6) | `web` | The Alias grants section of the Models page: list the grants, create one for a role or a user, revoke one, and see whether the deploy happened; split from U70a | U67c, U70, U70a, U70d | — | — | planned |
| U70c | `add-web-llm-mocks` | `web-runs` (MODIFIED ×2) | `web` | `llm.*` answer rows in the Test run panel (starting answers and refusal notes) and the web text of the two mock refusals | U68, U68m | — | — | planned |
| U70b | `add-web-llm-runs` | `web-runs` (MODIFIED ×5); `web-llm` (ADDED ×3) | `web` | The LLM calls and the reason sentences on the run page, and the journey `test_m9_llm.py` (`rf-1-core` dry runs with the fake provider: a clean and an injected invoice are both refused at `pay`, each showing its reason). **Closing** | U62b, U62c, U66, U67d, U68b, U68p, U69, U70, U70a, U70c, U70d, U70e | — | `test/support/m9-journey-text.ts` | planned |

Batch `m9-llm` (acceptance profile `none`): the rows are in plan order and the evidence is the delegate's stack runs, not a gate: the exit-11 ladder at U62d, the real-provider legs at U64, one manual real-provider dry run at U68p and the journey at U70b (which also records the exit-11 rung); U70b closes it. M9 delegate rulings: in the private run directory.

### M10 Assisted authoring

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U71 | `add-context-sources` | `context-sources` (ADDED ×10); `api-conventions` (MODIFIED ×1) | `registry`, `pdp`, `api` | Approved-fact context sources: a tenant admin registers a named text through `/api/v1/context-sources`, every change is a new immutable version with its digest, members list names only, and a tenant policy can forbid one source for a role; migration `0710_context_source.sql` | U11b, U13, U14, U26, U63c, U64b, U69b | — | — | planned |
| U71v | `add-context-validation` | `flow-validation` (ADDED ×1, MODIFIED ×5); `flow-registry` (MODIFIED ×2); `interpreter` (MODIFIED ×3); `taint` (ADDED ×1, MODIFIED ×1); `flow-format` (ADDED ×1); `registry-blocks` (ADDED ×2) | `authoring`, `registry` | The validator asks the registry about a flow's `context` entries: a source must be registered and unretired (`L2_UNKNOWN_CONTEXT_SOURCE`), the entry shape and a plain-text scope are closed in L1, a private source or one the registry does not answer is a `reads_private` site, and `VALIDATOR_VERSION` moves to 4 so earlier validations are stale | U71, U23, U25, U26, U27b, U67e, U68, U68b | — | — | planned |
| U71a | `add-context-assembly` | `context-sources` (ADDED ×9); `node-llm` (MODIFIED ×1) | `interpreter`, `runtimes` | Approved facts reach LLM nodes: a context port in the interpreter, implemented in `runtimes` and run in its own durable step `<nodeId>:context` that checks `read_context` per fact (a denial leaves the fact out), applies `max_age` and the token budgets (a breach fails the node and nothing is cut), stores provenance only and appends the `context.assembled` event; the text is rendered after the step from the immutable version rows | U71, U71v, U62, U67, U67e, U68, U68m, U68p | — | — | planned |
| U72a | `add-policy-lint` | `policy-lint` (ADDED ×7) | `assist` | `lintFlow`, a pure report of what the requesting person's grants and model-alias permits do not cover (`LINT_NO_GRANT`, `LINT_LLM_DENIED`) and the function that names the nodes to resolve first; a separate report, never stored with a version | U22, U25 | — | — | planned |
| U72 | `add-llm-author` | `authoring-llm` (ADDED ×5); `author-store` (ADDED ×3) | `assist`, `registry`, `config` | The LLM author's tables and store (migration `0720_llm_author.sql`), prompt, extraction of a draft from a reply, finding and outcome rules, capability report, the `author_flow` permit and the author's model alias (`URSITOARE_AUTHOR_MODEL_ALIAS`), with a cap of 5 rounds; no route and no model call | U71, U71v, U72a, U25, U27, U49, U49b | 17 (part) | — | planned |
| U72b | `add-author-rounds` | `authoring-llm` (ADDED ×11); `author-store` (ADDED ×1) | `api` | The author's two routes, one model call per request through the LLM call path as the requesting person: each round saves its draft as a flow version that is never activated, validator and policy-lint findings go into the next round, a sixth round is refused (`rounds_exhausted`), and each call is journaled in `author_round` | U71, U71v, U71a, U72a, U72, U25, U27, U49, U49b, U62, U62b, U63, U63c, U64b, U66, U67, U67c, U67d, U67e, U68b, U68p, U69 | — | — | planned |
| U73a | `add-web-context-sources` | `web-context` (ADDED ×11); `web-shell` (MODIFIED ×1) | `web` | The Context sources page in the Admin group: a tenant admin registers a fact, opens it to read its text, digest and token estimate, adds a version and retires it after a confirmation; the list shows names only | U71, U07, U15, U15b, U18b, U21, U28, U56, U70, U70b | — | — | planned |
| U73s | `add-editor-panel-seam` | `web-flow-editor` (MODIFIED ×3) | `web` | Four optional members of the flow editor's panel seam (a gate by capability, loading server-saved text into the editor, an unsaved-edit flag and a Versions reload); no panel uses them yet, so no reader sees a change | U15, U16, U28, U28b, U52b | — | — | planned |
| U73 | `add-web-authoring-assist` | `web-authoring` (ADDED ×7); `stack-overlay` (MODIFIED ×1); `test-fake-llm` (ADDED ×1, MODIFIED ×1); `test-fake-tools` (MODIFIED ×1) | `web` | The "Describe a flow" panel in the flow editor (round 1, then each next round while errors remain and fewer than five rounds have run, a Stop button, only server-saved text loaded into the editor), the fake-LLM stack rules and the author alias on both e2e profiles, and the journey `test_m10_assist.py`. **Closing** | U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U07, U28, U37, U62, U62b, U67d, U68b, U68p, U69, U70, U70b | — | — | planned |

Batch `m10-assist` (acceptance profile `none`): the rows are in plan order and the evidence is the delegate's stack run, not a gate: the journey `test_m10_assist.py` at U73, which closes the batch. M10 delegate rulings: in the private run directory.

M10 carry-forwards to hardening (not in this milestone):

- the two-person rule for context facts;
- unified cost views across `llm_call` and `author_round`;
- per-source truncation, as a declared option;
- context scopes with partition meaning (Phase 2).

### M11 Human tasks, review and publishing

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U74 | `add-human-tasks` | `human-tasks` | `tasks` | `src/tasks`: `human_task`, hashed resume tokens (route kind `task_token`, unregistered when closed), deadlines, `on_timeout`, escalation; `POST /api/v1/tasks/{id}/decision` for open tasks only | U13, U14, U32, U33 | 2 (RT-9) | — | planned |
| U74b | `add-approval-nodes` | `approval-nodes` | `tasks`, `runtimes` | `human.approval` and `human.form` bound to an open task; approval step records for `approvalsOnPath` and the approval half of U69's proof; `sod_excluded` for attended runs; explicit, audited solo self-approval; the exit-21 rule "pay above 1,000 needs an approval on the path" through the real invoke path | U42, U50, U69, U74 | 14 (attended), 21 | — | planned |
| U75 | `add-web-task-inbox` | `web-tasks` | `web` | Inbox sorted by deadline, the open-task count in the header, forms from the JSON-Schema renderer, the signed link `/t/{token}` to a confirm page (never a one-click decision), who was notified and how | U15b, U37, U74 | — | — | planned |
| U76 | `add-flow-review` | `flow-review` | `publish` | A review task on an exact hash sets `Flow.reviewed`; `solo` (explicit, audited self-review) and `team` (platform forbid); the review covers `run_as`, re-confirmations and the differ's flags | U27, U49, U65, U74b | 5 (part), 16 (part) | — | planned |
| U77 | `add-flow-publish` | `flow-publish` | `publish`, `api` | Publish with a reviewed `run_as` (a user or a service account the publisher owns), `activate_flow` with the trifecta forbid and confirmed step grants, deprecate, drain; `POST /api/v1/runs` live for published versions (`start_run`, `Idempotency-Key`); a policy revocation reaches a parked run; publishing a version for unattended runs is refused when an `llm.decide` has no `abstain_outcome` (D55; the field lands in M9's U68); a version drafted by the LLM author (`requested_by` set) needs the explicit self-review even in `solo`, and activation re-validates the version, then computes `flow_capabilities` with the composed catalogue (profiles and context sources), the authority differ taking the same catalogue (M10 carry-forwards) | U18, U36, U49, U69, U76 | 5, 16 | — | planned |
| U78 | `add-triggers` | `triggers` | `triggers` | Webhook triggers (HMAC derived from the engine key, signed timestamp within ±5 min, delivery dedupe, constant-time compare, body limit, payload `untrusted`; route kind `trigger`), schedules, runs as `run_as`; unattended `sod_excluded` (`run_as`, publisher, owner); `manage_triggers`; CLI `pause-triggers` | U20, U30, U77 | 14 (unattended) | — | planned |
| U79 | `add-membership-sync` | `identity-rbac` | `identity` | The sync job for `run_as` and service-account owners; a disabled `run_as` stops its runs at the next check; the sync reads groups through a service account (realm role added in U58's realm by this unit) and fake-oidc gains a user-groups endpoint and user disabling (`test/support/fake-oidc/`) | U09, U17, U58, U77 | — | — | planned |
| U80 | `add-web-publish` | `web-publish` | `web` | Review and publish screens (YAML, graph, capabilities, authority flags, `run_as` picker), the triggers page; journeys `test_m11_publish.py` (F1 on `rf-1-core-approval`: the clean invoice pays after bob's approval, the injected one is refused; the journey switches tenant A to `team` through U18's endpoint) and `test_m11_solo.py` (uses tenant B, solo) | U75–U79 | — | — | planned |
| U81 | `add-web-first-run` | `web-onboarding` | `web`, `templates` | First-run wizard: confirm or switch the review profile (warning when a solo tenant has two or more human members), make the first user an author of team `default` (U18: create the team, map `ursitoare-authors` → `author` and `team-default` → `default`; the next sign-in syncs them), add the first provider credential, starter templates in `src/templates/` (each validated by a test); journey `test_m11_first_run.py`. **Closing** | U70, U74–U80 | — | — | planned |

### M12 Composition and integrated recovery

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U82 | `add-subflow` | `node-subflow` | `runtimes` | `subflow` at a pinned major version; principal and actor chain inherited; result taint; conformance kit; `RegistryCatalogue.flow` | U33, U40, U42, U77 | 2 (RT-10) | — | planned |
| U83 | `add-foreach` | `node-foreach` | `runtimes` | `foreach` with bounded `max_parallel` and per-item `effect_seq`: N items, N effects, also across a kill | U32, U33, U34, U42 | 2 (RT-8) | — | planned |
| U84 | `add-delegate-n8n` | `node-delegate` | `runtimes`, `api` | `delegate` by webhook through the invoke path; `POST /callbacks/delegate/{correlation_id}` (HMAC derived from the engine key, accepted only while its wait is open, a second callback an audited no-op; route kind `correlation`); result taint; a fake n8n, its proxy route, e2e part `parts/75-n8n.ts` and its service in the fakes container; targets pass `validateOrigin`; `RegistryCatalogue.delegateTarget` | U13, U33, U40, U45, U47, U50, U61 | — | `shared/mocks` (mock n8n) | planned |
| U85 | `add-hooks-integration` | `hooks-runtime` | — | The 37 hook scenarios of the spike on the integrated engine (S16a, S17, S18a and b, S19, C3–C5 included) | U43, U68, U74, U84 | 21, 22 | `node-hooks/tests` | planned |
| U86 | `add-integrated-recovery-suite` | `recovery` | — | RT-0…RT-6 on RF-1 with the fakes; 60 kills of a hooked RF-1 in tests of 10 kills or fewer, one payment each; RT-1 at kill grace 0 with every re-issue journaled | U32, U45b, U66, U83, U84, U85 | 1, 2, 7, 22 | `shared/harness` | planned |
| U87 | `add-web-composition-views` | `web-runs` | `web` | Child-run links, `foreach` item lanes, delegate waits; journey `test_m12_composition.py` (the full RF-1, F7 end to end). **Closing** | U80, U82–U86 | — | — | planned |

### M13 Agents and MCP

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U88 | `add-agent-runtime` | `node-agent` | `runtimes` | `agent`: its own loop, the tool allowlist intersected with grants (others never offered), `max_steps` ≤ 50, budgets, a loop detector, journaled turns, context taint the union of every tool result seen and carried into each `invoke_tool`; resumes after a kill without re-running tool calls | U23, U32, U40, U50, U66, U68, U69 | 2 (RT-7) | — | planned |
| U89 | `add-mcp-server` | `mcp-server` | `mcp` | `/mcp` for published flows whose format field `expose: mcp` is inside the hash (the differ flags `widens_exposure`), `tools/list` filtered by `start_run`, RFC 9728 metadata, bearer tokens with the `ursitoare-mcp` audience, subjects mapped through `idp_link` and unmapped refused, caller arguments `untrusted`; `docs/mcp-clients.md` | U09, U10, U13, U65, U77 | 19 | — | planned |
| U90 | `add-web-agent-views` | `web-runs` | `web` | Agent turns on the timeline, the read-only MCP exposure with a link to edit and review; journey `test_m13_agents_mcp.py`. **Closing** | U87, U88, U89 | — | — | planned |

### M14 Change management, debugging and evals

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U91 | `add-flow-diff` | `flow-diff` | `api`, `authority` | `GET /api/v1/flows/{id}/versions/{a}/diff/{b}`: a structured diff with the differ's flags, hook routes as edges, mutating hooks on effect nodes | U27, U41, U65 | 16 (part) | — | planned |
| U92 | `add-fork-rerun` | `run-debugging` | `runs`, `interpreter` | Fork preview (downstream effects, stub by default, never re-fire), fork with its `fork_preview` record, rerun; `debug_run`; a fork of a paid run pays nothing; fork with hooks (hook scenario F1 of the spike); a live fork only of a run of a published version, under its publish-time grants and `run_as`; forks of test, dry and eval runs always stub | U33, U34, U36, U42, U66 | 3, 7 | — | planned |
| U93 | `add-eval-service` | `eval` | `eval` | Datasets, code graders, k-trial runs as the `eval` principal with effects stubbed, committed baselines, JUnit output, `/api/v1/eval/*`, the profile alias gate; the person-run script for exit 17; the CI cassette run of the LLM author (M10 carry-forward) | U35, U67, U68 | 17 (harness) | `shared/harness` | planned |
| U94 | `add-web-diff-fork` | `web-diff-fork` | `web` | The diff view with flagged grants and authority, fork preview and confirm | U29, U37, U91, U92 | — | — | planned |
| U95 | `add-web-evals` | `web-evals` | `web` | Eval datasets, runs and results, the alias gate view; journey `test_m14_change.py`. **Closing** | U91–U94 | — | — | planned |

### M15 Release readiness

| U | Change id | Cap | Module | Scope | Depends on | Exit | Seed | Status |
|---|---|---|---|---|---|---|---|---|
| U96 | `add-observability` | `observability` | `observability` | The OTLP exporter behind U01's `Tracer` port, run ids in traces, the §12 metrics on the internal listener; the reconciliation job for Mintkey's audit events and the engine recording the token `jti` (carried from U60) | U01, U13, U33, U60, U66 | — | — | planned |
| U97 | `add-retention-partitioning` | `data-retention` | `db`, `cli` | Creating partitions ahead, expiry by dropping them, `pinned` rows exempt, the audit chain verified before archiving; run from the CLI or a job as the owner role | U08, U11b, U20, U31, U66 | — | — | planned |
| U98 | `add-tenant-isolation-sweep` | `tenancy-sweep` | — | Exit 18 in full: every route, repository call and Cedar decision of tenant A returns nothing of tenant B; the platform forbid; a browser journey where mallory deep-links tenant A's objects | U78, U89, U92, U93, U96 | 18 | — | planned |
| U99 | `add-sbom-notice` | `supply-chain` | — | The image SBOM licence check (stack tier) and a generated `NOTICE`; reuses U05's `licence-rules.ts` (`LicenceException`, `LicenceViolation`) | U05, U59 | 20 | — | planned |
| U100 | `add-load-footprint-harness` | `perf-harness` | — | The load profile of exits 9 and 10 as a script with a report, its logic tested on fakes; the run is a person's, on the Linux host. **Closing** | U59, U68, U78, U96–U99 | 9, 10 | — | planned |

## Exit tests → units

| Exit | Units (gates) | Outside L4 |
|---|---|---|
| 1 | U32 (harness), U34 (the kill proofs, M4 decision D5), U50, U86 | — |
| 2 | U32 (harness), U34, U74 (RT-9), U82 (RT-10), U83 (RT-8), U86 (RT-1), U88 (RT-7) | — |
| 3 | U34, U92 | — |
| 4 | U23, U40, U40b, U68, U68b, U69 | — |
| 5 | U69, U76, U77 | — |
| 6 | U04, U11, U13, U46, U50, U54, U63a, U63c | — |
| 7 | U66, U68p, U86, U92 | — |
| 8 | — (owner decision: out-of-process dedupe) | — |
| 9 | U100 (harness) | person, Linux host, M15 |
| 10 | U59 (static), U61c (runtime count), U100 | person, Linux host, M15 |
| 11 | U62, U62b, U62d, U63, U63a, U64 | the exit-11 ladder (1, 2, 4, 8, 16) through the real broker on the stack; M9 passes at rung 4 or higher; 16 is U100's target |
| 12 | U46, U48, U57, U59, U61c | stack run (M8) |
| 13 | U45, U46, U47b, U50, U53, U54, U63a, U63c | — |
| 14 | U74b (attended), U78 (unattended) | — |
| 15 | U38, U39 | — |
| 16 | U49, U49b, U50, U65, U67, U76, U77, U91 | — |
| 17 | U72, U93 (harness) | person with real models (M14), reported |
| 18 | U03, U10, U11b, U17, U98 | — |
| 19 | U09, U58, U61c, U89 | stack run (M8, M13) |
| 20 | U05, U99 | image SBOM in the stack tier (M15) |
| 21 | U41, U42, U43, U50, U74b, U85 | — |
| 22 | U43 (C1, C2, C6), U85, U86 | — |
| 23 | U42 | — |

## Shared conventions and interfaces

**Paths.** The REST API lives under `/api/v1` (architecture §11 paths are relative to it). These stay at the root:
`GET /health`, `/auth/oidc/*`, `/.well-known/*`, `POST /hooks/{trigger_id}`, `POST /callbacks/delegate/{id}`, `/mcp`;
the internal listener (port 8090, never published) serves `/v1/internal/audit/emit` and the metrics. Every other GET
path is a web-app route served by the SPA fallback (for example `/flows`, `/runs/{id}`, `/t/{token}`).

Each unit's spec defines its interfaces in full; this table fixes the names so that specs written in parallel agree.

| Interface | Shape (abbreviated) | Owner |
|---|---|---|
| Config | `loadConfig(env, readSecret?): AppConfig`; env `URSITOARE_*`; secrets only from `*_FILE` paths; engine key `URSITOARE_ENGINE_KEY_FILE`; `ConfigError` codes `CONFIG_INVALID`, `CONFIG_SECRET_EMPTY` | U01 |
| Clock, ids, tracing | `Clock { now(): Date }`, `systemClock`, `fixedClock(iso)`; `IdSource { next(prefix): string }` (prefix `_` UUIDv7), `systemIds`, `sequentialIds(seed)`; `Tracer { startSpan(name, attrs?): Span }`, `noopTracer` | U01 |
| Server | `buildServer(deps: ServerDeps): Promise<FastifyInstance>`; `ApiError(status, code, message, details?)`; envelope `{ error: { code, message, details? } }`; `x-request-id`; `registerHealthCheck(name, check)`; `/health` → `{ status, version, checks }` | U01 |
| Database | `createPool(url, opts?): Pool`; `migrate(pool, dir?): Promise<{ applied: string[] }>`; `ensurePartitions(ownerPool, clock)`; `prepareDatabase(ownerPool, clock)` (migrate, then partitions; the only caller of both); `withTestDatabase(): Promise<TestDatabase>` with `ownerPool`, `appPool`, `ownerUrl`, `appUrl`, `close()` | U02 |
| Tenancy | `TenantContext { tenantId; reviewProfile: "solo" \| "team" }`; `withTenantTx(pool, ctx, fn)`; `ensureDefaultTenant(pool, name)`; `resolveTenantBy(pool, kind, key): Promise<TenantContext \| null>`; SQL `ursitoare.register_tenant_route(kind, key_hash)` and `ursitoare.unregister_tenant_route(p_kind, p_key_hash)`; `seedTwoTenants(db)` | U03 |
| Module graph | `test/arch/modules.ts` `MODULES: Record<string, { allowed: string[]; egress?: "tools" \| "oidc" \| "otlp" }>` | U04 |
| e2e stack | `startE2eStack(opts?): Promise<E2eStack>`; `E2eStackPart { name; start(ctx): Promise<PartHandle>; seed?(ctx): Promise<void> }`; `discoverParts(dir?)` loads `parts/NN-<name>.ts` (one-line re-exports of `<name>-part.ts`) in file-name order; `PartHandle { env; close() }`; control listener `POST /reset`, `POST /faults` | U06 |
| People lookup | `GET /api/v1/people?ids=` (at most 50 ids; `{ userId, displayName, kind }`) and `GET /api/v1/me/teams`, both under `read_self`; web `nameCache`, `useDisplayNames`, `useMyTeams`, `personLabel` | U18b |
| Web shell | `registerFeature({ id, path, navLabel?, capability?, element })`; `createApiClient(opts): ApiClient` with `ApiRequestError`; features are files `web/src/features/NN-<name>.tsx`; U07 owns the registry and the pure nav filter; U15 passes `/me` capabilities to it | U07 |
| Audit | `appendAudit(tx, ctx, event): Promise<{ seq: bigint; hash: string }>`; `appendAuditCommitted(pool, ctx, event)`; `verifyChain(pool, ctx)`; `canonicalize(value): string` | U08 |
| Principal | `Principal { tenantId; userId; kind: "human" \| "service"; sessionId?; roles: string[]; teams: string[]; actorChain: string[] }` on `request.principal` | U12 (roles and teams filled by U17) |
| PDP | `createPdp(opts): Promise<Pdp>`; `Pdp.check(req: PolicyRequest): Promise<Decision>`; `PolicyEngine.allowedActions(principal, actions)`; `Decision { decision; decisionId; reasons; errors; policySetVersion; permit?: Permit }`; `Permit { method; host; path; bodyDigest; serviceId; ttlSeconds }` | U11 (engine), U11b (catalogue, `allowedActions`) |
| Routes | `defineRoute(server, { method, url, auth, action?, resource?, schema, errors, handler })`; `auth` is the union of U13 | U13 |
| API conventions | `Cursor` (`limit`, `cursor`, `next_cursor`), `ERROR_CODES`, `withIdempotency(key, fn)` | U14 |
| Web kit | `DataTable`, `Form`, `Field`, `SchemaForm`, `EmptyState`, `LoadingState`, `ErrorPanel`, `ConfirmDialog`, `toast()`; `messages.ts`; from M6b `PageHeader`, `Section` and `captionDisplay` (on `DataTable`) | U15, U15b, U15d |
| Web ui | `web/src/ui/`: `cn`, `Button`, `Badge`, `Card`, `Tooltip`, `Collapsible`, `Skeleton`, `Tone` (and its state mappers), `format*` (`formatDuration`, `formatInstant`, `formatAgo`) | U15c |
| Catalogue | `Catalogue { block(ref); modelProfile(ref); role(name); delegateTarget(target, workflow); flow(ref, major): { input; output } \| undefined }` | U22 (interface); filled by U24, U26 (block, role), U67 (modelProfile), U82 (flow), U84 (delegateTarget) |
| Taint | `Taint` labels, `joinTaint(a, b)`, `flowCapabilities(flow, catalogue)` | U23 |
| Node runtimes | `registerNodeRuntime(kind, runtime: NodeRuntime)`; `ToolInvoker { invoke(call: ToolCall, ctx: StepContext): Promise<ToolResult>; authorize?(call: ToolCall, ctx: StepContext): Promise<CallAuthorization> }`; `ToolCall { tool; args; nodeId; effectSeq; phase?: "pre" \| "post"; hookId? }`; `EffectMode = "live" \| "mock" \| "stub"`; from M7 `CallAuthorization.permit: Permit \| null` (`null` only for a `code` call) | U33 (`authorize?`: U50; `permit: Permit \| null`: U47b) |
| Hooks | `approvalsOnPath(steps): Approval[]` | U42b |
| Gateway | `requestToken(permit, tag)`, `send(permit, request, token, tag)`; `validateOrigin(url, { local })` (U47, in `src/tools`); `ServiceResolver { resolve(ctx, toolServerId): Promise<ServiceTarget \| null> }` (U48) | U46, U47, U48 |
| Tools | `ToolCallSpec = HttpCallSpec \| McpCallSpec \| CodeCallSpec` (`kind` `http`, `mcp`, `code`); `CallAdapter<S> { build(call, args, idemKey): CallBuild; answer(call, response): CallAnswer }`; `checkAdapterSurface(adapter, surface): ToolSurface` | U47b |
| Grants | `reconfirmationsFor(pool, ctx, oldHash, newHash, deps)`, `nodeFingerprint(flow, nodeId, catalogue)` | U49 |
| Authority | `diffAuthority(oldVersion, newVersion): AuthorityDiff` (`widens_*` flags) | U65 |
| CLI | `registerCommand(name, command)` under `ursitoare admin`, `ursitoare flow` and top level; a unit adding commands edits its group's index (`src/cli/<group>/index.ts`), or `src/cli/builtin.ts` for a new group, in a named task (`registry.registerCommand(name, command)`), and two such units in one milestone need a depends_on edge | U20 |
| Run data | `RunRepository`, `StepRepository`, `EnvelopeStore` | U31 |
| Crash harness | `spawnEngine(opts)`, `kill()`, `restart()`, `withDedicatedCluster()` | U32 |
| Step context | `StepContext` | U33 |
| Effect intents | `recordIntent`, `completeIntent`, `idemKey(tenantId, lineageId, nodeId, effectSeq, generation = 0)` | U34 |
| Sandbox | `WorkerSandbox.run(code, input, limits, options)` | U38 |
| LLM | `LlmProvider`, `invokeLlm(request, ctx)` | U63 |
| Human tasks | `createTask`, `decideTask`, `TaskDecision` | U74 |

## Appendix: Module graph

U04 copies this table into `test/arch/modules.ts`. A module is a top-level directory `src/<module>/`; its
sub-directories are internal, and other modules import only its `index.ts`. `src/main.ts` may import any module.

| Module | May import | Egress | Owner units |
|---|---|---|---|
| `core` | — | — | U01 |
| `config` | `core` | — | U01, U20, U32, U46, U58b, U59a, U60, U72 |
| `observability` | `core`, `config` | `otlp` | U01, U96 |
| `db` | `core`, `config`, `observability` | — | U02, U97 |
| `tenancy` | `core`, `db` | — | U03, U59a |
| `audit` | `core`, `db`, `tenancy`, `observability` | — | U08, U19, U60 |
| `identity` | `core`, `config`, `db`, `tenancy`, `audit`, `observability` | `oidc` | U10, U12, U17, U18, U58b, U79 |
| `pdp` | `core`, `db`, `tenancy`, `observability` | — | U11, U11b, U19, U46, U49b, U50, U60, U69, U71 |
| `authoring` | `core` | — | U22, U23, U25, U27b, U40b, U41, U55, U71v |
| `authority` | `core`, `authoring`, `grants` | — | U65, U91 |
| `registry` | `core`, `db`, `tenancy`, `audit`, `authoring`, `pdp`, `identity` | — | U26, U27, U27b, U71, U71v, U72 |
| `grants` | `core`, `db`, `tenancy`, `audit`, `pdp`, `registry`, `authoring` | — | U49, U49b |
| `durable` | `core`, `config`, `db`, `observability` | — | U30 |
| `runs` | `core`, `db`, `tenancy`, `durable` | — | U31, U34, U36, U42b, U92 |
| `sandbox` | `core`, `config` | — | U38 |
| `gateway` | `core`, `config`, `observability`, `pdp` | `tools` | U46, U48 |
| `tools` | `core`, `db`, `tenancy`, `audit`, `registry`, `gateway`, `pdp` | — | U47, U47b, U53, U54, U55 |
| `credentials` | `core`, `db`, `tenancy`, `audit`, `gateway`, `tools` | — | U48, U55 |
| `llm` | `core`, `db`, `tenancy`, `gateway`, `pdp`, `credentials`, `registry`, `tools`, `observability` | — | U63, U64, U66, U67 |
| `interpreter` | `core`, `durable`, `runs`, `registry`, `authoring`, `pdp`, `observability`, `sandbox` | — | U27b, U33, U35, U39, U40, U42, U42b, U43, U47b, U50, U51, U71a, U92 |
| `runtimes` | `core`, `interpreter`, `runs`, `registry`, `grants`, `pdp`, `gateway`, `sandbox`, `llm`, `tools`, `credentials`, `authoring`, `tasks`, `observability` | — | U47b, U50, U51, U55, U68, U69, U71a, U74b, U82, U83, U84, U88 |
| `tasks` | `core`, `db`, `tenancy`, `audit`, `durable`, `runs`, `pdp` | — | U74, U74b |
| `publish` | `core`, `db`, `tenancy`, `audit`, `registry`, `grants`, `authority`, `tasks`, `pdp`, `runs`, `durable`, `identity` | — | U76, U77 |
| `triggers` | `core`, `db`, `tenancy`, `audit`, `durable`, `runs`, `registry`, `pdp`, `publish` | — | U78 |
| `assist` | `core`, `authoring`, `llm`, `registry`, `pdp`, `observability` | — | U72a, U72 |
| `eval` | `core`, `db`, `tenancy`, `durable`, `interpreter`, `runs`, `registry` | — | U93 |
| `mcp` | `core`, `identity`, `pdp`, `registry`, `runs`, `interpreter`, `publish` | — | U89 |
| `templates` | `authoring` | — | U81 |
| `api` | every module except `sandbox`, `runtimes` and `cli` | — | U01, U07, U13, U14, U17, U18, U19, U27b, U35, U36, U42b, U47, U48, U49, U49b, U51, U53, U54, U55, U60, U67, U71, U72b, U77, U84, U91 |
| `cli` | every module `api` may import, plus `sandbox` and `db` owner access | — | U20, U25, U35, U35c, U57, U59a, U97 |

## Deferred to Phase 2 (architecture §13)

The editable canvas; rewind, re-fire, run-to-run diff and replay regression; A2A and Gemini; evals beyond code
graders; shadow and canary rollout; skill import and the context assembler beyond approved facts; the Director and the
in-run advisor; Slack, Teams and email renderers; `ui.generate`; the runner and gVisor profile; SCIM and horizontal
workers; optimizers; MCP Registry import; several tenants per deployment; the combined Mintkey image; the optional
TypeScript authoring surface (`seed/format-ts`).

## Open items that touch the plan

| Item | Affects | Default until decided |
|---|---|---|
| Licence text (ADR-15, owner with counsel) | `LICENSE`, U99 `NOTICE` | `LICENSE` reserves all rights |
| GitHub owner and repository name | `l4 setup github`, the hand-off | Decided: `ciprianiacobescu/ursitoare`, public |
| Exit test 8: an out-of-process dedupe for the at-least-once window (architecture §14 #4) | U86's RT-1 claim | RT-1 asserts that every re-issue is journaled with both attempts (exit 7), not that the call ran once |
| Broker concurrency in the hobbyist stack | Exit 11 at concurrency 16, U100 | Stack runs use the broker's allowed concurrency |
| M9 delegate rulings: in the private run directory. | U62–U70b | Decided by the delegate; each ruling's effect is in the M9 specs |
| Attended dry runs reach live reads and LLM calls of unreviewed versions; effects are always stubbed | U51 and the M6, M7 and M9 journeys | Adopted (orchestrator default; conservative): no real effect before publish |
| Webhook bodies and MCP caller arguments are `untrusted` unless a reviewed trigger marks fields trusted | U78, U89 | Adopted (orchestrator default) |
| `x-api-key` inbound on the broker for gateway-style providers | U63 | Adapters rely on the proxy's credential injection |
| Licences allowlisted beyond ADR-15's wording: BlueOak-1.0.0 (minimatch), PSF-2.0, MPL-2.0 (lightningcss, a Vite build-time tool; nothing MPL ships in the engine image) | U05 | Allowed; owner or counsel to confirm |
| How a new TypeScript symbol exists at red (`docs/decisions/0002`) | every unit's execution, not its spec | Decided: scaffold per milestone now, L4 change later |
| No unit writes audit head anchors: `anchorHead` has no caller, so `verifyChain` checks only anchor rows that exist | U19, U20, U21 (verification status) | Verification covers only the hash chain, and says so (`anchorsVerified: 0`), until a unit writes anchors |
| Disabling a user suspends, not ends, open sessions: add-oidc-login revokes one session at a time and `resolveSession` gives null while the user is not active | U18, U21 | Disable suspends open sessions and enable restores them; a per-user session revocation is needed |
| add-api-conventions' frozen test `src/api/error-codes.test.ts::C-96e47324 The registry` checks exactly its entries | every unit that adds an error code (U18 first) | Each such unit names that test in a task and changes it |
| The solo first user is tenant_admin only, so U27 (`add-flow-registry`) refuses every flow call | U58, U80, U81 | U58 realm groups and U81 first-run step (above) |
