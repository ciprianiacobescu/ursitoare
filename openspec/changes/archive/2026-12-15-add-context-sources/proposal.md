## Why

M10 lets an LLM node read approved facts instead of text a flow author typed into its instructions. The first step is a store the platform controls: a tenant admin registers a named text (an AP limit), every change is a new immutable version with its digest, only the admin registers, and every member sees which sources exist. Phase 1 holds approved facts only: the registration is the approval, and "signed" is the stored digest plus the registrant, both audited.

Observable result: carol (`tenant_admin`) posts the fact `resource://policies/ap-limits` to `/api/v1/context-sources` and gets 201 with `currentVersion` 1, `tokens` 15 and a `digest`, and one `context.source_registered` event without the text; alice (`author`) and bob (`approver`) list it by name only and get 403 on its detail; a new text is version 2, a retirement version 3, and the uri stays reserved; a tenant policy can forbid one source for `approver`.

Batch `m10-assist` (U71, U71v, U71a, U72a, U72, U72b, U73a, U73s, U73 in plan order; closing unit `add-web-authoring-assist`, test `e2e/test_m10_assist.py`, acceptance profile `none`) delivers M10: an author describes a flow and the LLM author drafts it with a capped repair loop; approved-fact context reaches LLM nodes. This unit's part: the approved-fact store, its four paths, its permits and its audit trail. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack run of the journey, not by a gate. M10 delegate rulings: in the private run directory.

## What Changes

- New `src/registry/context-store.ts`, `src/registry/policy/context.cedar`, `src/api/context-source-routes.ts`, migration `0710_context_source.sql` and the test files of `tasks.md`. Capability `context-sources` ADDED (ten requirements). `api-conventions` MODIFIED: `Every error code is registered`, restated whole with one new scenario.
- Edited by name: `src/pdp/actions.ts`, `src/api/error-codes.ts` (one entry), the export lines of `src/pdp/index.ts`, `src/registry/index.ts` and `src/api/index.ts`, `src/main.ts` (one route), `docs/api/openapi.json` (regenerated) and six frozen tests. No Cedar action, dependency, module edge, web change or other `docs/` edit.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `CONTEXT_LIMITS` holds 500, 100 and 32768, frozen). Not scaffolded: the migration, `context.cedar`, the export lines, the `ERROR_CODES` entry, the `read_context` entry and `ContextsWithFields` member, the `src/main.ts` edit, the regenerated `docs/api/openapi.json` and the frozen-test edits (red steps).
- **Depends on:** merged and archived: U13 `add-api-pep`, U14 `add-api-conventions`, U26 `add-block-registry`, U11b `add-policy-catalogue`, `add-arg-precision` (`usesWholeArgs`), `add-llm-call-path` and `add-llm-base-path` (the last unit to move the migration and path counts); the last two give no name. `delivered-shapes.md` restates every name used, with file and line.
- **Frozen tests** (six; names in `design.md` § Frozen tests): three reset tests (29 migration files become 30, task 1.1), `error-codes.test.ts` (27 codes become 28, task 5.1), `main.conventions.test.ts` and `people-openapi.test.ts` (73 paths become 77, task 6.1).
- **The MODIFIED requirement** keeps its four scenarios (`The registry` keeps `C-96e47324`) and adds `C-d41222e5`.
- **Interfaces taken:** the names of `delivered-shapes.md`, all merged. Later units take: U71v `headsOfContextSources`; U71a the readers, `recordContextAssembly`, `estimateTokens`, `ContextActor`; U72b `listContextSources`; U73a the routes.

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/registry/context-store.ts
export type ContextSourceErrorCode = "CONTEXT_INVALID" | "CONTEXT_EXISTS" | "CONTEXT_NOT_FOUND" | "CONTEXT_RETIRED" | "CONTEXT_LIMIT" | "CONTEXT_UNCHANGED";
export class ContextSourceError extends Error { readonly code: ContextSourceErrorCode; readonly details: Readonly<Record<string, string | number>>; constructor(code: ContextSourceErrorCode, message: string, details?: Record<string, string | number>) }
export const CONTEXT_LIMITS: Readonly<{ maxSources: number; maxVersions: number; maxTextBytes: number }>;
export type ContextActor = { kind: "user" | "service" | "system"; id: string };
export interface ContextSourceView { id: string; uri: string; title: string; ownerTeam: string; dataClass: "public" | "private"; tier: "approved"; state: "active" | "retired"; currentVersion: number; createdBy: string; createdAt: string; updatedAt: string }
export interface ContextVersionView { version: number; digest: string; tokens: number; retired: boolean; createdBy: string; createdAt: string; text: string }
export interface ContextSourceDetail extends ContextSourceView { digest: string; tokens: number; versions: ContextVersionView[] }
export interface ContextHead { uri: string; dataClass: "public" | "private"; retired: boolean }
export interface ContextFact { sourceId: string; uri: string; version: number; text: string; digest: string; tokens: number; dataClass: "public" | "private"; retired: boolean; versionCreatedAt: string }
export interface ContextVersionFact { uri: string; version: number; text: string; digest: string; tokens: number }
export interface ContextAssemblyEntry { uri: string; version: number; digest: string; estimate: number; status: "included" | "absent" }
export function estimateTokens(text: string): number;
export function digestOfText(text: string): string;
export function registerContextSourceTx(tx: TenantTx, ctx: TenantContext, input: { uri: string; title: string; ownerTeam: string; dataClass?: "public" | "private"; text: string }, actor: ContextActor, opts?: { clock?: Clock; ids?: IdSource }): Promise<ContextSourceDetail>;
export function addContextVersionTx(tx: TenantTx, ctx: TenantContext, input: { sourceId: string; text: string }, actor: ContextActor, opts?: { clock?: Clock }): Promise<ContextSourceDetail>;
export function retireContextSourceTx(tx: TenantTx, ctx: TenantContext, input: { sourceId: string }, actor: ContextActor, opts?: { clock?: Clock }): Promise<{ detail: ContextSourceDetail; changed: boolean }>;
export function listContextSources(tx: TenantTx, ctx: TenantContext, page: { limit: number; after?: string | undefined }): Promise<ContextSourceView[]>;
export function getContextSource(tx: TenantTx, ctx: TenantContext, sourceId: string): Promise<ContextSourceDetail | null>;
export function headsOfContextSources(tx: TenantTx, ctx: TenantContext): Promise<ContextHead[]>;
export function readContextFacts(pool: TenantPool, ctx: TenantContext, uris: readonly string[]): Promise<Map<string, ContextFact>>;
export function readContextVersions(pool: TenantPool, ctx: TenantContext, refs: readonly { uri: string; version: number }[]): Promise<Map<string, ContextVersionFact>>;
export function recordContextAssembly(pool: TenantPool, ctx: TenantContext, input: { runId: string; nodeId: string; actor: ContextActor; entries: readonly ContextAssemblyEntry[] }): Promise<void>;
// src/pdp/contexts.ts
export interface ReadContextContext { source?: string; tier?: string; digest?: string }
// src/api/context-source-routes.ts
export interface ContextSourceApiDeps { pool: TenantPool | null; clock: Clock; ids: IdSource; engineKey: KeyMaterial | null }
export function registerContextSourceRoutes(server: FastifyInstance, deps: ContextSourceApiDeps): void;
```

## Out of scope

Validation of a flow's `context` entries (U71v); assembly and budgets (U71a); the admin page (U73a); unreviewed sources; a two-person rule for facts; metric, retrieval and memory sources; a shipped policy that forbids a source; a scope that narrows a read.
