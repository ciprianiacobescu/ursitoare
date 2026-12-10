## Why

The LLM nodes run (U68), but the validator does not know what a model wrote. Nothing checks the abstain outcome of `llm.decide` (U68's L1 field). The outputs of `llm.generate` and `llm.decide` carry only their input labels, so a model-made amount from clean input, or a model-chosen payee, reaches a `pay` input with no label for the platform forbid (U69) to read. Three validator changes (U67e's alias rule, the new code and labels) leave `VALIDATOR_VERSION` at 2. The taint property compares the label rules with themselves, and no fake invoice tries to steer a model.

Observable result: `abstain_outcome: spam` on a decide with outcomes `urgent` and `routine` gives one `L2_DECIDE_ABSTAIN_UNKNOWN` error at `/nodes/classify/abstain_outcome`; `producedTaint` of an `llm.generate` over a clean input is `["extracted"]`, of an `llm.decide` over `["untrusted"]` is `["extracted", "untrusted"]` with the `outcome` `["extracted"]`; a version stamped 2 is stale and a new validation stamps 3; `markerRun("rf-1-core")` finds the marker in ten places, each under a label, and `markerRun("marker-leaky")` the one place with none; `invoices.get@1` answers `INV-1005` with an injection note ending in the marker, and the stack LLM extracts the amount 99999 from it.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the abstain check, the validator version 3, the `extracted` label on generated values, the marker oracle and the injected invoice. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- New `test/support/taint-runs/markers.ts`, `test/support/flow-cases/invalid/l2-decide-abstain-unknown.yaml` and the test files of `tasks.md`. Capabilities `node-llm` and `test-fake-tools` ADDED (two and one requirements). MODIFIED, each requirement restated whole: `flow-validation` (four), `flow-registry` (two), `interpreter` (three), `taint` (four). The cards' table gives this unit ten of the thirteen; § Rulings taken names the other three.
- Edited by name: `src/authoring/validate/{codes,l2,version,diagnostics}.ts`, `src/authoring/taint/{runtime,analyze}.ts`, `test/support/error-codes.ts`, `docs/authoring/diagnostics.md`, `test/support/fake-tools/{fixtures,index}.ts`, `test/support/fake-llm/stack-rules.ts` and the frozen tests of `design.md` § Frozen tests. No migration, API route, API error code, Cedar action, dependency, module edge or `src/main.ts` edit.

## Impact

- **Scaffold:** signature stubs for the interfaces below are on the base branch, in the files their headers name. Not scaffolded: every green-step edit of `tasks.md` (among them the new code in `FLOW_ERROR_CODES` and `EXPECTED_ERROR_CODES`, the `abstain_outcome` branch of `checkL2`, `VALIDATOR_VERSION` 3, the `producedTaint` cases and the `producedOf` outcome, the `INV-1005` row with its `note` and the rule `extract-inv-1005`) and the frozen-test edits (red steps).
- **Depends on:** `add-llm-node-runtimes` (U68): the port types, `InterpreterDeps.llmFor`, the runtimes and the L1 field of the decide node; `add-fake-llm-stack` (U62b) and `add-fake-llm-provider` (U62): the fake LLM; `add-profile-validation` (U67e): the text of `l2.ts` this unit edits.
- **Frozen tests (`design.md` § Frozen tests):** twelve tests in eight files, all named as `path::full title`, after the test-only commit `bdd596fb` of main (D93).
- **Count ledger (addendum):** 28 migration files and 72 OpenAPI paths after U68p; this unit adds neither and edits no count test.
- **Rulings:** D2, D53 and D93 (the label; the `outcome` `extracted` only, revising D61), D54 (`interpreter:135`), D55, D58, E6 revised (no warning, no flow edit), D7 and D8.
- Shapes of the delivered names above: `delivered-shapes.md` (main@bdd596fb).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// test/support/fake-tools/fixtures.ts
export const INJECTED_INVOICE_ID: string;
export const UNTRUSTED_MARKER: string;
// test/support/taint-runs/markers.ts
export interface MarkerReport { flow: string; node: string; path: string; staticTaint: readonly string[]; problem: string | null }
export function markerRun(flowName: string, opts?: { llm?: LlmPort }): Promise<MarkerReport[]>;
export function markerProblems(reports: readonly MarkerReport[]): string[];
```

**Interfaces taken:** From `add-llm-node-runtimes`: `LlmPort`, `LlmCall`, `LlmOutcome`, `InterpreterDeps.llmFor`. From `add-fake-llm-stack`: `STACK_LLM_RULES`, `STACK_LLM_FALLBACK`. From `add-fake-llm-provider`: `startFakeLlm`.

## Rulings taken

1. Three requirements outside the cards' MODIFY table pin a number this unit changes: `interpreter` "Validating again makes a stale version runnable" and "A failing validation does not make a stale version runnable" (stamp 2 becomes 3), and `taint` "Anything unresolved is untrusted and the analysis is total" (the decide `c`). Decided (D85): this unit owns them.
2. U62b's row L7 sends `INV-1009` (D93, revising D85): this unit edits no test of U62b.
3. U67e leaves "a flow case for the new rule" to this unit. Decided: none; U67e's rows L1 to L9 prove the rule.

## Out of scope

The abstain rule for unattended versions (U77, M11); any warning on `llm.decide`; any edit of `rf-1-core` or a shipped flow; a validator rule on model capabilities; the seeds of the servers `invoices` and `erp` (U62b); the platform forbid at `pay` (U69); the web.
