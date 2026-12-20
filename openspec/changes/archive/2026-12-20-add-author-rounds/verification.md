# Verification: openspec:add-author-rounds: PASS (round 1)

traceability: 20/20 criteria covered by a discriminating test

- Base: `1e3efe058ea524f15f343e2c376a591881c0910d`
- Head: `6ee49a52db52581cb6629037117f8e9235e20104`
- Implementer profiles: claude-sonnet, deepseek-free, hy4
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `17647a803677efb027e51c421f8044cfa473e63efc4b7dbd9fabb1e68cbca2e0`
  - part 1: 11 file(s), 118641 characters, profile nemotron-judge-oc2, reply valid
  - part 2: 2 file(s), 20709 characters, profile nemotron-judge-oc2, reply valid
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 2, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base main@1e3efe058e contained |
| 1 | integrity | ok | 1617.2 | 11 sub-checks (+2 unfrozen by human answers); scope: 18 changed file(s) |
| 2 | build | ok | 52.0 |  |
| 3 | tests | ok | 824.6 |  |
| 4 | traceability | ok | 0.4 | 20/20 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/author-lint.ts, src/api/author-round.ts, src/api/author-routes.ts, src/api/index.ts, src/main.ts and 1 more |
| 8 | s1 judge | ok | 1.1 | 20/20 criteria judged by jev |
| 9 | judge | ok | 561.8 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261220T2147Z-babc/036-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261220T2147Z-babc/037-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261220T2147Z-babc/038-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261220T2147Z-babc/039-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261220T2147Z-babc/040-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261220T2147Z-babc/041-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261220T2147Z-babc/042-e2e.log |

## Files by part

- part 1: src/api/author-lint.ts (4757 characters)
- part 1: src/api/author-report.db.test.ts (8614 characters)
- part 1: src/api/author-round.ts (12159 characters)
- part 1: src/api/author-routes.db.test.ts (31193 characters)
- part 1: src/api/author-routes.ts (21486 characters)
- part 1: src/api/index.ts (721 characters)
- part 1: src/main.author.test.ts (4590 characters)
- part 1: src/main.conventions.test.ts (662 characters)
- part 1: src/main.ts (1689 characters)
- part 1: docs/api/openapi.json (32121 characters)
- part 1: src/api/people-openapi.test.ts (649 characters)
- part 2: test/support/author/rig.ts (15029 characters)
- part 2: openspec/changes/add-author-rounds/tasks.md (5680 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 2 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 3 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 3 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/author-lint.ts, src/api/author-report.db.test.ts, src/api/author-round.ts, src/api/author-routes.db.test.ts, src/api/author-routes.ts (+6 more) |
| tdd history | ok | 3 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4301 of 4301 base tests pass on the unit's code with its 3 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/api/author-report.db.test.ts kept at head for the run (task 1.2: unfrozen by Q-006)
- src/api/author-routes.db.test.ts kept at head for the run (task 1.1: unfrozen by Q-004, Q-005)
- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m10@a13555bc02684d86)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m10@a13555bc02684d86)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/api/author-routes.db.test.ts (task 1.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))
- src/api/author-report.db.test.ts (task 1.2, unfrozen by Q-006 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-69375455 | author-store › main registers the author routes with the alias and the LLM dependencies › The routes are defined and documented | covered | src.main.author.test.ts::C-69375455 main defines both author routes as session author_flow routes that need authorization (passed, red_assertion); src.main.author.test.ts::C-69375455 the committed OpenAPI document lists both author operations and 79 paths (passed, red_assertion) | - | 0.93 |
| C-8d162b12 | authoring-llm › Each author request is checked as the requesting human, author_flow first › The routes refuse a human without the permit | covered | src.api.author-routes.db.test.ts::C-8d162b12: a human without the permit is refused with one denial each and nothing written (passed, red_assertion) | - | 0.92 |
| C-c52127b7 | authoring-llm › Each author request is checked as the requesting human, author_flow first › author_flow is decided first, on every request | covered | src.api.author-routes.db.test.ts::C-c52127b7: author_flow is decided first on every request (passed, red_assertion) | - | 0.84 |
| C-f0136dc5 | authoring-llm › Round 1 creates the request, calls the model once, saves the draft and journals the call › Round 1 drafts one flow and saves it as the human's | covered | src.api.author-routes.db.test.ts::C-f0136dc5: round 1 drafts one flow and saves it as the human's (passed, red_assertion) | - | 0.91 |
| C-190ea3f4 | authoring-llm › Round 1 creates the request, calls the model once, saves the draft and journals the call › A failing round is repaired from its findings | covered | src.api.author-routes.db.test.ts::C-190ea3f4: a failing round is repaired from its findings (passed, red_assertion) | - | 0.90 |
| C-3756c0ba | authoring-llm › Rounds are client-driven and capped at five calls per author request › The cap holds and one request makes one call | covered | src.api.author-routes.db.test.ts::C-3756c0ba: the cap holds and one request makes one call (passed, red_assertion) | - | 0.92 |
| C-37050fe0 | authoring-llm › Rounds are client-driven and capped at five calls per author request › An ended request takes no round | covered | src.api.author-routes.db.test.ts::C-37050fe0: an ended request takes no round (passed, red_assertion) | - | 0.82 |
| C-eb829127 | authoring-llm › A draft is saved only when it is a flow of the target › Unusable replies save nothing and still count as a round | covered | src.api.author-routes.db.test.ts::C-eb829127: unusable replies save nothing and still count as a round (passed, red_assertion) | - | 0.90 |
| C-14c35e57 | authoring-llm › A draft is saved only when it is a flow of the target › A reply equal to an existing version is not marked as the author's | covered | src.api.author-routes.db.test.ts::C-14c35e57: a reply equal to an existing version is not marked as the author's (passed, red_assertion) | - | 0.75 |
| C-749de17a | authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › A denial and a provider error end the loop without provider text | covered | src.api.author-routes.db.test.ts::C-749de17a: a denial and a provider error end the loop without provider text (passed, red_assertion) | - | 0.90 |
| C-feb24a8f | authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › The same alias grant governs the author call and an llm node | covered | src.api.author-routes.db.test.ts::C-feb24a8f: the same alias grant governs the author call and an llm node (passed, red_assertion) | - | 0.91 |
| C-9632cbf1 | authoring-llm › A round is claimed before its call and finished once › A replay answers from the rows and a crashed round is closed | covered | src.api.author-routes.db.test.ts::C-9632cbf1: a replay answers from the rows and a crashed round is closed (passed, red_assertion); src.api.author-routes.db.test.ts::C-9632cbf1: a round past the lease is closed abandoned by a replay (passed, red_assertion) | - | 0.90 |
| C-417455d1 | authoring-llm › A round is claimed before its call and finished once › A late finish writes nothing and a fifth abandoned round exhausts the request | covered | src.api.author-routes.db.test.ts::C-417455d1: a late finish writes nothing and a fifth abandoned round exhausts the request (passed, red_assertion) | - | 0.94 |
| C-3682b18e | authoring-llm › A refused request writes nothing › Refusals write no row | covered | src.api.author-routes.db.test.ts::C-3682b18e: refusals write no row (passed, red_assertion) | - | 0.86 |
| C-f3b0ebd0 | authoring-llm › The prompt's lists follow the human's read rights and its size is capped › The lists follow the read rights and the size cap | covered | src.api.author-report.db.test.ts::C-f3b0ebd0: a prompt over the size cap is refused before the claim (passed, red_assertion); src.api.author-report.db.test.ts::C-f3b0ebd0: the lists follow the read rights and the prompt lists at most 200 blocks (passed, red_assertion) | - | 0.91 |
| C-f7a5a30a | authoring-llm › An injection line changes no decision and no lint result › The same human and alias decide the same for a hostile description | covered | src.api.author-report.db.test.ts::C-f7a5a30a: the same human and alias decide the same for a hostile description (passed, red_assertion) | - | 0.85 |
| C-f15cac3b | authoring-llm › Each round reports capabilities and a lint of the deployed policy › Capabilities show the private fact | covered | src.api.author-routes.db.test.ts::C-f15cac3b: capabilities show the private fact (passed, red_assertion) | - | 0.89 |
| C-a4d247f0 | authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint reads the deployed grants | covered | src.api.author-routes.db.test.ts::C-a4d247f0: the lint reads the deployed grants (passed, red_assertion) | - | 0.81 |
| C-eeff9479 | authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint builds the run's request | covered | src.api.author-routes.db.test.ts::C-eeff9479: the lint denies llm nodes the policy forbids by region (passed, red_assertion) | - | 0.92 |
| C-1983c8c8 | authoring-llm › The author never activates › Nothing is activated | covered | src.api.author-routes.db.test.ts::C-1983c8c8: nothing is activated (passed, red_assertion) | - | 0.87 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/.l4/ledger/r-20261216T1619Z-ad42.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/.l4/ledger/r-20261216T1640Z-8187.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/.l4/ledger/r-20261220T1957Z-8805.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/.l4/ledger/r-20261220T2147Z-babc.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-author-rounds/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/author-lint.ts` | api | relevant | named in the spec |
| `src/api/author-report.db.test.ts` |  | relevant | new test file |
| `src/api/author-round.ts` | api | relevant | module `api` is named in the spec |
| `src/api/author-routes.db.test.ts` |  | relevant | new test file |
| `src/api/author-routes.ts` | api | relevant | named in the spec |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/main.author.test.ts` |  | relevant | new test file |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.ts` | main | relevant | named in the spec |
| `test/support/author/rig.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/author-lint.ts, src/api/author-round.ts, src/api/author-routes.ts, src/api/index.ts, src/main.ts and 1 more

### Tests

4511 of 4511 passed, 0 failed, 0 errored, 0 skipped.
23 of 23 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-69375455 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8d162b12 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c52127b7 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f0136dc5 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-190ea3f4 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3756c0ba | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-37050fe0 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eb829127 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-14c35e57 | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-749de17a | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-feb24a8f | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9632cbf1 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-417455d1 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3682b18e | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f3b0ebd0 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f7a5a30a | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f15cac3b | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a4d247f0 | ok | 0.810 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eeff9479 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-1983c8c8 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-69375455 | author-store › main registers the author routes with the alias and the LLM dependencies › The routes are defined and documented | pass | pass | the judge passed it and a discriminating test passes |
| C-8d162b12 | authoring-llm › Each author request is checked as the requesting human, author_flow first › The routes refuse a human without the permit | pass | pass | the judge passed it and a discriminating test passes |
| C-c52127b7 | authoring-llm › Each author request is checked as the requesting human, author_flow first › author_flow is decided first, on every request | pass | pass | the judge passed it and a discriminating test passes |
| C-f0136dc5 | authoring-llm › Round 1 creates the request, calls the model once, saves the draft and journals the call › Round 1 drafts one flow and saves it as the human's | pass | pass | the judge passed it and a discriminating test passes |
| C-190ea3f4 | authoring-llm › Round 1 creates the request, calls the model once, saves the draft and journals the call › A failing round is repaired from its findings | pass | pass | the judge passed it and a discriminating test passes |
| C-3756c0ba | authoring-llm › Rounds are client-driven and capped at five calls per author request › The cap holds and one request makes one call | pass | pass | the judge passed it and a discriminating test passes |
| C-37050fe0 | authoring-llm › Rounds are client-driven and capped at five calls per author request › An ended request takes no round | pass | pass | the judge passed it and a discriminating test passes |
| C-eb829127 | authoring-llm › A draft is saved only when it is a flow of the target › Unusable replies save nothing and still count as a round | pass | pass | the judge passed it and a discriminating test passes |
| C-14c35e57 | authoring-llm › A draft is saved only when it is a flow of the target › A reply equal to an existing version is not marked as the author's | pass | pass | the judge passed it and a discriminating test passes |
| C-749de17a | authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › A denial and a provider error end the loop without provider text | pass | pass | the judge passed it and a discriminating test passes |
| C-feb24a8f | authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › The same alias grant governs the author call and an llm node | pass | pass | the judge passed it and a discriminating test passes |
| C-9632cbf1 | authoring-llm › A round is claimed before its call and finished once › A replay answers from the rows and a crashed round is closed | pass | pass | the judge passed it and a discriminating test passes |
| C-417455d1 | authoring-llm › A round is claimed before its call and finished once › A late finish writes nothing and a fifth abandoned round exhausts the request | pass | pass | the judge passed it and a discriminating test passes |
| C-3682b18e | authoring-llm › A refused request writes nothing › Refusals write no row | pass | pass | the judge passed it and a discriminating test passes |
| C-f3b0ebd0 | authoring-llm › The prompt's lists follow the human's read rights and its size is capped › The lists follow the read rights and the size cap | pass | pass | the judge passed it and a discriminating test passes |
| C-f7a5a30a | authoring-llm › An injection line changes no decision and no lint result › The same human and alias decide the same for a hostile description | pass | pass | the judge passed it and a discriminating test passes |
| C-f15cac3b | authoring-llm › Each round reports capabilities and a lint of the deployed policy › Capabilities show the private fact | pass | pass | the judge passed it and a discriminating test passes |
| C-a4d247f0 | authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint reads the deployed grants | pass | pass | the judge passed it and a discriminating test passes |
| C-eeff9479 | authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint builds the run's request | pass | pass | the judge passed it and a discriminating test passes |
| C-1983c8c8 | authoring-llm › The author never activates › Nothing is activated | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] gating read check that throws writes no decision row (spec gap) (criterion C-f3b0ebd0): No scenario pins what happens when the read_registry/read_context gating policy check throws. author-round.ts allowed() catches the throw and returns false, so the lists read none and no decision row is written, whereas a deny writes one row; two reasonable implementations differ.
- [minor, judge] lint and capabilities run on a reply that names another flow (spec gap) (criterion C-eb829127): No scenario pins whether lint runs when a reply parses but names another flow. draftRound computes capabilitiesOf and lintDraft on that document and stores the findings with the round, while saving nothing; two reasonable implementations differ.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.author-report.db.test.ts::C-f3b0ebd0: a prompt over the size cap is refused before the claim` (task 1.2): passed
- `src.api.author-report.db.test.ts::C-f3b0ebd0: the lists follow the read rights and the prompt lists at most 200 blocks` (task 1.2): passed
- `src.api.author-report.db.test.ts::C-f7a5a30a: the same human and alias decide the same for a hostile description` (task 1.2): passed
- `src.api.author-routes.db.test.ts::C-14c35e57: a reply equal to an existing version is not marked as the author's` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-190ea3f4: a failing round is repaired from its findings` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-1983c8c8: nothing is activated` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-3682b18e: refusals write no row` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-37050fe0: an ended request takes no round` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-3756c0ba: the cap holds and one request makes one call` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-417455d1: a late finish writes nothing and a fifth abandoned round exhausts the request` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-749de17a: a denial and a provider error end the loop without provider text` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-8d162b12: a human without the permit is refused with one denial each and nothing written` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-9632cbf1: a replay answers from the rows and a crashed round is closed` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-9632cbf1: a round past the lease is closed abandoned by a replay` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-a4d247f0: the lint reads the deployed grants` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-c52127b7: author_flow is decided first on every request` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-eb829127: unusable replies save nothing and still count as a round` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-eeff9479: the lint denies llm nodes the policy forbids by region` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-f0136dc5: round 1 drafts one flow and saves it as the human's` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-f15cac3b: capabilities show the private fact` (task 1.1): passed
- `src.api.author-routes.db.test.ts::C-feb24a8f: the same alias grant governs the author call and an llm node` (task 1.1): passed
- `src.main.author.test.ts::C-69375455 main defines both author routes as session author_flow routes that need authorization` (task 2.1): passed
- `src.main.author.test.ts::C-69375455 the committed OpenAPI document lists both author operations and 79 paths` (task 2.1): passed
