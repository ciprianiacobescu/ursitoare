<!-- l4:lessons v1 — harness-owned; propose changes via .serena/memories/inbox/ -->

## L-017ca54b · Human feedback: Both handlers ask the store for page.limit + 1 rows to…
- **Scope:** `src/api/**`, `src/audit/**`, `src/pdp/**`
- **Source:** human feedback FB-002 (openspec:add-audit-api-followup-2 round 1)
- **Dedupe key:** feedback-5278e2ac58dd
- **Reinforced:** 1 · 2026-11-25
Both handlers ask the store for page.limit + 1 rows to detect a next page, so limit=200 becomes 201, which listAuditEvents and listPolicyDecisions refuse (> 200) with an AuditError / PdpError that the error handler maps to 500 INTERNAL. The block store accepts 201 for this reason. Found by the add-web-tool-journeys judge (the Node journey had to use limit=100).

## L-09421538 · UI criteria need an end-to-end test
- **Scope:** `web/**`
- **Source:** verifier round 2
- **Dedupe key:** ui-criterion-without-e2e-test
- **Reinforced:** 8 · 2026-12-11
A criterion about what a user sees or does needs a browser test that traces it by id (`C-<hex>` in the test name). A unit test does not cover it. Put the browser test in the end-to-end directory (`e2e/`, not under `tests/`, whose gate has no server) and write it with the change, not after the verifier asks.

## L-a59d24a6 · Guard rule repeated: opened file
- **Source:** 2 runs
- **Dedupe key:** guard-violation-opened-file
- **Reinforced:** 1 · 2026-11-30
The guard rule `opened file` was triggered in 2 separate runs. Do not touch the files it protects; the harness reverts the change and the run loses time.

## L-c96adcf5 · Guard rule repeated: frozen test
- **Source:** 2 runs
- **Dedupe key:** guard-violation-frozen-test
- **Reinforced:** 2 · 2026-11-20
The guard rule `frozen test` was triggered in 2 separate runs. Do not touch the files it protects; the harness reverts the change and the run loses time.

## L-e6475845 · Human feedback: The OIDC route handlers are async and call reply...send()…
- **Scope:** `src/api/**`, `src/identity/oidc/**`
- **Source:** human feedback FB-001 (openspec:add-oidc-login-followup-1 round 1)
- **Dedupe key:** feedback-1f1650e10b0d
- **Reinforced:** 1 · 2026-11-25
The OIDC route handlers are async and call reply...send() without returning reply (login.ts:105 and :109, callback.ts:191 and :216, logout.ts:55, :64 and :93, routes.ts:35 for the not-configured 503). Fastify's wrap-thenable sees the handler resolve with undefined while the first send is still in its onSend hooks and calls send again. With two async onSend hooks (the x-request-id hook in server.ts and registerSecurityHeaders, as in the real app through registerWebApp) the second send throws ERR_HTTP_HEADERS_SENT, the error handler logs 'request failed' at error level, sets reply.code(500) on…

## L-e7230fe4 · Guard rule repeated: red scope
- **Source:** 2 runs
- **Dedupe key:** guard-violation-red-scope
- **Reinforced:** 2 · 2026-11-29
The guard rule `red scope` was triggered in 2 separate runs. Do not touch the files it protects; the harness reverts the change and the run loses time.

## L-f63ee119 · Guard rule repeated: test path freeze
- **Source:** 2 runs
- **Dedupe key:** guard-violation-test-path-freeze
- **Reinforced:** 1 · 2026-12-01
The guard rule `test path freeze` was triggered in 2 separate runs. Do not touch the files it protects; the harness reverts the change and the run loses time.
