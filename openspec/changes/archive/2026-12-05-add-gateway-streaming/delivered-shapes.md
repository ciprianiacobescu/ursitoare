# Delivered shapes taken by add-gateway-streaming

Declarations from the merged code, main@65a542e3, checked line by line (`file:line`; `…` elides unused members). Every name is merged code (U46 `add-gateway-client`, with the test support of U06 and U45 it uses); nothing comes from an unmerged folder. "edited" marks what this unit changes.

```ts
// src/gateway (merged: add-gateway-client)
types.ts:7-12     interface CallTag { tenantId: string; runId: string; nodeId: string; attempt: number }   // edited: gains `callId?: string`
types.ts:14-20    interface OutboundRequest { method: string; origin: string; path: string; headers: Readonly<Record<string, string>>; body: Uint8Array | null }
types.ts:22-25    interface BrokerToken { readonly serviceId: string; readonly expiresAt: number }
types.ts:27-31    interface GatewayResponse { status: number; headers: Readonly<Record<string, string>>; body: Uint8Array }
types.ts:33-40    type GatewayErrorCode = "GATEWAY_PERMIT_FOREIGN" | "GATEWAY_PERMIT_MISMATCH" | "GATEWAY_TOKEN_REFUSED" | "GATEWAY_UNAVAILABLE" | "GATEWAY_RESPONSE_TOO_LARGE" | "GATEWAY_INSECURE_BROKER" | "GATEWAY_INVALID"
types.ts:42-52    class GatewayError extends Error { readonly code: GatewayErrorCode; readonly details: Readonly<Record<string, string>>; constructor(code: GatewayErrorCode, message: string, details: Record<string, string> = {}) }
types.ts:54-62    interface Gateway { requestToken(permit: Permit, tag: CallTag): Promise<BrokerToken>; send(permit: Permit, request: OutboundRequest, token: BrokerToken, tag: CallTag): Promise<GatewayResponse> }   // edited: gains sendStream
types.ts:64-68    interface GatewayDeps { clock: Clock; logger: Logger; fetch?: typeof fetch }
types.ts:70-78    const GATEWAY_LIMITS: Readonly<{ maxResponseBytes: number; timeoutMs: number; selfCheckTimeoutMs: number }> = { maxResponseBytes: 1048576, timeoutMs: 30000, selfCheckTimeoutMs: 5000 }   // unchanged
client.ts:174     function createGateway(config: EgressConfig, deps: GatewayDeps): Gateway   // `return { requestToken, send }` at :363; edited
client.ts:366     function callHeader(tag: CallTag): string   // `${tag.runId}:${tag.nodeId}:${tag.attempt}`; edited
client.ts         module-internal, used or edited: TAG_PART_PATTERN :17, FORBIDDEN_HEADERS :21-33 (holds x-ursitoare-call), tokenStates :40, invalid :46, unavailableSend :54, readBounded :64-99, validTag :101-113, tagFields :115, mismatchField :125, unsafePath :141, unsafeHeaders :165; send :273-361 unchanged
index.ts:3-11     export type { CallTag, OutboundRequest, BrokerToken, GatewayResponse, GatewayErrorCode, Gateway, GatewayDeps } from "./types.ts"   // edited: gains GatewayStream, StreamLimits
index.ts:12-13    export { GatewayError, GATEWAY_LIMITS } from "./types.ts"; export { createGateway, callHeader } from "./client.ts"   // edited: the first gains STREAM_LIMITS
// src/config (merged: add-gateway-client, add-engine-skeleton)
egress.ts:6-16    interface EgressConfig { readonly brokerUrl: string; readonly proxyUrl: string; readonly brokerToken: Secret; readonly agentId: string; readonly vault: { readonly url: string; readonly identity: string; readonly token: Secret } | null }   // edited: gains `readonly streamMaxBytes?: number`
egress.ts:26-34   EGRESS_VARIABLES: the seven names that switch egress on (unchanged; the new variable is not in it); :47 error(variable, reason): CONFIG_INVALID; :51 isSet: defined and non-empty
egress.ts:115-136 function loadEgressConfig(env: Env, readSecret: SecretReader): EgressConfig | undefined   // undefined when no EGRESS_VARIABLES entry is set; returns at :135; edited
config.ts:35, :234, :250   AppConfig.egress?: EgressConfig, added by `loadEgressConfig(env, readSecret)` only when defined; :137-150 refuseSecretShapedVariables refuses a URSITOARE_ name (not _FILE) ending in PASSWORD, SECRET, TOKEN or KEY, which `..._STREAM_MAX_BYTES` does not
errors.ts:1-13    class ConfigError extends Error { readonly code: "CONFIG_INVALID" | "CONFIG_SECRET_EMPTY"; readonly variable: string; constructor(code, variable: string, reason: string) }   // message `${variable}: ${reason}`
// src/pdp, src/core, src/observability
pdp/types.ts:31   type Permit = Egress; pdp/permit.ts:58 function isIssuedPermit(value: unknown): boolean
core/clock.ts:11  function fixedClock(iso: string): Clock   // Clock { now(): Date }
observability/logger.ts:47   function createLogger(opts: { level: LogLevel; destination?: LogDestination; clock?: Clock }): Logger
main.ts:307, :390 createGateway(config.egress, { clock: systemClock, logger })   // the whole EgressConfig is passed, so `streamMaxBytes` reaches the gateway; main.ts is not edited
// test support (merged)
test/support/gateway-kit.ts:31   function issuedPermit(over?: Partial<Egress>): Promise<Permit>   // BASE_EGRESS :7: POST tools.fake.test /v1/lookup?id=7, body digest of the `BODY` of test-plan.md, service S1, ttl 60
test/support/gateway-kit.ts:59   function recordingFetch(answers: (Response | Error)[]): { fetch: typeof fetch; calls: { url: string; init: RequestInit }[] }
test/support/gateway-kit.ts:78   function captureLogger(): { logger: Logger; lines(): Record<string, unknown>[] }   // trace level
test/support/fake-egress/index.ts:119   function startFakeEgress(opts: FakeEgressOptions = {}): Promise<FakeEgress>   // FakeEgressOptions { now?: () => Date; auditSink?: string | null }
test/support/fake-egress/index.ts:69-84   FakeEgress: readonly brokerUrl, proxyUrl, brokerServiceToken: string; addUpstream(host, origin): void; addCredentialless(serviceId, tenantId, targetUrl): void; close(): Promise<void>
test/support/fake-egress/proxy.ts:282-295   writes the response head at once and each upstream `data` chunk as it arrives (`res.write(c)`)
// the five typed Gateway literals this unit gives one member: src/tools/mcp/discover.db.test.ts:205, src/runtimes/invoke/adapter-invoke.db.test.ts:100, src/runtimes/invoke/invoke.db.test.ts:281-287 (`refusing`), src/api/mcp-discover-route.db.test.ts:170-177 (`as Gateway`), test/support/invoke-runs/harness.ts:264-274 (`Gateway & { calls }`, records `{ op, permit, tag }` and forwards to `inner`); each is `{ requestToken, send }` today
```
