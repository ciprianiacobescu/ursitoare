## Why

The fake LLM provider (U62) runs on loopback in the gates. The milestone's stack run needs it where the engine's calls will go: as `llm.fake.test` behind the real proxy, with the built-in rules the journeys use, and with the two tool servers (`invoices`, `erp`) that bind the refs of `rf-1-core` in both seeds. This unit puts it there; the exit-11 ladder that drives streaming calls through it is `add-exit11-ladder` (U62d).

Observable result: `startStackFakes` routes `llm.fake.test` to a fake LLM whose default reply streams six deltas, 250 ms apart, and answers an extraction for `INV-1001` with `{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}`; the e2e part `65-llm` registers it behind the fake egress; and `seedPlan(STACK_SEED, issuer)` has 18 steps ending with the register and credential steps of `invoices` and `erp`.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the fake LLM on the stack and the seeds that let the journey bind its tools. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- **Stack fakes:** `llm.fake.test` in `FAKE_HOSTS`, `fakeRoute`, `startStackFakes`, the `fakes` aliases of `deploy/compose.e2e.yaml` and the alias rule of `overlayProblems` (`test/support/stack/project.ts`). New `test/support/fake-llm/stack-rules.ts`, `test/support/e2e-stack/llm-part.ts` and `parts/65-llm.ts`.
- **Seeds:** `SEED_LLM_TOOL_SERVERS` in the fake-profile part `52-tool-servers`; `llmToolServers` in `STACK_SEED` and four more steps in `seedPlan` (the stack profile). Both register `invoices` and `erp` as `pending`, each with a credential, beside `acme`.
- **Documents:** one line of `docs/testing.md` and one of `test/support/README.md`.
- Capabilities: `test-fake-llm` ADDED (new); `stack-overlay` MODIFIED three requirements; `credentials` one; `e2e-stack-seeding` two (this unit owns the restated `seedStack` requirement). No `src/` code, migration, route, API error code, action, egress site or module edge, no dependency. Counts: migrations stay 22 and OpenAPI paths 57.
- Eight new test files and one new test in `seed-stack.test.ts` (`test-plan.md`). The ten journeys that mention `acme` stay byte-equal (`design.md` decision 5).

## Impact

- **Scaffold:** signature stubs for the names below are on the base branch (`docs/decisions/0002`); the constants are stubbed empty and the functions throw (`SEED_LLM_TOOL_SERVERS` is stubbed `[]`). Not scaffolded (named edits of existing declarations and files, each in a task): the member `"llm"` of `fakeRoute`'s result and the `llm` upstream of `startStackFakes` (`fakes-main.ts`); the fourth entry of `FAKE_HOSTS` (`tls.ts`); the alias loop of `overlayProblems` (`project.ts`); the alias list of `deploy/compose.e2e.yaml`; `parts/65-llm.ts`; the loop over `SEED_LLM_TOOL_SERVERS` in `seed` (`tool-servers-part.ts`); `StackSeed.llmToolServers`, its value in `STACK_SEED` and the appended steps of `seedPlan` (`seed.ts`); the two documents.
- **Depends on:** in plan U62 (`startFakeLlm`, `FakeLlm`, `FakeLlmRule`, `FakeLlmReply`, `FAKE_LLM_HOST`); merged U45, U45b, U49, U61, U61b (`delivered-shapes.md`).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (the block of `design.md` § Interfaces)

```ts
// test/support/stack/fakes-main.ts (named edits)
export function fakeRoute(host: string | undefined): "tools" | "mcp" | "echo" | "llm" | null;
// startStackFakes: opts.upstreams gains `llm?: string`; without it the front starts startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK }) and closes it with the others
// test/support/stack/tls.ts (named edit)
export const FAKE_HOSTS: readonly string[];   // ["tools.fake.test", "mcp.fake.test", "echo.fake.test", "llm.fake.test"]
// test/support/fake-llm/stack-rules.ts
export const STACK_LLM_RULES: readonly FakeLlmRule[];   // begins with the five ids of the spec; U68b appends after them
export const STACK_LLM_FALLBACK: FakeLlmReply;          // { text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }
// test/support/e2e-stack/llm-part.ts
export const llmPart: E2eStackPart;
export function llmApi(handles: ReadonlyMap<string, PartHandle>): { llm: FakeLlm };
// test/support/e2e-stack/tool-servers-part.ts (named edit)
export const SEED_LLM_TOOL_SERVERS: readonly { id: "invoices" | "erp"; origin: string; refs: readonly string[]; untrustedResult: Readonly<Record<string, boolean>> }[];
// test/support/stack/seed.ts (named edit)
export interface StackSeed { /* unchanged members */ llmToolServers: readonly { id: "invoices" | "erp"; refs: readonly string[]; untrustedResult: Readonly<Record<string, boolean>> }[] }
```

`FakeLlm`, `FakeLlmRule` and `FakeLlmReply` are U62's, imported from `test/support/fake-llm/index.ts`; `E2eStackPart` and `PartHandle` are `test/support/e2e-stack/part.ts`'s.

**Interfaces taken:** `startFakeLlm`, `FAKE_LLM_HOST` (U62); the merged names of `delivered-shapes.md`.

## Frozen tests

Measured by applying the mechanical edits to a scratch copy and running `test/support/stack/`, `test/support/e2e-stack/` and the journeys `m6-grants` and `m7-tools`; each edit is in the task named after it, and each MODIFIED requirement also has a new test with this unit's C-id.

- `test/support/stack/tls.test.ts`, `C-12a1d6fa the test certificates verify`: `FAKE_HOSTS` (line 55) is the four names; `subjectAltName` (line 64) is `DNS:tools.fake.test, DNS:mcp.fake.test, DNS:echo.fake.test, DNS:llm.fake.test`.
- `test/support/stack/overlay.test.ts`, `C-f6f4f3ca overlayProblems names the broken`, row O5 (line 142; it pops the last alias): the text is `fakes: alias llm.fake.test is missing on egress`.
- `test/support/stack/seed-plan.test.ts`, `C-b5c2cb89: seedPlan lists fourteen steps` (the title keeps its words): `expectedFullPlan()` gains the four steps of rows S1 to S4, `first.length` is 18, the reduced plan holds 10 `api` steps.
- `test/support/stack/seed-stack.test.ts`, `C-dac2edea seedStack seeds and repeats`: `{ steps: 18 }` twice; `calls` gains two `POST /api/v1/tool-servers 201` and `POST /api/v1/credentials 201` pairs (three in all) in the first run, and the second run's six POSTs are `409`; `E2E tenant` holds `servers` `acme`, `erp`, `invoices` and `credentials` `["acme", "erp", "invoices"]`; and the set `EXCLUDED_PARTS` (line 130) gains `"models"` (D93: a name filter, harmless before part `66-models` of `add-models-seed` exists; the same set feeds the new test `C-d8fca0bb`).
- `test/support/e2e-stack/tool-servers-part.test.ts`, `C-5e7feae0 PT2 to PT4 …` (lines 304 to 345, 382, 399 to 401: three credentials per tenant, six in the vault, three events each, `acme`'s found by `toolServerId`, key versions `[2, 2, 2]`) and `C-5e7feae0 PT5 …` (lines 436 to 439: three credentials).
- `test/support/stack/fakes-main.test.ts` (`C-82c6f077`), `overlay.test.ts` `C-5e7430ac`, `steps.test.ts`, `conformance-steps.test.ts`, `journeys-step.test.ts`, `entry-points.test.ts`, `discover.test.ts`, `docs.test.ts` and `readme.test.ts` hold unchanged (run on the scratch copy).

## Out of scope

The exit-11 ladder, its step, its entry and its Python test (`add-exit11-ladder`, U62d, which follows this unit); a provider row, an alias or a profile (U67d); real providers (U64); the engine's LLM adapters; Mintkey configuration; the content of the injected invoice (U68b); the journey's approval of the two servers (U70b).
