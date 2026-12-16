# Verification: openspec:add-context-validation: PASS (round 1)

traceability: 24/24 criteria covered by a discriminating test

- Base: `cd3656f49eefd9824c7341a4676ebe13de915d07`
- Head: `0ea62920ff248c3aad70cff6f4f1c2d1be4eab0f`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `09ec1262ba384575a768f10228d0f66825a16a4da82a9105ab42a318263f296f`
  - part 1: 36 file(s), 116681 characters, profile nemotron-judge-oc2, reply valid
  - part 2: 6 file(s), 7496 characters, profile nemotron-judge-oc2, reply repaired
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.8 | base main@cd3656f49e contained |
| 1 | integrity | ok | 1275.9 | 11 sub-checks; scope: 43 changed file(s) |
| 2 | build | ok | 44.7 |  |
| 3 | tests | ok | 695.8 |  |
| 4 | traceability | ok | 0.4 | 24/24 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/authoring/format/catalogue.ts, src/authoring/taint/capabilities.ts, src/authoring/validate/codes.ts, src/authoring/validate/diagnostics.ts, src/authoring/validate/l1.ts and 9 more |
| 8 | s1 judge | ok | 0.9 | 18/24 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 559.9 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261215T2352Z-708a/008-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261215T2352Z-708a/009-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261215T2352Z-708a/010-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261215T2352Z-708a/011-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261215T2352Z-708a/012-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261215T2352Z-708a/013-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261215T2352Z-708a/014-e2e.log |

## Files by part

- part 1: src/authoring/taint/capabilities.ts (1735 characters)
- part 1: src/authoring/format/catalogue.ts (692 characters)
- part 1: src/registry/catalogue.ts (2378 characters)
- part 1: src/authoring/validate/codes.test.ts (1517 characters)
- part 1: src/authoring/validate/codes.ts (458 characters)
- part 1: src/registry/context-catalogue.db.test.ts (11560 characters)
- part 1: src/registry/context-catalogue.ts (983 characters)
- part 1: src/authoring/validate/context-codes.test.ts (3663 characters)
- part 1: src/authoring/taint/context-corpus.test.ts (2172 characters)
- part 1: src/authoring/validate/context-l1.test.ts (9830 characters)
- part 1: src/authoring/validate/context-l2.test.ts (6395 characters)
- part 1: src/authoring/taint/context-private.test.ts (5761 characters)
- part 1: src/registry/context-private.test.ts (990 characters)
- part 1: docs/authoring/diagnostics.md (554 characters)
- part 1: src/authoring/validate/diagnostics.test.ts (594 characters)
- part 1: src/authoring/validate/diagnostics.ts (735 characters)
- part 1: test/support/error-codes.ts (446 characters)
- part 1: docs/authoring/format.md (1347 characters)
- part 1: src/authoring/format/format-doc-context.test.ts (1532 characters)
- part 1: src/registry/index.ts (943 characters)
- part 1: src/authoring/validate/l1.ts (1073 characters)
- part 1: src/authoring/validate/l2.ts (1868 characters)
- part 1: src/authoring/validate/l2-abstain.test.ts (3735 characters)
- part 1: test/support/flow-cases/invalid/l2-unknown-context-source.yaml (937 characters)
- part 1: src/main.context-validation.test.ts (9803 characters)
- part 1: src/main.ts (1299 characters)
- part 1: src/authoring/validate/node-id-bound.test.ts (2252 characters)
- part 1: src/authoring/taint/runtime.test.ts (1164 characters)
- part 1: src/authoring/validate/schema.ts (1527 characters)
- part 1: src/api/stale-failing-validation.test.ts (2018 characters)
- part 1: src/api/stale-hole-v4.test.ts (5677 characters)
- part 1: src/api/stale-loader-v4.test.ts (4024 characters)
- part 1: src/api/stale-round-trip.test.ts (1789 characters)
- part 1: src/api/stale-routes-v4.test.ts (8019 characters)
- part 1: src/registry/flows/stale-v4.db.test.ts (4887 characters)
- part 1: openspec/changes/add-context-validation/tasks.md (12324 characters)
- part 2: src/api/test-run-loader-stale.test.ts (2795 characters)
- part 2: src/authoring/validate/validate.ts (1240 characters)
- part 2: src/registry/flows/validator-stamp.test.ts (1437 characters)
- part 2: src/registry/flows/validator-version.test.ts (793 characters)
- part 2: src/authoring/validate/version.ts (649 characters)
- part 2: src/authoring/validate/whole.test.ts (582 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 11 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/stale-failing-validation.test.ts, src/api/stale-hole-v4.test.ts, src/api/stale-loader-v4.test.ts, src/api/stale-round-trip.test.ts, src/api/stale-routes-v4.test.ts (+33 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4214 of 4214 base tests pass on the unit's code with its 24 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src.api.stale-failing-validation.test.ts::C-b8043656 a tested version stamped 2 is still refused and a passing validation releases it (named by the task text, plan:m10@763a79c274aaf654)
- src.api.stale-round-trip.test.ts::C-d9e1c4a3 a stamp of 2 is refused by both routes until the author validates again (named by the task text, plan:m10@763a79c274aaf654)
- src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks stamp 2 stale and stamps 3 and 4 current (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.codes.test.ts::C-8919e1d9 The code lists are exact (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.l2-abstain.test.ts::C-73b013e5 The document covers every code (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.l2-abstain.test.ts::C-7dd08673 Each invalid case yields exactly its codes (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47 (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.node-id-bound.test.ts::C-eaac02ef a selector naming the existing node done passes (named by the task text, plan:m10@763a79c274aaf654)
- src.authoring.validate.whole.test.ts::C-7dd08673 each invalid case yields exactly its codes (named by the task text, plan:m10@763a79c274aaf654)
- src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation (named by the task text, plan:m10@763a79c274aaf654)
- src.registry.flows.validator-version.test.ts::C-565b53f2 The staleness table (named by the task text, plan:m10@763a79c274aaf654)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-cdb006e4 | flow-format › The format document states the context rules › format.md states the context entry, its scope rule and the registration rule | covered | src.authoring.format.format-doc-context.test.ts::C-cdb006e4 format.md states the context entry, its scope rule and the registration rule (passed, red_assertion) | - | 0.91 |
| C-5d4bb443 | flow-registry › A passing validation records the validator that made it › validateVersion stamps a passing validation and keeps the stamp on a failing one | covered | src.registry.flows.stale-v4.db.test.ts::C-5d4bb443 T1 to T7 a passing validation stamps 4 and a failing one keeps the stamp (passed, red_assertion); src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps 3 and keeps 2 on a failing validation (passed, red_assertion) | src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps a passing validation and keeps the stamp on a failing one (no proof that it discriminates (no red, audit or generated record)) | 0.77 |
| C-565b53f2 | flow-registry › A non-draft version validated by an older validator is stale › The staleness table | covered | src.registry.flows.stale-v4.db.test.ts::C-565b53f2 the staleness table holds against 4 (passed, red_assertion); src.registry.flows.validator-version.test.ts::C-565b53f2 The staleness table (passed, red_assertion) | src.registry.flows.validator-version.test.ts::C-565b53f2 isValidationStale answers the staleness table (no proof that it discriminates (no red, audit or generated record)) | 0.90 |
| C-8919e1d9 | flow-validation › The code lists › The code lists are exact | covered | src.authoring.validate.codes.test.ts::C-8919e1d9 The code lists are exact (passed, red_assertion); src.authoring.validate.context-codes.test.ts::C-8919e1d9 the code lists hold the context source code after the abstain code (passed, red_assertion) | src.authoring.hooks.diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9: the hook lists are exact and apart from the flow lists (no proof that it discriminates (no red, audit or generated record)); src.authoring.validate.l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code (no proof that... | 0.91 |
| C-7dd08673 | flow-validation › Every error code has a case file › Each invalid case yields exactly its codes | covered | src.authoring.validate.context-codes.test.ts::C-7dd08673 the unknown context source case yields exactly its code (passed, red_assertion); src.authoring.validate.whole.test.ts::C-7dd08673 each invalid case yields exactly its codes (passed, red_assertion) | src.authoring.validate.cases-l1.test.ts::C-7dd08673 Each l1 case yields exactly its codes in layer L1 (no proof that it discriminates (no red, audit or generated record)); src.authoring.validate.cases-l1.test.ts::C-7dd08673 The l1 case files are listed with their expected codes (no proof that it dis... | 0.91 |
| C-69e1a698 | flow-validation › Catalogue lookups follow the Catalogue interface › The two delegate codes | covered | src.authoring.validate.cases-l2.test.ts::C-69e1a698 Delegate target and workflow are told apart from the catalogue (passed, pass_to_pass) | - | 0.91 |
| C-db5f6eb7 | flow-validation › Catalogue lookups follow the Catalogue interface › A profile reference is checked in L2 against name@alias | covered | src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L1 known profile is asked and L5 with neither field asks nothing (passed, pass_to_pass); src.authoring.validate.l2-profile.test.ts::C-db5f6eb7 L2 unknown profile is one error at profile (passed, pass_to_pass); src.authoring.validate.l2-profile.te... | - | 0.93 |
| C-f162647a | flow-validation › Catalogue lookups follow the Catalogue interface › A context source is checked in L2 against the registry | covered | src.authoring.validate.context-l2.test.ts::C-f162647a a registered source passes on each of the four kinds (passed, red_assertion); src.authoring.validate.context-l2.test.ts::C-f162647a an unregistered source is one error, whatever the catalogue and tier (passed, red_assertion); src.authoring.valida... | - | - |
| C-73b013e5 | flow-validation › Diagnostics are documented › The document covers every code | covered | src.authoring.validate.context-codes.test.ts::C-73b013e5 the diagnostics hold the context source entry and its section (passed, red_assertion); src.authoring.validate.diagnostics.test.ts::C-73b013e5: DIAGNOSTICS has one entry per code in list order with single-line text (passed, red_assertion) | src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the document has a heading for each hook code (no proof that it discriminates (no red, audit or generated record)); src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the nine hook entries have layer H and single-line text (no proof ... | - |
| C-02627857 | flow-validation › A node id has at most 128 characters in the L1 schema › 128 characters pass and 129 are refused with a fixed message | covered | src.authoring.validate.context-codes.test.ts::C-02627857 Z4 the validator is version 4, the node id bound is 128 and the codes are 49 (passed, red_assertion); src.authoring.validate.node-id-bound.test.ts::C-02627857 the constants are 2 and 128 and the codes stay at 47 (passed, red_assertion) | src.authoring.validate.node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message (no proof that it discriminates (no red, audit or generated record)); src.authoring.validate.node-id-bound.test.ts::C-02627857 a 129-character start gives one L1_PATTERN at start (no... | 0.47 |
| C-e4a9ebe2 | flow-validation › A context entry has a closed shape and a plain-text scope › A scope never holds a reference | covered | src.authoring.validate.context-l1.test.ts::C-e4a9ebe2 a scope never holds a reference (passed, red_assertion) | - | 0.91 |
| C-6ee612d9 | flow-validation › A context entry has a closed shape and a plain-text scope › Entry, budget and tier forms are closed | covered | src.authoring.validate.context-l1.test.ts::C-6ee612d9 entry budget and tier forms are closed (passed, red_assertion) | - | 0.91 |
| C-2ebc322b | interpreter › The version loader marks a stale version › The loader marks NULL and older rows, and only those | covered | src.api.stale-loader-v4.test.ts::C-2ebc322b L1 to L9 the loader marks NULL and older stamps against 4 (passed, red_assertion); src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks stamp 2 stale and stamps 3 and 4 current (passed, red_assertion) | src.api.test-run-loader-stale.test.ts::C-2ebc322b a failed validator-version read rejects and answers no version (no proof that it discriminates (no red, audit or generated record)); src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks NULL and older rows and only those (no proof that ... | 0.88 |
| C-d9e1c4a3 | interpreter › Validating again makes a stale version runnable › Stale versions are refused by both routes until the author validates again | covered | src.api.stale-round-trip.test.ts::C-d9e1c4a3 a stamp of 2 is refused by both routes until the author validates again (passed, red_assertion); src.api.stale-routes-v4.test.ts::C-d9e1c4a3 R0 to R6 stale versions are refused by both routes until validated again at 4 (passed, red_assertion) | src.api.stale-round-trip.test.ts::C-d9e1c4a3 stale versions are refused by both routes until the author validates again (no proof that it discriminates (no red, audit or generated record)) | 0.92 |
| C-b8043656 | interpreter › A failing validation does not make a stale version runnable › A tested version that fails validation is still refused, and a passing validation releases it | covered | src.api.stale-failing-validation.test.ts::C-b8043656 a tested version stamped 2 is still refused and a passing validation releases it (passed, red_assertion); src.api.stale-hole-v4.test.ts::C-b8043656 H0 to H4 a tested version failing validation stays refused until a pass stamps 4 (passed, red_asser... | src.api.stale-failing-validation.test.ts::C-b8043656 a tested version that fails validation is still refused and a passing validation releases it (no proof that it discriminates (no red, audit or generated record)) | 0.95 |
| C-34d3d7c9 | registry-blocks › A registry catalogue answers fed context sources › Fed context sources answer contextSource and compose in order | covered | src.registry.context-catalogue.db.test.ts::C-34d3d7c9 a catalogue with no fed sources answers undefined (passed, red_assertion); src.registry.context-catalogue.db.test.ts::C-34d3d7c9 composeCatalogueExtensions runs in order and rejects with the first error (passed, red_assertion); src.registry.conte... | - | - |
| C-50e3194e | registry-blocks › A registry catalogue answers fed context sources › A load feeds the unretired sources of its own tenant | covered | src.registry.context-catalogue.db.test.ts::C-50e3194e a load feeds the unretired sources of its own tenant (passed, red_assertion) | - | 0.55 |
| C-d261db15 | registry-blocks › The engine feeds registered context sources to both validation sites › The validate route and the interpreter answer from the registered sources | covered | src.main.context-validation.test.ts::C-d261db15 M1 the validate route and the interpreter answer from the registered sources (passed, red_assertion) | - | 0.93 |
| C-94aebf73 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Produced taint per node kind | covered | src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind (passed, pass_to_pass); src.authoring.taint.runtime.test.ts::C-94aebf73 Produced taint per node kind with extracted on generated values (passed, pass_to_pass) | - | - |
| C-5d24d025 | taint › Produced taint follows one per-kind rule for the validator and the runtime › analyzeTaint and the shared rules agree on RF-1 | covered | src.authoring.taint.runtime-references.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on RF-1 inputs and edges (passed, pass_to_pass); src.authoring.taint.runtime.test.ts::C-5d24d025 analyzeTaint and the shared rules agree on the RF-1 nodes (passed, pass_to_pass); src.authoring.taint.ru... | - | 0.91 |
| C-88707743 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Static results equal the shared rule over the corpus | covered | src.authoring.taint.context-corpus.test.ts::C-88707743 the corpus holds the context source case and every node agrees (passed, red_assertion); src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus (passed, red_assertion) | src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus with the abstain case (no proof that it discriminates (no red, audit or generated record)) | - |
| C-9dec3a38 | taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged | covered | src.authoring.taint.runtime.test.ts::C-9dec3a38 the frozen taint tests are present and unchanged (passed, pass_to_pass) | - | 0.81 |
| C-fef85bb8 | taint › A context entry is a private read unless the registry says public › A context source is a private read unless it is public | covered | src.authoring.taint.context-private.test.ts::C-fef85bb8 P1 a private source is a reads_private site on each of the four kinds (passed, red_assertion); src.authoring.taint.context-private.test.ts::C-fef85bb8 P2 a public source and a catalogue without the member add nothing (passed, red_assertion); sr... | - | - |
| C-cf602d4e | taint › A context entry is a private read unless the registry says public › A private fact completes the lethal trifecta | covered | src.authoring.taint.context-private.test.ts::C-cf602d4e P10 a private fact completes the lethal trifecta (passed, red_assertion); src.authoring.taint.context-private.test.ts::C-cf602d4e P11 a public fact leaves no warning (passed, red_assertion) | - | 0.94 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/authoring/diagnostics.md` |  | none | exempt: harness, spec or documentation path |
| `docs/authoring/format.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-validation/.l4/ledger/r-20261215T1821Z-bf33.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-validation/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/stale-failing-validation.test.ts` |  | relevant | named in the spec |
| `src/api/stale-hole-v4.test.ts` |  | relevant | new test file |
| `src/api/stale-loader-v4.test.ts` |  | relevant | new test file |
| `src/api/stale-round-trip.test.ts` |  | relevant | named in the spec |
| `src/api/stale-routes-v4.test.ts` |  | relevant | new test file |
| `src/api/test-run-loader-stale.test.ts` |  | relevant | named in the spec |
| `src/authoring/format/catalogue.ts` | authoring | relevant | named in the spec |
| `src/authoring/format/format-doc-context.test.ts` |  | relevant | new test file |
| `src/authoring/taint/capabilities.ts` | authoring | relevant | named in the spec |
| `src/authoring/taint/context-corpus.test.ts` |  | relevant | new test file |
| `src/authoring/taint/context-private.test.ts` |  | relevant | new test file |
| `src/authoring/taint/runtime.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/codes.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/codes.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/context-codes.test.ts` |  | relevant | new test file |
| `src/authoring/validate/context-l1.test.ts` |  | relevant | new test file |
| `src/authoring/validate/context-l2.test.ts` |  | relevant | new test file |
| `src/authoring/validate/diagnostics.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/diagnostics.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/l1.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/l2-abstain.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/l2.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/node-id-bound.test.ts` |  | relevant | named in the spec |
| `src/authoring/validate/schema.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/validate.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/version.ts` | authoring | relevant | named in the spec |
| `src/authoring/validate/whole.test.ts` |  | relevant | named in the spec |
| `src/main.context-validation.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `src/registry/catalogue.ts` | registry | relevant | named in the spec |
| `src/registry/context-catalogue.db.test.ts` |  | relevant | new test file |
| `src/registry/context-catalogue.ts` | registry | relevant | named in the spec |
| `src/registry/context-private.test.ts` |  | relevant | new test file |
| `src/registry/flows/stale-v4.db.test.ts` |  | relevant | new test file |
| `src/registry/flows/validator-stamp.test.ts` |  | relevant | named in the spec |
| `src/registry/flows/validator-version.test.ts` |  | relevant | named in the spec |
| `src/registry/index.ts` | registry | relevant | named in the spec |
| `test/support/error-codes.ts` | test | relevant | named in the spec |
| `test/support/flow-cases/invalid/l2-unknown-context-source.yaml` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/authoring/format/catalogue.ts, src/authoring/taint/capabilities.ts, src/authoring/validate/codes.ts, src/authoring/validate/diagnostics.ts, src/authoring/validate/l1.ts and 9 more

### Tests

4433 of 4433 passed, 0 failed, 0 errored, 0 skipped.
32 of 32 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-cdb006e4 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5d4bb443 | ok | 0.770 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-565b53f2 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8919e1d9 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7dd08673 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-69e1a698 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-db5f6eb7 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f162647a | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-73b013e5 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-02627857 | ok | 0.470 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e4a9ebe2 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6ee612d9 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2ebc322b | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d9e1c4a3 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b8043656 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-34d3d7c9 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-50e3194e | ok | 0.550 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d261db15 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-94aebf73 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5d24d025 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-88707743 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-9dec3a38 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fef85bb8 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-cf602d4e | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-cdb006e4 | flow-format › The format document states the context rules › format.md states the context entry, its scope rule and the registration rule | pass | pass | the judge passed it and a discriminating test passes |
| C-5d4bb443 | flow-registry › A passing validation records the validator that made it › validateVersion stamps a passing validation and keeps the stamp on a failing one | pass | pass | the judge passed it and a discriminating test passes |
| C-565b53f2 | flow-registry › A non-draft version validated by an older validator is stale › The staleness table | pass | pass | the judge passed it and a discriminating test passes |
| C-8919e1d9 | flow-validation › The code lists › The code lists are exact | pass | pass | the judge passed it and a discriminating test passes |
| C-7dd08673 | flow-validation › Every error code has a case file › Each invalid case yields exactly its codes | pass | pass | the judge passed it and a discriminating test passes |
| C-69e1a698 | flow-validation › Catalogue lookups follow the Catalogue interface › The two delegate codes | pass | pass | the judge passed it and a discriminating test passes |
| C-db5f6eb7 | flow-validation › Catalogue lookups follow the Catalogue interface › A profile reference is checked in L2 against name@alias | pass | pass | the judge passed it and a discriminating test passes |
| C-f162647a | flow-validation › Catalogue lookups follow the Catalogue interface › A context source is checked in L2 against the registry | pass | pass | the judge passed it and a discriminating test passes |
| C-73b013e5 | flow-validation › Diagnostics are documented › The document covers every code | pass | pass | the judge passed it and a discriminating test passes |
| C-02627857 | flow-validation › A node id has at most 128 characters in the L1 schema › 128 characters pass and 129 are refused with a fixed message | pass | pass | the judge passed it and a discriminating test passes |
| C-e4a9ebe2 | flow-validation › A context entry has a closed shape and a plain-text scope › A scope never holds a reference | pass | pass | the judge passed it and a discriminating test passes |
| C-6ee612d9 | flow-validation › A context entry has a closed shape and a plain-text scope › Entry, budget and tier forms are closed | pass | pass | the judge passed it and a discriminating test passes |
| C-2ebc322b | interpreter › The version loader marks a stale version › The loader marks NULL and older rows, and only those | pass | pass | the judge passed it and a discriminating test passes |
| C-d9e1c4a3 | interpreter › Validating again makes a stale version runnable › Stale versions are refused by both routes until the author validates again | pass | pass | the judge passed it and a discriminating test passes |
| C-b8043656 | interpreter › A failing validation does not make a stale version runnable › A tested version that fails validation is still refused, and a passing validation releases it | pass | pass | the judge passed it and a discriminating test passes |
| C-34d3d7c9 | registry-blocks › A registry catalogue answers fed context sources › Fed context sources answer contextSource and compose in order | pass | pass | the judge passed it and a discriminating test passes |
| C-50e3194e | registry-blocks › A registry catalogue answers fed context sources › A load feeds the unretired sources of its own tenant | pass | pass | the judge passed it and a discriminating test passes |
| C-d261db15 | registry-blocks › The engine feeds registered context sources to both validation sites › The validate route and the interpreter answer from the registered sources | pass | pass | the judge passed it and a discriminating test passes |
| C-94aebf73 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Produced taint per node kind | pass | pass | the judge passed it and a discriminating test passes |
| C-5d24d025 | taint › Produced taint follows one per-kind rule for the validator and the runtime › analyzeTaint and the shared rules agree on RF-1 | pass | pass | the judge passed it and a discriminating test passes |
| C-88707743 | taint › Produced taint follows one per-kind rule for the validator and the runtime › Static results equal the shared rule over the corpus | pass | pass | the judge passed it and a discriminating test passes |
| C-9dec3a38 | taint › Produced taint follows one per-kind rule for the validator and the runtime › The frozen taint tests stay green unchanged | pass | pass | the judge passed it and a discriminating test passes |
| C-fef85bb8 | taint › A context entry is a private read unless the registry says public › A context source is a private read unless it is public | pass | pass | the judge passed it and a discriminating test passes |
| C-cf602d4e | taint › A context entry is a private read unless the registry says public › A private fact completes the lethal trifecta | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-5d4bb443): src.registry.flows.validator-stamp.test.ts::C-5d4bb443 validateVersion stamps a passing validation and keeps the stamp on a failing one: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-565b53f2): src.registry.flows.validator-version.test.ts::C-565b53f2 isValidationStale answers the staleness table: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8919e1d9): src.authoring.hooks.diagnostics-hooks.test.ts::C-d672ebad C-8919e1d9: the hook lists are exact and apart from the flow lists: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-8919e1d9): src.authoring.validate.l2-abstain.test.ts::C-8919e1d9 The code lists hold the abstain code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l1.test.ts::C-7dd08673 Each l1 case yields exactly its codes in layer L1: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l1.test.ts::C-7dd08673 The l1 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l2.test.ts::C-7dd08673 Each l2 case yields exactly its codes in layer L2: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l2.test.ts::C-7dd08673 The l2 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l3.test.ts::C-7dd08673 Each l3 case yields exactly its codes in layer L3: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.cases-l3.test.ts::C-7dd08673 The l3 case files are listed with their expected codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.l2-abstain.test.ts::C-7dd08673 Each invalid case yields exactly its codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-7dd08673): src.authoring.validate.taint.test.ts::C-7dd08673 Each l3 taint case yields exactly its codes: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the document has a heading for each hook code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.hooks.diagnostics-hooks.test.ts::C-73b013e5: the nine hook entries have layer H and single-line text: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: links and anchors: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: the committed document equals renderDiagnosticsDoc and ends with one newline: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.diagnostics.test.ts::C-73b013e5: the file holds exactly one heading per code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-73b013e5): src.authoring.validate.l2-abstain.test.ts::C-73b013e5 The document covers every code: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 128 characters pass and 129 are refused with a fixed message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 a 129-character start gives one L1_PATTERN at start: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 a reference to a 129-character node gives L1_REF_SYNTAX and 128 parses: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 an upper-case 129-character key keeps the old message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 lengths 1, 127 and 128 validate: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-02627857): src.authoring.validate.node-id-bound.test.ts::C-02627857 lengths 129 and 200 fail L1 with two L1_PATTERN errors: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-2ebc322b): src.api.test-run-loader-stale.test.ts::C-2ebc322b a failed validator-version read rejects and answers no version: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-2ebc322b): src.api.test-run-loader-stale.test.ts::C-2ebc322b the loader marks NULL and older rows and only those: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-d9e1c4a3): src.api.stale-round-trip.test.ts::C-d9e1c4a3 stale versions are refused by both routes until the author validates again: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-b8043656): src.api.stale-failing-validation.test.ts::C-b8043656 a tested version that fails validation is still refused and a passing validation releases it: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-88707743): src.authoring.taint.runtime.test.ts::C-88707743 Static results equal the shared rule over the corpus with the abstain case: no proof that it discriminates (no red, audit or generated record)

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.stale-hole-v4.test.ts::C-b8043656 H0 to H4 a tested version failing validation stays refused until a pass stamps 4` (task 5.1): passed
- `src.api.stale-loader-v4.test.ts::C-2ebc322b L1 to L9 the loader marks NULL and older stamps against 4` (task 5.1): passed
- `src.api.stale-routes-v4.test.ts::C-d9e1c4a3 R0 to R6 stale versions are refused by both routes until validated again at 4` (task 5.1): passed
- `src.authoring.format.format-doc-context.test.ts::C-cdb006e4 format.md states the context entry, its scope rule and the registration rule` (task 7.1): passed
- `src.authoring.taint.context-corpus.test.ts::C-88707743 the corpus holds the context source case and every node agrees` (task 3.1): passed
- `src.authoring.taint.context-private.test.ts::C-cf602d4e P10 a private fact completes the lethal trifecta` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-cf602d4e P11 a public fact leaves no warning` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-fef85bb8 P1 a private source is a reads_private site on each of the four kinds` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-fef85bb8 P2 a public source and a catalogue without the member add nothing` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-fef85bb8 P3 a lookup answering undefined fails closed like private` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-fef85bb8 P4 an unreviewed private source is both untrusted and private` (task 4.1): passed
- `src.authoring.taint.context-private.test.ts::C-fef85bb8 P5 an entry that is not an object gives the empty-tool site in both lists` (task 4.1): passed
- `src.authoring.validate.context-codes.test.ts::C-02627857 Z4 the validator is version 4, the node id bound is 128 and the codes are 49` (task 5.1): passed
- `src.authoring.validate.context-codes.test.ts::C-73b013e5 the diagnostics hold the context source entry and its section` (task 3.1): passed
- `src.authoring.validate.context-codes.test.ts::C-7dd08673 the unknown context source case yields exactly its code` (task 3.1): passed
- `src.authoring.validate.context-codes.test.ts::C-8919e1d9 the code lists hold the context source code after the abstain code` (task 3.1): passed
- `src.authoring.validate.context-l1.test.ts::C-6ee612d9 entry budget and tier forms are closed` (task 1.1): passed
- `src.authoring.validate.context-l1.test.ts::C-e4a9ebe2 a scope never holds a reference` (task 1.1): passed
- `src.authoring.validate.context-l2.test.ts::C-f162647a a registered source passes on each of the four kinds` (task 3.1): passed
- `src.authoring.validate.context-l2.test.ts::C-f162647a an unregistered source is one error, whatever the catalogue and tier` (task 3.1): passed
- `src.authoring.validate.context-l2.test.ts::C-f162647a the case flow against the catalogue file has no contextSource` (task 3.1): passed
- `src.authoring.validate.context-l2.test.ts::C-f162647a the other three kinds give the error at their own path` (task 3.1): passed
- `src.authoring.validate.context-l2.test.ts::C-f162647a two unknown entries give two errors and two questions` (task 3.1): passed
- `src.main.context-validation.test.ts::C-d261db15 M1 the validate route and the interpreter answer from the registered sources` (task 6.1): passed
- `src.registry.context-catalogue.db.test.ts::C-34d3d7c9 a catalogue with no fed sources answers undefined` (task 2.1): passed
- `src.registry.context-catalogue.db.test.ts::C-34d3d7c9 composeCatalogueExtensions runs in order and rejects with the first error` (task 2.1): passed
- `src.registry.context-catalogue.db.test.ts::C-34d3d7c9 fed context sources answer contextSource` (task 2.1): passed
- `src.registry.context-catalogue.db.test.ts::C-34d3d7c9 the first definition of a duplicated uri wins` (task 2.1): passed
- `src.registry.context-catalogue.db.test.ts::C-50e3194e a load feeds the unretired sources of its own tenant` (task 2.1): passed
- `src.registry.context-private.test.ts::C-fef85bb8 P3b a registry catalogue with no extras makes a context source a private read` (task 4.1): passed
- `src.registry.flows.stale-v4.db.test.ts::C-565b53f2 the staleness table holds against 4` (task 5.1): passed
- `src.registry.flows.stale-v4.db.test.ts::C-5d4bb443 T1 to T7 a passing validation stamps 4 and a failing one keeps the stamp` (task 5.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 1.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 1.1 green attempt 1)
