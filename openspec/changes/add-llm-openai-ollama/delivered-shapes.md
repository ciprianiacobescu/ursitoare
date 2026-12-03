# Delivered shapes taken by add-llm-openai-ollama

Merged code at main@65a542e3 (`file:line`), copied from it. In-plan names (`add-llm-call-path`, `add-llm-providers`, `add-gateway-streaming`, `add-fake-llm-provider`, `add-exit11-ladder`) are read in their folders.

```ts
// src/tools
origin.ts:187   validateOrigin(url: string, opts: { local: boolean }): OriginCheck   // https only unless local; no path; loopback refused; `host.docker.internal` accepted with local
types.ts:60     type OriginCheck = { ok: true; origin: string } | { ok: false; reason: "not_url" | "scheme" | "credentials" | "path" | "loopback" | "link_local" | "metadata" | "private" | "service_name" | "ipv6" }
// src/gateway, src/config, src/core, src/observability
gateway/client.ts:174   createGateway(config: EgressConfig, deps: { clock; logger; fetch? }): Gateway   // the permit host is `new URL(origin).host`
gateway/digest.ts:6     bodyDigest(body: Uint8Array | null): string          gateway/tenant.ts:3  mintkeyTenantId(tenantId: string): string
config/egress.ts:6      interface EgressConfig { readonly brokerUrl: string; readonly proxyUrl: string; readonly brokerToken: Secret; readonly agentId: string; readonly vault: { url; identity; token: Secret } | null }
config/secret.ts:10     class Secret { constructor(value: string); reveal(): string }
core/clock.ts:5         systemClock: Clock          observability/logger.ts:47  createLogger(opts: { level: LogLevel; destination?: LogDestination; clock?: Clock }): Logger
// test support (merged)
gateway-kit.ts:31             async function issuedPermit(over?: Partial<Egress>): Promise<Permit>
fake-egress/index.ts:68,119   interface FakeEgress { brokerUrl; proxyUrl; vaultUrl; brokerServiceToken; vaultAdmin; vaultDenied; addUpstream(host, origin); credentials(); issued(); requests(); clearRecords(); close() };  startFakeEgress(opts?)
fake-egress/vault-client.ts:60  async function putCredential(vaultUrl: string, who: { identity: string; token: string } | null, input: VaultPutInput): Promise<{ grpcStatus: number; grpcMessage: string; keyVersion: number | null }>   // authScheme 1 = header, 3 = bearer
// test/support/stack (merged)
conformance.ts:7,12     interface MainIo { stdout(text: string): void; stderr(text: string): void };  type Env = Readonly<Record<string, string | undefined>>
conformance.ts:203,208  writeRunFile(path: string, text: string): void (mode 0600);  runDirectory(env: Env): string | null
contracts.ts:20,43      stackContractTarget(dir: string, users: Readonly<Record<string, OverlayUser>>): StackContractTarget   // .egress: broker :8083, proxy :8086, vault :8084 on mintkey-*, brokerServiceToken, vaultAdmin; throws when users lacks carol or a secret is unreadable
project.ts:495,605      scriptProblems(script: string, steps: Readonly<Record<string, string>>): string[];  readUsers(dir: string): Readonly<Record<string, OverlayUser>>
```

## Facts from the merged code

- `test/support/stack/entry-points.test.ts` holds the three tests of `design.md` § Frozen tests at `:28`, `:38` and `:51`; its scan (`startedFiles`, `:14-26`) reads `scripts/stack-e2e.sh`, every step and `e2e/test_stack_conformance.py` for paths `src/....ts` and `test/support/....ts` and requires the guard `process.argv[1] === fileURLToPath(import.meta.url)` in each file found.
- `e2e/test_stack_conformance.py:7-18` holds `node(*args, check=True)` (inherits the environment, timeout 300) and `ok(result, name)` (asserts `<name>: ok` in stdout); `conformance-steps.test.ts:219` requires that file to read no `os.environ` and to hold only imports, decorators and `def` at module level.
- `scripts/stack-e2e.sh:107` runs `scripts/stack-e2e.d/[0-8][0-9]-*.sh` in file-name order, so `46-real-provider.sh` runs after `45-exit11.sh`; `60-conformance.sh` runs `pytest e2e -m stack` inside the runner, where `STACK_OUT` and `STACK_RUN` are set. `scriptProblems` (`project.ts:495`) refuses a step whose first command is not `set -euo pipefail`, `$COMPOSE` other than `run --rm [-T] runner`, `ps`, `restart`, `stop`, assignments to the script's own variables and any path under `.stack-e2e` or `secrets/`.
- `.stack-e2e/` is git-ignored (`.gitignore:25`); the state check reads only `STACK_STATE_FILES` (`project.ts:25`), so `real-llm.json` and `secrets/real_llm_<leg>_key` change nothing; the runner mounts it as `STACK_DIR` (`contracts.ts:560`).
- The fake egress proxy takes `/<service id><path>` with a broker token, sets `host` to the credential's `targetUrl` host, injects the credential under its header name (or as `authorization: Bearer`) and records it as `[credential]`; its upstream table is keyed by host name, so `http://llm.fake.test` and `https://llm.fake.test` reach the fake LLM, which accepts the host `llm.fake.test` without a port.
- `docs/testing.md` has `## Stack profile` (line 54) and `## Run the gates locally` (line 63); `docs.test.ts` pins six sentences and one `## Stack profile` line.
