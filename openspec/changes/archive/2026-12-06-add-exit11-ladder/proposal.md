## Why

Exit 11 asks whether streaming calls survive the broker, the vault and the proxy at the engine's concurrency. The stack run answers it with a ladder of 1, 2, 4, 8 and 16 concurrent streams to the fake LLM that `add-fake-llm-stack` (U62b) puts behind the proxy as `llm.fake.test`; it passes at rung 4. Only the delegate's stack run can prove the ladder; the gates prove every function it uses, over the fake egress.

Observable result: `node test/support/stack/exit11.ts run 4` writes a row of four complete streaming calls and prints `exit11 rung 4: ok`; `node test/support/stack/exit11.ts verdict` over the rung files prints `exit11: ok; rung 4` or more.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the exit-11 ladder of streaming calls through the real broker, vault and proxy. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- **Entry:** new `test/support/stack/exit11.ts` (the rung runner and the verdict, with the entry block) and `scripts/stack-e2e.d/45-exit11.sh`.
- **Tests of the stack run:** one `stack` test in `e2e/test_stack_conformance.py`; three edits of `test/support/stack/entry-points.test.ts`.
- **Documents:** one line of `docs/testing.md` and one of `test/support/README.md`.
- Capability `test-fake-llm` ADDED (the capability of U62 and U62b). No `src/` code, migration, route, API error code, action, egress site or module edge, no dependency. Counts: migrations stay 22 and OpenAPI paths 57.
- Four new test files (`test-plan.md`).

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch (`docs/decisions/0002`); the constants are stubbed empty, the functions throw, and `exit11.ts` has no entry block yet. Not scaffolded: `scripts/stack-e2e.d/45-exit11.sh`, the Python test and the two documents (each in a task).
- **Depends on:** in plan U62 (`startFakeLlm`, the fake's `x-fake-llm-auth` and `x-fake-llm-call` headers), U62b (`STACK_LLM_FALLBACK`, `llm.fake.test` on the stack: the alias, the certificate name, the route) and U63a (`Gateway.sendStream`, `GatewayStream`, `CallTag.callId`); merged U45, U46, U61, U61c (`delivered-shapes.md`).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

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

`Env` and `MainIo` are from `test/support/stack/conformance.ts`.

**Interfaces taken:** `STACK_LLM_FALLBACK` (U62b); `startFakeLlm` (U62); `Gateway.sendStream`, `CallTag.callId` (U63a); the merged names of `delivered-shapes.md`.

## Frozen tests

Measured on a scratch copy; each edit is in the task named after it.

- `test/support/stack/entry-points.test.ts`: the explicit list of started files (`every Node file the stack run starts has an entry block`, line 30) gains `test/support/stack/exit11.ts`; the usage cases (`the contract runner and the conformance checks answer a bad mode with their usage`, line 39) gain `{ argv: ["test/support/stack/exit11.ts"], usage: "usage: exit11.ts run" }`; the list of `a verdict with no run directory fails instead of passing` (line 55) gains `["test/support/stack/exit11.ts", "verdict"]`. Until `exit11.ts` and the step exist the first of these fails by assertion.
- `e2e/test_stack_conformance.py`: one `stack` test is added; no existing test changes. `steps.test.ts`, `conformance-steps.test.ts`, `journeys-step.test.ts`, `docs.test.ts` and `readme.test.ts` hold unchanged (run on the scratch copy with the step in place).

## Out of scope

The fake LLM on the stack, its seeds and its part (U62b); real providers (U64); the engine's LLM adapters (the ladder drives the gateway directly); Mintkey configuration; recording the highest rung (the delegate's run notes).
