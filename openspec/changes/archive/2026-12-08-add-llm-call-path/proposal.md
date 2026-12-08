## Why

Every model call must be policy-checked as `invoke_llm`, recorded, and sent as the one brokered streaming request its permit allows. Provider rows exist (`add-llm-providers`) and the gateway can stream (`add-gateway-streaming`); nothing yet builds a request, reads a stream or asks the policy point. This unit adds that path for the Anthropic shape; other shapes (U64), the journal (U66) and the node port (U68p) follow.

Observable result: `callProvider` on a tenant that permitted `invoke_llm` returns the fake LLM's events through the fake egress (`hello world`, usage 11 and 2, model `claude-x`) with one decision row and the call id `run1:n1:1:1` in the upstream header; on a fresh tenant it throws `LLM_DENIED`, writes a deny row and sends nothing; a region rule sees the provider's registered region, not the caller's.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the provider port, the stream reader, the Anthropic adapter, the `invoke_llm` check and the one egress site of the LLM module. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `src/llm/{types,sse,anthropic,adapters,request,egress}.ts` and tests. Capabilities: `llm-providers` ADDED (eight requirements), `tool-invocation` MODIFIED (one requirement, whole: five egress paths), `policy-catalogue` MODIFIED (one requirement, whole: `LlmArgs` names `model_alias`).
- Edited by name: `src/pdp/contexts.ts` and `src/pdp/cedar-schema.ts` (`LlmArgs.model_alias?`), `src/llm/index.ts` (export lines), five frozen egress tests. No migration, route, OpenAPI change, API error code, Cedar action or fragment, dependency, module edge, web change or `docs/` edit. No Cedar text ships: the tests use tenant policies that name every context attribute in full. A denied call leaves its decision row only; the journal (U66) records permitted requests.

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch in the files their headers name (functions throw `Error("not implemented")`; `anthropicProvider` holds `kind` and throwing members). The stub of `src/llm/egress.ts` imports the gateway **by type only**: a value import would fail the four-path frozen tests at once. Not scaffolded: `LlmArgs.model_alias?` and the schema line (task 3.1); the five-path literals and the first value import of the gateway in `egress.ts` (`bodyDigest`, `GatewayError`), both in task 4.1; the export lines of `src/llm/index.ts` (task 5.1).
- **Depends on** (in plan): U63 `add-llm-providers` (`LlmError`, `LlmProviderKind`, `LlmProviderRecord`, the resolver member `resolveProvider`), U63a `add-gateway-streaming` (`Gateway.sendStream`, `GatewayStream`, `StreamLimits`, `CallTag.callId`), U69b `add-arg-precision` (computed policy-set literals), U62 `add-fake-llm-provider` (`startFakeLlm`, send rows only). Merged units are restated in `delivered-shapes.md`.
- **Frozen tests changed** (five, in task 4.1, edited in red; the first three gain `"src/llm/egress.ts"` after `"src/credentials/vault-call.ts"` in their literal): `test/arch/egress-sites.test.ts::C-76ead8ea the engine's egress sites are exactly the inventory`; `src/credentials/egress-site.test.ts::C-0c230dcb the credentials module is one inventoried egress site`; `src/runtimes/invoke/request.test.ts::C-2a04f1cb only request ts is an egress site of runtimes`; `src/tools/mcp/egress-site.test.ts::C-dbc74b9d discover ts is the one MCP egress site and the four path inventory is clean` and `src/tools/mcp/egress-site.test.ts::C-2a04f1cb the four path inventory keeps request ts the only runtimes site` (there `FOUR` becomes `FIVE = [...THREE, "src/llm/egress.ts", "src/tools/mcp/discover.ts"]`; task 4.1 has the rest). Held (run): `src/pdp/cedar-schema.test.ts` and `src/pdp/emit-audit-catalogue.test.ts` (neither pins `LlmArgs`), the five tests that pin a policy-set version (they pass with the reference of `add-arg-precision`). The ledger stays at 23 migration files and 61 OpenAPI paths.
- **Rulings:** S2 (default-deny `invoke_llm`), S4 (opaque call id), D8, D19, D20 (schema in the system text), D21 (no `model` in the context), D57 (the provider row's region).
- Shapes of the delivered names: `delivered-shapes.md` (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// src/llm/types.ts
export interface LlmMessage { role: "user" | "assistant"; content: string }
export interface LlmRequest { model: string; system: string; messages: readonly LlmMessage[]; maxTokens: number; temperature?: number; jsonSchema?: JsonSchema | null }   // no `tools` member: provider-side tools are off by construction
export interface BuiltRequest { method: "POST"; path: string; headers: Readonly<Record<string, string>>; body: Uint8Array }
export type LlmEvent =
  | { type: "snapshot"; model: string }
  | { type: "text"; delta: string }
  | { type: "usage"; inputTokens: number | null; outputTokens: number | null }   // cumulative as reported; the last non-null value of each field wins
  | { type: "stop"; reason: string }
  | { type: "error"; code: string; message: string };
export interface LlmResult { text: string; snapshotReported: string | null; usage: { inputTokens: number; outputTokens: number } | null; stopReason: string | null }
export interface LlmProvider { readonly kind: LlmProviderKind; build(req: LlmRequest): BuiltRequest; events(body: ReadableStream<Uint8Array>): AsyncIterable<LlmEvent> }
export async function collectEvents(events: AsyncIterable<LlmEvent>): Promise<LlmResult>;
// src/llm/sse.ts
export function parseSse(body: ReadableStream<Uint8Array>): AsyncIterable<{ event: string | null; data: string }>;
// src/llm/anthropic.ts
export const anthropicProvider: LlmProvider;
// src/llm/adapters.ts
export type AdapterTable = Readonly<Partial<Record<LlmProviderKind, LlmProvider>>>;
export function defaultAdapters(): AdapterTable;
// src/llm/request.ts
export function invokeLlmRequest(input: { ctx: TenantContext; principal: PrincipalEntity; flow: { id: string; ownerTeam: string }; nodeId: string; nodeKind: string; providerId: string; region: string; modelAlias: string; modelProfile: string | null; taint: readonly string[]; egress: Egress | null }): PolicyRequest;
// src/llm/egress.ts   <- the one file of src/llm/ that imports "../gateway/index.ts" by value
export interface LlmCallDeps { pool: TenantPool; policy: Pick<PolicyEngine, "check">; gateway: Gateway; adapters: AdapterTable; services: { resolveProvider(ctx: TenantContext, id: string): Promise<{ serviceId: string; origin: string } | null> }; providers: { get(ctx: TenantContext, id: string): Promise<LlmProviderRecord | null> }; clock: Clock }
export interface LlmCallInput { ctx: TenantContext; principal: PrincipalEntity; flow: { id: string; ownerTeam: string }; nodeId: string; nodeKind: string; providerId: string; modelAlias: string; modelProfile: string | null; taint: readonly string[]; runId: string; request: LlmRequest }   // no `region`: the provider row's is used
export interface PreparedCall { provider: LlmProviderRecord; built: BuiltRequest; bodyDigest: string; decisionId: string }   // bodyDigest: lowercase hex sha256 of built.body
export async function prepareCall(deps: LlmCallDeps, input: LlmCallInput): Promise<PreparedCall>;
export interface SendOptions { callId: string; attempt: number; limits?: Partial<StreamLimits>; signal?: AbortSignal }   // attempt is 1-based
export interface LlmCallOutcome { decisionId: string; status: number; events: AsyncIterable<LlmEvent>; cancel(): Promise<void> }
export async function sendCall(deps: LlmCallDeps, prepared: PreparedCall, send: SendOptions): Promise<LlmCallOutcome>;
export function callProvider(deps: LlmCallDeps, input: LlmCallInput, send: SendOptions): Promise<LlmCallOutcome>;   // prepareCall then sendCall
```

**Interfaces taken:** `LlmError`, `LlmProviderKind`, `LlmProviderRecord` (U63); `Gateway.sendStream`, `GatewayStream`, `StreamLimits`, `CallTag.callId` (U63a); `startFakeLlm`, `FakeLlm` (U62, tests); the merged names of `delivered-shapes.md`. U64 takes `LlmProvider`, `parseSse`, `collectEvents`, `AdapterTable`, `defaultAdapters`; U68p takes `prepareCall`, `sendCall`, `collectEvents`, `LlmCallDeps` and must call `sendCall` on the object `prepareCall` returned, not a copy.

## Out of scope

The OpenAI and Ollama adapters (U64); the journal and usage (U66); aliases, profiles and pins (U67); the node runtimes and port (U68, U68p); any `invoke_llm` permit; a new Cedar action; native structured output; a real provider, broker or vault (stack rows elsewhere).
