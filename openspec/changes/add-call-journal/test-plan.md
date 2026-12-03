# Test plan: price, ids, migration, begin, end, reads, refusals

Every value was produced by a scratch implementation of this change on main@65a542e3 (`design.md` § Verification; test files in `tasks.md`). Rows B12 and C8 follow the spec and were not run in the scratch copy. Route and main rows are in `test-plan-routes.md`.

## Fixtures

- Tenants `a` and `b` from `seedTwoTenants`. Runs, inserted as the app role (`flow_id` `rf-1-core`, `flow_hash` `sha256:` + 64 `a`, `owner_team` `finance`, `mode` `live`, `trigger` `test`, `state` `queued`, `principal_user_id` `u_alice`, `principal_kind` `human`, `run_day` `2026-12-01`, `lineage_id` equal to the run id, `created_at` `2026-12-01T09:00:00Z`): `r_1`, `r_2` in A and `r_9` in B. Rows are read through `withTenantTx(db.ownerPool, ctx, ...)` (forced row security hides them from an owner query).
- Digests: `D` 64 times `d`, `E` 64 `e`, `F` 64 `f`, `G` 64 `9`; `R1` 64 `1` (a request ref), `S1` 64 `5` (a response ref). Instants: `T0` `2026-12-01T10:00:00.000Z`, `T1` `...01.000Z`, `T2` `...02.500Z`, `T3` `...03.000Z`, `T4` `...04.000Z`; `U0`, `U1`, `U25`, `U3`, `U4` are the same instants read from the database (`2026-12-01T10:00:00.000000Z`, six fraction digits).
- `K1` `{ lineageId: "r_1", nodeId: "extract", effectSeq: 0, turn: 0, attempt: 1, generation: 0 }`, `ID1` `r_1:extract:0:0:1:0`, `ID1G1` `r_1:extract:0:0:1:1`, `ID1G2` `r_1:extract:0:0:1:2`; `K(n)` is `K1` with `nodeId` `n` and `ID(n)` its id.
- `BEG` `{ runId: "r_1", key: K1, requestDigest: D, requestRef: R1, modelAlias: "haiku-fast", providerId: "claude", snapshotResolved: "fake-haiku-2026-12-01", onMismatch: "fail", at: T0 }`; `P1` `{ inputMicrosPerMtok: 3000000, outputMicrosPerMtok: 15000000, currency: "USD" }`; `END` `{ callId: ID1, requestDigest: D, responseRef: S1, responseDigest: F, snapshotReported: "fake-haiku-2026-12-01", usage: { inputTokens: 11, outputTokens: 18 }, price: P1, decisionId: "dec_1", at: T2 }`.
- `ATT(t, d, o)` is the attempt `{ issuedAt: t, requestDigest: d, responseDigest: null, inputTokens: null, outputTokens: null, costMicros: null, outcome: o }`; `DONE` is `{ responseDigest: F, inputTokens: 11, outputTokens: 18, costMicros: 303 }` merged into it. `I0` is `2026-12-01T10:00:00.000Z`, `I1` `...01.000Z`, `I25` `...02.500Z`, `I3` `...03.000Z`.
- A refusal is read as `{ code, details }` of the `JournalError`; `X` below is `JOURNAL_INVALID`.

## Price rows (`src/llm/price.test.ts`)

| Row | `priceOf(usage, price)` | Result |
|---|---|---|
| P1 | 11 and 18 tokens, `P1` | `{ costMicros: 303, currency: "USD" }` |
| P2 | 1 and 1, rates 1 and 1, `EUR` | `{ costMicros: 1, currency: "EUR" }` (2 / 1,000,000 rounds up) |
| P3 | 333 and 333, rates 1000001 and 1000001 | 667 (666.000666 rounds up) |
| P4 | 4000000001 and 0, rates 2250000001 and 0 | 9000000006251 (`Math.ceil` over floats gives 9000000006250) |
| P5, P6 | 0 and 0 with `P1`; 100 and 200 with rates 0 and 0 | 0 and 0, currency `USD` |
| P7 | input null; output null; price null | `{ costMicros: null, currency: null }` each |
| P8 | -1 tokens; 1.5 tokens; currency `usd`; rate -1; 9007199254740991 input tokens with `P1` | `RangeError` `price or usage is invalid` four times; `cost is out of range` |
| P9 | 3000000 and 1, rates 1000000 and 1 | 3000001 |

## Id rows (`src/llm/call-id.test.ts`)

| Row | `callId(key)` | Result |
|---|---|---|
| I1, I2 | `K1`; `{ lineageId: "run-1", nodeId: "Zeta", effectSeq: 2, turn: 3, attempt: 4, generation: 5 }` | `r_1:extract:0:0:1:0`; `run-1:Zeta:2:3:4:5` |
| I3 | 128 `l`, 128 `n`, `effectSeq`, `turn`, `attempt`, `generation` all 2147483647 | 301 characters, matches `^[A-Za-z0-9._:-]{1,512}$` |
| I4 to I6 | `lineageId` `a b`; empty; 129 `l` | `X` `{ field: "lineageId" }` |
| I7, I8 | `nodeId` `a:b`; `é` | `X` `{ field: "nodeId" }` |
| I9 to I11 | `effectSeq` -1; `turn` 1.5; `attempt` 0 | `X` `{ field }` `effectSeq`, `turn`, `attempt` |
| I12, I13 | `generation` 2147483648; `NaN` | `X` `{ field: "generation" }` |
| I14 | `new JournalError("JOURNAL_NOT_FOUND", "m", { callId: "x" })`; `new JournalError("JOURNAL_INVALID", "m")` | an `Error` and a `JournalError`, `name` `JournalError`, `code`, `message` `m`, `details` `{ callId: "x" }`; `details` `{}` |

## Migration rows (`src/llm/journal-schema.db.test.ts`), tenant A

| Row | Statement | Outcome |
|---|---|---|
| M1 | ledger for version 660; `checkTenancyCatalog(db.ownerPool)`; column count; `obj_description`; `pg_indexes` | `[{ name: "llm_call" }]`; `[]`; 31; `partition: month`; `["llm_call_family_idx","llm_call_pkey","llm_call_run_idx"]` |
| M2 | app insert of `ID1` (`sent`, run `r_1`, digest `D`, `taint` `{extracted}`) | 1 row; reads back `attempts` `[]`, `reissue_count` 0, `duplicate_of` null, `taint` `["extracted"]` |
| M3 | one change to M2 each (new ids): state `weird`; digest `zz`; `taint` `{untrusted}`; `taint` `{}`; `attempt` 0; `effect_seq` -1; `currency` `usd`; `error_code` `bad`; no `taint` | `23514` on `llm_call_state_check`, `llm_call_request_digest_check`, `llm_call_taint_check` twice, `llm_call_attempt_check`, `llm_call_effect_seq_check`, `llm_call_currency_check`, `llm_call_error_code_check`; `23502` |
| M4 | run `r_404`; run `r_9` (B's) in A's context | `23503` `llm_call_tenant_id_run_id_fkey` each |
| M5 | `tenant_id` `tenant_b` in A's context; `ID1` again with the same `created_at`; then B inserts its own row for `r_9` | `42501`; `23505`; counts A 1, B 1 |
| M6 | as the app role `UPDATE ... SET` each of `call_id`, `run_id`, `lineage_id`, `node_id`, `attempt`, `generation`, `taint`, `supersedes`, `model_alias`, `created_at`, `duplicate_of`; `DELETE` | `42501` each |
| M7 | `SET state = 'received', response_digest, input_tokens = 11, output_tokens = 18, cost_micros = 303, currency = 'USD', attempts, reissue_count = 0, decision_id, error_code = NULL, updated_at` | 1 row |

## Transition rows (same file)

| Row | Statement | Outcome |
|---|---|---|
| T1 | for each of the 25 ordered pairs of `sent`, `received`, `reissued`, `superseded`, `failed`: insert a row in the first state, `UPDATE ... SET state` the second | 8 succeed: `sent` to `received`, `reissued`, `failed`; `reissued` to `received`, `reissued`, `failed`; `received` to `superseded`; `failed` to `sent`. 17 fail `U6601` |
| T2 | `ensurePartitions(db.ownerPool, fixedClock("2031-03-10T00:00:00Z"))`, then again | `created` holds `ursitoare.llm_call_p203102`, `p203103`, `p203104`, `p203105`, `p203106` among the `llm_call_p` names; the second call creates 0 |
| T3 | rows at `2020-01-15T10:00:00Z` and `2031-03-12T10:00:00Z`; `tableoid` | `llm_call_default`; `llm_call_p203103` |
| T4 | on the 2031 row: `sent` to `received`, then `received` to `sent` | succeeds; `U6601` |

## Begin rows (`src/llm/journal-begin.db.test.ts`)

| Row | Call | Outcome |
|---|---|---|
| B1 | `begin(a, BEG)`; then the row through the owner pool | `{ action: "call", callId: ID1, key: K1, reissue: false, supersedes: null }`; `state` `sent`, `created_at` and `updated_at` `U0`, `request_digest` `D`, `request_ref` `R1`, `taint` `["extracted"]`, `reissue_count` 0, `attempts` `[ATT(I0, D, "pending")]`, `supersedes` and `error_code` null |
| B2 | two `begin(a, { ...BEG, key: K("n2") })` at once (`Promise.all`) | `reissue` values sorted `[false, true]`; one row: `reissued`, `reissue_count` 1, `attempts` two `ATT(I0, D, "pending")`, `created_at` and `updated_at` `U0` |
| E1 to E4 | `begin` for `K("e1")` to `K("e4")` with `taint` absent; `["untrusted"]`; `["untrusted","extracted","untrusted"]`; `[]`; then the row's `taint` column | `["extracted"]`; `["extracted","untrusted"]`; `["extracted","untrusted"]`; `["extracted"]` |
| B8 | on a `sent` row `K("n3")` (digest `D`, T0): `begin` again at T1 | `{ action: "call", callId: ID("n3"), key: K("n3"), reissue: true, supersedes: null }`; row `reissued`, `reissue_count` 1, `attempts` `[ATT(I0, D, "pending"), ATT(I1, D, "pending")]`, `created_at` `U0`, `updated_at` `U1` |
| B9 | then `begin` with digest `E`, `requestRef` null at T2 | `reissue` true; `reissue_count` 2; `attempts` as B8 plus `ATT(I25, E, "pending")`; `request_digest` `E`, `request_ref` null, `updated_at` `U25` |
| B11 | on the `reissued` row of B9: `begin` with `modelAlias` `haiku-slow`; `providerId` `other`; `snapshotResolved` `fake-x` | `JOURNAL_MISMATCH` `{ callId: ID("n3"), field }` `modelAlias`, `providerId`, `snapshotResolved`; the row is as before |
| X1 | `begin({ ...BEG, ... })`: `runId` `bad id`; `requestDigest` `zz`; `requestRef` `zz`; `modelAlias` empty, 65 chars; `providerId` 33 chars; `snapshotResolved` with U+0000, with a lone surrogate; `onMismatch` `x`; `at` invalid; `taint` `["Bad"]`, nine labels; key `lineageId` `a b`, `nodeId` `a:b`, `attempt` 0, `generation` 2147483648; `runId` `r_404`; `runId` `r_9` | `X` `{ field }` each: `runId`, `requestDigest`, `requestRef`, `modelAlias` x2, `providerId`, `snapshotResolved` x2, `onMismatch`, `at`, `taint` x2, `lineageId`, `nodeId`, `attempt`, `generation`, `runId`, `runId`; 0 rows |

## Received rows (`src/llm/journal-received.db.test.ts`)

Setup: `begin(BEG)`, `complete(END)`: `ID1` is `received` with digest `D`.

| Row | Call | Outcome |
|---|---|---|
| B4 | `begin({ ...BEG, at: T4 })` | `action` `reuse`, `callId` `ID1`, `record.state` `received`; every row as before |
| B5 | `begin({ ...BEG, requestDigest: E, at: T4 })` | `JOURNAL_MISMATCH` `{ callId: ID1 }`; rows as before |
| B6 | `begin({ ...BEG, requestDigest: E, onMismatch: "live", at: T3, taint: ["untrusted"] })` | `{ action: "call", callId: ID1G1, key: { ...K1, generation: 1 }, reissue: false, supersedes: ID1 }`; rows: `ID1` `superseded`, `updated_at` `U3`, digest `D`, `taint` `["extracted"]`, one `received` attempt; `ID1G1` `sent`, `supersedes` `ID1`, digest `E`, `created_at` `U3`, `taint` `["extracted","untrusted"]`, `attempts` `[ATT(I3, E, "pending")]` |
| B7 | `complete` `ID1G1` (`requestDigest` `E`, `responseDigest` `G`, `at` T3); `begin` key generation 1 digest `E`; digest `F`; digest `F` with `live` at T4; `begin(BEG)` | `reuse` of `ID1G1` (record `taint` `["extracted","untrusted"]`); `JOURNAL_MISMATCH` `{ callId: ID1G1 }`; `{ action: "call", callId: ID1G2, key: { ...K1, generation: 2 }, reissue: false, supersedes: ID1G1 }`; `JOURNAL_SUPERSEDED` `{ callId: ID1 }`; rows `ID1` and `ID1G1` `superseded`, `ID1G2` `sent` digest `F`, `taint` `["extracted"]` |
| B3 | nodes `f1` to `f4` each `begin` + `complete`; then at once for each: `begin` `K(n)` digest `E` `live` T3, and `begin` generation 1 digest `F` at T4 | all 8 calls resolve; no call id has two rows; each generation 0 is `superseded`; exactly one row per family has `supersedes` `ID(n)` |

## End rows (`src/llm/journal-end.db.test.ts`)

| Row | Call | Outcome |
|---|---|---|
| C1 | `begin(BEG)`, `complete(END)` | `{ callId: ID1, key: K1, runId: "r_1", state: "received", requestDigest: D, requestRef: R1, responseRef: S1, responseDigest: F, modelAlias: "haiku-fast", providerId: "claude", snapshotResolved: "fake-haiku-2026-12-01", snapshotReported: "fake-haiku-2026-12-01", inputTokens: 11, outputTokens: 18, costMicros: 303, currency: "USD", taint: ["extracted"], attempts: [ATT(I0, D, "received") + DONE], reissueCount: 0, supersedes: null, decisionId: "dec_1", errorCode: null, createdAt: U0, updatedAt: U25 }` |
| C2 | `K("n6")`: `begin` at T0, `begin` at T1, `complete(END)` | `attempts` `[ATT(I0, D, "pending"), ATT(I1, D, "received") + DONE]`; tokens 11, 18, cost 303, `USD`, `reissueCount` 1 |
| C3 | `complete` on new keys `v0` to `v3` with `price` null; usage null and null; 5 and null; 0 and 0 | `[inputTokens, outputTokens, costMicros, currency]` `[11,18,null,null]`; `[null,null,null,null]`; `[5,null,null,null]`; `[0,0,0,"USD"]` |
| C4 | `complete({ ...END, at: T4, usage: 99 and 99 })` on `ID1`; `complete({ ...END, responseDigest: E })` | `updatedAt` `U25`, `inputTokens` 11, 1 attempt; `JOURNAL_MISMATCH` `{ callId: ID1 }` |
| C5 | `K("n7")`: `begin`, `fail` (`LLM_RATE_LIMITED`, T1), `fail` again (`OTHER`, `dec_2`, T4) | the second changes no column |
| C6 | `complete` on `n7`; `fail` on `ID1`; after an owner-pool `UPDATE ... SET state = 'superseded'` of `ID1`, `complete(END)` and `fail` on `ID1`; both on `r_1:nope:0:0:1:0` | `X` `{ reason: "state" }` twice; `JOURNAL_SUPERSEDED` `{ callId: ID1 }` twice; `JOURNAL_NOT_FOUND` `{ callId: "r_1:nope:0:0:1:0" }` twice |
| C7 | `K("t1")` with `requestDigest` the sha256 of `PROMPT-MARKER-7f3a` (its `begin` and its `complete`) and `responseDigest` that of `REPLY-MARKER-91c2` | the row's JSON holds neither marker and both digests; an attempt has exactly `costMicros`, `inputTokens`, `issuedAt`, `outcome`, `outputTokens`, `requestDigest`, `responseDigest` |
| B10 | `K("n5")`: `begin(BEG)`; `fail({ callId, errorCode: "LLM_PROVIDER_ERROR", decisionId: "dec_9", at: T1 })`; `begin` at T2 | row `failed`, `error_code` `LLM_PROVIDER_ERROR`, `decision_id` `dec_9`, `attempts` `[ATT(I0, D, "failed")]`, `updated_at` `U1`; then `{ action: "call", ..., reissue: false }`, row `sent`, `error_code` null, `reissue_count` 0, `attempts` `[ATT(I0, D, "failed"), ATT(I25, D, "pending")]`, `updated_at` `U25` |
| C8 | `K("n9")`: `begin` digest `D` at T0, `begin` digest `E` at T1; `complete({ ...END, callId: ID("n9"), requestDigest: D })`; then with `requestDigest` `E` | `JOURNAL_MISMATCH` `{ callId: ID("n9"), field: "request_digest" }` and the row unchanged; then `received` with `attempts` `[ATT(I0, D, "pending"), ATT(I1, E, "received") + DONE]` |
| B12 | `K("n8")`: `begin(BEG)`; `fail` (`LLM_PROVIDER_ERROR`, T1); `begin` with digest `E`, `requestRef` null at T2; `complete({ ...END, callId: ID("n8"), requestDigest: E })`; then `begin(BEG)` at T3 | row `received`, `request_digest` `E`, `request_ref` null, `attempts` `[ATT(I0, D, "failed"), ATT(I25, E, "received") + DONE]`; the last `begin` throws `JOURNAL_MISMATCH` `{ callId: ID("n8") }` and changes no row |
| X2 | `complete({ ...END, ... })` on `ID1`: `callId` `bad`; `requestDigest` `zz`; `responseDigest` `zz`; `responseRef` `zz`; `snapshotReported` empty; usage -1; usage 1.5; `price` currency `usd`; 9007199254740991 input tokens; `at` invalid; `fail` with `errorCode` `bad` | `X` `{ field }`: `callId`, `requestDigest`, `responseDigest`, `responseRef`, `snapshotReported`, `usage`, `usage`, `price`, `price`, `at`, `errorCode` |

## Refusal rows (`src/llm/journal-read.db.test.ts`)

| Row | Input | Outcome |
|---|---|---|
| X3 | all five methods over a pool whose `connect` rejects with an error with no code; with code `57P01`; with `ECONNREFUSED` | `JOURNAL_UNAVAILABLE` `{ reason: "unknown" }`; `{ reason: "57P01" }`; `{ reason: "unknown" }` |
| X4 | `get` with the context `{ tenantId: "bad id", reviewProfile: "solo" }` | a `TenancyError`, not a `JournalError` |
| X5 | after A's `begin(BEG)`: B `get(ID1)`; B `complete(END)`; B `begin({ ...BEG, runId: "r_9" })`; row counts | `null`; `JOURNAL_NOT_FOUND` `{ callId: ID1 }`; `action` `call`; A 1, B 1 |

## Read rows (same file)

Setup: in `r_1`, `begin` + `complete` at their own instants for nodes `alpha` T0, `Zeta` T0, `m3` T1, `m4` T1; `m5` `begin` T2 only; in `r_2` one `begin` for node `other` (lineage `r_2`).

| Row | Call | Outcome |
|---|---|---|
| L1 | `listForRun(a, "r_1", { limit: 10 })`, `[callId, createdAt, state]` | `["r_1:Zeta:0:0:1:0", U0, "received"]`, `["r_1:alpha:0:0:1:0", U0, "received"]`, `["r_1:m3:0:0:1:0", U1, "received"]`, `["r_1:m4:0:0:1:0", U1, "received"]`, `["r_1:m5:0:0:1:0", U25, "sent"]` |
| L2 | pages of `limit: 2` continued from the last row's `createdAt` and `callId` | `[Zeta, alpha]`, `[m3, m4]`, `[m5]` |
| L3 | `r_2` as A; `r_404` as A; `r_1` as B; `r_9` as A | `["r_2:other:0:0:1:0"]`; `[]`; `[]`; `[]` |
| L4 | `limit` 0; 202; `afterCreatedAt` alone; `afterCreatedAt` `2026-12-01T10:00:00Z` with `afterCallId` `ID1`; `afterCallId` `bad`; run id `bad id`; `get` `bad` | `X` `{ field }`: `limit`, `limit`, `page`, `afterCreatedAt`, `afterCallId`, `runId`, `callId` |
| L5 | `get(a, "r_1:alpha:0:0:1:0")`; `get(a, "r_1:nope:0:0:1:0")` | state `received`; `null` |
