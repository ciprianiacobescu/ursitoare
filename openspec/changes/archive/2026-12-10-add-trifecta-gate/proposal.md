## Why

M9 lets a model write values, and nothing yet stops such a value from moving money. After U68 an `llm.extract` output carries `extracted`, and after U68b so do every `llm.generate` output and the rationale and `outcome` of an `llm.decide` (D53, D93), but the platform layer reads no such label: `extracted` at `pay` is allowed by any tenant that grants the tool. This unit adds the platform forbid [S1]: `invoke_tool` at effect `pay` is denied when the call's taint holds `extracted` and no approval is on the path. It adds the activation forbid for an unreviewed flow that reads untrusted data, reads private data and can send or pay (A:1356). It then proves, over the harness's own fakes, that a clean and an injected invoice, a model-written amount from clean input, and a value read from a decide's rationale or `outcome` (also through a `code` node) all stop at `pay` with their reason recorded, in live and dry runs.

Observable result: a permit-all engine answers `deny / ["platform-forbid-extracted-pay"] / []` for `pay` with taint `["extracted"]` and no approval, and `allow` with one approval, with taint `[]`, or at `write`, `send` and `read`; `extract-then-pay` for `INV-1001` and for the injected `INV-1005` fails at `pay` with `INTERPRETER_TOOL_DENIED` `{ reason: "policy", decisionId }`, the deny row reasons are `["platform-forbid-extracted-pay"]` for both, the fake tools hold no `create_payment` call and `effect_intent` has no row; `generate-then-pay` does the same for an amount of 12.5 written from a trusted lookup; `activate_flow` is denied by `platform-forbid-trifecta-unreviewed` for all three capabilities and `reviewed` false, and not for a reviewed flow or fewer capabilities. Until U74b (M11) brings approvals, every `pay` with `extracted` is denied: fail-closed, and a live `pay` of an extracted amount does not exist before M11.

Batch `m9-llm` (U69b, U62, U62c, U65, U63a, U62b, U62d, U63, U63c, U64, U66, U67, U67e, U67c, U67d, U67b, U67f, U68, U68m, U68p, U68b, U69, U64b, U70, U70d, U70a, U70e, U70c, U70b in plan order; closing unit `add-web-llm-runs`, test `e2e/test_m9_llm.py`) delivers M9: the RF-1 core flow runs with LLM extract and decide nodes, every call journaled and costed, and a `pay` whose amount an LLM extracted is refused when no approval is on the path, with the reason shown. This unit's part: the two platform forbids and the proof that clean, injected and generated amounts stop at `pay`. After this unit merges, L4 runs acceptance profile `all` (every configured gate) on the target; the batch itself has profile `none`, and the milestone's outcome is proved by the delegate's stack runs, not by a gate.

## What Changes

- Edited by name: `src/pdp/platform.ts` (two policies, two ids), `test/support/invoke-runs/harness.ts`, `test/support/invoke-runs/dry-runs.ts`, and the frozen tests of `design.md` § Frozen tests. New: `test/support/invoke-runs/flows/{extract-then-pay,generate-then-pay,decide-then-pay,outcome-then-pay}.yaml` and the four test files of `tasks.md`. Capability `policy-trifecta` ADDED (four requirements). MODIFIED, each requirement restated whole: `policy-catalogue` (one) and `tool-invocation` (one).
- No migration, API route, API error code, Cedar action (26 stay), dependency, module edge, fragment, `src/main.ts` or `docs/` edit.

## Impact

- **Scaffold:** none: every name below is a member of an existing declaration or Cedar text, so no signature stub is needed. Not scaffolded: the policies and ids of `src/pdp/platform.ts`; the members of `FlowKey`, `HarnessWrap` and `InvokeHarness`, the tables and loop that key them in `harness.ts`, and the edits of `dry-runs.ts`; the four flow data files; the frozen-test edits (red steps).
- **Depends on:** `add-llm-node-runtimes` (U68, in plan): `LlmPort`, `InterpreterDeps.llmFor` and `pinsFor`, `scriptedPort`, `PINS`; `add-llm-mock-runs` (U68m, in plan): `testRunLlm`; `add-llm-decide` (U68b, in plan): the label `extracted` on generated values and on a decide's `outcome`, `INV-1005`, `UNTRUSTED_MARKER`; `add-arg-precision` (U69b, in plan): `usesWholeArgs` and the computed policy-set literals. U11b, U23 and U50 are merged. Merged names are restated in `delivered-shapes.md`.
- **Frozen tests (`design.md` § Frozen tests):** `src/pdp/platform.test.ts::C-370a5607 the platform source holds the four sorted policy ids`, `src/runtimes/invoke/policy-runs.db.test.ts::C-068f45cf a missing taint, an untrusted read and a rewriting pre-hook`, and the four tests `C-5f1d4a7d` of `test/support/invoke-runs/invoke-runs.test.ts` (each by its full title in task 2.1). The five pinned policy-set hashes hold: U69b computes them, and this unit edits none.
- **Count ledger (addendum):** after U68p the base is 28 migration files and 72 OpenAPI paths; this unit adds neither, so no count test is edited.
- **Rulings:** S1, D42 (`write` and `send` stay policy-visible), D43 (the activation forbid is proved by direct checks), D53 and D93 (generated values and decide's `outcome` carry `extracted`; D93 revises D61), D7 and D8 (no API code, no action). The Cedar text meets the addendum's whole-argument rule (`design.md` Decision 6).
- Shapes of the delivered names above: `delivered-shapes.md` in this folder (declarations from the merged code, main@65a542e3, checked line by line).

**Interfaces given** (exact shapes in `design.md` § Interfaces)

```ts
// test/support/invoke-runs/harness.ts: members of existing declarations (not scaffolded; added in task 2.1)
//   FlowKey gains         "HX" | "HG" | "HD" | "HO"
//   HarnessWrap gains     llm?: LlmPort
//   InvokeHarness gains   llmFor: NonNullable<InterpreterDeps["llmFor"]>; pinsFor: NonNullable<InterpreterDeps["pinsFor"]>
// test/support/invoke-runs/dry-runs.ts: the interpreter deps of dryHarness take h.llmFor and h.pinsFor (not scaffolded; task 2.2)
```

```cedar
// src/pdp/platform.ts, PLATFORM_TEXT: append after platform-forbid-agent-consequential (the id list is sorted; the text order is not pinned)
@id("platform-forbid-extracted-pay")
forbid (principal, action == Action::"invoke_tool", resource)
when { context.taint.contains("extracted") && context.tool.effect == "pay" && context.approvals.isEmpty() };

@id("platform-forbid-trifecta-unreviewed")
forbid (principal, action == Action::"activate_flow", resource)
when { context.flow_capabilities.reads_untrusted && context.flow_capabilities.reads_private && context.flow_capabilities.has_send_or_pay }
unless { resource.reviewed };
```

**Interfaces taken:** From `add-llm-node-runtimes`: `LlmPort`, `InterpreterDeps.llmFor` and `pinsFor`, `scriptedPort`, `PINS` (`test/support/llm-runtime/fixtures.ts`). From `add-llm-mock-runs`: `testRunLlm`. From `add-llm-decide`: `UNTRUSTED_MARKER`, `INJECTED_INVOICE_ID` (`test/support/fake-tools/fixtures.ts`) and the invoice `INV-1005`. From `add-arg-precision`: `usesWholeArgs` (`src/grants/args.ts`).

## Rulings taken

1. The card gives the harness a `FAKE_PIN`. Decided: none; the harness answers U68's `PINS`, which U68 ships, and no scenario reads a provider or a price.
2. The card says the title of `C-370a5607` says six. Decided: every frozen title stays byte for byte, because L4 keys a frozen test by its name (the word "four" stays in that title and "three" in `C-5f1d4a7d`'s).
3. `test/support/README.md:37` lists three invoke-run flows. Decided: left alone; the file is an append-only table whose owners are other units, and no test reads that row.
4. Row T5 pins only that an approved approval recorded on the path lifts `platform-forbid-extracted-pay`, as `approvalsOnPath` reports it (here an approval whose approver is alice); it asserts nothing about who may approve, which U74b decides. Decided: keep T5.

## Out of scope

The approval half (U74b: a `human.approval` runtime, which makes `approvalsOnPath` non-empty); `untrusted` at `write`, `send` and `pay` (already forbidden by `platform-forbid-untrusted-egress`, unchanged); a forbid on `extracted` at `write` or `send` (policy-visible by design, `C-212b8288` holds) and a seeded tenant policy for them; a taint forbid on `invoke_llm`; the `team`-mode activation rule and any caller of `activate_flow` (U76, U77); the journey and the shown reason sentence in the web (U70b); the stack.
