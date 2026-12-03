## Why

An LLM call can be cut between the provider's answer and the engine's commit. The engine must then know a call was sent, must not pay for an avoidable replay, and must never reuse an answer for a different request. This unit gives every call one journal row, committed before the provider is called, recording its request and response digests, tokens, cost and every issue of the call. Later units take the journal's functions and its call id (`CallTag.callId` of U63a is this id); U68p passes the digest `prepareCall` produced as `CallEnd.requestDigest`.

Observable result: `begin` commits a `sent` row for `r_1:extract:0:0:1:0` before any call; a second `begin` after a crash re-issues under the same id and keeps both attempts; `complete` with 11 and 18 tokens at 3,000,000 and 15,000,000 micros per million tokens stores `costMicros` 303 in `USD`; a replay of a `received` call is reused for an equal request digest and refused as `JOURNAL_MISMATCH` (or, with `live`, a new generation) for another; every row carries `extracted`; alice reads `GET /api/v1/runs/run-1/llm-calls` and gets views of 25 members, with no payload reference.

`attempt`, `generation`, `effect_seq` and `turn` are defined in the `llm-journal` spec (call ids).

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the call journal, the price and cost function and the read route. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/{price,journal}.ts`, `src/api/llm-call-routes.ts`, migration `0660_llm_call.sql` and nine test files (`test-plan.md`, `test-plan-routes.md`). Capability `llm-journal` ADDED. The journal stores the labels of a call's output, `extracted` always (D53, D61): `begin` takes an optional `taint` (the output's labels; the journal computes none).
- Edited by name: `src/llm/index.ts` (created by U63; this unit adds its export lines), `src/api/index.ts`, `src/main.ts` (one call after `registerRunDecisionRoutes`), `docs/api/openapi.json` (regenerated), and seven frozen tests (Impact). No new API error code, Cedar action, dependency or module edge: `llm` already imports `tenancy` and `db`.

## Impact

- **Scaffold:** stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `JournalError` sets no `name`, `code` or `details`), and the type-only export lines of `src/api/index.ts`. Not scaffolded: migration `0660_llm_call.sql`; the export lines of `src/llm/index.ts` and the value export lines of `src/api/index.ts` (task 8.1); the call in `src/main.ts`; `docs/api/openapi.json`; the frozen-test edits (red steps).
- **Depends on:** `add-gateway-streaming` (U63a, in plan): `CallTag.callId` (its pattern, in `delivered-shapes.md`, fits this unit's ids); `add-llm-providers` (U63, in plan): it creates `src/llm/index.ts`, moves the two count literals this unit moves again, and edits the wiring files `src/api/index.ts` and `src/main.ts` this unit edits.
- **Frozen tests (file, test, lines in `design.md` § Frozen tests):** `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed`, `reset-recovery.test.ts::C-fe275e04`; `src/main.conventions.test.ts::C-d150bfa4` and `src/api/people-openapi.test.ts::C-fb2cd0d1`; `src/db/prepare.test.ts::C-58e0ebf0`; `src/main.runs.test.ts::C-6b84132d`.
- **Rulings:** E3 (journal in `llm`, plain lineage values), E7 (tokens and cost per call), E9 (the sentence above), D53 and D61 (the journal carries `extracted`), D7 and D8 (no API code, no action).
- Shapes of the merged units (U31, U32, U34 and the tenancy, API and run modules): `delivered-shapes.md` (declarations from the merged code, main@65a542e3).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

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

**Interfaces taken:** from the merged code (`delivered-shapes.md`): `withTenantTx`, `TenantPool`, `TenantContext`, `TenancyError`, `defineRoute`, `readPage`, `startAfter`, `paginate`, `deriveCursorKey`, `runResource`, `runRepository`, `isUtcTime`, `ensurePartitions`. From `add-gateway-streaming`: `CallTag` (its `callId` pattern, no import).

## Out of scope

Writing prompts, answers or payloads (the caller stores them and passes the sha256 strings); calling a provider; the alias price, profiles and pins (U67); the step columns that sum the journal (U68); reconciliation (`duplicate_of` is never written here) and retention; a web view of the calls.
