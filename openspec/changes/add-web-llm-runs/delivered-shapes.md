# Delivered shapes (merged code, main@65a542e3, checked line by line)

```ts
// web/src/runs/step-renderers.ts:3-7
export interface StepRenderer { kind: string; label(step: StepView): string; details(step: StepView): readonly { term: string; value: string }[] }
// :9-17
export class StepRendererError extends Error { readonly code: "STEP_RENDERER_INVALID" | "STEP_RENDERER_DUPLICATE"; constructor(code: StepRendererError["code"], message: string) }
// :57, :75, :79
export function registerStepRenderer(renderer: StepRenderer): void
export function stepRendererFor(kind: string): StepRenderer
export const stepRenderers: { list(): readonly StepRenderer[] }
// :25 BUILT_INS is a const of four renderers (block, switch, wait, end); :21 withOutcome(step) is `kind` or `kind: outcome`; the registry is a Map seeded from BUILT_INS (:55)
// web/src/runs/timeline.ts:5, :53
export interface DetailRow { term: string; value: string; href: string | null }
export function stepDetailRows(step: StepView, runState: RunState): DetailRow[]
// base rows: Node, Kind, State, Outcome, Started, Ended (:54-59), then the renderer's rows, then Taint when the renderer gave none (:66-69), Error, Decision
// web/src/runs/timeline.ts:40
export function timelineItems(steps: readonly StepView[], runState: RunState): { seq: number; nodeId: string; text: string }[]
// web/src/runs/types.ts (StepView)
export interface StepView { seq: number; nodeId: string; kind: string; effectSeq: number; attempt: number; state: StepState; outcome: string | null; error: RunError | null; inputRef: string | null; outputRef: string | null; idemKey: string | null; policyDecisionId: string | null; taint: string[]; startedAt: string; endedAt: string | null; hooks?: StepHooksView | null }
// web/src/runs/decisions.ts:7, :22, :89, :137, :183, :207
export interface DecisionViewWeb { decisionId: string; nodeId: string | null; resource: string; decision: "allow" | "deny"; reasons: string[]; permit: { method: string; host: string; path: string; serviceId: string; ttlSeconds: number } | null }
export function parseDecisions(raw: unknown): DecisionViewWeb[] | null
export function decisionRows(run: RunView, steps: readonly StepView[], decisions: readonly DecisionViewWeb[]): DecisionRowView[]
export async function loadDecisions(client: Pick<ApiClient, "get">, runId: string, signal?: AbortSignal): Promise<{ decisions: DecisionViewWeb[]; truncated: boolean }>
// web/src/runs/code-renderer.ts:9, :18
export const CODE_STEP_RENDERER: StepRenderer
export function registerCodeRenderer(): void
// web/src/admin/shared.ts:13
export type Api<K extends keyof ApiClient> = Pick<ApiClient, K>
// web/src/api/client.ts:45
//   get<T>(path: string, opts?: Omit<RequestOptions, "body">): Promise<T>
// web/src/kit/data/page-fetcher.ts:9
export function parseCursorPage(body: unknown): CursorPage<unknown> | null   // used at decisions.ts:224
// web/src/ui/badge.tsx:14
export function Badge(props: { tone: Tone; children: ReactNode; className?: string }): ReactNode
// web/src/ui/tones.ts:1
export type Tone = "neutral" | "info" | "success" | "warning" | "danger"
```

The decisions row texts (`decisionRows`, `decisions.ts:137-171`): `label · decision[ · stubbed][ · permit]`; details `Decision id`, `Resource`, `Reasons` (joined by `, `; `none` for an allow with no reason, `No grant or policy allows this call.` for a deny), then `Service` and `Token lifetime` for a permit.

`e2e/conftest.py`: `login(page, user: dict, path: str = "/sign-in")` (`:169`), `assert_accessible(page)` (`:204`), `watch_csp(page) -> list[str]` (`:235`), `assert_layout(page, max_banner_px: int = 72)` (`:248`); fixtures `base_url`, `e2e_profile`, `fresh_state`, `users`.
