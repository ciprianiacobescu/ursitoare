# llm-journal Specification

## Purpose
The call journal: one `llm_call` row per call id, committed in its own transaction before a provider is called, closed with digests, tokens and cost, and read back through the run. It stores digests and references, never text.

## Requirements

### Requirement: An llm_call row is stored per tenant, partitioned by month and changed only in narrow ways
Migration `0660_llm_call.sql` SHALL create `ursitoare.llm_call` (design.md decision 1): 31 columns, primary key `(tenant_id, call_id, created_at)`, a foreign key `(tenant_id, run_id)` to `run`, `PARTITION BY RANGE (created_at)` with the comment `partition: month` and a default partition, forced row level security with the isolation policy of `0110_policy_decision.sql`, and a `taint` column holding `extracted`. The app role SHALL hold SELECT, INSERT and UPDATE of fifteen columns (`state`, `request_digest`, `request_ref`, `response_ref`, `response_digest`, `snapshot_reported`, `input_tokens`, `output_tokens`, `cost_micros`, `currency`, `attempts`, `reissue_count`, `decision_id`, `error_code`, `updated_at`) and nothing else: no DELETE, no UPDATE of an identity column.

#### Scenario: Migration 0660 stores calls, constrains them and keeps identity
- **WHEN** rows M1 to M7 of `test-plan.md` § Migration rows run on the migrated database
- **THEN** M1 finds version 660 named `llm_call`, `checkTenancyCatalog` `[]`, 31 columns, `partition: month` and the indexes `llm_call_family_idx`, `llm_call_pkey`, `llm_call_run_idx`; M2 inserts with `attempts` `[]` and `reissue_count` 0; M3 fails `23514` on eight named checks and `23502` for a missing `taint`; M4 fails `23503` for an unknown run and for tenant A's call naming B's run; M5 fails `42501` for another tenant's id and `23505` for a repeated key, with 1 row per tenant; M6 fails `42501` for eleven identity columns and DELETE; M7 updates the state columns (1 row)

### Requirement: Only eight state transitions are allowed, in every partition
A `BEFORE UPDATE` trigger SHALL allow exactly `sent` to `received`, `reissued` or `failed`; `reissued` to `received`, `reissued` or `failed`; `received` to `superseded`; and `failed` to `sent`; every other pair, a same-state pair other than `reissued` to `reissued` included, SHALL fail with SQLSTATE `U6601`. `ensurePartitions` SHALL create monthly `llm_call` partitions, and the trigger SHALL hold in each of them.

#### Scenario: The trigger refuses seventeen of the twenty-five pairs and partitions carry it
- **WHEN** rows T1 to T4 of `test-plan.md` § Transition rows run
- **THEN** T1 updates a row of each of the 25 ordered pairs: 8 succeed, 17 fail `U6601`; T2 makes `ensurePartitions` at `2031-03-10T00:00:00Z` create `ursitoare.llm_call_p203102` to `p203106` and a second call none; T3 places rows of `2020-01-15T10:00:00Z` and `2031-03-12T10:00:00Z` in `llm_call_default` and `llm_call_p203103`; T4 lets `sent` to `received` succeed on the 2031 row and fails `received` to `sent` with `U6601`

### Requirement: A call id is the six-part key and is validated
`callId(key)` SHALL return `<lineageId>:<nodeId>:<effectSeq>:<turn>:<attempt>:<generation>`. `lineageId` and `nodeId` SHALL match `^[A-Za-z0-9._-]{1,128}$` (no colon, so two keys never give one id); `effectSeq`, `turn` and `generation` SHALL be integers from 0 and `attempt` an integer from 1, each at most 2147483647; any other value SHALL throw `JournalError` `JOURNAL_INVALID` with `details` `{ field }` naming the member. The result SHALL match `^[A-Za-z0-9._:-]{1,512}$`. `attempt` has two meanings. The journal's `attempt` is the schema-retry index within one node visit, starting at 1. The step's `attempt` is the node retry (the hook retry), and the journal's `generation` is the step's `attempt` minus 1. `effect_seq` and `turn` are 0 in M9.

#### Scenario: A key gives one id and a bad part gives a field name
- **WHEN** rows I1 to I13 of `test-plan.md` § Id rows run
- **THEN** I1 and I2 give `r_1:extract:0:0:1:0` and `run-1:Zeta:2:3:4:5`; I3 (128-character parts, four integers of 2147483647) gives 301 characters inside `^[A-Za-z0-9._:-]{1,512}$`; I4 to I13 throw `JOURNAL_INVALID` with `field` `lineageId` (`a b`, empty, 129 characters), `nodeId` (`a:b`, `é`), `effectSeq` (-1), `turn` (1.5), `attempt` (0) and `generation` (2147483648, `NaN`); I14 builds a `JournalError` with `name` `JournalError`, the `code`, `message` and `details` given, and `{}` without details

### Requirement: begin commits a sent row before any call and records the labels of the call
`begin` SHALL, in one tenant transaction under an advisory lock on the call's family (the call id without its generation), validate its input, read the row for `callId(key)` and, for no row, insert it as `sent` with `created_at` and `updated_at` equal to `at`, one `pending` attempt, `reissue_count` 0 and the labels of the call, then return `{ action: "call", callId, key, reissue: false, supersedes: null }` after the commit. The labels SHALL be those of the call's output, as the step row records them: the sorted, de-duplicated union of the caller's `taint` (absent means none; at most eight, each `^[a-z][a-z0-9_]{0,31}$`) and `extracted`; the journal computes none. Invalid input SHALL throw `JOURNAL_INVALID` `{ field }` naming the member before any query, and a `run_id` that has no row of this tenant SHALL be `{ field: "runId" }`; a refusal SHALL leave no row. Two concurrent `begin` calls for one new key SHALL leave one row.

#### Scenario: A new key is committed at once, with extracted among its labels
- **WHEN** rows B1, B2, E1 to E4 and X1 of `test-plan.md` § Begin rows run
- **THEN** B1 returns `reissue` false and a second connection sees the `sent` row (`created_at` `2026-12-01T10:00:00.000000Z`, one `pending` attempt, `taint` `["extracted"]`); B2 (two concurrent calls) returns `reissue` `[false, true]` and leaves one `reissued` row, `reissue_count` 1, two attempts; E1 to E4 store `["extracted"]` for no labels and for `[]`, and `["extracted","untrusted"]` for `["untrusted"]` and for `["untrusted","extracted","untrusted"]`; X1 (18 inputs) throws `JOURNAL_INVALID` with the listed field and leaves 0 rows

### Requirement: begin on a received row reuses it, refuses a mismatch or supersedes it
For a `received` row, `begin` SHALL return `{ action: "reuse", callId, record }` and write nothing when `requestDigest` equals the stored one. For another digest it SHALL, with `onMismatch` `fail`, throw `JOURNAL_MISMATCH` `{ callId }` and write nothing; with `live` mark the old row `superseded`, insert a row whose generation is one above the greatest recorded generation of the same lineage, node, effect, turn and attempt, with `supersedes` the old id, the labels of this `begin`, state `sent` and `created_at` equal to `at`, and return `{ action: "call", callId: <new>, key: <new key>, reissue: false, supersedes: <old> }`. A `superseded` row SHALL give `JOURNAL_SUPERSEDED` `{ callId }`. The advisory lock SHALL cover the whole family, so no call id has two rows when a `live` begin and a begin of the next generation run together.

#### Scenario: Reuse, mismatch and the live path keep one row per call id
- **WHEN** rows B3 to B7 of `test-plan.md` § Received rows run
- **THEN** B4 returns `reuse` with the `received` record and changes no row; B5 throws `JOURNAL_MISMATCH` `{ callId: "r_1:extract:0:0:1:0" }` and changes no row; B6 returns `callId` `r_1:extract:0:0:1:1` with `supersedes` `r_1:extract:0:0:1:0`, marks generation 0 `superseded` and stores generation 1 `sent` with labels `["extracted","untrusted"]`; B7 gives `reuse` of generation 1 for its digest, `JOURNAL_MISMATCH`, then generation 2 (`supersedes` `...:1`) for another, and `JOURNAL_SUPERSEDED` for generation 0; B3 (four families, a `live` begin and a generation 1 begin at once) leaves no call id with two rows

### Requirement: begin on a sent or reissued row issues again and keeps every issue
For a `sent` or `reissued` row `begin` SHALL set `reissued`, add a `pending` attempt with the new digest and time, set `request_digest` and `request_ref` to the new ones, add 1 to `reissue_count`, keep the call id and return `{ action: "call", reissue: true }`; a different digest is not a mismatch. A `begin` that names another `modelAlias`, `providerId` or `snapshotResolved` than the stored row SHALL throw `JOURNAL_MISMATCH` `{ callId, field }` and write nothing.

#### Scenario: A second issue keeps both attempts and a mismatched model is refused
- **WHEN** rows B8, B9 and B11 of `test-plan.md` § Begin rows run
- **THEN** B8 returns `reissue` true and leaves a `reissued` row, `reissue_count` 1, two `pending` attempts (`...00.000Z`, `...01.000Z`); B9 (digest `e` x 64, `requestRef` null) leaves `reissue_count` 2, three attempts, `request_digest` `e` x 64; B11 throws `JOURNAL_MISMATCH` with `field` `modelAlias`, `providerId`, `snapshotResolved` and changes no row

### Requirement: complete and fail close a call, the row sums what the attempts reported and a failed key can be tried again
`complete` SHALL, for a `sent` or `reissued` row, set `received`, mark the last attempt `received` with its response digest, usage and `priceOf` cost, and set `input_tokens`, `output_tokens` and `cost_micros` to the sums over the attempts that reported them (`null` when none did), `currency` to the price's when a cost exists, and `response_ref`, `response_digest`, `snapshot_reported`, `decision_id` and `updated_at`; an issue whose answer never arrived stays `pending` with null usage. A second `complete` of a `received` row with an equal `responseDigest` SHALL write nothing and return the record; another digest SHALL throw `JOURNAL_MISMATCH` `{ callId }`. `fail` SHALL set `failed`, the error code, the decision id and the last attempt `failed`; on a `failed` row it SHALL do nothing. `begin` on a `failed` row SHALL set `sent`, set `request_digest` and `request_ref` to the new ones, clear `error_code`, add a `pending` attempt with the new digest and return `reissue: false`. Invalid input SHALL throw `JOURNAL_INVALID` `{ field }` before any query. `complete` on a `failed` row and `fail` on a `received` row SHALL throw `JOURNAL_INVALID` `{ reason: "state" }`; on a `superseded` row `JOURNAL_SUPERSEDED`; for an unknown id `JOURNAL_NOT_FOUND` `{ callId }`. On a `sent`, `reissued` or `received` row, a `requestDigest` other than the row's `request_digest` (the last issue's) SHALL throw `JOURNAL_MISMATCH` `{ callId, field: "request_digest" }` and write nothing, before the repeat rule above applies. A row holds no prompt, no answer text, no header and no key.

#### Scenario: Usage, cost and sums are stored and a repeat is a no-op
- **WHEN** rows C1 to C8, B10, B12 and X2 of `test-plan.md` § End rows run
- **THEN** C1 returns the whole record (11 and 18 tokens, `costMicros` 303, `USD`, `updatedAt` `2026-12-01T10:00:02.500000Z`); C2 (a re-issue, then one `complete`) leaves attempts `pending`, `received` and sums 11, 18, 303 with `reissue_count` 1; C3 gives `[11,18,null,null]` without a price, all null for null usage, `[5,null,null,null]` for half a usage, `[0,0,0,"USD"]` for zero; C4 returns the same record for the same digest and `JOURNAL_MISMATCH` for `e` x 64; C5 repeats a `fail` with no change; C6 gives `JOURNAL_INVALID` `{ reason: "state" }`, `JOURNAL_SUPERSEDED` and `JOURNAL_NOT_FOUND` twice each; C7 stores digests of a marker prompt and answer and the row text holds neither marker; B10 turns a `failed` row (`LLM_PROVIDER_ERROR`) into `sent` with `error_code` null and attempts `failed`, `pending`; C8 refuses an answer for another issue's digest (`JOURNAL_MISMATCH` `{ callId, field: "request_digest" }`, the row unchanged) and then stores it for the right one; B12 retries a `failed` row with digest `E`, completes it with `requestDigest` `E`, and a later `begin` with `D` is `JOURNAL_MISMATCH` `{ callId }`; X2 (10 complete inputs, one fail) throws `JOURNAL_INVALID` with the listed field

### Requirement: priceOf is exact integer arithmetic that rounds up
`priceOf(usage, price)` SHALL return `{ costMicros: null, currency: null }` when `price` or either token count is null, and otherwise `ceil((in * priceIn + out * priceOut) / 1_000_000)` computed in BigInt with the price's currency. A price or count that is not a safe non-negative integer, a currency outside `^[A-Z]{3}$`, or a cost above 2^53 - 1 SHALL throw `RangeError`.

#### Scenario: Cost is exact, rounded up and refused when it cannot be stored
- **WHEN** rows P1 to P9 of `test-plan.md` § Price rows run
- **THEN** P1 gives 303 (exact), P2 1 (`ceil`, not `floor`), P3 667, P4 9000000006251 where floats give 9000000006250, P5 and P6 0, P7 null for a null count or price, P8 a `RangeError` for -1, 1.5, `usd`, a negative rate and a cost above 2^53 - 1, P9 3000001

### Requirement: A database failure is unavailable, a bad context stays a TenancyError and tenants never meet
A database failure SHALL be `JOURNAL_UNAVAILABLE` `{ reason }` with the SQLSTATE when it has five characters and `unknown` otherwise, from every method; an invalid tenant context SHALL stay `TenancyError`. A call of tenant A SHALL be invisible to tenant B in every method. 

#### Scenario: A closed database is unavailable, a bad context is not wrapped and tenants stay apart
- **WHEN** rows X3 to X5 of `test-plan.md` § Refusal rows run
- **THEN** X3 gives `JOURNAL_UNAVAILABLE` `{ reason: "unknown" }`, `"57P01"` and `"unknown"` (`ECONNREFUSED`) from all five methods; X4 keeps `TenancyError`; X5 shows tenant B reading `null`, `JOURNAL_NOT_FOUND` on completing A's call, and its own row for the same key, 1 row per tenant

### Requirement: get and listForRun read one call or a run's calls in a fixed order
`get(ctx, callId)` SHALL return the record or `null`. `listForRun(ctx, runId, page)` SHALL return the run's calls ordered by `created_at`, then `call_id` in the `C` collation, after the optional position `(afterCreatedAt, afterCallId)` (both or neither; a time of six fraction digits; a call id of six parts), with `limit` from 1 to 201. A bad member SHALL be `JOURNAL_INVALID` with its field (`limit`, `page`, `afterCreatedAt`, `afterCallId`, `runId`, `callId`).

#### Scenario: A run's calls are ordered and paged, and a bad page names its field
- **WHEN** rows L1 to L5 of `test-plan.md` § Read rows run
- **THEN** L1 lists `Zeta`, `alpha` (the same instant, `C` order), `m3`, `m4`, `m5` of `r_1`; L2 pages of 2 give `[Zeta, alpha]`, `[m3, m4]`, `[m5]`; L3 gives `r_2` 1 call, an unknown run `[]` and tenant B on `r_1` `[]`; L4 refuses limits 0 and 202, half a position, a time without six digits, a bad call id, run id and `get` id with the listed fields; L5 reads `received` and `null`

### Requirement: The llm-calls route lists a run's calls for a reader of the run
`GET /api/v1/runs/{runId}/llm-calls` (session, action `read_run` decided on the loaded run, as `GET /api/v1/runs/:runId/decisions`) SHALL answer a page `{ items, next_cursor }` of `LlmCallView`, 25 members each, with no `*_ref` member: `startedAt` is the row's `createdAt`, `endedAt` its `updatedAt` unless the state is `sent` or `reissued` (then `null`), `taint` the labels. Rows are ordered as `listForRun`. The cursor (scope `run_llm_calls`) SHALL hold `[runId, createdAt, first 256 characters of the call id, the rest]`, so a call id of 265 characters pages. A cursor of another run or a damaged one SHALL be 400 `CURSOR_INVALID`; an unknown run or another tenant's 404 `NOT_FOUND`; without an engine key a cursor, or a page that needs one, 503 `ENGINE_KEY_REQUIRED`; without a pool 503 `RUNS_UNAVAILABLE`; a caller without `read_run` on the run 403 `FORBIDDEN`.

#### Scenario: Alice reads the calls of her run, page by page, with exact views
- **WHEN** rows H1 to H4 of `test-plan-routes.md` § Route rows run
- **THEN** H1 answers 200 `{ items: [V(extract), V(classify), V(summary)], next_cursor: null }` with the listed views (the first has `endedAt` `2026-12-01T10:00:01.000000Z`, `costMicros` 303); H2 shows each item equal to `toLlmCallView` of the stored record and no `requestRef` or `responseRef`; H3 pages `limit=2` into `[extract, classify]` and `[summary]`; H4 pages `run-2` with `limit=1` across a 265-character call id into `[that id]` and `["run-2:tail:0:0:1:0"]`

#### Scenario: The route refuses a stranger, a bad cursor and a missing key or pool
- **WHEN** rows H5 to H9 of `test-plan-routes.md` § Route rows run
- **THEN** H5 answers `CURSOR_INVALID` for a cursor of `run-1` used on `run-2` and for `cursor=junk`; H6 answers 200 for bob, 403 `FORBIDDEN` for dave and carol on `run-1` and for alice on `run-3`, 200 with 0 items for dave on `run-3`, 404 for mallory on `run-3`, 200 with 1 item for mallory on her own `run-1`, 404 for `run-9`, 400 `VALIDATION_FAILED` for `bad%20id` and `limit=0`, 401 `UNAUTHENTICATED` without a session; H7 and H8 answer 503 `ENGINE_KEY_REQUIRED` for `cursor=x` and for `limit=2` over 3 calls without an engine key (and 200 with 3 items for no limit); H9 answers 503 `RUNS_UNAVAILABLE` without a pool

### Requirement: Main registers the route and the OpenAPI document lists it
`src/main.ts` SHALL register `registerLlmCallRoutes` after `registerRunDecisionRoutes` with the application pool and `config.engineKey`. `docs/api/openapi.json` SHALL list `/api/v1/runs/{runId}/llm-calls` with `get_api_v1_runs_runId_llm_calls`, action `read_run`, the eight listed error codes, and equal the served text.

#### Scenario: The public server defines one llm-calls route and the document lists it
- **WHEN** rows A1 to A3 of `test-plan-routes.md` § Main rows run
- **THEN** A1 finds exactly `GET /api/v1/runs/:runId/llm-calls` (session, `read_run`, errors `AUTHZ_UNAVAILABLE`, `CURSOR_INVALID`, `ENGINE_KEY_REQUIRED`, `FORBIDDEN`, `NOT_FOUND`, `RUNS_UNAVAILABLE`, `UNAUTHENTICATED`, `VALIDATION_FAILED`) and `unregisteredRouteErrors` `[]`; A2 finds the document with the operation as listed, the 25 view members and the 7 attempt members, and the text equal to the served text; A3 finds `registerLlmCallRoutes(server, {` once in `src/main.ts`, after `registerRunDecisionRoutes(server, {`
