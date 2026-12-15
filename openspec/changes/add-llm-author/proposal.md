## Why

The LLM author drafts one flow from a description, as the person who asks, in client-driven rounds that `add-author-rounds` (U72b) serves over HTTP. Those rounds need a place to live and the functions that shape them: two tenant-scoped tables and their store, the prompt, the extraction of a draft from a reply, the finding and outcome rules, the capability report, the Cedar permit for `author_flow` and the one configuration value, the alias of the author's model. This unit delivers them with no route and no model call; U72b wires them.

Observable result: the store creates request `author_00000000-0000-7000-8000-000000000000` with round 1 `running`, `finishRoundTx` ends it `converged` with end reason `clean` and appends `author.request_created` and `author.round_completed`; a sixth round is refused `AUTHOR_EXHAUSTED`; `buildAuthorPrompt` over the fixture of the test plan returns the golden text; `extractDraft` of a reply with two fences returns the first body; `URSITOARE_AUTHOR_MODEL_ALIAS=haiku-fast` gives `config.author` `{ modelAlias: "haiku-fast" }`; the engine allows `author_flow` to alice (`author`) with reason `assist-author-flow-author` and denies bob (`approver`).

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the author's tables, store, permit, prompt, draft and capability functions and configuration; the routes, the model call and the repair loop are U72b `add-author-rounds`. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/assist/{constants,guide,prompt,draft,capabilities}.ts`, `src/assist/policy/author.cedar`, `src/registry/author-store.ts`, `src/config/author.ts`, migration `0720_llm_author.sql` and the tests of `tasks.md`. Capabilities `authoring-llm` (five requirements) and `author-store` (three) ADDED; no other requirement is modified.
- Edited by name: the export lines of `src/assist/index.ts`, `src/registry/index.ts` and `src/config/index.ts`, `src/config/config.ts`, `docs/operations.md` (one sentence) and three frozen tests. No route, Cedar action, API error code, module edge or web change.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `AUTHOR_MAX_ROUNDS` holds 5, `AUTHOR_LIMITS` `{ 8000, 200, 50, 200, 8192, 120000, 180000 }` in member order, `AUTHOR_PREAMBLE` `You draft one Ursitoare flow as YAML for the person who asked.`, `AUTHOR_GUIDE` `""`). Not scaffolded: migration `0720`, `author.cedar`, the export lines, `AppConfig.author?`, the `docs/operations.md` sentence and the frozen-test edits.
- **Depends on:** in plan: U71 `add-context-sources` (its migration `0710` moves the migration count from M9's end value, 29, to 30, the count this change's reset tests start from), U71v `add-context-validation` (order only: it edits `docs/authoring/format.md`, which `AUTHOR_GUIDE` copies, and `src/registry/index.ts`), U72a `add-policy-lint` (`LintFinding`; this change adds export lines to its `src/assist/index.ts`). Merged and archived: M9's units (this change takes no M9 name; `request_digest` is the call's body digest, lowercase hex sha256, filled by `add-author-rounds`); main's U25, U27, U49 and U49b, with the names of `delivered-shapes.md`.
- **Frozen tests** (three; `design.md` § Frozen tests): the three reset tests (30 migration files become 31).
- **Taken by `add-author-rounds`:** every name of the block below, from this change's files (U72b depends on this change).
- **Rulings:** M10 delegate rulings: in the private run directory. Shapes of the names above: `delivered-shapes.md`.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/assist/constants.ts
export const AUTHOR_MAX_ROUNDS: number;
export const AUTHOR_LIMITS: Readonly<{ maxDescriptionChars: number; maxBlocks: number; maxFeedback: number; maxFindings: number; maxOutputTokens: number; maxSystemChars: number; leaseMs: number }>;
export const AUTHOR_PREAMBLE: string; // "You draft one Ursitoare flow as YAML for the person who asked."
// src/assist/guide.ts
export const AUTHOR_GUIDE: string;
// src/assist/prompt.ts
export interface AuthorFinding { layer: "L1" | "L2" | "L3" | "H" | "LINT"; code: string; node: string | null; path: string; message: string }
export interface AuthorPromptInput { flowId: string; description: string; blocks: readonly { ref: string; effect: string; description?: string; input: unknown; output: unknown }[]; totalBlocks: number; roles: readonly string[]; profiles: readonly string[]; contextSources: readonly { uri: string; title: string }[]; base: string | null; previous: { reply: string; findings: readonly AuthorFinding[] } | null }
export function buildAuthorPrompt(input: AuthorPromptInput): { system: string; messages: { role: "user" | "assistant"; content: string }[] };
// src/assist/draft.ts
export function extractDraft(reply: string): string | null;
export function feedbackLines(findings: readonly AuthorFinding[]): string[];
export function findingsOf(errors: readonly Issue[], lint: readonly LintFinding[]): AuthorFinding[];
export function roundOutcome(r: { errors: number; lint: number }): "clean" | "errors";
export function requestStateAfter(round: { roundNo: number; outcome: AuthorOutcome }): { state: AuthorState; endReason: AuthorEnd | null };
// src/assist/capabilities.ts
export interface AuthorCapabilities { reads_untrusted: boolean; reads_private: boolean; has_send_or_pay: boolean; evidence: { reads_untrusted: CapabilitySite[]; reads_private: CapabilitySite[]; has_send_or_pay: CapabilitySite[] } }
export function capabilitiesOf(flow: Flow, catalogue: Catalogue): AuthorCapabilities;
// src/registry/author-store.ts
export type AuthorStoreErrorCode = "AUTHOR_NOT_FOUND" | "AUTHOR_ENDED" | "AUTHOR_EXHAUSTED" | "AUTHOR_RUNNING" | "AUTHOR_NOT_RUNNING" | "AUTHOR_INVALID";
export class AuthorStoreError extends Error { readonly code: AuthorStoreErrorCode; readonly details: Readonly<Record<string, string | number>>; constructor(code: AuthorStoreErrorCode, message: string, details?: Record<string, string | number>) }
export type AuthorOutcome = "clean" | "errors" | "denied" | "provider_error" | "abandoned";
export type AuthorState = "open" | "converged" | "exhausted" | "ended";
export type AuthorEnd = "clean" | "cap" | "denied" | "provider_error";
export interface AuthorRequestRecord { requestId: string; flowId: string; requestedBy: string; actorChain: readonly [string, "llm-author"]; description: string; modelAlias: string; baseHash: string | null; state: AuthorState; endReason: AuthorEnd | null; roundCount: number; createdAt: string; updatedAt: string }
export interface AuthorRoundRecord { requestId: string; roundNo: number; state: "running" | "done"; outcome: AuthorOutcome | null; versionHash: string | null; providerId: string | null; modelAlias: string; snapshotResolved: string | null; callId: string | null; requestDigest: string | null; inputTokens: number | null; outputTokens: number | null; costMicros: number | null; currency: string | null; decisionId: string | null; errorCode: string | null; findings: JsonValue | null; startedAt: string; endedAt: string | null }
export type AuthorRoundResult = { requestId: string; roundNo: number; outcome: Exclude<AuthorOutcome, "abandoned">; findings: JsonValue } & Pick<AuthorRoundRecord, "providerId" | "snapshotResolved" | "callId" | "requestDigest" | "inputTokens" | "outputTokens" | "costMicros" | "currency" | "decisionId" | "errorCode">;
export function createAuthorRequestTx(tx: TenantTx, ctx: TenantContext, input: { requestId: string; flowId: string; requestedBy: string; description: string; modelAlias: string; baseHash: string | null }, deps: { clock: Clock }): Promise<AuthorRoundRecord>;
export function startRoundTx(tx: TenantTx, ctx: TenantContext, input: { requestId: string; requestedBy: string }, deps: { clock: Clock; leaseMs: number }): Promise<AuthorRoundRecord>;
export function closeStaleRoundTx(tx: TenantTx, ctx: TenantContext, input: { requestId: string; roundNo: number }, deps: { clock: Clock; leaseMs: number }): Promise<AuthorRoundRecord>;
export function finishRoundTx(tx: TenantTx, ctx: TenantContext, input: AuthorRoundResult, actor: { kind: "user"; id: string }, deps: { clock: Clock }, save: ((tx: TenantTx) => Promise<string | null>) | null): Promise<{ request: AuthorRequestRecord; round: AuthorRoundRecord }>;
export function getAuthorRequest(tx: TenantTx, ctx: TenantContext, requestId: string): Promise<AuthorRequestRecord | null>;
export function getAuthorRound(tx: TenantTx, ctx: TenantContext, requestId: string, roundNo: number): Promise<AuthorRoundRecord | null>;
// src/config/author.ts
export function loadAuthorConfig(env: Env): { modelAlias: string } | undefined;
```

**Interfaces taken:** the names of `delivered-shapes.md`, merged. From `add-policy-lint`: `LintFinding`.

## Out of scope

The two routes, the round loop, the model call, the lint inputs, the `src/main.ts` edit and the OpenAPI document (U72b `add-author-rounds`); a graded eval, a real model and the CI cassette run (U93, M14); the publish of a draft and the explicit self-review a version with a non-null `requested_by` needs even in `solo` (U77, M11); a service principal; a per-user cap on open requests (hardening).
