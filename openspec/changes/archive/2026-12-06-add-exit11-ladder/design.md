## Context

The stack run (M8: `scripts/stack-e2e.sh`, project `ursitoare-e2e`) runs the steps of `scripts/stack-e2e.d/` in order and checks them by file. U62b puts a fake LLM behind the real proxy as `llm.fake.test`; U63a gives the gateway a streaming call. This unit adds exit 11: a runner entry `exit11.ts`, the step `45-exit11.sh` that calls it for each rung between two container snapshots, and a verdict. Nothing is in `src/`.

## Decisions

1. **A rung.** One process per rung, so each rung's credential, service id and tokens are its own. The permit comes from `issuedPermit` (`test/support/gateway-kit.ts:31`), a one-policy PDP of the test kit, per call: the ladder tests the path of a streaming call through the broker, vault and proxy, and reads no policy context (a probe of `createPolicyEngine` with an `invoke_llm` request needs principal attributes the ladder has no use for, and its schema is U63c's to change). The gateway is the engine's (`createGateway`, `sendStream`): the check order, the one-time token and the header `x-ursitoare-call` come from it; `callId` is `exit11:<rung>:<n>`. The runner container reaches `http://mintkey-broker:8083` and the others through `stackContractTarget`, with the target URL `https://llm.fake.test`, the scheme the fakes front serves on 443.
2. **Complete.** A call is complete when `callProblems` is empty. The span is measured between the first and the last `content_block_delta` event, parsed from the chunks as they are read (the arrival time of the chunk that completes an event), so a proxy that held the body back shows a span near 0. The bound is half of `(deltas - 1) * cadence` (625 ms for the stack fallback): the fake guarantees the spacing of its writes, not of the client's reads (lower bound only, no upper bound). `x-fake-llm-auth` and `x-fake-llm-call` are the fake's diagnostic headers (U62); the first is `x-api-key` when the proxy injected the one credential and the second echoes the call header, so a call whose credential or call header the path changed is not complete.
3. **The ladder.** `45-exit11.sh` takes a snapshot pair around each rung (`docker inspect` piped into `conformance.ts snapshot`, as step 40 does for the flood), runs `exit11.ts run <rung>`, and leaves the loop after the first rung whose run exits non-zero (the highest passing rung is then known); it ends with `verdict`, which reads the rung files and the pairs. A restart or an OOM kill of any of the six services (`restartProblems`, nothing excluded) between a rung's snapshots ends the ladder before that rung. The delegate records the highest rung; the run passes at 4 or more.
4. **Entry rules.** `exit11.ts` has the guard, a usage line (exit 64) and a `<name>: ok` line in `verdict`. `entry-points.test.ts` lists it three ways; `e2e/test_stack_conformance.py` gets the `stack` test that runs `verdict` and asserts `exit11: ok`, so the one Python file the entry-points test scans names the path. The step's own `verdict` exit code fails the step when the ladder is below rung 4.
5. **Documents.** The `## Stack profile` section gets the sentence of `test-plan.md` § Docs; `test/support/README.md` gets one row.
6. **Task order.** Task 1 the pure functions (`callProblems`, `rungRow`, `rungOk`, `rungVerdict`); task 2 `runRung` and `exit11Main` over the fakes; task 3.1 the entry block, the step, the Python test and the entry-points edits; task 3.2 the documents.

## Interfaces

Given, equal to `proposal.md`, whose Scaffold bullet lists what is not scaffolded. Taken: `delivered-shapes.md`.

```ts
// test/support/stack/exit11.ts
export const EXIT11_RUNGS: readonly number[];   // [1, 2, 4, 8, 16]
export const EXIT11_PASS_RUNG: number;          // 4
export const EXIT11_EXPECT: RungExpect;         // { deltas: 6, cadenceMs: 250 }
export interface RungRow { rung: number; calls: number; complete: number; http5xx: number; firstByteMs: number[]; spreadMs: number[]; authSeen: string[]; problems: string[] }
export interface RungExpect { deltas: number; cadenceMs: number }
export interface StreamCall { n: number; callId: string; status: number; headers: Readonly<Record<string, string>>; events: readonly { type: string; atMs: number }[]; firstByteMs: number; error?: string }
export interface Exit11Target { brokerUrl: string; proxyUrl: string; vaultUrl: string; brokerServiceToken: string; vaultAdmin: { identity: string; token: string }; targetUrl: string }
export interface Exit11Deps { target?: Exit11Target; expect?: RungExpect }
export function rungOk(row: RungRow): boolean;
export function callProblems(call: StreamCall, expect: RungExpect): string[];
export function rungRow(rung: number, calls: readonly StreamCall[], expect: RungExpect, extra: readonly string[]): RungRow;
export function rungVerdict(rows: readonly RungRow[], deltas: Readonly<Record<number, readonly string[]>>): { highest: number; pass: boolean; lines: string[] };
export function runRung(rung: number, target: Exit11Target, expect: RungExpect): Promise<RungRow>;
export function exit11Main(argv: readonly string[], env: Env, io: MainIo, deps?: Exit11Deps): Promise<number>;
```

## Failure cases and security

| Case | Result |
|---|---|
| the vault refuses the put | row with `setup: vault put answered grpc status <s>`, no call, exit 1 |
| the broker or proxy answers a status other than 200, or a gateway error | that call's problem (`status <s>` or `<code> <stage>`), the rung fails |
| a stream is cut or buffered | `message_stop seen 0 times` or a short span |
| both credentials reach the fake, or the proxy sends another | status 400, or `credential header was <v>` |
| a rung file or a snapshot is missing or unreadable | the verdict names it and stops there; never a pass |
| `STACK_OUT` or `STACK_RUN` unset; the state directory unreadable | exit 1 with its line |

Security: no printed line, row, log or `details` holds the broker token, a JWT, the vault token or the credential value (the credential is random per rung and never printed); `problems` hold statuses, header names and call ids only. In the gates the runner is loopback to the fake egress; on the stack it is on the stack network; the engine's own paths are untouched.

## Verification

Probes (2026-12-01 and 2026-12-02, scratch copy of main@65a542e3, Node 24.22.2, no Docker, loopback only), with the wave-1 reference code of U62 (`test/support/fake-llm/`) and U63a (`src/gateway/{types,client,index}.ts`, `src/config/egress.ts`) and the stack rules of U62b: a reference version of `exit11.ts` and the step; the rung rows R1 to R6 (a 40 ms cadence: spans of 203 to 212 ms against 200 nominal), the K, Q, V and W rows, the five mutated steps; `scriptProblems` is `[]` for the committed steps with `45-exit11.sh`; `entry-points.test.ts` fails without `exit11.ts` and passes with the three edits. The ids of the scenarios were recomputed from capability, requirement and scenario names (`C-e61d9e78` of U63a reproduced).

**UNVERIFIED (never a fact in a THEN; each is a STACK-ONLY row):** that the real proxy hands chunks on as they arrive and forwards `x-ursitoare-call`, that the real broker issues a token for the agent `exit11` and the real vault accepts a put under `x-api-key` for target `https://llm.fake.test`, that `llm.fake.test` resolves through the alias on the `egress` network and verifies against the CA of the state directory (a state directory prepared before U62b needs one `--wipe`), and that rung 4 or more is reached.

## Questions (each with its default)

- **Q1.** The card's entry builds a permit with `createPolicyEngine`; this unit uses `issuedPermit` (decision 1; a probe of `createPolicyEngine` with an `invoke_llm` request answered `PDP_REQUEST_INVALID` for a bare principal). Accepted by the coordinator.
- **Q2.** `exit11Main` gains an optional fourth parameter `deps` so the gates can run it over the fake egress. Accepted by the coordinator.

## Decisions made while writing

- Card deviations: the span is measured on delta events (the card says chunks); `rungVerdict.lines` ends with the summary line and names a missing rung `not run`; `EXIT11_EXPECT`, `RungExpect`, `StreamCall`, `Exit11Target`, `Exit11Deps`, `callProblems`, `rungRow` and `runRung` are added to the interface so each rule has a gate test.
- The stack-only half of every scenario is a row of `test-plan.md` § STACK-ONLY, not a scenario.
