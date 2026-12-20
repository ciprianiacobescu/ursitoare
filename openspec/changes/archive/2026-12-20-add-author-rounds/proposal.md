## Why

A person who cannot write flow YAML needs a draft to read, test and edit. The LLM author drafts one flow from a description, as that person, so it holds no right she lacks. A draft the validator or the policy lint rejects is repaired in client-driven rounds: one model call per HTTP request, at most five per author request. Every round saves its draft as a flow version and nothing is ever activated. This unit serves those rounds: two routes, the call through the LLM call path, the claim and replay of each round, the lint inputs and the wiring in `src/main.ts`, over the tables, store, prompt and pure functions of `add-llm-author` (U72).

Observable result: alice (`author`, team `finance`) posts `{ flowId: "ap-limit-check", description }` and gets 201, round 1 of 5: the fake model named `crm.lookup_account@1`, so the view holds one `L2_UNKNOWN_BLOCK` and one `LINT_NO_GRANT` at `/nodes/lookup/uses` and the draft is version 2, state `draft`; `POST /api/v1/author-requests/{id}/rounds` runs round 2 with those findings in the prompt, the reply is clean, version 3 is `validated` with `requested_by` alice and the request is `converged`; a sixth post is 422 `rounds_exhausted`; bob (`approver`) gets 403; `author_round` journals each call with usage and cost, and `llm_call` is untouched.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the author's routes, the model call, the repair loop and the wiring. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/api/author-routes.ts` (steps may sit in `author-round.ts` and `author-lint.ts`), `test/support/author/rig.ts` and the tests of `tasks.md`. Capabilities `authoring-llm` (eleven requirements) and `author-store` (one) ADDED; no other requirement is modified.
- Edited by name: the export line of `src/api/index.ts`, `src/main.ts`, `docs/api/openapi.json` (regenerated) and two frozen tests. No migration, Cedar action, API error code, module edge or web change.

## Impact

- **Scaffold:** signature stubs of the interfaces below are on the base branch in the files their headers name (`registerAuthorRoutes` and `startAuthorRig` throw `Error("not implemented")`). Not scaffolded: the export line of `src/api/index.ts`, the `src/main.ts` edit, `docs/api/openapi.json` and the frozen-test edits.
- **Depends on:** in plan: U72 `add-llm-author` (the names listed under Interfaces taken: the pure `assist` functions, the author store, `AUTHOR_MAX_ROUNDS` and `AUTHOR_LIMITS`, `AppConfig.author`), U72a `add-policy-lint` (`lintFlow`, `lintTargets`, `LintInput`, `LintFinding`), U71 `add-context-sources` (`listContextSources`, `ContextSourceView`), U71v `add-context-validation` (validator version 4; a catalogue that answers `contextSource`; `profileAwareCatalogue` composing both extensions). Order-only: U71a (change id add-context-assembly) for the shared `src/main.ts`. Merged and archived: M9's `add-llm-providers`, `add-llm-call-path`, `add-call-journal`, `add-model-profiles`, `add-model-grants`, `add-models-seed`, `add-profile-validation`, `add-llm-port`, `add-llm-decide`, `add-trifecta-gate`, `add-fake-llm-provider`, `add-fake-llm-stack` and `add-llm-base-path` (the end values of the counts), with the names of `delivered-shapes.md`; main's U25, U27, U49 and U49b.
- **Frozen tests** (two; `design.md` § Frozen tests): `src/main.conventions.test.ts::C-d150bfa4` and `src/api/people-openapi.test.ts::C-fb2cd0d1` (77 paths become 79).
- **Rulings:** M10 delegate rulings: in the private run directory. Shapes of the names above: `delivered-shapes.md`.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/api/author-routes.ts
export interface AuthorApiDeps { pool: TenantPool | null; clock: Clock; ids: IdSource; engineKey: KeyMaterial | null; policy: PolicyEngine | null; llm: LlmCallDeps | null; catalogueFor: (ctx: TenantContext) => Promise<Catalogue>; authorAlias: string }
export interface AuthorRoundView { requestId: string; flowId: string; round: number; maxRounds: number; state: AuthorState; endReason: AuthorEnd | null; outcome: AuthorOutcome; draft: { hash: string; number: number; state: string; created: boolean; requestedBy: string | null } | null; errors: AuthorFinding[]; warnings: AuthorFinding[]; lint: AuthorFinding[]; truncated: boolean; capabilities: AuthorCapabilities | null; model: { alias: string; snapshot: string } | null; usage: { inputTokens: number | null; outputTokens: number | null; costMicros: number | null; currency: string | null }; decisionId: string | null; errorCode: string | null }
export function registerAuthorRoutes(server: FastifyInstance, deps: AuthorApiDeps): void;
// test/support/author/rig.ts
export interface AuthorRig { db: TestDatabase; a: TenantContext; fake: FakeLlm; users: Readonly<Record<"alice" | "bob" | "carol" | "dave", string>>; post(who: string, url: string, body: unknown, headers?: Record<string, string>): Promise<{ status: number; headers: Record<string, string>; body: unknown }>; deploy(cedar?: string): Promise<void>; advance(ms: number): void; close(): Promise<void> }
export function startAuthorRig(opts?: { llm?: boolean; authorAlias?: string | null; blockCount?: number; blockProps?: number }): Promise<AuthorRig>;
```

**Interfaces taken:** the names of `delivered-shapes.md`: merged, or given by the M9 units, `add-context-sources` and the units above. From `add-llm-author`: `AuthorFinding`, `AuthorPromptInput`, `buildAuthorPrompt`, `extractDraft`, `feedbackLines`, `findingsOf`, `roundOutcome`, `requestStateAfter`, `AuthorCapabilities`, `capabilitiesOf`, `AuthorOutcome`, `AuthorState`, `AuthorEnd`, `AuthorStoreError`, `AuthorRoundRecord`, `AuthorRoundResult`, `createAuthorRequestTx`, `startRoundTx`, `closeStaleRoundTx`, `finishRoundTx`, `getAuthorRequest`, `getAuthorRound`, `AUTHOR_MAX_ROUNDS`, `AUTHOR_LIMITS`. From `add-policy-lint`: `lintFlow`, `lintTargets`, `LintInput`, `LintFinding`.

## Out of scope

A graded eval, a real model and the CI cassette run (U93, M14); the publish of a draft and the explicit self-review a version with a non-null `requested_by` needs even in `solo` (U77, M11); a service principal; a `GET` route for a request; unified cost views across `llm_call` and `author_round`; a per-user cap on open requests (hardening); the web page that posts the rounds (U73).
