# Verification: openspec:add-policy-lint: PASS (round 1)

traceability: 10/10 criteria covered by a discriminating test

- Base: `b82f1c979428271c18afc2f744ee65f8819534d4`
- Head: `02b9354ec381db9ef388b82f820c400269ca9c63`
- Implementer profiles: hy4
- Judge: nemotron-judge-oc2, 1 call(s), prompt sha256 `6e40a35a6dd78d365635f302458eb7d0d34a7304384bd0365eb4de13d8b00899`
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@b82f1c9794 contained |
| 1 | integrity | ok | 531.6 | 11 sub-checks; scope: 7 changed file(s) |
| 2 | build | ok | 52.0 |  |
| 3 | tests | ok | 816.0 |  |
| 4 | traceability | ok | 0.3 | 10/10 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/assist/index.ts, src/assist/lint.ts |
| 8 | s1 judge | ok | 1.1 | 10/10 criteria judged by jev |
| 9 | judge | ok | 183.7 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261216T1228Z-5673/059-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261216T1228Z-5673/060-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261216T1228Z-5673/061-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261216T1228Z-5673/062-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261216T1228Z-5673/063-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261216T1228Z-5673/064-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261216T1228Z-5673/065-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 3 task(s): red and green compared |
| test path freeze | ok | 3 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/assist/index.test.ts, src/assist/index.ts, src/assist/lint-targets.test.ts, src/assist/lint.test.ts, src/assist/lint.ts |
| tdd history | ok | 3 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4263 of 4263 base tests pass on the unit's code with its 3 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-7e4a3910 | policy-lint › The lint is a separate report with two codes › The lint codes are a frozen list apart from the validator codes | covered | src.assist.index.test.ts::C-7e4a3910 The lint codes are a frozen list apart from the validator codes (passed, red_assertion) | - | 0.83 |
| C-c97e4c52 | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A block no grant covers is one finding | covered | src.assist.lint.test.ts::C-c97e4c52 A block no grant covers is one finding (passed, red_assertion) | - | 0.86 |
| C-162d078b | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A grant by role or by user counts and another subject's does not | covered | src.assist.lint.test.ts::C-162d078b A grant by role or by user counts and another subject's does not (passed, red_assertion) | - | 0.89 |
| C-449f3186 | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A grant's scope and arguments are not read | covered | src.assist.lint.test.ts::C-449f3186 A grant's scope and arguments are not read (passed, red_assertion) | - | 0.89 |
| C-a8269984 | policy-lint › A model node whose alias the human may not invoke is a LINT_LLM_DENIED finding › A model alias the human may not invoke is one finding at the profile field | covered | src.assist.lint.test.ts::C-a8269984 A model alias the human may not invoke is one finding at the profile field (passed, red_assertion) | - | 0.82 |
| C-4a4bf6e5 | policy-lint › Findings are ordered, once per node and code, with pointer paths › Findings are ordered by path, once per node and code, with escaped paths | covered | src.assist.lint.test.ts::C-4a4bf6e5 Findings are ordered by path, once per node and code, with escaped paths (passed, red_assertion) | - | 0.88 |
| C-a51a7792 | policy-lint › Only block and model nodes are linted, and lintTargets names them › Targets name the blocks and the model nodes in node-id order | covered | src.assist.lint-targets.test.ts::C-a51a7792 Targets name the blocks and the model nodes in node-id order (passed, red_assertion) | - | 0.92 |
| C-0d6b2c8f | policy-lint › Only block and model nodes are linted, and lintTargets names them › Other node kinds are not linted | covered | src.assist.lint.test.ts::C-0d6b2c8f Other node kinds are not linted (passed, red_assertion) | - | 0.83 |
| C-2ab36cb5 | policy-lint › The lint is total and pure › The lint is total and pure over mutated flows | covered | src.assist.index.test.ts::C-2ab36cb5 The lint is total and pure over mutated flows (passed, red_assertion) | - | 0.89 |
| C-70371d67 | policy-lint › The lint lives in `src/assist/lint.ts`, which imports only authoring › The lint file imports only authoring and the index exports the lint | covered | src.assist.index.test.ts::C-70371d67 The lint file imports only authoring and the index exports the lint (passed, red_assertion) | - | 0.83 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-policy-lint/.l4/ledger/r-20261216T1228Z-5673.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-policy-lint/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/assist/index.test.ts` |  | relevant | new test file |
| `src/assist/index.ts` | assist | relevant | named in the spec |
| `src/assist/lint-targets.test.ts` |  | relevant | new test file |
| `src/assist/lint.test.ts` |  | relevant | new test file |
| `src/assist/lint.ts` | assist | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/assist/index.ts, src/assist/lint.ts

### Tests

4460 of 4460 passed, 0 failed, 0 errored, 0 skipped.
10 of 10 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-7e4a3910 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c97e4c52 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-162d078b | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-449f3186 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a8269984 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4a4bf6e5 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a51a7792 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0d6b2c8f | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2ab36cb5 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-70371d67 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-7e4a3910 | policy-lint › The lint is a separate report with two codes › The lint codes are a frozen list apart from the validator codes | pass | pass | the judge passed it and a discriminating test passes |
| C-c97e4c52 | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A block no grant covers is one finding | pass | pass | the judge passed it and a discriminating test passes |
| C-162d078b | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A grant by role or by user counts and another subject's does not | pass | pass | the judge passed it and a discriminating test passes |
| C-449f3186 | policy-lint › A block that no grant covers is a LINT_NO_GRANT finding › A grant's scope and arguments are not read | pass | pass | the judge passed it and a discriminating test passes |
| C-a8269984 | policy-lint › A model node whose alias the human may not invoke is a LINT_LLM_DENIED finding › A model alias the human may not invoke is one finding at the profile field | pass | pass | the judge passed it and a discriminating test passes |
| C-4a4bf6e5 | policy-lint › Findings are ordered, once per node and code, with pointer paths › Findings are ordered by path, once per node and code, with escaped paths | pass | pass | the judge passed it and a discriminating test passes |
| C-a51a7792 | policy-lint › Only block and model nodes are linted, and lintTargets names them › Targets name the blocks and the model nodes in node-id order | pass | pass | the judge passed it and a discriminating test passes |
| C-0d6b2c8f | policy-lint › Only block and model nodes are linted, and lintTargets names them › Other node kinds are not linted | pass | pass | the judge passed it and a discriminating test passes |
| C-2ab36cb5 | policy-lint › The lint is total and pure › The lint is total and pure over mutated flows | pass | pass | the judge passed it and a discriminating test passes |
| C-70371d67 | policy-lint › The lint lives in `src/assist/lint.ts`, which imports only authoring › The lint file imports only authoring and the index exports the lint | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.assist.index.test.ts::C-2ab36cb5 The lint is total and pure over mutated flows` (task 3.1): passed
- `src.assist.index.test.ts::C-70371d67 The lint file imports only authoring and the index exports the lint` (task 3.1): passed
- `src.assist.index.test.ts::C-7e4a3910 The lint codes are a frozen list apart from the validator codes` (task 3.1): passed
- `src.assist.lint-targets.test.ts::C-a51a7792 Targets name the blocks and the model nodes in node-id order` (task 1.1): passed
- `src.assist.lint.test.ts::C-0d6b2c8f Other node kinds are not linted` (task 2.1): passed
- `src.assist.lint.test.ts::C-162d078b A grant by role or by user counts and another subject's does not` (task 2.1): passed
- `src.assist.lint.test.ts::C-449f3186 A grant's scope and arguments are not read` (task 2.1): passed
- `src.assist.lint.test.ts::C-4a4bf6e5 Findings are ordered by path, once per node and code, with escaped paths` (task 2.1): passed
- `src.assist.lint.test.ts::C-a8269984 A model alias the human may not invoke is one finding at the profile field` (task 2.1): passed
- `src.assist.lint.test.ts::C-c97e4c52 A block no grant covers is one finding` (task 2.1): passed
