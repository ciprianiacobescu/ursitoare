# Delivered shapes used by add-llm-mock-runs

Declarations from merged code, main@65a542e3, read line by line. Names of `add-llm-node-runtimes` (U68) come from its proposal; U68 is in plan and its folder wins.

```ts
// src/interpreter/mocks.ts
//   :10 export type MockEntry = { output: JsonValue } | { error: { code: string; message: string } };   :12 export type TestMocks = { [nodeId: string]: MockEntry[] };
//   :203 export function checkMocks(flow: Flow, catalogue: Catalogue, mocks: unknown): { mocks: TestMocks | null; problems: MockProblem[] }
//        problems sorted by nodeId then index (null first), at most 50; a reachable block node (and each block hook) with no entry is `missing`; a key that is not a block is `not_a_block`
//   :305 export function createMockInvoker(mocks: TestMocks): ToolInvoker   // entry ctx.attempt - 1; failures INTERPRETER_TOOL_FAILED with details.reason mock_error (mockCode), mock_exhausted, mock_missing
//   :331 export function testRunInvokers(store: RunStore): InterpreterDeps["invokerFor"]   // mode other than "mock": INTERPRETER_NO_INVOKER; loads run.mocksRef once; no ref: reason mocks_unavailable
// src/interpreter/visit.ts:337   await pipeline?.runOwnPre();   (own pre hooks run before runtime.execute; services.hooks is set when any placement exists)
// src/interpreter/hooks/pipeline.ts:119 export function createHookPipeline(request): HookPipeline | null   // null when the node has no placement
// src/main.ts:385-411   let invokerFor = testRunInvokers(store); ... const base: InterpreterDeps = { store, durable: null, loadVersion, catalogueFor, invokerFor, effects, clock, ids }
// src/api/test-run-routes.ts:213  checkMocks(version.flow, catalogue, body.mocks) runs before startRun (:227); 422 TEST_MOCK_MISSING when every problem is `missing`, else TEST_MOCK_INVALID
```

- `src/main.mockruns.test.ts` (`C-28603f65`) is the pattern for the main-level test: `main(deps)` with `openDatabase`, `bindInterpreter`, `launchDurable` and `inspectServers`, a `POST` on the test route, `waitForRun`, `waitForWorkflow`.
- `HOOKLESS_KINDS` (`src/authoring/hooks/model.ts:33`) is `agent`, `foreach`, `human.form`, `subflow`: the LLM kinds take hook placements.
