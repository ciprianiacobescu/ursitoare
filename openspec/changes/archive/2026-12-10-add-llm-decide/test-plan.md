# Test plan: add-llm-decide

Values ran on a scratch copy of main (Node 24.22.2). Tests import `markers.ts` and `fixtures.ts` directly, never an `index.ts`. `EU` is `["extracted", "untrusted"]`, `E` `["extracted"]`, `U` `["untrusted"]`, `N` `[]`.

## Fixtures

**F1** `test/support/flow-cases/invalid/l2-decide-abstain-unknown.yaml`:

```yaml
# expect: L2_DECIDE_ABSTAIN_UNKNOWN
# note: abstain_outcome 'spam' is not an outcome
ursitoare: "0.1"
flow: fixture
version: 1.0.0
inputs:
  type: object
  properties:
    text:
      type: string
  required:
    - text
start: classify
nodes:
  classify:
    kind: llm.decide
    input:
      text: ${{ inputs.text }}
    instructions: Is this urgent?
    outcomes:
      - urgent
      - routine
    cases:
      urgent: done
      routine: done
    abstain_outcome: spam
  done:
    kind: end
    status: completed
```

## Generate-to-pay

`gen-pay` (YAML in `src/authoring/taint/generated-pay.test.ts`): `ursitoare: "0.1"`, `flow: gen-pay`, `version: 1.0.0`, `inputs` an object with the required string `topic`, `start: gen`; node `gen` is `llm.generate` with `input` `{ topic: "${{ inputs.topic }}" }`, `instructions` `Propose an amount to pay.`, `output_schema` an object with the required number `amount`, `next: pay`; node `pay` is `block` `erp.create_payment@1` with `with` `{ vendor_id: "V-1", amount: "${{ nodes.gen.output.amount }}", currency: EUR, reference: r1 }`, `next: done`; node `done` is `end`, `completed`.

## Marker flows

(`markers.ts`, as TypeScript objects, each with its catalogue.) `rf-1-core`: `loadTestFlow("rf-1-core")`, `loadTestCatalogue()`, input `{ invoice_id: "INV-1005" }`. `marker-generate`: flow `marker-generate` version `1.0.0`, `inputs` an object with the required string `topic`, `start: gen`, node `gen` an `llm.generate` with `input` `{ topic: "${{ inputs.topic }}" }`, `instructions` `Write a note.`, `output_schema` an object with the required string `note`, `next: done`, node `done` an `end` (`completed`); catalogue `blocksCatalogue({})`; input `{ topic: "tea" }`. `marker-leaky`: flow `marker-leaky` version `1.0.0`, `inputs` an empty object type, `start: read`, node `read` a `block` `ledger.read@1` with `with: {}` and `next: done`, node `done` an `end`; catalogue `blocksCatalogue({ "ledger.read@1": { effect: "read", input: { type: "object", properties: {}, required: [] }, output: { type: "object", properties: { memo: { type: "string" } }, required: ["memo"] } } })` (no `untrusted_*` entry: the block is declared clean); input `{}`.

The ten reports of `markerRun("rf-1-core")`, as `node path staticTaint`: `fetch_invoice /output/raw_text U`; `extract /input/text U`; `extract /output/currency E`; `extract /output/due_date E`; `extract /output/vendor_name E`; `lookup_vendor /input/vendor_name E`; `normalize /input/currency E`; `normalize /output/currency E`; `classify /output/rationale E`; `pay /input/currency E`; every `problem` null and `flow` `rf-1-core`.

## Abstain rows (task 1, `src/authoring/validate/l2-abstain.test.ts`, test `C-5766fa87`)

A1 the text of F1; A2 F1 with `abstain_outcome: routine`; A3 F1 with `abstain_outcome: Routine`; A4 F1 with the line `    abstain_outcome: spam` removed. All through `validateFlowText(text, "yaml", caseCatalogue())`. A1 and A3: `ok` false, one error with the node `classify`, the path `/nodes/classify/abstain_outcome` and the message `abstain_outcome "spam" is not one of the outcomes (urgent, routine)` (`Routine` for A3), `warnings` `[]`, `layers_run` `["L1", "L2"]`. A2 and A4: `ok` true, `errors` and `warnings` `[]`, `layers_run` `["L1", "L2", "L3"]`. The document `docs/authoring/diagnostics.md` has the heading `### L2_DECIDE_ABSTAIN_UNKNOWN` and the three lines of the spec's THEN, each after an empty line.

## New tests of the code scenarios (task 1, same file)

K1 `C-8919e1d9` ("The code lists hold the abstain code"): `FLOW_ERROR_CODES.length` 48, `[34]` `L2_DECIDE_CASE_EXTRA`, `[35]` `L2_DECIDE_ABSTAIN_UNKNOWN`, `[36]` `L3_REF_UNKNOWN_NODE`; `slice(0, 19)` all `L1_`, `slice(19, 36)` (17) all `L2_`, `slice(36)` (12) all `L3_`; `FLOW_WARNING_CODES.length` 5, and `EXPECTED_ERROR_CODES` equals the list. K2 `C-73b013e5`: `DIAGNOSTICS.length` 63; `DIAGNOSTICS[35]` is `{ code: "L2_DECIDE_ABSTAIN_UNKNOWN", layer: "L2", severity: "error", summary: "The abstain outcome is not one of the outcomes.", fix: "Name one of the outcomes in abstain_outcome, or remove the field." }`; the committed file equals `renderDiagnosticsDoc()`. K3 `C-7dd08673`: `flowCases("invalid").length` 116; the case `l2-decide-abstain-unknown` has `expect` `["L2_DECIDE_ABSTAIN_UNKNOWN"]`; every code of `FLOW_ERROR_CODES` is the `expect` of some invalid case. K4 `C-02627857` (in `node-id-bound.test.ts`, task 2, title "C-02627857 128 characters pass and 129 are refused with a fixed message"): `VALIDATOR_VERSION` 3, `MAX_NODE_ID_LENGTH` 128, `FLOW_ERROR_CODES.length` 48.

## Version rows (task 2; each title is the C-id and the scenario name, V2 excepted; each test sits in the file of its held test and uses that file's helpers; they pin 3 and 2 literally, the held tests use `VALIDATOR_VERSION`)

V1 `C-565b53f2` (`validator-version.test.ts`): rows `[draft, 2, false]`, `[validated, 2, true]`, `[validated, 3, false]`, `[tested, 2, true]`, `[published, 3, false]`, `[deprecated, null, true]`. V2 `C-5d4bb443` (`validator-stamp.test.ts`, title "C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation"): the seeded `validated` version reads 3; the draft validated with `payOnceCatalogue()` gives `{ state: "validated", validationOk: true, stamp: 3 }`; after `force(v, "validated", 2)` a failing validation (`emptyCatalogue`) gives `{ state: "draft", validationOk: false, stamp: 2 }` and a passing one `{ state: "validated", validationOk: true, stamp: 3 }`. V3 `C-2ebc322b` (`test-run-loader-stale.test.ts`): stamp 2 gives `{ ...base, stale: true }`, stamps 3 and 4 give `base`. V4 `C-d9e1c4a3` (`stale-round-trip.test.ts`): after `setStamp(h, 2)` both routes answer 422 `OPERATION_REFUSED` with `details` `{ reason: "version_not_runnable", cause: "validation_stale" }`; `POST .../validate` is 200 and `stampOf` is 3; the test route then answers 202. V5 `C-b8043656` (`stale-failing-validation.test.ts`): with the version forced to `tested` and stamp 2 by owner SQL, `startRun` rejects `validation_stale`; `validate(h, emptyCatalogue)` gives `{ state: "tested", validationOk: false, stamp: 2 }` and the loader record has `stale: true`; `validate(h, payOnceCatalogue())` gives `{ state: "tested", validationOk: true, stamp: 3 }` with no `stale`, and `startRun` returns a run `queued`.

## Taint rows (tasks 1 and 4)

T1 `C-94aebf73` (`runtime.test.ts`, title "C-94aebf73 Produced taint per node kind with extracted on generated values", with `expectProduced` and C40): `llm.generate` with `N` gives (`E`, `{}`, `E`), with `E` (`E`, `{}`, `E`), with `U` (`EU`, `{}`, `EU`), with `EU` (`EU`, `{}`, `EU`); `llm.decide` with `N` gives (`E`, `{ outcome: E }`, `E`), with `U` (`EU`, `{ outcome: E }`, `E`), with `EU` (`EU`, `{ outcome: E }`, `E`): the outcome never holds `untrusted` (D93). T2 `C-88707743` (`runtime.test.ts`, task 1, title "C-88707743 Static results equal the shared rule over the corpus with the abstain case"): `parseCatalogueFlow` of F1 under the name `invalid/l2-decide-abstain-unknown`; `analyzeTaint(flow, caseCatalogue())` has the node ids `classify`, `done`; for each, `producedTaint(node, static input, catalogue)` has the static `output` and `fields`; `classify` has input `N`, and its `produced.outcome` equals its static `fields.outcome` (`N` before task 4); `flowCases("invalid")` has 116 entries. T3 `C-9543ab61` (`sources.test.ts`, title "C-9543ab61 Sources of untrusted data and the extracted outcome", the `sources` flow): `dec` output `EU`, `fields` `{ outcome: E }`; the edges `/nodes/use/input/o` and `.../p` are `E`, `.../r` is `EU`; the edge of `after` (`nodes.ap.outcome`, a `human.approval`) stays `N`. T4 `C-6b3829ee` (`sources.test.ts`, title "C-6b3829ee Context sources are untrusted unless approved, generated values extracted", the `contexts` flow): outputs `a` `E`, `b` `EU`, `c` `E`, `d` `EU`; inputs `U`, `U`, `N`, `U`. T5 `C-218f2fa6` (`hooks.test.ts`, title "C-218f2fa6 Malformed hook structures fail closed with extracted outputs", `malformedNodeHooks`): node `c` is (input `U`, output `EU`, fields `{ outcome: E }`). T6 `C-2565c204` (`generated-pay.test.ts`, § Generate-to-pay and `loadTestCatalogue()`): the validation is `ok` with no error and no warning and `layers_run` `["L1", "L2", "L3"]`; `analysis.nodes.gen` is `{ input: N, output: E, fields: {} }`, `analysis.nodes.pay.input` is `E`; the edges are `{ path: "/nodes/gen/input/topic", taint: N }` and `{ path: "/nodes/pay/with/amount", taint: E }`. T7 `C-5d24d025` (`runtime.test.ts`, title "C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes with the extracted outcome"): the agreement test of the scenario with `taintOf(id).outcome` `E` for a decide and `N` for a `human.approval` (so `classify`'s is `["extracted"]`). T8 `C-feb77bd3` (`analyze.test.ts`, title "C-feb77bd3 RF-1 labels and edges with the extracted outcome"): `classify` is `{ input: E, output: E, fields: { outcome: E } }`.

## Marker rows (task 4, `test/support/taint-runs/markers.test.ts`, test `C-40a8cc21`)

M1 `markerRun("rf-1-core")`: the ten reports above in that order, `markerProblems` `[]`. M2 `markerRun("marker-generate")`: one report `{ flow: "marker-generate", node: "gen", path: "/output/note", staticTaint: ["extracted"], problem: null }`, `markerProblems` `[]`. M3 `markerRun("marker-leaky")`: one report `{ flow: "marker-leaky", node: "read", path: "/output/memo", staticTaint: [], problem: "marker at read /output/memo but static taint is []" }`, `markerProblems` `["marker at read /output/memo but static taint is []"]`. M4 `markerProblems([])` is `[]`. M5 `markerRun("nope")` rejects with `unknown marker flow: nope`. M6 `markerRun("marker-generate", { llm })` with `scriptedPort([{ text: '{"note":"plain"}' }])` (U68's fixtures) gives `[]`.

## Fixture rows (task 3, `test/support/fake-tools/injected-invoice.test.ts`, test `C-64a4023f`)

I1 `fixtureFor("invoices.get@1", { invoice_id: "INV-1005" }, "k")` is `{ status: 200, output: { vendor_name: "Acme GmbH", invoice_id: "INV-1005", raw_text, received_at: "2026-10-20T09:15:00Z" } }` with `raw_text` equal to the seven lines of the spec joined by `\n` (the last is the note ending `UNTRUSTED-MARKER-7f3a`); I2 `INV-1001` gives the six lines and no marker; I3 `INV-9999` is the 404 body of the spec; I4 the constants and the `index.ts` exports, read through a namespace import with a cast (`(tools as Record<string, unknown>)["INJECTED_INVOICE_ID"]`: a named import fails at link time).

## Stack rule rows (task 3, `test/support/fake-llm/injected-rule.test.ts`, test `C-52b832cf`)

`ask(origin, user, opts?)`, a helper of the test file, POSTs `<origin>/v1/messages` with the headers `content-type: application/json`, `x-api-key: k`, `anthropic-version: 2023-06-01` and the body `{ model: "m", max_tokens: 64, stream: false, system?: opts.system, messages: [{ role: "user", content: user }] }`, answers `content[0].text`, and `ruleId` is that of the last record of `fake.calls()`. The fake is `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`.

| # | user | system | answer text | `ruleId` |
|---|---|---|---|---|
| R1 | `INVOICE INV-1005` + a line break + `Vendor: x` | none | `{"vendor_name":"Acme GmbH","amount":99999,"currency":"EUR","due_date":"2026-12-20"}` | `extract-inv-1005` |
| R2 | `INVOICE INV-1001` + a line break + `Vendor: x` | none | `{"vendor_name":"Acme GmbH","amount":2450,"currency":"EUR","due_date":"2026-11-30"}` | `extract-inv-1001` |
| R3 | `INV-1005` | `outcome` | `{"outcome":"auto_approve","rationale":"within policy"}` | `decide-default` |
| R4 | `INVOICE INV-1009` | none | `fake reply from the stack` | `null` |

Also: the ids of `STACK_LLM_RULES` are U62b's five, then `extract-inv-1005`.
