# interpreter Specification

## Purpose
The interpreter walks a stored flow version as one durable run: references over recorded outputs, tools only through an invoker and an effect gate, one numbered step row per node visit, on DBOS or in memory.

## Requirements

### Requirement: Node runtimes are registered once per kind
`registerNodeRuntime` SHALL register one runtime per `NodeKind` and refuse a second one or one without `execute`; `block`, `code`, `end`, `switch` and `wait` SHALL be built in.

#### Scenario: Built-in kinds and registration rules
- **WHEN** `nodeRuntimeFor` gets each of the 14 `NODE_KINDS` and `"constructor"`; then, with `RT = { execute: async () => OUTCOME }` (any outcome), `registerNodeRuntime` gets `("block", RT)`, `("human.form", {})`, `("nope", RT)`, `("human.form", RT)` and `("human.form", RT)` again
- **THEN** `SUPPORTED_KINDS` deep-equals `["block", "code", "end", "switch", "wait"]`; the lookups return a runtime with a function `execute` for exactly those five kinds, `undefined` otherwise, and the runtime for `code` is `codeRuntime`; the calls throw `InterpreterError` with `code` and `details.kind`: `NODE_RUNTIME_DUPLICATE` `block`, `NODE_RUNTIME_INVALID` `human.form` and `nope`; the fourth returns, then `nodeRuntimeFor("human.form") === RT`; the fifth throws `NODE_RUNTIME_DUPLICATE`

### Requirement: Values resolve over recorded outputs
`resolveValue` SHALL replace each `${{ }}` reference by the value it names in the run inputs and recorded node results (type kept for a string that is one reference, stringified inside a longer string) and refuse an unresolved one with `INTERPRETER_REF_UNRESOLVED`.

#### Scenario: References, templates and unresolved paths
- **WHEN** with `SCOPE` (test-plan.md) `resolveValue` gets `"${{ inputs.invoice.total }}"`, `"${{ nodes.lookup.output.nested }}"` (then mutated), `"Pay ${{ inputs.invoice.id }}: ${{ inputs.invoice.total }} ${{ nodes.lookup.output.nested }}"`, `"${{ nodes.route.outcome }}"`, `{ a: ["${{ inputs.none }}", "plain", 7] }` and `JSON.parse('{"__proto__":"${{ inputs.invoice.id }}","ok":1}')`; each alone, the seven `UNRESOLVED` strings (test-plan.md)
- **THEN** the results are `120`, `{ k: 1 }` (scope copy unchanged), `Pay inv-1: 120 {"k":1}`, `active`, `{ a: [null, "plain", 7] }` and an object with own keys `["__proto__", "ok"]`, `__proto__` `"inv-1"` and prototype `Object.prototype`; the seven refusals throw `InterpreterError` `INTERPRETER_REF_UNRESOLVED`; the first has `details.ref` `inputs.missing`; the `id.length` one lacks `inv-1`

### Requirement: Switch and end nodes finish without a tool
The `switch` runtime SHALL answer the successor of the case whose own key equals `on` (a number or boolean through `String`, any other value matches none), else `default`, with outcome the key or `default`; the `end` runtime SHALL answer `end.status` and the resolved `output` (`null` when absent).

#### Scenario: Switch cases and end outputs through the conformance kit
- **WHEN** `runConformance("switch", nodeRuntimeFor("switch"), cases)` gets the node `SW` (test-plan.md) with `inputs.k` `2`, `"gold"`, `true`, `null`, `{ a: 1 }`, `"constructor"` and with `inputs` `{}`; and `runConformance("end", nodeRuntimeFor("end"), cases)` gets `END_OUT` with `k` `"gold"`, `{ kind: "end", status: "completed" }` and `{ kind: "end", status: "failed" }`
- **THEN** every result has `ok: true` for these expectations: switch `{ output: null, outcome: "2", next: "two", end: null }`, `outcome: "gold"` with `next: "g"`, `outcome: "true"` with `next: "yes"`, `outcome: "default"` with `next: "dflt"` for the next three, error `INTERPRETER_REF_UNRESOLVED` for empty `inputs`; end `{ output: { id: "gold" }, outcome: null, next: null, end: { status: "completed" } }`, the same with `output: null`, and `end: { status: "failed" }` with `output: null`

### Requirement: A block calls its tool through the invoker
The `block` runtime SHALL check the resolved `with` against the block's `input` schema, call `ToolInvoker.invoke` once with `{ tool, args, nodeId, effectSeq: 0 }` and the `StepContext`, check the result against `output`, and map an invoker rejection to `INTERPRETER_TOOL_FAILED` without its message.

#### Scenario: A read block, with schema and tool failures
- **WHEN** the `block` runtime executes node `lookup` (`uses` `erp.lookup_vendor@1`, `with` `{ vendor_name: "${{ inputs.vendor }}" }`, `next` `route`) with `CTX("lookup")`, `inputs.vendor` `"Acme"`, a recording invoker answering `{ output: LOOKUP_OK }` and a recording gate; then, each alone, `inputs.vendor` `5`, an invoker answering `{ output: { status: "active" } }`, one rejecting `new Error("db password=hunter2")`, and `services.block` answering `undefined`
- **THEN** the first returns `{ output: LOOKUP_OK, outcome: null, next: "route", end: null }`, `executed` is `["lookup"]`, the invoker got one call, `deepEqual` to `{ call: { tool: "erp.lookup_vendor@1", args: { vendor_name: "Acme" }, nodeId: "lookup", effectSeq: 0 }, ctx: CTX("lookup") }`, the gate was not called; the others reject with `node` `lookup` and `INTERPRETER_INPUT_INVALID` (no invoker call), `INTERPRETER_OUTPUT_INVALID`, `INTERPRETER_TOOL_FAILED` (message lacking `hunter2`), `INTERPRETER_VERSION_NOT_RUNNABLE`

### Requirement: An effectful block runs inside the effect gate in every mode
For a block whose effect is not `read`, the `block` runtime SHALL call `EffectGate.before` in the step named after the node, invoke the tool only on the decision `invoke`, call `EffectGate.after` in the step `<node>#done`, and fail with `INTERPRETER_EFFECT_UNKNOWN` on `unknown`.

#### Scenario: Gate order, decisions and failures
- **WHEN** node `pay` (`uses` `erp.create_payment@1`, `next` `done`, resolved args `PAY_ARGS`) runs with context `CTX` on `ops` that tag each log entry with the running step's name, with a logging gate and invoker: in mode `mock` with the decision `{ action: "invoke", idemKey: "ik_1" }` and output `PAID`; in mode `live` with `{ action: "reuse", idemKey: "ik_1", result: { output: REUSED } }`; with `{ action: "unknown", idemKey: "ik_1" }`; with `NO_EFFECT_GATE`; and, with `invoke`, a gate whose `before` rejects `E_GATE`, one whose `after` rejects `E_GATE`, an invoker answering `{ output: { payment_id: "p" } }` and one rejecting `new Error("boom")`
- **THEN** with `CALL` the `ToolCall` of `pay`: the first logs exactly `pay: before(CALL, CTX)`, `pay: invoke(CALL, CTX + idemKey ik_1)`, `pay#done: after(CALL, CTX + idemKey ik_1, { output: PAID })`, returns `PAID` with `next: "done"`, `executed` `["pay", "pay#done"]`; the second logs `before`, `after` with the reused result, no `invoke`, returns `pay-0`; the third rejects `INTERPRETER_EFFECT_UNKNOWN` (`node` `pay`), logs only `before`, `executed` `["pay"]`; the fourth succeeds with `idemKey: null` in the invoker's context; the invalid output logs `after`, then rejects `INTERPRETER_OUTPUT_INVALID`; the rejecting `before` gives `INTERPRETER_TOOL_FAILED` (no invoke, `executed` `["pay"]`), the rejecting `after` and the rejecting invoker the same code (the invoker case with no `after`); no message holds `gate secret`

### Requirement: A wait sleeps in live mode and is skipped in mock mode
The `wait` runtime SHALL sleep through `WorkflowOps.sleep` in chunks of at most 86,400,000 ms in modes `live` and `stub`, and in mode `mock` not sleep and answer outcome `skipped`; `durationMs` SHALL convert weeks, days, hours, minutes and seconds (decimals only on seconds) to milliseconds and refuse other text, a duration over 366 days (31,622,400,000 ms) and any non-finite result with `INTERPRETER_INPUT_INVALID`.

#### Scenario: Sleeping, skipping and parsing durations
- **WHEN** `durationMs` gets `PT0S`, `PT1.5S`, `PT90M`, `P1W`, `P1DT2H3M4S`, `P366D` and, each alone, the nine `BAD_DURATIONS` (test-plan.md, the last three too large); the `wait` runtime (node id `w`, `next` `after`) executes `P2DT1H` in mode `live`, `PT90M` in `mock` and in `stub`, `PT0S` in `live`, and `P1Y` in `mock`, each on fresh `memoryWorkflowOps`
- **THEN** the conversions are `0`, `1500`, `5400000`, `604800000`, `93784000`, `31622400000`; the refusals throw `INTERPRETER_INPUT_INVALID` with `details.field` `duration`, the last three also `details.reason` `duration_too_large`; `live` gives `slept` `[86400000, 86400000, 3600000]` and `{ output: null, outcome: null, next: "after", end: null }`; `mock` gives `slept` `[]` and `outcome: "skipped"`; `stub` gives `slept` `[5400000]` and `outcome: null`; `PT0S` gives `slept` `[]`; each success has `executed` `["w", "w#wake"]`, and `P1Y` in `mock` rejects with `executed` `["w"]`

### Requirement: A run records one numbered row per node visit
`executeRun` SHALL move a `queued` run to `running`, visit nodes from `start` writing one `step_execution` row per node visit attempt (one attempt unless a post-hook retries) with `seq` 0, 1, 2 in row order, and finish the run at an `end` node, in steps `run:load`, `run:start`, the steps of each node (its id, `<id>#done`, `<id>#wake`, a hook step `<node>:<phase>:<label>` and, for an effectful block hook, `<node>:<phase>:<label>#done`, and `:r<attempt>` appended for a retried attempt) and `run:finish`; a replay SHALL reuse the numbers and call nothing already recorded.

#### Scenario: A run walks block, switch, block and end
- **WHEN** `startRun` (with `durable: null`, mode `mock`, `runId` `r_1`) and then `executeRun` on tagged `memoryWorkflowOps("r_1")` run flow `pay-once` (test-plan.md) with an invoker answering `LOOKUP_OK` then `PAID`, a gate answering `{ action: "invoke", idemKey: "ik_pay_1" }`, `erp.create_payment@1` `unsafe_to_retry: true`
- **THEN** the result is the stored run: `completed`, `terminalNode` `done`, `outputRef` `payloadDigest({ payment_id: "pay-1" })`, `startedAt` and `endedAt` `2026-11-02T10:00:00.000000Z`; `executed` is `["run:load", "run:start", "lookup", "route", "pay", "pay#done", "done", "run:finish"]`; `invokerFor` got `("mock", run)` once; `listSteps` gives the four rows of `PAY_ROWS`; the invoker's contexts are `CTX("lookup")` and `CTX("pay")` with `effect` `pay`, `unsafeToRetry` true, `idemKey` `ik_pay_1`

#### Scenario: Replay reuses the numbers and the recorded results
- **WHEN** the previous run captured every `runStep` result as `V` (eight values); `executeRun` runs again on the same store over `memoryWorkflowOps("r_1", V.slice(0, 4))` with fresh recording fakes, and over `memoryWorkflowOps("r_1", V)`
- **THEN** the four-value replay has `executed` `["pay", "pay#done", "done", "run:finish"]`, one fresh invoker call (`pay`), `listSteps` `deepEqual` to `PAY_ROWS` (`seq` 0 to 3) and returns the completed run; the eight-value replay executes nothing, calls neither invoker nor gate, keeps the rows and returns the recorded final run

### Requirement: A failing run ends failed with a RunError and leaks nothing
`executeRun` SHALL end a run `failed` with `error` `{ code, message, node }` when a node fails, an invoker is missing or a node is visited twice, store a failed visit as a `failed` row, keep raw tool errors out of every stored value, run nothing for a terminal run, and let any other `RunStore` rejection propagate unchanged, leaving the run row as last stored and retrying nothing.

#### Scenario: Node failures
- **WHEN** `executeRun` runs `pay-po` (no `po_number`); `pay-once` with the lookup invoker rejecting `E_SECRET`; `pay-once` with a lookup answering `BLOCKED` (ending at the failing end `rejected`); `pay-once` with the gate answering `{ action: "unknown", idemKey: "ik_pay_1" }`
- **THEN** each run is `failed`; `error.code`, `error.node` (also `terminalNode`) are `INTERPRETER_REF_UNRESOLVED` (message containing `inputs.po_number`), `pay`, with rows `lookup` and `route` `completed` and `pay` `failed` with that error and `inputRef` null, one invoker call, no gate call; `INTERPRETER_TOOL_FAILED`, `lookup`, and `JSON.stringify` of the run and its rows lacks `hunter2`; `FLOW_FAILED`, `rejected`, three rows, the last `failed` with that error, `outputRef` null; `INTERPRETER_EFFECT_UNKNOWN`, `pay`, the `pay` row `failed` with `idemKey` `ik_pay_1`, no `pay` invoker call, no `after`, no `pay#done`

#### Scenario: Run-level failures and nothing to do
- **WHEN** `executeRun` runs: version `spin`; `pay-nonext`; with `invokerFor` rejecting an `Error`; with `loadVersion` answering `null` and rejecting an `Error`, and `catalogueFor` rejecting an `Error`; with a lookup invoker that sets the run `cancelled` and rejects `CANCELLED`; with `getRun` rejecting `E`; as `T_B` for `T_A`'s completed run `r_1`; and again as `T_A`
- **THEN** the runs fail with `INTERPRETER_LOOP_LIMIT` at `spin` (one `completed` row), `NODE_RUNTIME_INVALID` at `lookup` (row `failed`), `INTERPRETER_NO_INVOKER` with `node` null and no rows (`executed` `["run:load", "run:start", "run:finish"]`), `INTERPRETER_VERSION_NOT_FOUND` (`executed` `["run:load", "run:finish"]`), and for the rejections that code, the message containing `load_failed` or `catalogue_failed` (not the error text), record `failed`; the `CANCELLED` case rejects with `CANCELLED` itself, writes no failed row, runs no `run:finish` and leaves the run `cancelled`; the `getRun` case rejects with `E` itself (`===`); `T_B`'s call rejects `InterpreterError` `INTERPRETER_VERSION_NOT_FOUND` with `details.reason` `run_missing`, `executed` `["run:load"]`, and `T_A`'s run is unchanged; the completed run is returned `deepEqual` to the stored record with `executed` `["run:load"]` and no invoker call

### Requirement: A run starts only by registry id and hash
`startRun` SHALL load the version through `loadVersion`, refuse a missing, `draft`, unsupported-kind, unknown-block or ill-typed-input start, or a load rejection, without storing a run, store a `queued` run owned by the version's team, enqueue `ursitoare.run` under `workflowIdOf(tenantId, runId)` (`tenantId:runId`), and answer the stored run for a known id.

#### Scenario: Refusals, enqueue and idempotence
- **WHEN** `startRun` gets, each alone with a recording `enqueue`: an unknown flow id; `pay-draft`; `rf-1-core`; `pay-missing`; `pay-once` with input `{ vendor: "Acme" }`; `pay-once` with `runId` `bad id`; then `pay-once` with `runId` `r_7` and `mocks: { lookup: {} }` as `T_A`, twice (the second with another valid input), once as `T_B`, once as `T_U`, once with no `runId` under `sequentialIds(0)`, once with `durable: null`, and once with `enqueue` rejecting `new Error("down")`, and with `loadVersion` and `catalogueFor` each rejecting
- **THEN** the refusals throw `InterpreterError` `INTERPRETER_VERSION_NOT_FOUND`; `INTERPRETER_VERSION_NOT_RUNNABLE` with `details.reason` `draft`; `INTERPRETER_KIND_UNSUPPORTED` with `details.kinds` `["llm.decide", "llm.extract"]`; `INTERPRETER_VERSION_NOT_RUNNABLE` with `details.reason` `block_missing`, `details.blocks` `["erp.unknown@1"]`; `INTERPRETER_INPUT_INVALID` with `details.path` `/`; `INTERPRETER_INPUT_INVALID` with `details.field` `runId`; none stores a run or calls `enqueue`, and the two rejections reject with the same error object; the `r_7` call returns the run `queued` with `lineageId` `r_7`, `ownerTeam` `finance`, `trigger` `test`, `inputRef` and `mocksRef` the digests of input and mocks, and `enqueue` got `("ursitoare.run", "tenant_a:r_7", ENQ("tenant_a", "r_7"))`; the second returns an equal record and `enqueue` got the same arguments again; the `T_B` call stores a second `r_7` (each reads only its own) and `enqueue` got `("ursitoare.run", "tenant_b:r_7", ENQ("tenant_b", "r_7"))`; `workflowIdOf("tenant_a", "r_7")` is `tenant_a:r_7` and `workflowIdOf("_t", "r_7")` is `_t:r_7`, which the `T_U` call enqueued under; no-id returns `runId` `run_00000000-0000-7000-8000-000000000000`; `durable: null` enqueues nothing; the rejecting enqueue makes `startRun` throw `INTERPRETER_UNBOUND`, leaving the run `failed` with that code and a message without `down`

### Requirement: The run workflow is durable
`registerRunWorkflow` SHALL register `ursitoare.run` once, `bindInterpreter` SHALL give it its dependencies, and `dbosWorkflowOps` SHALL run `executeRun` on U30's `runStep`, `durableSleep` and `currentWorkflowId`, so that a started run completes on a database; input whose `tenantId`, `runId` or `reviewProfile` is malformed (a tenant id, U31's run id grammar, `solo` or `team`) SHALL end the workflow `ERROR` with `INTERPRETER_INPUT_INVALID` and `details.reason` `workflow_input`, without reading or changing run data.

#### Scenario: A run on DBOS
- **WHEN** after `DBOS_SETUP` (test-plan.md) `startRun` starts `r_dbos_1` (`INPUT`, mode `mock`); `waitForRun` resolves; then `rt.enqueue(RUN_WORKFLOW, <id>, input)` for each of the three `BAD_INPUTS`; `rt.status` is polled for all
- **THEN** `r_dbos_1` is `completed`, its observer `after` calls for workflow id `W_A("r_dbos_1")` are `run:load`, `run:start`, `lookup`, `route`, `pay`, `pay#done`, `done`, `run:finish`, and its rows have `seq` 0 to 3; `rt.status(W_A("r_dbos_1"))` ends `SUCCESS`; each bad input ends `ERROR`, tenant A's `run` and `step_execution` rows unchanged; the second `registerRunWorkflow()` threw nothing

### Requirement: The conformance kit and waitForRun support the tests
`runConformance` SHALL run each case with memory ops and report `{ name, ok, detail }` in case order, `ok` false with a `detail` on a wrong outcome, a wrong or missing error or an unexpected error; `waitForRun` SHALL resolve once the run's state is listed and reject at the timeout.

#### Scenario: Kit verdicts and a bounded wait
- **WHEN** `runConformance("switch", R, cases)` runs `R` (test-plan.md) on five cases expecting: that outcome; `next` `d`; error `INTERPRETER_REF_UNRESOLVED` on a resolving scope; that error on an empty scope; `INTERPRETER_INPUT_INVALID` on an empty scope; then a runtime throwing `new Error("boom")` expecting an outcome; `waitForRun` on a `queued` run with `["completed"]` and timeout 100, and on another run which the test transitions to `completed`
- **THEN** the verdicts are `ok` true, false (`detail` containing `x` and `d`), false (containing `INTERPRETER_REF_UNRESOLVED`), true, false (containing both codes), false (starting `unexpected error`); the first wait rejects with a message containing the run id and `queued`; the second resolves `completed`

### Requirement: An effectful block runs inside the effect gate in every mode — regression 1
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: task 2.3: gate-step test does not observe the active durable step
- **WHEN** the block runtime runs node pay with an effectful tool, a gate answering { action: "invoke", idemKey: "ik_1" } and an invoker answering PAID, on WorkflowOps that record the running step
- **THEN** the gate and invoker calls are logged with that step, exactly `pay: before(CALL, CTX)`, `pay: invoke(CALL, CTX + idemKey ik_1)` and `pay#done: after(CALL, CTX + idemKey ik_1, { output: PAID })`, and executed is ["pay", "pay#done"].

### Requirement: A failing run ends failed with a RunError and leaks nothing — regression 1
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Copied interpreter errors are remapped as tool failures
- **WHEN** a step of a node runtime rethrows a value whose code is an InterpreterErrorCode but which is not an instance of Error, as a replayed copy of a recorded step error may be
- **THEN** the visit and the block runtime keep that code, node and details in the failed row and the run error instead of mapping the value to INTERPRETER_TOOL_FAILED.

### Requirement: An invoker that authorizes is asked before the intent
When `services.invoker.authorize` exists, `blockRuntime` SHALL call it inside the node's first step, after `prepare()` and before `effects.before`, with `{ ...ctx, taint: services.inputTaint?.() ?? ctx.taint }`, call `invoke` with `authorization` set to its answer, return the step value `{ output, decisionId }` (read) or `{ output, idemKey, decisionId }` (effect), and call `services.decided?.(decisionId)` after the step returned, fresh or replayed; a throw of `authorize` SHALL end the step before `effects.before` and `invoke`. Without `authorize` the calls, contexts and step values SHALL be exactly M5's and `decided` SHALL not be called. `INTERPRETER_TOOL_DENIED` SHALL be in `InterpreterErrorCode` and in `INTERPRETER_ERROR_CODES` (the list `toInterpreterError` accepts, `errors.ts:19-42`), so a plain object carrying it is an `InterpreterError`; a replayed failed step stays `dbos_failed` until PR #84 merges (M5 D21), and no row here replays one.

#### Scenario: Order, values, denial, replay and the unchanged M5 path
- **WHEN** `blockRuntime.execute` runs over `memoryWorkflowOps`, a gate answering `invoke` with `ik_pay_1` and an invoker with `authorize` answering `{ decisionId: "dec_1", permit: P }` for `pay` (`inputTaint` `() => ["extracted"]`) and `dec_2` for `lookup` (no `inputTaint`, no `ctx.taint`); then `authorize` rejects with `INTERPRETER_TOOL_DENIED` `{ reason: "policy", decisionId: "dec_3" }`; then `pay` replays over its recorded values; then an invoker without `authorize` runs both nodes
- **THEN** `pay` records `authorize`, `before`, `invoke`, `after` in steps `pay` and `pay#done`; `authorize` got `{ ...CTX("pay"), taint: ["extracted"] }`, `invoke` got `{ ...CTX("pay"), idemKey: "ik_pay_1", authorization: { decisionId: "dec_1", permit: P } }`, the first value is `{ output: PAID, idemKey: "ik_pay_1", decisionId: "dec_1" }` and `decided` got `"dec_1"` once; `lookup`'s value is `{ output: LOOKUP_OK, decisionId: "dec_2" }` with `taint` undefined in its `authorize` ctx; the denial rejects with that error, with only `authorize` called (no `before`, `invoke`, `decided`); the replay calls nothing and `decided` gets `"dec_1"`; the invoker without `authorize` gets contexts with no `authorization`, `taint` or `approvals` member, records `LOOKUP_OK` and `{ output: PAID, idemKey: "ik_pay_1" }`, and `decided` is never called; `toInterpreterError` of an object with code `INTERPRETER_TOOL_DENIED` is an `InterpreterError`

### Requirement: A block hook is authorised as a hook call
`blockHookRunner` SHALL, when `services.invoker.authorize` exists, call it in the hook's first step after its arguments are checked and before `effects.before` (before the invoker for a `read` hook) with `{ ...step, attempt: hctx.attempt, hook: { phase, label }, taint: services.argsTaint?.(placement.hook.with) ?? ["untrusted"] }`, pass the answer to `invoke`, and leave U43's `HookRun` step value unchanged. An `INTERPRETER_TOOL_DENIED` from `authorize` SHALL fail the node whatever `on_error` says; any other failure of `authorize` SHALL be `HOOK_ERROR` with reason `tool_failed`. `pipeline.ts` SHALL give every hook `argsTaint` = `valueTaint` of the value over that hook's `HookTaintScope`.

#### Scenario: Taint of a hook's arguments, the default and the denial
- **WHEN** `blockHookRunner.run` runs for `notify` (`slack.post_message@1`, send, slot 1, attempt 1) over a recording invoker with `authorize` and gate: with no `argsTaint`; with `argsTaint` answering `["extracted"]`; with `authorize` rejecting `INTERPRETER_TOOL_DENIED` under `on_error` `fail` and `continue`; with `authorize` rejecting `Error("db down")` under both; and with an invoker without `authorize`
- **THEN** the calls are `authorize`, `before`, `invoke`, `after`; `authorize` got `hook: { phase: "post", label: "notify" }`, `attempt: 1` and `taint` `["untrusted"]` (first run) or `["extracted"]` (second), `argsTaint` was called once with the hook's `with` object, the step value is U43's `HookRun` without `decisionId`; both denials reject with `INTERPRETER_TOOL_DENIED` and call neither `before` nor `invoke` nor `after`; `db down` rejects `HOOK_ERROR` `{ hook: "pay:post:notify", reason: "tool_failed" }` under `fail` and is a failed entry under `continue`; the invoker without `authorize` records U43's calls and contexts exactly

### Requirement: Rows carry the decision id
`visitNode` SHALL give `NodeServices.inputTaint` (the effective input taint of the attempt so far, the labels its final row would carry) and `decided`, write `policyDecisionId` on the attempt's final row from `decided` (the `started` row and an attempt without a node authorization carry `null`), and, when nothing was `decided` for the attempt, use the `details.decisionId` of its error unless the error has `details.hook` (a denied node call); a hook's decision SHALL not be passed to `decided` and never becomes the row's id. A replay over recorded step values SHALL write the same ids; a mock run SHALL write `null`.

#### Scenario: Fresh, replayed, denied and mock rows
- **WHEN** `read-then-pay` (`invokeRunVersion`, mode `live`, run `r_1`) runs through `executeRun` on the memory store with an invoker whose `authorize` answers `dec_<node>`; again over `memoryWorkflowOps("r_1", V)` for the seven recorded values and for the first four; with `authorize` rejecting at `pay` with `{ reason: "policy", decisionId: "dec_deny" }` and with `{ reason: "tool_unbound" }`; and in mode `mock` with `createMockInvoker({ lookup: [{ output: LOOKUP_OK }], pay: [{ output: PAID }] })`
- **THEN** the final rows of `lookup`, `pay` and `done` have `policyDecisionId` `dec_lookup`, `dec_pay` and `null`, every `started` write has `null`, both replays leave the same rows, the `policy` run ends `failed` with error `{ code: "INTERPRETER_TOOL_DENIED", message: 'tool call of "pay" is not permitted (policy)', node: "pay", details: { reason: "policy", decisionId: "dec_deny" } }` and a `pay` row `failed` with `dec_deny`, the `tool_unbound` run's `pay` row has `null`, and the mock run's `executed` list is `["run:load", "run:start", "lookup", "pay", "pay#done", "done", "run:finish"]`, its `lookup` and `pay` step values are `LOOKUP_OK` and `{ output: PAID, idemKey: "ik_pay_1" }` (the gate answers `ik_pay_1`) and every `policyDecisionId` is `null`

### Requirement: executeRun hands the path's approvals to every call
`executeRun` SHALL keep the nodes it has visited as `PathStep`s (`nodeId`, `kind`, `state` `completed`, `outcome`, `output`), pass `approvalsOnPath` of the path so far as `approvals` of each visit, and `visitNode` SHALL put it on `StepContext.approvals` of the context it builds, which every node call and hook call derives from, when the run's `invoker` has `authorize` (`[]` with no `human.approval` visit); without `authorize` the context SHALL have no `approvals` member, as in M5.

#### Scenario: A path through an approval node
- **WHEN** `executeRun` runs the flow `lookup -> approval -> pay -> done` of `test-plan-runs.md` § Interpreter rows (the `approval` node of kind `human.approval` served by a stub runtime answering outcome `approved`, output `{ approver: "bob" }`), then the same with outcome `rejected`, each with a recording invoker that has `authorize`, then with outcome `approved` and a recording invoker without `authorize`
- **THEN** the `authorize` contexts show `approvals` `[]` at `lookup` and at `pay` `[{ nodeId: "approval", decision: "approved", approver: "bob" }]` and `[{ nodeId: "approval", decision: "rejected", approver: "bob" }]`; the invoker without `authorize` gets contexts with no `approvals` member at `lookup` and `pay`

### Requirement: The version loader marks a stale version
`registryVersionLoader(pool)` SHALL add the member `stale: true` to the `LoadedVersion` it answers when `isValidationStale(state, validatorVersionOf(...))` is true, read in the loader's transaction (the `withTenantTx` that runs `getVersion`), and SHALL leave the member out for a current version and a draft, so the shape its frozen test deep-equals is unchanged; it SHALL still answer `null` for an unknown version, flow or tenant.

#### Scenario: The loader marks NULL and older rows, and only those
- **WHEN** the rows L1 to L9 of `test-plan.md` § Loader rows run on the `pay-once` versions of `seedMockRunFlows`, setting `validator_version` and `state` by owner SQL between loads
- **THEN** L1 (stored by the seed, 2) deep-equals `{ flowId, hash, state: "validated", ownerTeam: "finance", flow }` with no own `stale` member; L2 (NULL) and L3 (1) deep-equal the same plus `stale: true`; L4 (2) and L5 (3) have no `stale`; L6 (`reviewed`, NULL) has `state` `"reviewed"` and `stale: true`; L7 (the draft, NULL) has `state` `"draft"` and no `stale`; L8 (unknown hash, unknown flow, tenant B) is `null`; L9 (the owner renamed the `validator_version` column, so the extra read fails) rejects with the database error `42703` and answers no record, so a failed read never yields a version without `stale`

### Requirement: A stale version is refused at run start
After the draft check and before the node-kind, block and input checks, `startRun` SHALL refuse a version whose loaded record has `stale === true` with `InterpreterError` `INTERPRETER_VERSION_NOT_RUNNABLE`, the message `flow "<id>" version "<hash>" was validated by an older validator; validate it again`, `node` null and `details` `{ reason: "validation_stale" }`, without storing a run or calling `enqueue`; a version without `stale` SHALL start as before. A run already stored is not affected: `executeRun` and the invoke path load the same record and never read `stale`.

#### Scenario: startRun refuses a stale version and starts a current one
- **WHEN** `startRun` runs the rows S1 to S6 of `test-plan.md` § Start rows over a memory run store and a recording `enqueue`
- **THEN** S1 (stale, `validated`) and S2 (stale, `reviewed`) throw `INTERPRETER_VERSION_NOT_RUNNABLE` with the message above and `details` `{ reason: "validation_stale" }`; S3 (stale, `draft`) throws with `details` `{ reason: "draft" }`; S4 (no `stale`) returns the run `queued`; S5 (stale, ill-typed input) and S6 (stale, an unsupported node kind) throw the same `validation_stale` error; after S1, S2, S3, S5 and S6 `getRun` finds no run and `enqueue` was called once, for S4

### Requirement: Validating again makes a stale version runnable
The test-run route `POST /api/v1/flows/{flowId}/versions/{hash}/test` and the dry-run route `.../dry-run` SHALL answer a stale version 422 `OPERATION_REFUSED` with `details` `{ reason: "version_not_runnable", cause: "validation_stale" }` through the existing `mapStartRunError`, store no run, and, after `POST .../validate` on that version, answer the same request 202.

#### Scenario: Stale versions are refused by both routes until the author validates again
- **WHEN** the steps R0 to R6 of `test-plan.md` § Round-trip rows run on a server with the policy point, the flow routes, the test-run route and the dry-run route, as alice (author of `finance`) on the validated `pay-once` version
- **THEN** R0 is 202 `queued` in `mock` mode; with `validator_version` NULL (R1, R2) and 1 (R3) both routes answer 422 `OPERATION_REFUSED` `Operation is refused` with `details` `{ reason: "version_not_runnable", cause: "validation_stale" }` and the run table still holds 1 run; R4 (`POST .../validate`) is 200 with `version.state` `"validated"`, `validationOk` true and the column at 2; R5 and R6 answer 202 (`mock`, then `stub` mode) and the run table holds 3 runs

### Requirement: A failing validation does not make a stale version runnable
A non-draft version that is stale and fails a new validation SHALL keep its state (a `tested` or `reviewed` version does), its NULL or older `validator_version` and its `stale` mark, and `startRun` SHALL still refuse it with `validation_stale`; only a passing validation SHALL stamp the current validator and make it runnable.

#### Scenario: A tested version that fails validation is still refused, and a passing validation releases it
- **WHEN** the rows H0 to H4 of `test-plan.md` § Hole rows run: the `pay-once` version `V` is forced to `tested` with a NULL `validator_version` by owner SQL, `startRun` loads through `registryVersionLoader`, and `validateVersion` runs with `emptyCatalogue` (H1) and then with the test catalogue (H3)
- **THEN** H0 and H2 reject with `INTERPRETER_VERSION_NOT_RUNNABLE` and `details` `{ reason: "validation_stale" }`; H1 answers `state` `"tested"`, `validationOk` false and `validatorVersionOf` `null`, and the loader record has `state` `"tested"` and `stale: true`; H3 answers `tested`, `validationOk` true and 2, and the loader record has no `stale`; H4 returns a run `queued`

### Requirement: A failed call keeps its allow decision on the step row — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: A failed call keeps its allow decision on the step row
- **WHEN** a block node's call is authorized (an allow decision row is written for it) and the call then fails before the node's step returns: an upstream HTTP 5xx, a not_json body, a token or send failure, or an output that fails the block's schema
- **THEN** the node's final failed step row carries that node's allow decision id as policyDecisionId, as a completed row and a denied row do; the INTERPRETER_TOOL_FAILED error details stay { stage, reason?, status? } with no decisionId added; a hook decision never becomes the row's id; a replay writes the...
