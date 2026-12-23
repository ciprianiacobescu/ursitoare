# Delivered shapes taken by add-web-authoring-assist

Merged web and test code at main@40e07ddf (`file:line`, paths under `web/src/` unless `e2e/`, `test/`, `src/`), the members `add-editor-panel-seam` adds, then the shapes of in-plan folders and of M9 with their `main:` tags.

```ts
// flows/editor-panels.ts:8-27 (with the members add-editor-panel-seam added, merged as c0c090c8)
export interface EditorPanelContext { flowId: string; text: string; version: VersionRow | null; canonical: unknown; result: ValidationView | null; setText?(text: string, saved?: SavedVersion): void; dirty?: boolean; refreshVersions?(): void }
export interface EditorPanel { id: string; title: string; render: (context: EditorPanelContext) => ReactNode; placement?: "side" | "below"; capability?: string }
export function registerEditorPanel(panel: EditorPanel): void
// the saved version the panel hands to setText; a VersionDetailRow is assignable to it
export type SavedVersion = Omit<VersionDetailRow, "text">
// flows/versions.ts:18, :31, :175 (VersionRow holds number, hash, state, requestedBy, validatedAt, validationOk and more)
export interface VersionDetailRow extends VersionRow { text: string; canonical: unknown; result: ValidationView | null }
export function loadVersion(client: Api<"get">, flowId: string, hash: string, signal?: AbortSignal): Promise<VersionDetailRow>   // GET /flows/<id>/versions/<hash>
// admin/shared.ts:13; api/client.ts:156
export type Api<K extends keyof ApiClient> = Pick<ApiClient, K>   // post<T>(path, body?, { headers? }); a network failure is ApiRequestError(0, "NETWORK_ERROR", ...)
// api/client.ts:13; the base url "/api/v1" (:90) goes before every path
export class ApiRequestError extends Error { readonly status: number; readonly code: string; readonly details: unknown; readonly requestId: string | null; constructor(status: number, code: string, message: string, opts?: { details?: unknown; requestId?: string | null; cause?: unknown }) }
// kit/messages.ts:4, :34
export const FALLBACK_MESSAGE = "Something went wrong. Try again, and tell an administrator if it keeps happening."
export function messageFor(code: string): string
```

- `web/src/tools/policies.ts:65`: the pending-count text is `1 grant change is not deployed.` for one and `<n> grant changes are not deployed.` otherwise. `web/src/features/75-flow-graph.tsx:7-12`: a panel registration above the `feature` marker (`flows/pages.ts:63`). `src/api/dry-run-routes.ts:152`: a dry run has `mode: "stub"`. `test/support/e2e-stack/stack.ts:258-270`: part env merges into `loadConfig(env)`. `deploy/compose.yaml:16-33`: `ursitoare.environment` is a map.
- `e2e/conftest.py`: `fresh_state`, `users`, `login`, `assert_accessible`, `watch_csp`, `assert_layout(page, max_banner_px=72)`. `e2e/test_m6_grants.py`: `_dry_run` (region "Dry run", textboxes "Input (JSON)" and "Fakes (JSON)", button "Start dry run", link `Open run <id>`) and the region "Output".

In plan (the folders; no source tag):

- `add-author-rounds`: `POST /api/v1/author-requests` (body `{ flowId, description }`) and `POST /api/v1/author-requests/{id}/rounds` (body `{}`), both with `Idempotency-Key`, 201 with an `AuthorRoundView` (the members of `AuthorRoundRow`; no draft text, the web reads the saved version by hash); refusals are 422 `OPERATION_REFUSED` with a `details.reason` (the six of rows E1 to E8), 403, 404, 400, 409 `IDEMPOTENCY_IN_PROGRESS`, 422 `IDEMPOTENCY_KEY_REUSED` and 503. A flow with no version gets version 1 from its first draft.
- `add-llm-author`: `AUTHOR_PREAMBLE: string` is `You draft one Ursitoare flow as YAML for the person who asked.` (`src/assist/constants.ts:23`) and starts every author `system` text; user messages are `<request>`, the description and `</request>`, then from round 2 the findings, one JSON object per line; `loadAuthorConfig(env: Env): { modelAlias: string } | undefined` (`src/config/author.ts:6`) reads `URSITOARE_AUTHOR_MODEL_ALIAS`, `undefined` when it is unset or empty; `/me` lists `author_flow` for alice, not for bob.
- `add-web-context-sources`: the page "Context sources" (Admin group): form "Register a source" (fields "Source URI", "Title", "Owner team", "Data class", "Text"; button "Register source"; status `Source registered. Open it to see its versions.`), table "Source list", `region("Source <uri>")` with the fact `Tokens`. `add-context-assembly`: a fact renders as `[resource://policies/ap-limits@1]`, a line break and its text.

M9 shapes (declarations as merged; each `main:` tag gives the merged `path:line`):

```ts
export interface FakeLlmRule { id: string; when: { shape?: LlmShape; model?: string; systemIncludes?: string; userIncludes?: string; schemaHasKey?: string }; reply: FakeLlmReply | readonly FakeLlmReply[]; times?: number } <!-- main: test/support/fake-llm/index.ts:32 -->
export interface FakeLlmReply { text?: string; json?: unknown; usage?: { input: number; output: number }; model?: string; stop?: string; status?: number; headerDelayMs?: number; cadenceMs?: number; chunks?: number; dropAfterEvents?: number } <!-- main: test/support/fake-llm/index.ts:19 -->
export function startFakeLlm(opts?: FakeLlmOptions): Promise<FakeLlm>;   // FakeLlmOptions { rules?: readonly FakeLlmRule[]; fallback?: FakeLlmReply | null; strict?: boolean; cassette?: Cassette; cassetteOnly?: boolean; basePath?: string }; FakeLlm { readonly origin: string; calls(filter?: { shape?: LlmShape; callHeader?: string }): FakeLlmCall[]; addRule(rule: FakeLlmRule): void; setDefaults(d: { headerDelayMs?: number; cadenceMs?: number }): void; reset(): void; close(): Promise<void> } <!-- main: test/support/fake-llm/index.ts:93 -->
export const STACK_LLM_RULES: readonly FakeLlmRule[];   // the four invoice ids, decide-default, then extract-inv-1005: six ids <!-- main: test/support/fake-llm/stack-rules.ts:17 -->
export const STACK_LLM_FALLBACK: FakeLlmReply;   // { text: "fake reply from the stack", chunks: 6, cadenceMs: 250 } <!-- main: test/support/fake-llm/stack-rules.ts:30 -->
export function pythonStringConstant(source: string, name: string): string | null;   // the text between the opening three quotes of the one line `<name> = """` and the next three quotes <!-- main: test/support/m9-journey-text.ts:1 -->
// e2e/test_m9_llm.py: ensure_models(page: Page, e2e_profile: str, key: str) -> None asserts the seeded provider fake_llm, alias haiku-fast, key and alias grant on the fake profile, and creates them through the pages on the stack profile <!-- main: e2e/test_m9_llm.py:132 --> <!-- main: e2e/test_m9_llm.py:132 -->
// part 66-models seeds provider fake_llm, alias haiku-fast, profiles default, fast, careful and an alias grant for role author, pending until Policies deploys it <!-- main: test/support/e2e-stack/models-part.ts:193 -->
// llmFor = async (mode, run) => (mode === "mock" ? mock(mode, run) : port), set only inside `if (config.egress !== undefined && runtime !== null)` (src/main.ts:460): live and stub reach the real port <!-- main: src/main.ts:492 -->
// rule extract-inv-1005 is appended after decide-default; the first matching rule wins <!-- main: test/support/fake-llm/stack-rules.ts:22 -->
```
