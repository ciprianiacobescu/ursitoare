# Verification: openspec:add-llm-decide: PASS (round 2)

traceability: 24/25 criteria covered by a discriminating test

- Base: `29aa8d9a816e518195373588411606521ebfdb4b`
- Head: `4159a130954fa82d8fb77771b82c46be36e434c1`
- Implementer profiles: hy4, claude-sonnet, deepseek-free
- Judge: mimo-go-judge-oc2, 6 call(s), prompt sha256 `2aa3d89a9038bdee55fe1bbbc7ae14abb9964d40f5001c0ae0993242af5debad`
- Judge replies of mimo-go-judge-oc2 (this unit, all rounds): valid 2, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): mimo-go-judge-oc2 xiaomi (declared), hy4 tencent (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | reused | 0.0 | reused (round 1) |
| 1 | integrity | reused | 0.0 | reused (round 1) |
| 2 | build | reused | 0.0 | reused (round 1) |
| 3 | tests | reused | 0.0 | reused (round 1) |
| 4 | traceability | reused | 0.0 | reused (round 1) |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | reused | 0.0 | reused (round 1) |
| 8 | s1 judge | reused | 0.0 | reused (round 1) |
| 9 | judge | reused | 0.0 | reused (round 1) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T0040Z-0c93/076-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T0040Z-0c93/077-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T0040Z-0c93/078-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T0040Z-0c93/079-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T0040Z-0c93/080-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T0040Z-0c93/081-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T0040Z-0c93/082-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 14 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 4 task(s): red and green compared |
| test path freeze | ok | 4 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/stale-failing-validation.test.ts, src/api/stale-round-trip.test.ts, src/api/test-run-loader-stale.test.ts, src/authoring/taint/analyze.test.ts, src/authoring/taint/analyze.ts (+25 more) |
| tdd history | ok | 4 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4026 of 4026 base tests pass on the unit's code with its 18 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/authoring/validate/l1-llm-tuning.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)
- src.authoring.taint.analyze.test.ts::C-feb77bd3 RF-1 labels and edges (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.hooks.test.ts::C-218f2fa6 Malformed hook structures fail closed (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.sources.test.ts::C-6b3829ee context sources are untrusted unless approved (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.taint.sources.test.ts::C-9543ab61 sources of untrusted data and the closed outcome (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.validate.codes.test.ts::C-8919e1d9 The code lists are exact (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.validate.diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.validate.node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47 (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.validate.node-id-bound.test.ts::C-eaac02ef a selector naming the existing node done passes (named by the task text, plan:m9@dbc96a43ea40db29)
- src.authoring.validate.whole.test.ts::C-7dd08673 each invalid case yields exactly its codes (named by the task text, plan:m9@dbc96a43ea40db29)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-5d4bb443 | flow-registry › A passing validation records the validator that made it › validateVersion stamps a passing validation and keeps the stamp on a failing one | covered | src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation (passed, red_assertion) | src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps a passing validation and keeps the stamp on a failing one (no proof that it discriminates (no red, audit or generated record)) | 0.60 |
| C-565b53f2 | flow-registry › A non-draft version validated by an older validator is stale › The staleness table | covered | src.registry.flows.validator-version.test.ts::C-565b53f2 The staleness table (passed, red_assertion) | src.registry.flows.validator-version.test.ts::C-565b53f2 isValidationStale answers the staleness table (no proof that it discriminates (no red, audit or generated record)) | 0.74 |
| C-8919e1d9 | flow-validation › The code lists › The code lists are exact | covered | src.authoring.validate.codes.test.ts::C-8919e1d9 The code lists are exact (passed, red_assertion); src.authoring.validate.l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code (passed, red_assertion) | src.authoring.hooks.diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9: the hook lists are exact and apart from the flow lists (no proof that it discriminates (no red, audit or generated record)) | 0.92 |
| C-7dd08673 | flow-validation › Every error code has a case file › Each invalid case yields exactly its codes | covered | src.authoring.validate.l2-abstain.test.ts::C-7dd08673 Each invalid case yields exactly its codes (passed, red_assertion); src.authoring.validate.whole.test.ts::C-7dd08673 each invalid case yields exactly its codes (passed, red_assertion) | src.authoring.validate.cases-l1.test.ts::C-7dd08673 Each l1 case yields exactly its codes in layer L1 (no proof that it discriminates (no red, audit or generated record)); src.authoring.validate.cases-l1.test.ts::C-7dd08673 The l1 case files are listed with their expected codes (no proof that it dis... | 0.93 |
| C-73b013e5 | flow-validation › Diagnostics are documented › The document covers every code | covered | src.authoring.validate.diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text (passed, red_assertion); src.authoring.validate.l2-abstain.test.ts::C-73b013e5 The document covers every code (passed, red_assertion) | src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the document has a heading for each hook code (no proof that it discriminates (no red, audit or generated record)); src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the nine hook entries have layer H and single-line text (no proof ... | 0.85 |
| C-02627857 | flow-validation › A node id has at most 128 characters in the L1 schema › 128 characters pass and 129 are refused with a fixed message | covered | src.authoring.validate.node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message (passed, red_assertion); src.authoring.validate.node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47 (passed, red_assertion) | src.authoring.validate.node-id-bound.test.ts::C-02627857 a 129-character start gives one L1_PATTERN at start (no proof that it discriminates (no red, audit or generated record)); src.authoring.validate.node-id-bound.test.ts::C-02627857 a reference to a 129-character node gives L1_REF_SYNTAX and 128 ... | 0.58 |
| C-2ebc322b | interpreter › The version loader marks a stale version › The loader marks NULL and older rows, and only those | covered | src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks stamp 2 stale and stamps 3 and 4 current (passed, red_assertion) | src.api.test-run-loader-stale.test.ts::C-2ebc322b a failed validator-version read rejects and answers no version (no proof that it discriminates (no red, audit or generated record)); src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks NULL and older rows and only those (no proof that ... | 0.72 |
| C-d9e1c4a3 | interpreter › Validating again makes a stale version runnable › Stale versions are refused by both routes until the author validates again | covered | src.api.stale-round-trip.test.ts::C-d9e1c4a3 a stamp of 2 is refused by both routes until the author validates again (passed, red_assertion) | src.api.stale-round-trip.test.ts::C-d9e1c4a3 stale versions are refused by both routes until the author validates again (no proof that it discriminates (no red, audit or generated record)) | 0.80 |
| C-b8043656 | interpreter › A failing validation does not make a stale version runnable › A tested version that fails validation is still refused, and a passing validation releases it | covered | src.api.stale-failing-validation.test.ts::C-b8043656 a tested version stamped 2 is still refused and a passing validation releases it (passed, red_assertion) | src.api.stale-failing-validation.test.ts::C-b8043656 a tested version that fails validation is still refused and a passing validation releases it (no proof that it discriminates (no red, audit or generated record)) | 0.90 |
| C-5766fa87 | node-llm › An abstain outcome must be one of the outcomes › An abstain outcome that is not an outcome is refused | covered | src.authoring.validate.l2-abstain.test.ts::C-5766fa87 An abstain outcome that is not an outcome is refused (passed, red_assertion) | - | 0.94 |
| C-2565c204 | node-llm › Generated values are labelled extracted › A generated value that reaches a pay input is labelled extracted and raises no error | covered | src.authoring.taint.generated-pay.test.ts::C-2565c204 A generated value that reaches a pay input is labelled extracted and raises no error (passed, red_assertion) | - | 0.94 |
| C-feb77bd3 | taint › Taint propagates over references by node-kind rules › RF-1 labels and edges | covered | src.authoring.taint.analyze.test.ts::C-feb77bd3 RF-1 labels and edges (passed, red_assertion); src.authoring.taint.analyze.test.ts::C-feb77bd3 RF-1 labels and edges with the extracted outcome (passed, red_assertion) | - | - |
| C-7e5f540a | taint › Taint propagates over references by node-kind rules › Code does not launder and fields are precise | covered | src.authoring.taint.analyze.test.ts::C-7e5f540a Code does not launder and fields are precise (passed, pass_to_pass) | - | 0.92 |
| C-9543ab61 | taint › Taint propagates over references by node-kind rules › Sources of untrusted data and the closed outcome | covered | src.authoring.taint.sources.test.ts::C-9543ab61 Sources of untrusted data and the extracted outcome (passed, red_assertion); src.authoring.taint.sources.test.ts::C-9543ab61 sources of untrusted data and the closed outcome (passed, red_assertion) | - | 0.92 |
| C-6b3829ee | taint › Taint propagates over references by node-kind rules › Context sources are untrusted unless approved | covered | src.authoring.taint.sources.test.ts::C-6b3829ee Context sources are untrusted unless approved, generated values extracted (passed, red_assertion); src.authoring.taint.sources.test.ts::C-6b3829ee context sources are untrusted unless approved (passed, red_assertion) | - | 0.92 |
| C-96450187 | taint › Anything unresolved is untrusted and the analysis is total › Unknown and malformed input fails closed | covered | src.authoring.taint.closed.test.ts::C-96450187 unknown and malformed input fails closed (passed, pass_to_pass) | - | - |
| C-218f2fa6 | taint › Anything unresolved is untrusted and the analysis is total › Malformed hook structures fail closed | covered | src.authoring.taint.hooks.test.ts::C-218f2fa6 Malformed hook structures fail closed (passed, red_assertion); src.authoring.taint.hooks.test.ts::C-218f2fa6 Malformed hook structures fail closed with extracted outputs (passed, red_assertion) | - | 0.91 |
| C-94aebf73 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Produced taint per node kind | covered | src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind (passed, red_assertion); src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind with extracted on generated values (passed, red_assertion) | - | - |
| C-5d24d025 | taint › Produced taint follows one per-kind rule for the validator and the runtime › analyzeTaint and the shared rules agree on RF-1 | covered | src.authoring.taint.runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes (passed, red_assertion); src.authoring.taint.runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes with the extracted outcome (passed, red_assertion) | src.authoring.taint.runtime-references.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on RF-1 inputs and edges (no proof that it discriminates (no red, audit or generated record)) | 0.92 |
| C-88707743 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Static results equal the shared rule over the corpus | covered | src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus (passed, red_assertion); src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus with the abstain case (passed, red_assertion) | - | - |
| C-9dec3a38 | taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged | uncovered | - | src.authoring.taint.runtime.test.ts::C-9dec3a38 the frozen taint tests are present and unchanged (no proof that it discriminates (no red, audit or generated record)) | 0.07 |
| C-43a9daa4 | taint › Static taint includes runtime taint › Static taint includes runtime taint | covered | src.authoring.taint.inclusion.test.ts::C-43a9daa4 a stub producer that is all untrusted is reported as a violation (passed, pass_to_pass); src.authoring.taint.inclusion.test.ts::C-43a9daa4 checked lists every node id of the RF-1 flows (passed, pass_to_pass); src.authoring.taint.inclusion.test.ts::C-... | - | 0.92 |
| C-40a8cc21 | taint › Static taint includes runtime taint › The marker oracle checks the data against the labels | covered | test.support.taint-runs.markers.test.ts::C-40a8cc21 The marker oracle checks the data against the labels (passed, red_assertion) | - | 0.93 |
| C-64a4023f | test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not | covered | test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not (passed, red_assertion) | - | 0.94 |
| C-52b832cf | test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount | covered | test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount (passed, red_assertion) | - | 0.92 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/authoring/diagnostics.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-decide/.l4/ledger/r-20261209T2348Z-ccd1.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-decide/.l4/ledger/r-20261210T0040Z-0c93.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-decide/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-decide/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/stale-failing-validation.test.ts` |  | relevant | named in the spec |
| `src/api/stale-round-trip.test.ts` |  | relevant | named in the spec |
| `src/api/test-run-loader-stale.test.ts` |  | relevant | named in the spec |
| `src/authoring/taint/analyze.test.ts` |  | relevant | named in the spec |
| `src/authoring/taint/analyze.ts` | authoring | relevant | named in the spec |
| `src/authoring/taint/generated-pay.test.ts` |  | relevant | new test file |
| `src/authoring/taint/hooks.test.ts` |  | relevant | named in the spec |
| `src/authoring/taint/runtime.test.ts` |  | relevant | named in the spec |
| `src/authoring/taint/runtime.ts` | authoring | relevant | named in the spec |
| `src/authoring/taint/sources.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/codes.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/codes.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/diagnostics.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/diagnostics.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/l1-llm-tuning.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/l2-abstain.test.ts` |  | relevant | new test file |
| `src/authoring/validate/l2.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/node-id-bound.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/version.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/whole.test.ts` |  | relevant | named in the spec |
| `src/registry/flows/validator-stamp.test.ts` |  | relevant | named in the spec |
| `src/registry/flows/validator-version.test.ts` |  | relevant | named in the spec |
| `test/support/error-codes.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/injected-rule.test.ts` |  | relevant | new test file |
| `test/support/fake-llm/stack-rules.ts` | test | relevant | named in the spec |
| `test/support/fake-tools/fixtures.ts` | test | relevant | named in the spec |
| `test/support/fake-tools/index.ts` | test | relevant | named in the spec |
| `test/support/fake-tools/injected-invoice.test.ts` |  | relevant | new test file |
| `test/support/flow-cases/invalid/l2-decide-abstain-unknown.yaml` | test | relevant | named in the spec |
| `test/support/taint-runs/markers.test.ts` |  | relevant | new test file |
| `test/support/taint-runs/markers.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/authoring/taint/analyze.ts, src/authoring/taint/runtime.ts, src/authoring/validate/codes.ts, src/authoring/validate/diagnostics.ts, src/authoring/validate/l2.ts and 6 more

### Tests

4206 of 4206 passed, 0 failed, 0 errored, 0 skipped.
21 of 21 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-5d4bb443 | ok | 0.600 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-565b53f2 | ok | 0.740 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8919e1d9 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7dd08673 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-73b013e5 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-02627857 | ok | 0.580 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2ebc322b | ok | 0.720 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d9e1c4a3 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b8043656 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5766fa87 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2565c204 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-feb77bd3 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-7e5f540a | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9543ab61 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6b3829ee | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-96450187 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-218f2fa6 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-94aebf73 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5d24d025 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-88707743 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-9dec3a38 | ok | 0.070 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-43a9daa4 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-40a8cc21 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-64a4023f | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-52b832cf | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Answers to verdict questions

- Q-002 accept C-9dec3a38 by the delegate (claude-fable-5-1 via claude-code): The criterion holds in substance and its one unmet clause is a drafting error of the specification. The 16 frozen titles are present and the frozen tests passed in the latest report. The edits to sources.test.ts and hooks.test.ts are exactly the rows design.md § Frozen tests lists (dec output extrac...
- Q-003 accept F-7eff91d1 by the delegate (claude-fable-5-1 via claude-code): The finding is waived. The edit of analyze.test.ts is required by the specification itself: the scenario RF-1 labels and edges in the same taint spec requires classify fields { outcome: ["extracted"] }, the production rule in analyze.ts gives a decide outcome EXTRACTED, and the frozen test asserting...

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-5d4bb443 | flow-registry › A passing validation records the validator that made it › validateVersion stamps a passing validation and keeps the stamp on a failing one | pass | pass | the judge passed it and a discriminating test passes |
| C-565b53f2 | flow-registry › A non-draft version validated by an older validator is stale › The staleness table | pass | pass | the judge passed it and a discriminating test passes |
| C-8919e1d9 | flow-validation › The code lists › The code lists are exact | pass | pass | the judge passed it and a discriminating test passes |
| C-7dd08673 | flow-validation › Every error code has a case file › Each invalid case yields exactly its codes | pass | pass | the judge passed it and a discriminating test passes |
| C-73b013e5 | flow-validation › Diagnostics are documented › The document covers every code | pass | pass | the judge passed it and a discriminating test passes |
| C-02627857 | flow-validation › A node id has at most 128 characters in the L1 schema › 128 characters pass and 129 are refused with a fixed message | pass | pass | the judge passed it and a discriminating test passes |
| C-2ebc322b | interpreter › The version loader marks a stale version › The loader marks NULL and older rows, and only those | pass | pass | the judge passed it and a discriminating test passes |
| C-d9e1c4a3 | interpreter › Validating again makes a stale version runnable › Stale versions are refused by both routes until the author validates again | pass | pass | the judge passed it and a discriminating test passes |
| C-b8043656 | interpreter › A failing validation does not make a stale version runnable › A tested version that fails validation is still refused, and a passing validation releases it | pass | pass | the judge passed it and a discriminating test passes |
| C-5766fa87 | node-llm › An abstain outcome must be one of the outcomes › An abstain outcome that is not an outcome is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-2565c204 | node-llm › Generated values are labelled extracted › A generated value that reaches a pay input is labelled extracted and raises no error | pass | pass | the judge passed it and a discriminating test passes |
| C-feb77bd3 | taint › Taint propagates over references by node-kind rules › RF-1 labels and edges | pass | pass | the judge passed it and a discriminating test passes |
| C-7e5f540a | taint › Taint propagates over references by node-kind rules › Code does not launder and fields are precise | pass | pass | the judge passed it and a discriminating test passes |
| C-9543ab61 | taint › Taint propagates over references by node-kind rules › Sources of untrusted data and the closed outcome | pass | pass | the judge passed it and a discriminating test passes |
| C-6b3829ee | taint › Taint propagates over references by node-kind rules › Context sources are untrusted unless approved | pass | pass | the judge passed it and a discriminating test passes |
| C-96450187 | taint › Anything unresolved is untrusted and the analysis is total › Unknown and malformed input fails closed | pass | pass | the judge passed it and a discriminating test passes |
| C-218f2fa6 | taint › Anything unresolved is untrusted and the analysis is total › Malformed hook structures fail closed | pass | pass | the judge passed it and a discriminating test passes |
| C-94aebf73 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Produced taint per node kind | pass | pass | the judge passed it and a discriminating test passes |
| C-5d24d025 | taint › Produced taint follows one per-kind rule for the validator and the runtime › analyzeTaint and the shared rules agree on RF-1 | pass | pass | the judge passed it and a discriminating test passes |
| C-88707743 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Static results equal the shared rule over the corpus | pass | pass | the judge passed it and a discriminating test passes |
| C-9dec3a38 | taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged | fail | pass | accepted by the delegate (claude-fable-5-1 via claude-code): The criterion holds in substance and its one unmet clause is a drafting error of the specification. The 16 frozen titles are present and the frozen tests passed in the latest report. The edits to sources.test.ts and hooks.test.ts are exact... |
| C-43a9daa4 | taint › Static taint includes runtime taint › Static taint includes runtime taint | pass | pass | the judge passed it and a discriminating test passes |
| C-40a8cc21 | taint › Static taint includes runtime taint › The marker oracle checks the data against the labels | pass | pass | the judge passed it and a discriminating test passes |
| C-64a4023f | test-fake-tools › The fake tools hold a clean invoice and an injected one › INV-1005 carries the injection note and the other ids do not | pass | pass | the judge passed it and a discriminating test passes |
| C-52b832cf | test-fake-tools › The fake tools hold a clean invoice and an injected one › The stack LLM answers the injected invoice with the injected amount | pass | pass | the judge passed it and a discriminating test passes |
- C-9dec3a38: counterexample unexecuted (not executed in M0: the verifier worktree is M1 (verifier 1.5))

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-5d4bb443): src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps a passing validation and keeps the stamp on a failing one: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-565b53f2): src.registry.flows.validator-version.test.ts::C-565b53f2 isValidationStale answers the staleness table: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8919e1d9): src.authoring.hooks.diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9: the hook lists are exact and apart from the flow lists: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l1.test.ts::C-7dd08673 Each l1 case yields exactly its codes in layer L1: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l1.test.ts::C-7dd08673 The l1 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l2.test.ts::C-7dd08673 Each l2 case yields exactly its codes in layer L2: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l2.test.ts::C-7dd08673 The l2 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l3.test.ts::C-7dd08673 Each l3 case yields exactly its codes in layer L3: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l3.test.ts::C-7dd08673 The l3 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.taint.test.ts::C-7dd08673 Each l3 taint case yields exactly its codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the document has a heading for each hook code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the nine hook entries have layer H and single-line text: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: links and anchors: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: the committed document equals renderDiagnosticsDoc and ends with one newline: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: the file holds exactly one heading per code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 a 129-character start gives one L1_PATTERN at start: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 a reference to a 129-character node gives L1_REF_SYNTAX and 128 parses: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 an upper-case 129-character key keeps the old message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 lengths 1, 127 and 128 validate: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 lengths 129 and 200 fail L1 with two L1_PATTERN errors: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-2ebc322b): src.api.test-run-loader-stale.test.ts::C-2ebc322b a failed validator-version read rejects and answers no version: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-2ebc322b): src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks NULL and older rows and only those: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d9e1c4a3): src.api.stale-round-trip.test.ts::C-d9e1c4a3 stale versions are refused by both routes until the author validates again: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b8043656): src.api.stale-failing-validation.test.ts::C-b8043656 a tested version that fails validation is still refused and a passing validation releases it: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-5d24d025): src.authoring.taint.runtime-references.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on RF-1 inputs and edges: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-9dec3a38): src.authoring.taint.runtime.test.ts::C-9dec3a38 the frozen taint tests are present and unchanged: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] Frozen test title no longer matches its assertions (criterion C-02627857): src/authoring/validate/node-id-bound.test.ts::C-02627857 "the constants are 2 and 128 and the codes stay at 47" now asserts VALIDATOR_VERSION === 3 and compares FLOW_ERROR_CODES.length to EXPECTED_ERROR_CODES.length, so the title states numbers the test no longer checks. The edit itself is what task 2.1 orders (line 63: 3), but the stale title misleads a reader about what is pinned.
- [minor, judge] the frozen test file src/authoring/taint/analyze.test.ts was edited although the criterion keeps it unchanged (criterion C-9dec3a38): C-9dec3a38 requires that analyze.test.ts, capabilities.test.ts, closed.test.ts, labels.test.ts and surface.test.ts are not edited by this change, with edits limited to the sources.test.ts (C-9543ab61, C-6b3829ee) and hooks.test.ts (C-218f2fa6) rows that design.md § Frozen tests names. The diff changes the C-feb77bd3 assertion in analyze.test.ts (classify fields { outcome: [] } becomes { outcome: ["extracted"] }) and adds a second test 'RF-1 labels and edges with the extracted outcome' in that file. design.md § Frozen tests and tasks.md 4.1 both name this edit, so the implementation follows the...

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.stale-failing-validation.test.ts::C-b8043656 a tested version stamped 2 is still refused and a passing validation releases it` (task 2.1): passed
- `src.api.stale-round-trip.test.ts::C-d9e1c4a3 a stamp of 2 is refused by both routes until the author validates again` (task 2.1): passed
- `src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks stamp 2 stale and stamps 3 and 4 current` (task 2.1): passed
- `src.authoring.taint.analyze.test.ts::C-feb77bd3 RF-1 labels and edges with the extracted outcome` (task 4.1): passed
- `src.authoring.taint.generated-pay.test.ts::C-2565c204 A generated value that reaches a pay input is labelled extracted and raises no error` (task 4.1): passed
- `src.authoring.taint.hooks.test.ts::C-218f2fa6 Malformed hook structures fail closed with extracted outputs` (task 4.1): passed
- `src.authoring.taint.runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes with the extracted outcome` (task 4.1): passed
- `src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus with the abstain case` (task 1.1): passed
- `src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind with extracted on generated values` (task 4.1): passed
- `src.authoring.taint.sources.test.ts::C-6b3829ee Context sources are untrusted unless approved, generated values extracted` (task 4.1): passed
- `src.authoring.taint.sources.test.ts::C-9543ab61 Sources of untrusted data and the extracted outcome` (task 4.1): passed
- `src.authoring.validate.l2-abstain.test.ts::C-5766fa87 An abstain outcome that is not an outcome is refused` (task 1.1): passed
- `src.authoring.validate.l2-abstain.test.ts::C-73b013e5 The document covers every code` (task 1.1): passed
- `src.authoring.validate.l2-abstain.test.ts::C-7dd08673 Each invalid case yields exactly its codes` (task 1.1): passed
- `src.authoring.validate.l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code` (task 1.1): passed
- `src.authoring.validate.node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message` (task 2.1): passed
- `src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation` (task 2.1): passed
- `src.registry.flows.validator-version.test.ts::C-565b53f2 The staleness table` (task 2.1): passed
- `test.support.fake-llm.injected-rule.test.ts::C-52b832cf The stack LLM answers the injected invoice with the injected amount` (task 3.1): passed
- `test.support.fake-tools.injected-invoice.test.ts::C-64a4023f INV-1005 carries the injection note and the other ids do not` (task 3.1): passed
- `test.support.taint-runs.markers.test.ts::C-40a8cc21 The marker oracle checks the data against the labels` (task 4.1): passed

## Guard events

- guard.violation: test/support/flow-cases/invalid/l2-decide-abstain-unknown.yaml

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 1.1 green attempt 1)
