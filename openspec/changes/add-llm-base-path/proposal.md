## Why

Many providers serve under a path: OpenRouter, Groq, Fireworks, Azure, OpenCode Zen. A provider row holds a path-free origin, so the product cannot reach them, and the delegate's free real-provider leg is impossible. This unit gives a provider an optional base path that every call puts in front of the adapter's own path, and it takes the provider's region change out of U67b (D78) because both are settings of the provider row.

Observable result: carol (`tenant_admin`) posts `{ id: "or", kind: "openai_chat", origin: "https://openrouter.ai", region: "us", basePath: "/api" }` to `/api/v1/llm-providers` and gets 201 with `basePath` `/api` in the view; a call of that provider is checked, permitted and sent as `/api/v1/chat/completions` (the base path in front of the adapter's `/v1/chat/completions`); `/a/../b` is refused with 400 `body/basePath`; `PUT /api/v1/llm-providers/fake_llm/region` `{ region: "us" }` answers `eu` to `us` with the flows it affects, flagged `widens_residency`, and the next run pins `us`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: a provider's base path (column, store, routes, call path, fake LLM) and its region change (store and route). After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/provider-region.ts`, `src/api/provider-region-route.ts`, migration `0645_llm_provider_settings.sql` and tests. Capabilities: `llm-providers` ADDED (five requirements), `llm-provider-region` ADDED (new, three requirements), `llm-openai-ollama` ADDED (one requirement: the real-provider leg's `basePath`). No requirement of another capability is restated.
- Edited by name: `src/llm/providers.ts` (the rule, the record, the input, the store), `src/llm/egress.ts` (`prepareCall`), `src/api/llm-provider-routes.ts` (body and view schemas), `test/support/fake-llm/index.ts` and `server.ts` (the `basePath` option), `test/support/stack/real-provider.ts` (the leg's `basePath`), `src/llm/index.ts` and `src/api/index.ts` (export lines), `src/main.ts` (one call), `docs/api/openapi.json` (regenerated), and seven frozen tests. No new API error code, Cedar action, Cedar text, dependency or module edge.

## Impact

- **Scaffold:** signature stubs for the three names below are on the base branch in the files their headers name (functions throw `Error("not implemented")`, `BASE_PATH_MAX` holds 128). Not scaffolded: the migration; the members `basePath?: string` of `LlmProviderRecord` and `LlmProviderInput` (`src/llm/providers.ts`) and of `FakeLlmOptions` (`test/support/fake-llm/index.ts`, with its `server.ts` step, edited in the red step of task 4) and of `LegConfig` (`test/support/stack/real-provider.ts`, red step of task 2); the `basePath` schema member of `registerLlmProviderRoutes` and the composition in `prepareCall`; the export lines of `src/llm/index.ts` (`BASE_PATH_MAX`, `isValidBasePath`, `changeProviderRegionTx`) and `src/api/index.ts` (`registerProviderRegionRoute`); the call in `src/main.ts`; `docs/api/openapi.json`.
- **Depends on:** U63 `add-llm-providers`, U63c `add-llm-call-path`, U64 `add-llm-openai-ollama` (the adapters' fixed paths), U62 `add-fake-llm-provider`, U67 `add-model-profiles` (`resolveProfile`, read by a row), U67b `add-profile-editing` and U67f `add-profile-routes` (the region text takes `usedBy`, `lockMovesTx`, `EditingApiDeps` and `AUDITED_FLOWS_MAX`), U68 `add-llm-node-runtimes` (no name, only the order of the frozen migration literal: its `0680` comes first, so this unit moves 28 to 29). U62, U67, U67b, U67f and U68 are added to D73's three (U63, U63c, U64).
- **Changed (frozen; files, tests and lines in `design.md` § Frozen tests):** `src/llm/provider-schema.db.test.ts::C-297bfcb9` and `src/main.llm-providers.test.ts::C-558d642d` (both of U63: the eleventh column, the eleventh view property); `test/support/stack/reset-template.test.ts::C-654b40e1`, `reset-main.test.ts::C-a4af60ed` and `reset-recovery.test.ts::C-fe275e04` (28 migration files become 29, five lines); `src/main.conventions.test.ts::C-d150bfa4` and `src/api/people-openapi.test.ts::C-fb2cd0d1` (72 paths become 73). Ledger: this unit adds one migration and one path.
- **Rulings:** D57 and D62 (region is the provider's, audited, immediate), D73, D78 (the region route moved here), D86 (`basePath` absent when null; `.` and `..` refused; the composition and its re-validation).
- Shapes of the delivered names: `delivered-shapes.md` in this folder (merged code at main@96332d54, with file and line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/llm/providers.ts
export const BASE_PATH_MAX: number;   // 128
export function isValidBasePath(value: unknown): value is string;
// src/llm/provider-region.ts
export function changeProviderRegionTx(tx: TenantTx, ctx: TenantContext, providerId: string, region: string, actor: AuditEventInput["actor"], deps: { clock: Clock; affected: readonly { flowId: string; flags: readonly string[]; diffHash: string }[] }): Promise<{ from: string; to: string } | null>;
// src/api/provider-region-route.ts
export function registerProviderRegionRoute(server: FastifyInstance, deps: EditingApiDeps): void;
```

**Interfaces taken:** From `add-llm-providers`: `LlmError`, `LlmProviderRecord`, `LlmProviderInput`, `registerLlmProvider`, `listLlmProviders`, `getLlmProvider`, `registerLlmProviderRoutes`. From `add-llm-call-path`: `prepareCall`, `callProvider`, `collectEvents`, `anthropicProvider`, `defaultAdapters`, `LlmCallDeps`, `BuiltRequest`. From `add-llm-openai-ollama`: `LegConfig`, `legProblems`, `realProviderMain`. From `add-fake-llm-provider`: `startFakeLlm`, `FakeLlmOptions`, `FakeLlmCall`. From `add-profile-editing`: `usedBy`, `lockMovesTx`, `EditingApiDeps`, `DiffDeps`, `createConfirmationReader`, `registerModelRoutes`, `seedEditingWorld`, `editingCatalogue`. From `add-model-profiles`: `resolveProfile`. From `add-profile-routes`: `AUDITED_FLOWS_MAX`.

## Out of scope

Changing a provider's base path (it needs a new provider), disabling or deleting a provider, a provider's origin change; the OpenAI and Ollama adapters and their paths (U64, unchanged); the Models and Providers pages (U70, U70d); a real provider call, vault or proxy (the fake egress stands in); any Cedar text.
