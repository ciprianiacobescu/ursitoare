## Purpose

Mock-mode runs of LLM flows: the test route's checks of LLM mocks, the wiring of the mock port in `main`, and the refusal of hooks on LLM nodes.

## ADDED Requirements

### Requirement: The test route runs a flow with LLM nodes in mock mode only with LLM mocks that fit
`POST /api/v1/flows/{flowId}/versions/{hash}/test` SHALL run `checkMocks` before `startRun`, so a flow with `llm.*` nodes is accepted only when each reachable LLM node has a mock list that fits its output schema, and is otherwise refused 422 `TEST_MOCK_MISSING` or `TEST_MOCK_INVALID` before any run exists.

#### Scenario: A flow with LLM nodes runs in mock mode and needs its LLM mocks
- **WHEN** alice posts the validated version of `rf-1-core` with input `{ invoice_id: "inv-1" }` and `LLM_MOCKS`; then with the four block mocks only (`fetch_invoice`, `lookup_vendor`, `pay`, `notify_rejection`); then with `LLM_MOCKS` whose `extract` is `[{ output: { vendor_name: 5 } }]`
- **THEN** the first answers 202 with a `run.id`, one run row `queued` in mode `mock` with no `pins` and one `enqueue` call; the second 422 `TEST_MOCK_MISSING` with message `A block node has no mock` and `details.nodes` `["classify", "extract"]`; the third 422 `TEST_MOCK_INVALID` with `details.problems` `[{ nodeId: "extract", index: 0, reason: "schema", detail: "/ required" }]`; the last two store no run

### Requirement: rf-1-core runs in mock mode and main wires the mock port
When `main` starts without egress configuration, `llmFor` SHALL answer `mock` runs through `testRunLlm(store)` and refuse `stub` and `live` with `INTERPRETER_NO_LLM`, and `pinsFor` SHALL be unset, so a mock run of a flow with LLM nodes completes through the test route and a stub or live start is refused `llm_unavailable`.

#### Scenario: rf-1-core completes in mock mode through memory and through main
- **WHEN** `startRun` and `executeRun` run `rf-1-core` in mode `mock` on the memory store with `LLM_MOCKS` and input `{ invoice_id: "inv-1" }`; then the same through `POST /api/v1/flows/rf-1-core/versions/<hash>/test` on `main` with a database and DBOS, polled with `waitForRun`; then a stub-mode start through `main` with no egress configuration
- **THEN** both runs are `completed` with seven rows `fetch_invoice`, `extract`, `lookup_vendor`, `normalize`, `classify`, `pay`, `done` of `seq` 0 to 6, every row with no `llm` member and `policyDecisionId` null; the `taint` of the rows is `[]`, `["untrusted"]`, `["extracted"]`, `["extracted"]`, `["extracted"]`, `["extracted"]`, `["extracted"]`; `extract` stores input `{ text: "Invoice inv-1 from Acme: total 120.50 USD, due 2026-12-31" }`, `classify` stores outcome `auto_approve` and input `{ amount: 120.5, is_large: false, vendor_status: "active" }`; the stub start is refused `INTERPRETER_VERSION_NOT_RUNNABLE` `llm_unavailable`
