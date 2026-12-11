# Test plan: add-web-llm-runs (Node tests; browser steps are in `test-plan-browser.md`)

Files: `web/src/runs/llm-calls.test.ts` (parsing, loading, texts, sections, renderers, reasons) and `web/src/runs/llm-run-page.test.ts` (`RunPage.tsx` source and the effect key). Every test starts with `assert.equal(typeof <function>, "function")` for the names it imports from `./llm-calls.ts`, wraps a call that reaches a stub in `assert.doesNotThrow`, uses `node:assert/strict`, records every argument of its fake client and compares whole values.

## Fixtures

`CALL(over)` is this object spread with `over`: `callId` `run_1:extract:0:0:1:0`, `nodeId` `extract`, `effectSeq` 0, `turn` 0, `attempt` 1, `generation` 0, `state` `received`, `modelAlias` `haiku-fast`, `providerId` `prov_1`, `snapshotResolved` `fake-haiku-2026-12-01`, `snapshotReported` null, `requestDigest` `rq1`, `responseDigest` `rs1`, `inputTokens` 120, `outputTokens` 45, `costMicros` 303, `currency` `USD`, `taint` `["extracted"]`, `reissueCount` 0, `supersedes` null, `decisionId` null, `errorCode` null, `startedAt` `2026-12-01T10:00:00.000000Z`, `endedAt` `2026-12-01T10:00:01.000000Z`, `attempts` `[{ issuedAt: "2026-12-01T10:00:00.000000Z", requestDigest: "rq1", responseDigest: "rs1", inputTokens: 120, outputTokens: 45, costMicros: 303, outcome: "received" }]`.
`STEP(seq, nodeId, kind, over)` is the helper of `step-renderers.test.ts` (copy its body). `CALLS(n)` is `n` calls with `callId` `run_1:c<i>:0:0:1:0` and `nodeId` `c<i>`.

## Loading (`loadLlmCalls`; the fake client records `{ path, opts }`)

| Row | Input | Result |
|---|---|---|
| L1 | page 1 `{ items: [CALL()], next_cursor: "c1" }`, page 2 `{ items: [CALL({ nodeId: "classify", callId: "run_1:classify:0:0:1:0" })], next_cursor: null }` | calls `{ path: "/runs/run_1/llm-calls", opts: undefined }`, `{ path: "/runs/run_1/llm-calls", opts: { query: { cursor: "c1" } } }`; the two calls |
| L2 | every page one distinct call and `next_cursor` `cN` | 20 calls made, 20 calls returned |
| L3 | page 2 holds `CALL({ costMicros: "1" })` | rejects `ApiRequestError` 200 `INVALID_RESPONSE` `Invalid LLM calls` |
| L4 | page 1 `{ items: ["x"], next_cursor: null }` | the same rejection |
| L5 | run id `bad id!` | rejects `RangeError`, no call |
| L6 | the client throws `ApiRequestError(500, "INTERNAL", "m")` | the same error rejects |

## Texts

| Function | Inputs and results |
|---|---|
| `costText` | `(303, "USD")` `0.000303 USD`; `(3000000, "USD")` `3.000000 USD`; `(0, "USD")` `0.000000 USD`; `(null, "USD")`, `(303, null)`, `(-1, "USD")`, `(1.5, "USD")` each `cost unknown` |
| `tokensText` | two calls with 11/18 and 5/6 `in 16, out 24`; one call 5/null `in 5, out 0`; one call null/null and `[]` each `tokens unknown` |
| `callsText` | `[CALL()]` `1 call`; attempts 1 and 2 `2 calls (1 schema retry)`; `[CALL({ reissueCount: 1 })]` `1 call (re-issued)`; attempts 1, 2, 3 with one `reissueCount` 2 `3 calls (2 schema retries, re-issued)`; `[]` `no calls` |
| `taintBadges` | `["extracted", "untrusted", "x"]` `[{ text: "untrusted", tone: "danger" }, { text: "extracted", tone: "warning" }, { text: "x", tone: "neutral" }]`; `["b", "a", "a"]` `[{ text: "a", tone: "neutral" }, { text: "b", tone: "neutral" }]`; `[]` `[]` |
| `snapshotText` | `null` `unknown`; `CALL()` `fake-haiku-2026-12-01`; reported equal the same; reported `x` `fake-haiku-2026-12-01 (reported x)` |
| `callsOfStep` | calls `extract` (attempt 2, generation 0), `classify`, `extract` (1, 1), `extract` (1, 0) for `extract` give the order (1, 0), (1, 1), (2, 0), and the input array is unchanged |

## Sections (`llmCallsSection`)

V1 `[STEP block]`, no load: `hidden`. V2 an `llm.extract` step, no load: `loading`. V3 load `loading`: `loading`. V4 load `error` with `ApiRequestError(500, "INTERNAL", "m")`: `error` `LLM call details could not be loaded.`. V5 load `error` with a `TypeError`: the same. V6 `ready` with `[]`: `empty` `No LLM calls were recorded.`. V7 `ready` with `[CALL(), CALL({ attempt: 2, state: "failed", errorCode: "LLM_PROVIDER_ERROR", costMicros: null, currency: null, taint: ["extracted", "untrusted"] })]`: `rows` of two, in that order, as `callRows`. `callRows(CALL())`: `text` `extract · attempt 1 · received`, `badges` `[{ text: "extracted", tone: "warning" }]`, details `Call id=run_1:extract:0:0:1:0`, `Model alias=haiku-fast`, `Snapshot=fake-haiku-2026-12-01`, `Tokens=in 120, out 45`, `Cost=0.000303 USD`, `Attempts=1: received`; the failed one: `extract · attempt 2 · failed`, badges `untrusted` then `extracted`, `Cost=cost unknown`, and the last detail `Error code=LLM_PROVIDER_ERROR`.

## Reason rows (`decisionReasonText`, `decisionRows`)

Sentences: `platform-forbid-extracted-pay` `A payment built from model-extracted data needs an approval on the path, and none is.`; `platform-forbid-untrusted-egress` `Untrusted data cannot reach a write, send or pay step.`; `platform-forbid-trifecta-unreviewed` `A flow that reads untrusted and private data and can send or pay must be reviewed before it runs.`; `grant-1` and `__proto__` `null`. Decisions: `DEC(reasons)` is `{ decisionId: "dec_1", nodeId: "pay", resource: "Block::\"t1/rf-1-core/pay\"", decision: "deny", reasons, permit: null }` on a `stub` run with a `pay` block step. D1 `["platform-forbid-extracted-pay"]` text `pay · deny`, details `Decision id=dec_1`, `Resource=Block::"t1/rf-1-core/pay"`, `Reasons=platform-forbid-extracted-pay`, `Reason=<sentence>`; D2 `["platform-forbid-untrusted-egress", "grant-1"]` `Reasons` the joined ids, `Reason` the egress sentence; D3 `["grant-1"]` no `Reason`; D4 the egress and the trifecta ids, `Reason` the two sentences joined by `\n`.

## Renderers and rows

`llmRenderers.map(r => r.kind)` `["llm.extract", "llm.generate", "llm.decide"]`; `stepRenderers.list().slice(4, 7)` are the same objects; labels as the scenario; `stepDetailRows` cases T1 to T5 are the five of the scenario; a no-argument call of `details(step)` gives the `unknown` rows. The taint-rows test uses a step taint `["untrusted"]`, `CALL({ taint: ["extracted"] })` and the three kinds with an `error` and a `policyDecisionId`: each result holds one `Input taint=untrusted` and one `Output taint=extracted` (the first two renderer rows), no `Taint` row, and ends `Cost=0.000303 USD`, `Error=E_X: failed`, `Decision=dec_1`.

## Source and effect rows (`llm-run-page.test.ts`)

S1 `RunPage.tsx` contains `aria-label="LLM calls"`, `LLM call details could not be loaded.` (via `llmCallsSection`) and `Try again`, no `style=` and no `dangerouslySetInnerHTML`; S2 `findCssImports` of it is `[]`; S3 `llm-calls.ts` imports only `./step-renderers.ts`, `./types.ts`, `../admin/shared.ts`, `../api/client.ts`, `../kit/data/page-fetcher.ts` and `../ui/tones.ts`; S4 `web/src/features` holds exactly the 17 `.tsx` files of this unit's base and `index.ts`, and this unit adds none: the 15 of main (`10-home.tsx`, `15-sign-in.tsx`, `60-admin-users.tsx`, `61-admin-roles-teams.tsx`, `62-admin-group-mappings.tsx`, `63-admin-audit.tsx`, `64-admin-tool-servers.tsx`, `65-admin-grants.tsx`, `66-admin-policies.tsx`, `67-admin-tool-register.tsx`, `70-flows.tsx`, `71-flow-editor.tsx`, `75-flow-graph.tsx`, `80-runs.tsx`, `81-run.tsx`) plus `68-admin-models.tsx` (U70) and `69-admin-profiles.tsx` (U70a), both earlier in plan order.

## Journey-text rows (`test/support/m9-journey-text.test.ts`, one test, `C-a60d3fb6`)

`pythonStringConstant(source, name)` is the exact text between the opening `"""` of the one line that starts `<name> = """` and the next `"""`, with no escape processed (`rf-1-core.yaml` holds no backslash and no triple quote, checked), and `null` when the name is defined zero or more than once or is not closed. The test reads both files through `existsSync(p) ? readFileSync(p, "utf8") : ""` and `YAML` is the text of `test/support/catalogue/flows/rf-1-core.yaml`.

| Row | Call | Result |
|---|---|---|
| J1 | `typeof pythonStringConstant`; `pythonStringConstant(PY, "RF1_CORE")` inside `assert.doesNotThrow` | `"function"`; no throw (at red the stub throws, so the test fails by assertion) |
| J2 | `pythonStringConstant(PY, "RF1_CORE")` for `PY` the text of `e2e/test_m9_llm.py` | strictly equal to `YAML` |
| J3 | the same for `PY` with the line `RF1_CORE = """x"""` appended; for `PY` with its first `ursitoare` changed to `ursitoara`; for a source without the name | `null`; a string that is not equal to `YAML`; `null` |

## STACK-ONLY

| Criterion | Proof | Assertion | `<name>: ok` line |
|---|---|---|---|
| The journey passes against the real broker, vault and proxy; the provider key is injected by the proxy (the fake reads `x-api-key`); exit 11 of the ladder is recorded in the same run | the delegate's stack run of `e2e/test_m9_llm.py::test_a_clean_and_an_injected_invoice_are_refused_at_pay` on the stack profile | steps 1 to 7 of `test-plan-browser.md` hold; no page, screenshot name or printed line holds the key | `m9-llm: ok`, printed by the test's last statement inside `with capsys.disabled():` |
