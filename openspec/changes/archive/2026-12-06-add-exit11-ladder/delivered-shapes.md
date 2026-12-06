# Delivered shapes taken by add-exit11-ladder

Declarations from the merged code, main@65a542e3, checked line by line (`file:line`; `…` elides unused members; "edited" marks what this unit changes). Merged units: U45 (fake egress), U46 (gateway), U61 (stack overlay), U61c (stack conformance). The in-plan names (`STACK_LLM_FALLBACK` and the route and part of `llm.fake.test` from U62b; `startFakeLlm` and the fake's headers `x-fake-llm-auth` and `x-fake-llm-call` from U62; `Gateway.sendStream`, `GatewayStream`, `CallTag.callId` from U63a) come from those folders.

```ts
// test/support/stack (merged)
project.ts:495     function scriptProblems(script: string, steps: Readonly<Record<string, string>>): string[]
project.ts:605     function readUsers(dir: string): Readonly<Record<string, OverlayUser>>
conformance.ts:7   interface MainIo { stdout(text: string): void; stderr(text: string): void }     :12 type Env = Readonly<Record<string, string | undefined>>
conformance.ts:14  interface ContainerSnapshot { service: string; running: boolean; memoryBytes: number; oomKilled: boolean; restartCount: number; env: Readonly<Record<string, string>> }
conformance.ts:90  function readSnapshot(path: string): ContainerSnapshot[]      // throws Error `<path>: not a readable snapshot` or `<path>: not a snapshot`
conformance.ts:176 function restartProblems(before, after, opts: { exclude: readonly string[] }): string[]   // `<service>: OOM killed`, `<service>: restarted <n> time(s)`, over the six STACK_SERVICES
conformance.ts:203,208 function writeRunFile(path: string, text: string): void (mode 0600); function runDirectory(env: Env): string | null   // `<STACK_OUT>/<STACK_RUN>`, null when either is unset or STACK_RUN is not [A-Za-z0-9_-][A-Za-z0-9_.-]*
contracts.ts:20,43 interface StackContractTarget { oidc: …; egress: EgressContractTarget }; function stackContractTarget(dir: string, users: Readonly<Record<string, OverlayUser>>): StackContractTarget
  // egress: { brokerUrl: "http://mintkey-broker:8083", proxyUrl: "http://mintkey-proxy:8086", vaultUrl: "http://mintkey-vault:8084", brokerServiceToken, vaultAdmin: { identity, token }, vaultDenied, tenantId, echo }; throws when `users` has no carol or a secret file is unreadable
// test/support (merged)
gateway-kit.ts:31  async function issuedPermit(over?: Partial<Egress>): Promise<Permit>   // BASE_EGRESS :7 POST tools.fake.test /v1/lookup?id=7, ttl 60; a one-policy PDP per call
fake-egress/index.ts:68,119 interface FakeEgress { brokerUrl; proxyUrl; vaultUrl; brokerServiceToken; vaultAdmin; vaultDenied; addUpstream(host, origin): void; credentials(): StoredCredential[]; issued(): IssuedToken[]; requests(): ForwardedRequest[]; clearRecords(); close() }; startFakeEgress(opts?)
fake-egress/vault-client.ts:60 async function putCredential(vaultUrl, who: { identity; token } | null, input: VaultPutInput): Promise<{ grpcStatus: number; grpcMessage: string; keyVersion: number | null }>   // wire.ts:3 VaultPutInput { tenantId; serviceId; authScheme: number; value: Uint8Array; headerName; callerActorId; targetUrl }; authScheme 1 = API_KEY_HEADER; a denied identity answers grpcStatus 7
// src (merged)
gateway/client.ts:174 createGateway(config: EgressConfig, deps: GatewayDeps): Gateway; gateway/digest.ts:6 bodyDigest(body: Uint8Array | null): string; gateway/tenant.ts:3 mintkeyTenantId(tenantId: string): string; gateway/types.ts:7 CallTag { tenantId; runId; nodeId; attempt (>= 1) } (edited by U63a: callId?); :42 GatewayError { code; details: Readonly<Record<string, string>> }
config/egress.ts:6 interface EgressConfig { readonly brokerUrl; readonly proxyUrl; readonly brokerToken: Secret; readonly agentId: string; readonly vault: { readonly url; readonly identity; readonly token: Secret } | null } (the gateway client reads no `vault`); config/secret.ts:10 class Secret { constructor(value: string); reveal(): string }
core/clock.ts:5 systemClock; observability/logger.ts:47 createLogger(opts: { level; destination?; clock? }): Logger
```

## Facts from the merged code

- `scripts/stack-e2e.sh:107` runs `scripts/stack-e2e.d/[0-8][0-9]-*.sh` in file-name order, `bash "$step"` each, so `45-exit11.sh` runs after `40-contracts.sh` and before `50-journeys.sh`.
- A step is checked by `stepProblems` (`project.ts:300-460`): first command `set -euo pipefail`; `$COMPOSE` only as `run --rm [-T] runner`, `ps`, `restart <service>`, `stop`; `docker` only in `docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner …`; no assignment to the script's own variables (`PROJECT COMPOSE RUNNER RUN_OUT STATE STEP_DIR STATE_FILES PATH STACK_RUN`), no `tee`, `env`, `rm`, `eval`, backticks or substitution but `$COMPOSE ps`.
- The runner container has `STACK_DIR=/run/stack-e2e`, `STACK_OUT=/run/stack-out` and `STACK_RUN` (`deploy/compose.e2e.yaml`, `runner`); `$RUN_OUT` in a step is `.stack-out/<run>`, the same directory.
- `e2e/test_stack_conformance.py:7-18` holds `node(*args, check=True)` and `ok(result, name)` (asserts `<name>: ok` in stdout); `test/support/stack/entry-points.test.ts:6-26` scans `scripts/stack-e2e.sh`, every step and that one Python file for `src/…ts` and `test/support/…ts` paths and requires the guard `process.argv[1] === fileURLToPath(import.meta.url)` in each; its tests sit at `:28` (the started files), `:38` (usage cases) and `:51` (a verdict with no run directory).
- The fake egress's proxy takes `/<service id><path>` with a broker token, drops the caller's `authorization`, sets `host` to the credential's `targetUrl` host and injects the credential under its header name (recorded as `[credential]`); a denied vault identity answers grpc status 7; `addUpstream` takes a `<label>.fake.test` host and a loopback `http` origin.
