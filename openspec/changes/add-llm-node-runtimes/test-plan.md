# Test plan: add-llm-node-runtimes

Every value below was run on a scratch implementation of this change on main@65a542e3 (Node 24.22.2, embedded Postgres, DBOS through `main`): rows E, R, B, F, S, X, L and the step-column rows gave exactly the values printed, and the moved `kind_unsupported` rows ran with `AWAIT_APPROVAL`. Only `pnpm run test <path>` runs anything. Test files and `test/support/llm-runtime/fixtures.ts` import types from `src/interpreter/types.ts` and values from the file their header names.

## Fixtures (`test/support/llm-runtime/fixtures.ts`)

- `PIN`: `{ ref: "default@production", profileName: "default", profileAlias: "production", profileVersion: 1, modelAlias: "haiku-fast", modelVersion: 1, providerId: "claude", model: "claude-haiku", snapshot: "haiku-2026-12-01", region: "eu", price: { inputMicrosPerMtok: 1000000, outputMicrosPerMtok: 5000000, currency: "USD" }, params: { temperature: 0, max_tokens: 256 }, schemaRetries: 2, onJournalMismatch: "fail" }`; `PINS` = `{ v: 1, profiles: { "default@production": PIN } }`.
- `EX`: `{ kind: "llm.extract", input: { text: "${{ inputs.text }}" }, instructions: "Extract the vendor.", output_schema: { type: "object", properties: { vendor: { type: "string" } }, required: ["vendor"] }, next: "done" }`. `GEN`: `llm.generate`, `input` `{ topic: "${{ inputs.topic }}" }`, `instructions` `Write a one-line summary.`, `output_schema` an object with the string `summary` (required), `next` `done`. `DEC`: `llm.decide`, `input` `{ status: "${{ inputs.status }}" }`, `instructions` `Reject blocked vendors.`, `outcomes` `["approve", "reject"]`, `cases` `{ approve: "pay", reject: "stop" }`, `abstain_outcome` `reject`. `DECIDE_SCHEMA`: `{ type: "object", properties: { outcome: { enum: ["approve", "reject"] }, rationale: { type: "string" } }, required: ["outcome", "rationale"], additionalProperties: false }`. `LOOKUP`: the `block` node `erp.lookup_vendor@1`.
- `ONE_LLM`: flow `one-llm`, `inputs` an object with the required string `text`, `start` `ex`, nodes `ex` (`EX`) and `done` (`end`, `completed`, `output` `{ vendor: "${{ nodes.ex.output.vendor }}" }`). `RF1` is `loadTestFlow("rf-1-core")`; `loadTestCatalogue()` is its catalogue.
- `AWAIT_APPROVAL`: flow `await-approval`, `inputs` an object with the required string `vendor`, `start` `lookup`, nodes `lookup` (`block` `erp.lookup_vendor@1`, `with` `{ vendor_name: "${{ inputs.vendor }}" }`, `next` `approval`), `approval` (`human.approval`, `assignee_role` `approver`, `summary` `Approve vendor ${{ inputs.vendor }}`, `timeout` `PT1H`, `cases` `{ approved: "done", rejected: "rejected", timeout: "rejected" }`), `done` and `rejected` (`end`, `completed`); it validates with no error and no warning against `loadTestCatalogue()`. `LOOKUP_OK` is `{ vendor_id: "v1", status: "active" }`.
- `scriptedPort(answers)` answers call `n` with `responseRef` `resp:<n>`, `callId` `call:<n>`, `usage` null, `reused` false, `costMicros` and `snapshotReported` and `decisionId` of the answer (null when absent), `currency` `USD` when a cost is given; `text` returns the answer text; `calls` records every `LlmCall`. `stepCtx(kind, mode)` is a `StepContext` of tenant `tenant_a`, run `conformance`, node `node_under_test`, attempt 1, principal `{ userId: "u_conformance", kind: "human" }`. `llmServices({ port, pins, inputs, taint, ownerTeam })` builds `NodeServices` whose `ops.runStep` records the step name and stores the JSON copy of each value, and whose `pin(ref)` reads `pins` by own key; it answers `steps` and `stored`.

## Call rows (runtime executed directly, `inputs` as shown)

| Row | Node, mode, inputs | Answer | Fixed results |
|---|---|---|---|
| E1 | `EX`, stub, `{ text: "Acme invoice" }` | `{"vendor":"Acme"}`, cost 303, reported `haiku-2026-12-01-b` | the call: `tenant` `{ tenantId: "tenant_a", reviewProfile: "solo" }`, `runId`, `lineageId`, `flowId` `conformance`, `ownerTeam` `""`, `nodeId` `node_under_test`, `kind` `llm.extract`, `mode` `stub`, `principal`, `stepAttempt` 1, `schemaAttempt` 1, `pin` `PIN`, `system` and `messages` of the spec, `maxTokens` 256, `temperature` 0, `jsonSchema` `EX.output_schema`, `taint` `["untrusted"]`; the stored value `{ responseRef: "resp:1", usage: null, snapshotReported: "haiku-2026-12-01-b", costMicros: 303, currency: "USD", callId: "call:1", decisionId: null, reused: false }` |
| E2 | `GEN`, stub, `{ topic: "Q3" }` | `{"summary":"Q3 is up."}` | `system` `Write a one-line summary.\n\nReply with one JSON object that matches the output schema and nothing else.`, content `{"topic":"Q3"}`; outcome `output` `{ summary: "Q3 is up." }`, `outcome` null, `next` `done`, `llm` with `snapshotReported`, `costMicros`, `currency` all null |
| E3 | `DEC`, stub, `{ status: "blocked" }` | `{"outcome":"reject","rationale":"Blocked vendor."}` | `system` `Reject blocked vendors.\n\nChoose exactly one outcome from: approve, reject. Reply with one JSON object {"outcome": <one of them>, "rationale": <one short sentence>} and nothing else.`, `jsonSchema` `DECIDE_SCHEMA`, content `{"status":"blocked"}`; `output` the answer, `outcome` `reject`, `next` `stop` |
| E4 | `EX`, mock, `{ text: "Acme invoice" }`, no pin in `pins` | `{"vendor":"Acme"}` | `pin` null, `maxTokens` 1024, no `temperature` key; outcome `{ output: { vendor: "Acme" }, outcome: null, next: "done", end: null }` |

## Retry rows (`EX`, `GEN` or `DEC`, stub, `PIN` with the row's `schemaRetries`)

| Row | Retries | Answers | Result |
|---|---|---|---|
| R1 | 2 | `not json`; then a fence: three backticks and `json`, a line break, `{"vendor":"Acme"}`, a line break, three backticks | success, `{ vendor: "Acme" }`, two calls (spec) |
| R2 | 2 | `{"vendor":5}` three times | `{ attempts: "3", path: "/vendor", keyword: "type" }`; the third call holds five messages |
| R3 | 0 | `{"vendor":5}` | `{ attempts: "1", path: "/vendor", keyword: "type" }`, one call |
| R4 | 2 | `DEC`: `{"outcome":"maybe","rationale":"r"}` three times | `{ attempts: "3", path: "/outcome", keyword: "enum" }` |
| R5 | 9 | `{"vendor":5}` eight times | six calls, `attempts` `6` |
| R6 | 0 | three backticks, a line break, three backticks | `{ attempts: "1", path: "/", keyword: "parse" }` |
| R7 | 2 | `EX`: `{"vendor":"A\u0000"}` three times (a valid answer that `payloadDigest` refuses) | `{ attempts: "3", path: "/", keyword: "payload" }`, three calls |
| R8 | 0 | `GEN` with `output_schema` `{ type: "object", additionalProperties: { type: "integer" } }`: `{"\ud800x":"s"}` | `{ attempts: "1", path: "/", keyword: "type" }` (AJV's path is `/\ud800x`, not well formed) |

## Budget rows (`EX` with `budget`, stub, `PIN` with `schemaRetries` 2; `bad` is `{"vendor":5}`, `ok` is `{"vendor":"Acme"}`)

B1 `{ max_calls: 1 }`, `[bad]`; B2 `{ max_cost_micros: 100 }`, `[ok at cost 300]`; B3 `{ max_cost_micros: 300 }`, `[bad at cost 300]`; B4 `{ max_cost_micros: 0 }`, `[ok]`; B5 `{ max_cost_micros: 100 }`, `[bad, ok]` with no cost. Results are those of the spec; the calls made are 1, 1, 1, 0, 2.

## Failure rows (`EX`, stub, `inputs` `{ text: "Acme invoice" }`)

F1 `pins` empty, port `scriptedPort([ok])`; F2 pins `PIN`, no port; F3 port rejecting `new Error("provider said secret-text")`; F4 port rejecting `new InterpreterError("INTERPRETER_LLM_DENIED", "denied", null, { reason: "policy", decisionId: "pd_1" })`: the same error comes out (its `node` is set by the visit); F5 a port whose `text` rejects `INTERPRETER_LLM_FAILED` `{ reason: "response_missing" }`; F6 `scriptedPort([ok with decisionId pd_7])` and `services.decided` recording; F7 `toInterpreterError({ code })` for the five codes and `INTERPRETER_LLM_NOPE`.

## Run rows (`startRun` then `executeRun` on the memory store, `loadVersion` answering `ONE_LLM` as `finance`, input `{ text: "Acme invoice" }`, `runId` `r_1`)

X1 mode stub, `pinsFor` answering `PINS`, port `scriptedPort([ok at cost 303 with decisionId pd_7])`: `pinsFor` got `(T, flowId, [{ nodeId: "ex", field: "profile", text: "default@production" }])`; the call has `runId` `r_1`, `mode` `stub`, `taint` `[]`, `ownerTeam` `finance`. X2 a port rejecting `INTERPRETER_LLM_DENIED` `{ reason: "policy", decisionId: "pd_9" }`: the run's `error` is `{ code, message, node: "ex", details: { reason: "policy", decisionId: "pd_9" } }` and the rows are `ex:failed`. X3 `llmFor` absent. X4 mode mock, mocks `{}`, `llmFor` answering `scriptedPort([ok])`, `invokerFor` throwing when asked: the run completes and `invokerFor` was not called.

## Start rows (`startRun` on `RF1`, the rig of `src/interpreter/start.test.ts`, `T_A`, input `{ invoice_id: "inv-1" }`)

S1 mock, `pinsFor` throwing when called; S2 stub, `runId` `r_8`, `pinsFor` answering `PINS`; S3 stub, no `pinsFor`; S4 live, `pinsFor` throwing an `Error` with `details` `{ nodeId: "classify", ref: "default@production" }`; S5 stub on `pay-code` (no LLM node), `pinsFor` throwing when called: the run is stored with no `pins`; S6 stub, input `{}`, `pinsFor` throwing as in S4 (`nodeId` `extract`).

## Schema rows (`validateFlow(RF1 with the classify node patched, loadTestCatalogue())`)

L1 `budget: 3`; L2 `budget: { max_calls: 11 }`; L3 `{ max_calls: 0 }`; L4 `{ max_cost_micros: -1 }`; L5 `{ max_tokens: 5 }`; L6 `abstain_outcome: ""`; L7 `abstain_outcome: "x"` with `budget: { max_cost_micros: 0 }`. Results are those of the spec (L7: `errors` `[]`).

## Step rows (database and memory store; `r_1` created at `2026-10-25T23:59:59.500Z`)

`LLM_OK` = `{ modelAlias: "haiku-fast", snapshotResolved: "haiku-2026-12-01", snapshotReported: "haiku-2026-12-01-b", costMicros: 3000000005, currency: "USD" }`. The step `extract` (kind `llm.extract`, seq 0) is written `started` then `completed` with `LLM_OK`; `plain` (kind `block`, seq 1) has none. `LLM_BAD` (each on `extract` of `r_2`): currency `usd`; `modelAlias` `""`; `modelAlias` of 65 characters; `snapshotResolved` of 129 characters; `costMicros` -1; `costMicros` 1.5; `costMicros` 9007199254740992; `costMicros` null with `currency` `USD`; `snapshotReported` `a\u0000b`.

## Route rows (the harness of `src/api/test-run-refusals.test.ts`)

`await-approval` is saved (`createFlow`, `saveFlowVersion` as JSON text, `validateVersion`) by the test as alice and posted with input `{ vendor: "Acme" }` and mocks `{ lookup: [{ output: LOOKUP_OK }] }`: 422 `OPERATION_REFUSED` `{ reason: "kind_unsupported", kinds: ["human.approval"] }`, no run, no `enqueue`. The validated `rf-1-core` (`seedMockRunFlows`) posted last with its four block mocks and input `{ invoice_id: "inv-1" }` is not 422 `OPERATION_REFUSED` with that reason. `start.test.ts`: `VERSIONS` gains `await-approval`; `startRun` on it throws `INTERPRETER_KIND_UNSUPPORTED` with `details.kinds` `["human.approval"]`.
