# Test plan: the llm-calls route and main

Values come from the scratch run on main@65a542e3 (`design.md` § Verification). Fixtures `D`, `F`, `R1`, `S1`, `T0` to `T2`, `U0`, `U1`, `U25`, `I0`, `I1`, `I25` and `P1` are those of `test-plan.md` § Fixtures.

## Rig (as `src/api/run-read.test.ts`)

`seedTwoTenants`; `seedFlowActors` for A (`alice` `author` in `finance`, `bob` `approver` in `finance`, `dave` `author` in `ops`, `carol` `tenant_admin` with no team) and B (`mallory` `author` in `finance`), clock `2026-12-01T10:00:00Z`; `createTestSession`; `createPolicyEngine` over `defaultSrcDir()`; `buildServer`, `installPep`, then `registerLlmCallRoutes(server, { pool, engineKey })` with `engineKey` 64 `k` (a second server with `engineKey` null and a third with `pool` null where a row says so). Runs through `runRepository.create` (`flowId` `rf-1-core`, `mode` `mock`, `trigger` `test`, created `2026-12-01T09:00:00Z`): A `run-1` and `run-2` (team `finance`, initiator alice), `run-3` (team `ops`, initiator dave); B `run-1` (finance, mallory). Requests by `server.inject` with the session cookie.

Calls (`createLlmJournal(db.appPool)`, model `haiku-fast`, provider `claude`, snapshot `fake-haiku-2026-12-01`, `requestDigest` `D`, `requestRef` `R1`, lineage the run id, `onMismatch` `fail`): A `run-1` nodes `extract` (`begin` T0, `complete` T1), `classify` (`begin` T1, `complete` T2) and `summary` (`begin` T2), each `complete` with `requestDigest` `D`, `responseDigest` `F`, `responseRef` `S1`, usage 11 and 18, price `P1`, `decisionId` `dec_1`, snapshot reported `fake-haiku-2026-12-01`; A `run-2` a call `LONG` (lineage 128 `l`, node 128 `n`, `begin` T0, id of 265 characters) and node `tail` (`begin` T1, id `run-2:tail:0:0:1:0`); B `run-1` node `extract` (`begin` T0).

`V(n)` is the view of `run-1`'s node `n`:

- `V(extract)`: `{ callId: "run-1:extract:0:0:1:0", nodeId: "extract", effectSeq: 0, turn: 0, attempt: 1, generation: 0, state: "received", modelAlias: "haiku-fast", providerId: "claude", snapshotResolved: "fake-haiku-2026-12-01", snapshotReported: "fake-haiku-2026-12-01", requestDigest: D, responseDigest: F, inputTokens: 11, outputTokens: 18, costMicros: 303, currency: "USD", taint: ["extracted"], reissueCount: 0, supersedes: null, decisionId: "dec_1", errorCode: null, startedAt: U0, endedAt: U1, attempts: [{ issuedAt: I0, requestDigest: D, responseDigest: F, inputTokens: 11, outputTokens: 18, costMicros: 303, outcome: "received" }] }`.
- `V(classify)`: the same with node `classify`, `startedAt` `U1`, `endedAt` `U25` and `issuedAt` `I1`.
- `V(summary)`: node `summary`, `state` `sent`, `snapshotReported`, `responseDigest`, the two token counts, `costMicros`, `currency` and `decisionId` null, `taint` `["extracted"]`, `startedAt` `U25`, `endedAt` null, `attempts` `[{ issuedAt: I25, requestDigest: D, responseDigest: null, inputTokens: null, outputTokens: null, costMicros: null, outcome: "pending" }]`.

## Route rows (`src/api/llm-call-routes.db.test.ts`, one test)

| Row | Request | Answer |
|---|---|---|
| H1 | alice `GET /api/v1/runs/run-1/llm-calls` | 200 `{ items: [V(extract), V(classify), V(summary)], next_cursor: null }` |
| H2 | H1's items against `listForRun(a, "run-1", { limit: 10 })` mapped by `toLlmCallView`; the response text | deep-equal; each item has 25 members; the text holds neither `R1` nor `S1` nor `requestRef` nor `responseRef` |
| H3 | `?limit=2`, then `?limit=2&cursor=<next_cursor>` | `[extract, classify]` with a string `next_cursor`; then `[summary]` with `next_cursor` null; together equal to H1's items |
| H4 | alice `GET /api/v1/runs/run-2/llm-calls?limit=1`, then with the cursor | one item whose `callId` has 265 characters and a string `next_cursor`; then `["run-2:tail:0:0:1:0"]` and `next_cursor` null |
| H5 | `GET /api/v1/runs/run-2/llm-calls?cursor=<H3's first cursor>`; `?cursor=junk` on `run-1` | 400 `CURSOR_INVALID`; 400 `CURSOR_INVALID` |
| H6 | bob `run-1`; dave `run-1`; carol `run-1`; dave `run-3`; alice `run-3`; mallory `run-3`; mallory `run-1`; alice `run-9`; alice `bad%20id`; alice `run-1?limit=0`; no session `run-1` | 200 with 3 items; 403 `FORBIDDEN` with a string `details.decisionId`; 403 `FORBIDDEN`; 200 with 0 items; 403 `FORBIDDEN`; 404 `NOT_FOUND`; 200 with 1 item (`run-1:extract:0:0:1:0`, `sent`, B's own); 404 `NOT_FOUND`; 400 `VALIDATION_FAILED`; 400 `VALIDATION_FAILED`; 401 `UNAUTHENTICATED` |
| H7 | server with `engineKey` null: alice `run-1`; `run-1?cursor=x` | 200 with 3 items and `next_cursor` null; 503 `ENGINE_KEY_REQUIRED` |
| H8 | same server: `run-1?limit=2` | 503 `ENGINE_KEY_REQUIRED` (3 calls do not fit one page) |
| H9 | server with `pool` null: alice `run-1` | 503 `RUNS_UNAVAILABLE` |

## Main rows (`src/main.llm-calls.test.ts`)

| Row | Input | Outcome |
|---|---|---|
| A1 | `main` with `database: { app: null, owner: null }`: `listDefinedRoutes(servers.public)` filtered to urls holding `llm-calls`; `unregisteredRouteErrors` over both servers | exactly `GET /api/v1/runs/:runId/llm-calls`, auth `{ kind: "session" }`, action `read_run`, errors `AUTHZ_UNAVAILABLE`, `CURSOR_INVALID`, `ENGINE_KEY_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `RUNS_UNAVAILABLE`, `UNAUTHENTICATED`, `VALIDATION_FAILED`; `[]` |
| A2 | `docs/api/openapi.json` | the path `/api/v1/runs/{runId}/llm-calls` with `operationId` `get_api_v1_runs_runId_llm_calls`, `x-ursitoare-action` `read_run`; the item schema has 25 properties and its `attempts` items 7; the text equals `servedOpenApiText()` |
| A3 | the text of `src/main.ts` | `registerLlmCallRoutes(server, {` occurs once, after `registerRunDecisionRoutes(server, {` |
