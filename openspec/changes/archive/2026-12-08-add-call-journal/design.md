## Context

Motive and behaviour: proposal § Why. The journal stores digests and references, never text, and reads no provider, alias or profile table. `llm` may not import `runs`, `durable`, `interpreter` or `authoring` (`MODULES.llm`), so the API takes plain values.

## Decisions

1. **The table** (run as written). The key holds `created_at` because the partition key must be in it, so the database cannot make a call id unique: `begin` reads the row under a lock (decision 3). `llm_call_run_idx` serves `listForRun` in its `C` order and `llm_call_family_idx` the generation lookup of decision 4; a lookup by `(tenant_id, call_id)` uses the primary key.

```sql
CREATE TABLE ursitoare.llm_call (
  tenant_id text NOT NULL CHECK (char_length(tenant_id) BETWEEN 1 AND 64),
  call_id text NOT NULL CHECK (char_length(call_id) BETWEEN 1 AND 512),
  created_at timestamptz NOT NULL,
  run_id text NOT NULL CHECK (char_length(run_id) BETWEEN 1 AND 128),
  lineage_id text NOT NULL CHECK (char_length(lineage_id) BETWEEN 1 AND 128),
  node_id text NOT NULL CHECK (char_length(node_id) BETWEEN 1 AND 128),
  effect_seq integer NOT NULL CHECK (effect_seq >= 0),
  turn integer NOT NULL CHECK (turn >= 0),
  attempt integer NOT NULL CHECK (attempt >= 1),
  generation integer NOT NULL CHECK (generation >= 0),
  state text NOT NULL CHECK (state IN ('sent', 'received', 'reissued', 'superseded', 'failed')),
  request_digest text NOT NULL CHECK (request_digest ~ '^[0-9a-f]{64}$'),
  request_ref text CHECK (request_ref IS NULL OR request_ref ~ '^[0-9a-f]{64}$'),
  response_ref text CHECK (response_ref IS NULL OR response_ref ~ '^[0-9a-f]{64}$'),
  response_digest text CHECK (response_digest IS NULL OR response_digest ~ '^[0-9a-f]{64}$'),
  model_alias text NOT NULL CHECK (char_length(model_alias) BETWEEN 1 AND 64),
  provider_id text NOT NULL CHECK (char_length(provider_id) BETWEEN 1 AND 32),
  snapshot_resolved text NOT NULL CHECK (char_length(snapshot_resolved) BETWEEN 1 AND 128),
  snapshot_reported text CHECK (snapshot_reported IS NULL OR char_length(snapshot_reported) BETWEEN 1 AND 128),
  input_tokens bigint CHECK (input_tokens IS NULL OR input_tokens >= 0),
  output_tokens bigint CHECK (output_tokens IS NULL OR output_tokens >= 0),
  cost_micros bigint CHECK (cost_micros IS NULL OR cost_micros >= 0),
  currency text CHECK (currency IS NULL OR currency ~ '^[A-Z]{3}$'),
  taint text[] NOT NULL CHECK (taint @> ARRAY['extracted']::text[]),
  attempts jsonb NOT NULL DEFAULT '[]',
  reissue_count integer NOT NULL DEFAULT 0 CHECK (reissue_count >= 0),
  supersedes text,
  duplicate_of text,
  decision_id text,
  error_code text CHECK (error_code IS NULL OR error_code ~ '^[A-Z][A-Z0-9_]{0,63}$'),
  updated_at timestamptz NOT NULL,
  PRIMARY KEY (tenant_id, call_id, created_at),
  FOREIGN KEY (tenant_id, run_id) REFERENCES ursitoare.run (tenant_id, run_id)
) PARTITION BY RANGE (created_at);
COMMENT ON TABLE ursitoare.llm_call IS 'partition: month';
CREATE TABLE ursitoare.llm_call_default PARTITION OF ursitoare.llm_call DEFAULT;
CREATE INDEX llm_call_run_idx ON ursitoare.llm_call (tenant_id, run_id, created_at, call_id COLLATE "C");
CREATE INDEX llm_call_family_idx ON ursitoare.llm_call (tenant_id, lineage_id, node_id, effect_seq, turn, attempt, generation);
ALTER TABLE ursitoare.llm_call ENABLE ROW LEVEL SECURITY;
ALTER TABLE ursitoare.llm_call FORCE ROW LEVEL SECURITY;
CREATE POLICY llm_call_isolation ON ursitoare.llm_call
  USING (tenant_id = current_setting('app.tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.tenant_id', true));
GRANT SELECT, INSERT ON TABLE ursitoare.llm_call TO ursitoare_app;
GRANT UPDATE (state, request_digest, request_ref, response_ref, response_digest, snapshot_reported, input_tokens,
  output_tokens, cost_micros, currency, attempts, reissue_count, decision_id, error_code, updated_at)
  ON TABLE ursitoare.llm_call TO ursitoare_app;
CREATE FUNCTION ursitoare.llm_call_check_transition() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, pg_temp AS $fn$
BEGIN
  IF (OLD.state, NEW.state) NOT IN (
    ('sent', 'received'), ('sent', 'reissued'), ('sent', 'failed'),
    ('reissued', 'received'), ('reissued', 'reissued'), ('reissued', 'failed'),
    ('received', 'superseded'), ('failed', 'sent')) THEN
    RAISE EXCEPTION 'llm call transition is not allowed' USING ERRCODE = 'U6601';
  END IF;
  RETURN NEW;
END;
$fn$;
CREATE TRIGGER llm_call_transition BEFORE UPDATE ON ursitoare.llm_call
  FOR EACH ROW EXECUTE FUNCTION ursitoare.llm_call_check_transition();
```

2. **Call ids.** `lineageId` and `nodeId` exclude the colon, so an id parses back; integers stop at 2147483647, the `integer` limit. The longest id, 301 characters, fits the 512 that `CallTag.callId` accepts (U63a). `get`, `complete` and `fail` parse their `callId` the same way (`JOURNAL_INVALID { field: "callId" }`).
3. **One lock per family.** Every writer takes `pg_advisory_xact_lock(hashtextextended('ursitoare:llm_call:' || tenant || ':' || family, 0))`, `family` the call id minus its last part. A lock on the call id alone lets a `live` begin and a begin of the next generation write two rows for one id (row B3 failed that way). Every method opens its own `withTenantTx`, so the first `sent` row commits before `begin` returns.
4. **begin.** No row: insert. `superseded`: `JOURNAL_SUPERSEDED`. `received`: equal digest is `reuse`; another is `JOURNAL_MISMATCH`, or with `live` the old row becomes `superseded` and a row of generation `max(key.generation, greatest recorded + 1)` is inserted (the greatest is at least `key.generation`). `sent` or `reissued`: another issue of the same id; `failed`: a retry. A re-issue and a retry set `request_digest` and `request_ref` to the begin's own, so a `received` row's digest is always that of the issue its answer closed; both check the stored alias, provider and resolved snapshot (`JOURNAL_MISMATCH { callId, field }`), as identity columns are never updated. A later node retry has generation `attempt - 1` and meets the row like any other.
5. **complete and fail.** The attempt that completes is the last one; an earlier unanswered issue stays `pending` with null usage, so the row's sums over `attempts` count only reported usage. An attempt's cost is `priceOf`; the row's cost is their sum, in the price's currency. A `priceOf` `RangeError` is `JOURNAL_INVALID { field: "price" }`. `complete` carries the digest of the request it answers (`CallEnd.requestDigest`) and refuses an answer whose digest is not the row's current `request_digest` with `JOURNAL_MISMATCH { callId, field: "request_digest" }`: a concurrent re-issue with another digest cannot receive the first request's answer.
6. **Labels.** Every value a model produces carries `extracted` (D53, D61), so every journaled call does. The row's labels are those of the call's output as the step row records them (for `llm.extract` the input's labels without `untrusted`, plus `extracted`): `begin` stores the sorted union of the caller's optional `taint` and `extracted`; the column refuses a row without it. Labels are never rewritten: `reuse`, `complete` and `fail` keep them, a `live` row takes its own `begin`'s.
7. **Errors.** Input checks throw `JOURNAL_INVALID` before any query. A failure in the transaction is mapped once: `23503` is `{ field: "runId" }`, `U6601` is `{ reason: "state" }`, any other database error is `JOURNAL_UNAVAILABLE { reason }`; a `JournalError` and a `TenancyError` pass through. Each `details` value is a short ASCII word or id.
8. **Time and numbers.** `at` is the only clock (`created_at`, `updated_at`, an attempt's `issuedAt` as `toISOString()`). Reads format times as `YYYY-MM-DD"T"HH24:MI:SS.US"Z"`, as the decision log does. `bigint` columns are read as text and converted with `Number`; a value above 2^53 - 1 is refused before writing.
9. **The route** follows `GET /api/v1/runs/:runId/decisions`: its resource loader and `read_run`, `readPage`, `limit + 1` rows, `paginate`, scope `run_llm_calls`. The cursor splits the call id over two entries as an entry holds 256 characters at most. A `JournalError` is `RUNS_UNAVAILABLE`, except `JOURNAL_INVALID` from a cursor member, which is `CURSOR_INVALID`.

## Interfaces

Given, equal to `proposal.md` (not scaffolded: proposal § Impact).

```ts
// src/llm/price.ts
export interface Price { inputMicrosPerMtok: number; outputMicrosPerMtok: number; currency: string }   // currency ^[A-Z]{3}$; the rates are integers from 0
export function priceOf(usage: { inputTokens: number | null; outputTokens: number | null }, price: Price | null): { costMicros: number | null; currency: string | null };
// src/llm/journal.ts
export type { Price } from "./price.ts";
export interface CallKey { lineageId: string; nodeId: string; effectSeq: number; turn: number; attempt: number; generation: number }
export function callId(key: CallKey): string;
export type JournalState = "sent" | "received" | "reissued" | "superseded" | "failed";
export type JournalErrorCode = "JOURNAL_INVALID" | "JOURNAL_MISMATCH" | "JOURNAL_SUPERSEDED" | "JOURNAL_NOT_FOUND" | "JOURNAL_UNAVAILABLE";
export class JournalError extends Error { readonly code: JournalErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code: JournalErrorCode, message: string, details?: Record<string, string>) }
export interface CallAttempt { issuedAt: string; requestDigest: string; responseDigest: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; outcome: "pending" | "received" | "failed" }
export interface CallBegin { runId: string; key: CallKey; requestDigest: string; requestRef: string | null; modelAlias: string; providerId: string; snapshotResolved: string; taint?: readonly string[]; onMismatch: "fail" | "live"; at: Date }
export interface CallRecord { callId: string; key: CallKey; runId: string; state: JournalState; requestDigest: string; requestRef: string | null; responseRef: string | null; responseDigest: string | null; modelAlias: string; providerId: string; snapshotResolved: string; snapshotReported: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; currency: string | null; taint: readonly string[]; attempts: readonly CallAttempt[]; reissueCount: number; supersedes: string | null; decisionId: string | null; errorCode: string | null; createdAt: string; updatedAt: string }
export type BeginResult = { action: "call"; callId: string; key: CallKey; reissue: boolean; supersedes: string | null } | { action: "reuse"; callId: string; record: CallRecord };
export interface CallEnd { callId: string; requestDigest: string; responseRef: string | null; responseDigest: string; snapshotReported: string | null; usage: { inputTokens: number | null; outputTokens: number | null }; price: Price | null; decisionId: string | null; at: Date }
export interface LlmJournal { begin(ctx: TenantContext, input: CallBegin): Promise<BeginResult>; complete(ctx: TenantContext, input: CallEnd): Promise<CallRecord>; fail(ctx: TenantContext, input: { callId: string; errorCode: string; decisionId: string | null; at: Date }): Promise<void>; get(ctx: TenantContext, callId: string): Promise<CallRecord | null>; listForRun(ctx: TenantContext, runId: string, page: { afterCreatedAt?: string; afterCallId?: string; limit: number }): Promise<CallRecord[]> }
export function createLlmJournal(pool: TenantPool): LlmJournal;
// src/api/llm-call-routes.ts
export interface LlmCallView { callId: string; nodeId: string; effectSeq: number; turn: number; attempt: number; generation: number; state: JournalState; modelAlias: string; providerId: string; snapshotResolved: string; snapshotReported: string | null; requestDigest: string; responseDigest: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; currency: string | null; taint: string[]; reissueCount: number; supersedes: string | null; decisionId: string | null; errorCode: string | null; startedAt: string; endedAt: string | null; attempts: CallAttempt[] }
export interface LlmCallApiDeps { pool: TenantPool | null; engineKey: KeyMaterial | null }
export function toLlmCallView(record: CallRecord): LlmCallView;
export function registerLlmCallRoutes(server: FastifyInstance, deps: LlmCallApiDeps): void;
```

## Frozen tests

Base values are those after U63 (23 migration files, 61 paths); U62c, U62b, U63c and U64 add no migration or public route, so this unit goes from 23 to 24 and 61 to 62.

- `test/support/stack/reset-template.test.ts::C-654b40e1` line 178, `reset-main.test.ts::C-a4af60ed` line 101, `reset-recovery.test.ts::C-fe275e04` lines 112, 118, 153: `23` becomes `24` (messages too).
- `src/main.conventions.test.ts::C-d150bfa4` line 126 and `src/api/people-openapi.test.ts::C-fb2cd0d1` line 55: `61` becomes `62` (messages too).
- `src/db/prepare.test.ts::C-58e0ebf0`: `partitionWindow()` gains `...monthNames("llm_call")`.
- `src/main.runs.test.ts::C-6b84132d`: it counts every public route under `/api/v1/runs`, so `RUN_ROUTES` gains `GET /api/v1/runs/:runId/llm-calls` (`read_run`, the eight errors of row A1) and `RUN_OPENAPI_PATHS` gains `/api/v1/runs/{runId}/llm-calls`.

These hold unedited (run): `src/db/partitions.test.ts`, `src/cli/setup/db-prepare.test.ts` (counts from a run), `src/pdp/log.partition.test.ts`, `src/api/run-decisions-route.test.ts`, `src/main.dryruns.test.ts`, `test/arch`.

## UNVERIFIED and STACK-ONLY

No criterion here is stack-only and no provider wire shape is used. Read from source, not run: that U63a's gateway accepts every id built here (its tests prove its pattern).

## Verification

Ran (Node 24.22.2, scratch implementation on main@65a542e3): every row of both plans, the regenerated document (58 paths, the 57 old ones byte-equal), `tsc --noEmit` on `src/`, and the whole `src/**` and `test/**` suite with the frozen edits (tests needing `web/`, `e2e/` or git fail in the scratch copy; none reads these literals).
