## Context

U68 gives the LLM kinds a runtime and the L1 field `abstain_outcome`. This unit adds the L2 check of that field, the labels of generated values, the validator version, the label oracle and the fixture that tries to steer a model. U67e edits the `profile` helper of `l2.ts` first; this unit the `llm.decide` case.

## Decisions

1. **The abstain check** (`l2.ts`, case `llm.decide`, after the `L2_DECIDE_CASE_EXTRA` loop): when `node.abstain_outcome` is a string that is not in `stringList(node.outcomes)`, `s.err("L2", "L2_DECIDE_ABSTAIN_UNKNOWN", id, nodePath(id, "/abstain_outcome"), ...)` per the spec. L1 refuses a non-string value, so none reaches L2. No warning; the runtime reads nothing (U68's row E3). The code is at index 35 of `FLOW_ERROR_CODES`, the L2 group becomes 17 (`slice(19, 36)`) and L3 starts at `slice(36)`. `diagnostics.ts` gets the entry, and the document the section of `test-plan.md` § Abstain rows, each after that of `L2_DECIDE_CASE_EXTRA`.
2. **The label** (`taint/runtime.ts`, `producedTaint`; `taint/analyze.ts`, `producedOf`). A frozen constant `EXTRACTED = ["extracted"]`. `llm.generate` leaves the shared `code`/`switch`/... branch and gets `output = joinTaint(input, EXTRACTED)` with `fields` `{}` and `outcome` `output`; `llm.decide` returns the same `output`, `fields` `{ outcome: EXTRACTED }` and `outcome` `EXTRACTED` (D93, revising D61; the reasons are in the `node-llm` spec). Routing labels nothing, and every valid case stays valid (`extracted` raises no L3 error). `producedOf` of `analyze.ts` (line 111) answers `EXTRACTED` for `llm.decide` as its `outcome`, so `${{ nodes.dec.outcome }}` and `${{ nodes.dec.output.outcome }}` agree; the interpreter (`visit.ts:398`) and the hook pipeline (`pipeline.ts:174`) share these functions. No valid or warning case changes validity (`W_LETHAL_TRIFECTA` and the capability flags read only `untrusted`).
3. **`VALIDATOR_VERSION` 3** (`version.ts`, with the comment "3 adds the profile alias rule, L2_DECIDE_ABSTAIN_UNKNOWN and extracted on generated values"). One bump for U67e's rule and this unit's changes [E11]. A non-draft version stamped 2 or NULL is stale (`isValidationStale`, unchanged) and `startRun` refuses it `validation_stale`; a passing validation stamps 3; the migration's check (`validator_version >= 1`) holds.
4. **The marker oracle** (`test/support/taint-runs/markers.ts`; `inclusion.ts` stays). `markerRun(flowName, opts)` runs one of the three subjects of `test-plan.md` § Marker flows (any other name rejects `Error("unknown marker flow: <name>")`) in `mock` mode on a memory run store, `mocks` null, a worker sandbox of size 1 (closed in `finally`), `NO_EFFECT_GATE`, `fixedClock("2026-11-02T10:00:00Z")`, `sequentialIds(0)` and `llmFor` answering `opts.llm` or the default double; a run not `completed` throws `Error("marker run of <flow> ended <state>")`. The LLM double answers from `call.jsonSchema`: a free string is `UNTRUSTED-MARKER-7f3a`, an `enum` its first member, a number 1, a boolean true, an array one element, an object every property. The tool double answers `invoices.get@1` with `fixtureFor` and any other block from its output schema: a free string is `note UNTRUSTED-MARKER-7f3a` for a block untrusted by declaration (`untrusted_result`, or the property in `untrusted_fields`) or named `ledger.read@1`, else `clean`; an enum its first member, a number 1. Reports cover every `completed` step row in `seq` order, input first, paths in the key order of the payload (read through `getPayload`); a place holds the marker when a string leaf contains it ignoring case (`normalize` upper-cases the currency). `path` is `/input` or `/output` plus the JSON pointer; `staticTaint` is the node's static `fields` entry when an output path starts with an own key of it, else its static `output` (output paths) or `input` (input paths). `problem` is null when `staticTaint` holds `untrusted` or `extracted`, else `marker at <node> <path> but static taint is [<labels joined by ",">]`; `markerProblems` returns the non-null ones in order. `marker-leaky` is the seeded mislabel: a `read` block declared clean whose fake answer carries the marker.
5. **The fixtures.** `InvoiceRow` gains the optional `note`, the last line of `raw_text` of `INV-1005`; `INV-1001` stays the clean invoice, `INV-9999` the unknown id. The rule `extract-inv-1005` is appended after U62b's five ids: the first matching rule wins, so a request naming `INV-1005` with the system text `outcome` still gets `decide-default`. The seeds of `invoices` and `erp` and U62b's row L7 (`INV-1009`, D93) stay: no test of U62b changes.
6. The `inclusion` property (C-43a9daa4, three tests) runs unedited and holds.

## Interfaces

```ts
// test/support/fake-tools/fixtures.ts
export const INJECTED_INVOICE_ID: string;
export const UNTRUSTED_MARKER: string;
// test/support/taint-runs/markers.ts
export interface MarkerReport { flow: string; node: string; path: string; staticTaint: readonly string[]; problem: string | null }
export function markerRun(flowName: string, opts?: { llm?: LlmPort }): Promise<MarkerReport[]>;
export function markerProblems(reports: readonly MarkerReport[]): string[];
```

## Frozen tests

Each is named `path::full title` in its task, and every title stays; a new test never repeats a frozen title, and each changed scenario gets a new test with its id. Since main `bdd596fb` (D93, option a) each fact is pinned once: `EXPECTED_ERROR_CODES` in `test/support/error-codes.ts`, the stamp tests reading `VALIDATOR_VERSION`. Held (run): `diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9: the hook lists are exact and apart from the flow lists`, the five stamp files, `capabilities`, `runtime-references`, `start-stale`, `validator-version-schema`, `taint-rows` and the journeys.

| Test (line of main `bdd596fb`) | Change |
|---|---|
| `src/authoring/validate/codes.test.ts::C-8919e1d9 The code lists are exact` | 47 becomes 48 (22, 23); `slice(19, 35)` and `slice(35)` become `slice(19, 36)` and `slice(36)` (26, 27); the L2 group 16 becomes 17 (29) and its message; `test/support/error-codes.ts` gains `L2_DECIDE_ABSTAIN_UNKNOWN` after `L2_DECIDE_CASE_EXTRA` (green) |
| `src/authoring/validate/whole.test.ts::C-7dd08673 each invalid case yields exactly its codes` | 115 becomes 116 (112) |
| `src/authoring/validate/diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text` | 62 becomes 63 (39) |
| `src/authoring/taint/runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus` | documents 157 becomes 158 and `invalid` 112 becomes 113 (304, 305); nodes 631 becomes 633 (335); `expectedOutcome` of a decide is its static `fields.outcome` (330) |
| `src/authoring/taint/runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes` (passes before and after) | the `taintOf` helper inside the test reads a decide's outcome from `fields.outcome` (359) |
| `src/authoring/validate/node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47` and `::C-eaac02ef a selector naming the existing node done passes` | `VALIDATOR_VERSION` 2 becomes 3 (63, 156) |
| `src/authoring/taint/runtime.test.ts::C-94aebf73 Produced taint per node kind` | the row `llm decide untrusted` expects `output: EU`, `fields` `{ outcome: E }` and `outcome: E` (175); new rows `llm generate none`, `untrusted`, `extracted untrusted` and `llm decide none` (insert after 177) |
| `src/authoring/taint/sources.test.ts::C-9543ab61 sources of untrusted data and the closed outcome` and `::C-6b3829ee context sources are untrusted unless approved` | `dec` leaves the `["untrusted"]` list (119) for `EU` with `fields` `{ outcome: E }` (127); the edges `o` and `p` are `E`, `r` is `EU` (129 to 131); context `b` and `d` outputs are `EU`, `c` is `E` (176, 178, 180) |
| `src/authoring/taint/hooks.test.ts::C-218f2fa6 Malformed hook structures fail closed` | node `c` output is `EU` and its `fields` `{ outcome: E }` (318, 319) |
| `src/authoring/taint/analyze.test.ts::C-feb77bd3 RF-1 labels and edges` | `classify` `fields` is `{ outcome: ["extracted"] }` (170) |
| `test/support/flow-cases/invalid/` and `docs/authoring/diagnostics.md` | one new case file (116 files); one new section |

## UNVERIFIED and verification

No criterion is stack-only. Ran (Node 24.22.2, scratch copy of main `bdd596fb`): `VALIDATOR_VERSION` 3 fails only the two named `node-id-bound` tests among `src/authoring`, `src/interpreter`, `src/registry/flows`, the stamp tests of `src/api` and the journeys `m4` to `m7`; the label of decision 2 fails exactly seven taint tests (the five of task 4.1, `C-88707743` and `C-5d24d025`). Earlier on main `65a542e3`, with the U68 and U68m prototype: `validateFlowText` on § Abstain rows, `analyzeTaint` on `gen-pay`, `fixtureFor`, `markerRun` on the three subjects. Not run: the new tests; the rule `extract-inv-1005` (U62 and U62b are not on main); `web/src` and `e2e/` (grep only).
