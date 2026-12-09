# Test plan: add-llm-mock-runs

Every value below was run on a scratch implementation of U68 and this change on main@65a542e3 (Node 24.22.2, embedded Postgres, DBOS through `main`): the `checkMocks` cases, rows P, H and F8, the `rf-1-core` runs through memory and through `main`, and the route answers gave exactly the values printed. Only `pnpm run test <path>` runs anything. Test files import the names under test from the file their header names in `proposal.md`.

## Fixtures

- `test/support/llm-runtime/mock-fixtures.ts` (this unit): `LLM_MOCKS`: `fetch_invoice` `[{ output: { invoice_id: "inv-1", vendor_name: "Acme", raw_text: "Invoice inv-1 from Acme: total 120.50 USD, due 2026-12-31" } }]`; `extract` `[{ output: { vendor_name: "Acme", amount: 120.5, currency: "usd", due_date: "2026-12-31" } }]`; `lookup_vendor` `[{ output: { vendor_id: "v1", status: "active" } }]`; `classify` `[{ output: { outcome: "auto_approve", rationale: "Active vendor and a small amount." } }]`; `pay` `[{ output: { payment_id: "pay-1", status: "paid" } }]`; `notify_rejection` `[{ output: { message_id: "m1" } }]`. `PORT_MOCKS` = `{ extract: [{ output: { vendor: "Acme" } }, { error: { code: "E_DOWN", message: "secret-text" } }] }`.
- Taken from `add-llm-node-runtimes` (`test/support/llm-runtime/fixtures.ts`): `ONE_LLM` (flow `one-llm`, `inputs` an object with the required string `text`, `start` `ex`, nodes `ex`, an `llm.extract` with `output_schema` an object with the required string `vendor`, and `done`, an `end`); `scriptedPort`, `llmServices`, `stepCtx`, `EX`. `RF1` is `loadTestFlow("rf-1-core")`; `loadTestCatalogue()` is its catalogue.

## Mock check cases (`checkMocks(RF1, loadTestCatalogue(), m)`)

M1 `LLM_MOCKS`; M2 `LLM_MOCKS` without `extract` and `classify`; M3 `extract` `[{ output: { vendor_name: 5 } }]`; M4 `classify` `[{ output: { outcome: "maybe", rationale: "r" } }]`; M5 `classify` `[{ error: { code: "E_LLM", message: "down" } }]`; M6 `extract` `[]`. Results are those of the spec.

## Mock port rows

P1 `createMockLlmPort(PORT_MOCKS).call({ nodeId: "extract", stepAttempt: 1 })` then `text` twice; P2 attempt 2; P3 attempt 3; P4 node `ghost`; P5 `testRunLlm(store)` for `stub` and `live` with `r_1` (mode mock, mocks `PORT_MOCKS`); P6 `("mock", r_2)` where `r_2` has `mocksRef` null, then `call`; P7 `globalThis.fetch` replaced by a counter that throws, during P1 to P6. `r_1` also answers `("mock", r_1)` with `call` for `extract` 1 and `text` `{"vendor":"Acme"}`. An `INTERPRETER_LLM_FAILED` mock failure has the message `mock <reason>`.

## Hook rows (`ONE_LLM`, mode mock, a worker sandbox, `invokerFor` recording tools, `llmFor` a `scriptedPort` answering `{"vendor":"Acme"}`; `startRun` with `mocks` `{}`)

H1 no hook; H2 `ex` with `pre: [AUDIT]`; H3 flow `hooks: [{ id: "audit", match: { nodes: ["ex"] }, pre: AUDIT }]`; H4 `pre: [{ id: "tag", kind: "code", source: "return;" }]`; H5 the same as `post`; H6 `post: [AUDIT]`. `AUDIT` is `{ id: "audit", kind: "block", uses: "invoices.get@1", with: { invoice_id: "i1" } }`. The failed run's `error` is `{ code: "INTERPRETER_LLM_FAILED", message: "llm call failed", node: "ex", details: { reason: "hooks_unsupported" } }`. F8: `llmServices({ port, pins: { "default@production": PIN }, inputs: { text: "Acme invoice" } })` with `hooks` set on the returned `services` to a double whose `pre` and `post` throw when called; `llmExtractRuntime.execute(EX, stepCtx("llm.extract", "stub"), services)` rejects, `port.calls` is empty and the recorded steps are `[]`.

## Whole-flow rows

`rf-1-core` in mode mock, `LLM_MOCKS`, input `{ invoice_id: "inv-1" }`, memory store with `testRunLlm(store)` as `llmFor`, `testRunInvokers(store)` as `invokerFor`, a worker sandbox and `NO_EFFECT_GATE`: seven rows, `taint` and inputs as in the spec. On `main` with no `egress` in its config (as `src/main.mockruns.test.ts`) the route answers 202 with `run.id`, the run ends `completed` with `terminalNode` `done`, the workflow `SUCCESS`, `llmFor("stub", run)` rejects `INTERPRETER_NO_LLM`, and a stub-mode `startRun` with the bound deps rejects `llm_unavailable`.

## Route rows (the harness of `src/api/test-run-refusals.test.ts`)

T1 `LLM_MOCKS`: 202, `run.id`, one `queued` run, `mode` `mock`, no `pins`, one `enqueue`. T2 the four block mocks: 422 `TEST_MOCK_MISSING`, `details.nodes` `["classify", "extract"]`. T3 `LLM_MOCKS` with `extract` `[{ output: { vendor_name: 5 } }]`: 422 `TEST_MOCK_INVALID`, `problems` `[{ nodeId: "extract", index: 0, reason: "schema", detail: "/ required" }]`. After T2 and T3 the run table holds only T1's run.
