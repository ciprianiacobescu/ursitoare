## Context

`prepareCall` and `sendCall` are two steps so a caller can work between decision and bytes: the node port (U68p) writes a journal row after the check and before the send; a denied call leaves none. The adapter owns the wire shape; `egress.ts` owns the check, decision row, permit and the one use of the gateway. The Anthropic body names no tool and `LlmRequest` has no `tools` member.

## Decisions

1. **One gateway importer.** Only `src/llm/egress.ts` imports `../gateway/index.ts` by value (`bodyDigest`, `GatewayError`); every other file of `src/llm/` takes gateway names by type, and none calls `fetch`. The stub imports types only, so task 4.1 lands the five-path literals and the first value import together (an inventoried file with no value import is a violation).
2. **`prepareCall` order** is the spec's. `region` is `provider.region` (D57: no input carries one). `stored` drops the permit and forces `deny` for a deny or a decision with `errors`, as the tool path does. `reasons` in `LLM_DENIED.details` is the ids joined with `,` (a detail value is a string; the row keeps the array).
3. **Failure vocabulary** (U63's thirteen codes; no new or API error code; ten are raised here). `LLM_UNAVAILABLE` carries `reason` from `prepareCall` and `stage` from `sendCall` (`token`, `header`, `send`, `permit`, `gateway`, `idle`, `budget`, `body`). No thrown cause is copied into a message or detail.
4. **Sealing.** The permit, adapter, resolved origin, a copy of `built`, the ids and the time sit in a module-private `WeakMap` keyed by the frozen `PreparedCall`. `sendCall` marks the call sent on entry, so a refused or failed send cannot repeat on the same object; the caller prepares again (a new decision row).
5. **Freshness.** The 60,000 ms bound is the permit's ttl and the injected `clock`'s one use.
6. **`sendCall`** passes `options` to `sendStream` with `signal` and `limits` only when given. The gateway validates the tag (`callId` pattern, `attempt` from 1, run and node ids); `GATEWAY_INVALID` becomes `LLM_REQUEST_INVALID` with its reason (`tag` for a bad tag). A status 200 to 299 answers the outcome; any other (a 3xx is not followed) cancels the unread body and throws. The call header carries the opaque call id, no personal data.
7. **`events`.** A generator over `adapter.events(stream.body)`: an `LlmError` passes through, `GATEWAY_RESPONSE_TOO_LARGE` becomes `LLM_STREAM_INVALID` `too_large`, any other error `LLM_UNAVAILABLE` with the gateway's `stage` or `body`. Its `finally` cancels the stream.
8. **Adapter.** Anthropic `POST /v1/messages`, `anthropic-version: 2023-06-01`; a schema goes in the system text (D20); `build` validates its input so no bad value reaches the digest; the proxy injects the credential; events map by the JSON `type`.
9. **`parseSse`** counts each line plus one terminator and a partly received line, so an endless line fails at the same bound; it decodes UTF-8 across chunks, holds a trailing CR until the next chunk and cancels its source in `finally`.
10. **PEP context.** The resource is the node's `Block` with user, flow and team entities (four of the 24 allowed). `args` has `model_alias` always and `model_profile` only when set; no `model` member (D21). `LlmArgs.model_alias?` and the schema line are the only `pdp` edits; a policy reads an optional attribute behind `has`.
11. **Cedar text.** None ships. The rows' tenant policies name each attribute in full, with no backslash and no bare `context` (row M3 checks every text), so U69b's whole-argument rule keeps narrowing on; the five texts of both plans answer `false` from the reference `usesWholeArgs` of `add-arg-precision`.

## Interfaces

Given, equal to `proposal.md` (its Scaffold bullet lists what is not scaffolded). Taken: the names of `delivered-shapes.md` and `proposal.md` § Interfaces taken (`LlmError` in `src/llm/errors.ts`; `LlmProviderKind`, `LlmProviderRecord` in `src/llm/providers.ts`; `src/gateway/types.ts`).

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

## Frozen tests

Changed in red (task 4.1; details in `proposal.md` § Impact): `test/arch/egress-sites.test.ts::C-76ead8ea`, `src/credentials/egress-site.test.ts::C-0c230dcb`, `src/runtimes/invoke/request.test.ts::C-2a04f1cb`, `src/tools/mcp/egress-site.test.ts::C-dbc74b9d` and `::C-2a04f1cb`. Running the whole Node suite in a scratch copy with the schema line and a value-importing `egress.ts`, exactly these five fail. The five tests that pin a policy-set version (`src/grants/policy-runtime.test.ts` `C-19bf37d2`, `C-c43f4f58`; `policy-deploy.test.ts` `C-69aa2085`, `C-29fb3606`; `policy-deploy-stays.test.ts` `C-606aa711`) fail until `add-arg-precision` lands and pass with its reference code laid over the copy. The rest fails only for what the copy lacks (`web/`, `e2e/`, git) and two timing flakes that pass alone.

## Failure cases and security

Each failure is a row of `test-plan-call.md` (P2 to P18, S2 to S7, F1 to F9). Every provider call takes the brokered path, bounded by the engine's idle, total and byte limits; the request equals the permit because the digest is computed once, over the bytes sent; no credential, prompt text or provider body reaches a message, detail or record.

## UNVERIFIED

Source-read, never run against a provider or the real stack: the Anthropic request and stream shapes and the `anthropic-version` value (the documentation of 2026-12-01 lists `2023-06-01`, which this body targets, and a later version whose request drops `temperature`; moving to it is a later change); the real broker, vault and proxy injecting the credential and passing chunks as they arrive (the fake egress shows both; the stack legs of `add-exit11-ladder` and `add-llm-openai-ollama` prove it; no row here is STACK-ONLY).

## Verification

Run 2026-12-01 on Node 24.22.2 in a scratch copy of main@65a542e3 with the reference code of `add-gateway-streaming`, `add-fake-llm-provider` and `add-arg-precision` and the stubs of `add-llm-providers` laid over it and a scratch implementation of this design (not delivered): every row of both plans as a test, digests recomputed with `node:crypto` (`RQ_A` with `,"temperature":0` equals the fake LLM's own digest), policy rows through `createPolicyEngine`, `tsc` clean for `src/llm`, arch checks clean. Scenario ids follow the criterion formula, which reproduces the restated scenarios' ids.
