# Verification: openspec:add-authority-differ: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `c6b87dedccafb2b1bd40a824d2f0315f3f3b0467`
- Head: `6275bd530d3da481889162a19c9b2b4b2bebbee2`
- Implementer profiles: hy4, deepseek-free, claude-sonnet
- Judge: nemotron-judge, 1 call(s), prompt sha256 `83c67819fc6fcee68b2f04590b093049f7045a5a9567979b93de129b629de901`
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge nvidia (declared), hy4 tencent (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base main@c6b87dedcc contained |
| 1 | integrity | ok | 443.4 | 11 sub-checks; scope: 17 changed file(s) |
| 2 | build | ok | 50.5 |  |
| 3 | tests | ok | 702.0 |  |
| 4 | traceability | ok | 0.3 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/authority/diff.ts, src/authority/facts.ts, src/authority/index.ts, src/authority/types.ts |
| 8 | s1 judge | ok | 1.3 | 12/13 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 129.7 | 1 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261205T1216Z-4ef5/014-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261205T1216Z-4ef5/015-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261205T1216Z-4ef5/016-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261205T1216Z-4ef5/017-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261205T1216Z-4ef5/018-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261205T1216Z-4ef5/019-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261205T1216Z-4ef5/020-e2e.log |

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 7 task(s): red and green compared |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/authority/diff-flags.test.ts, src/authority/diff-guards.test.ts, src/authority/diff-hash.test.ts, src/authority/diff-order.test.ts, src/authority/diff-residency-grants.test.ts (+8 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3528 of 3528 base tests pass on the unit's code with its 9 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-14ecd4b1 | authority › The flag set is fixed and two flags are reserved › The ten names, the two reserved flags and a diff that widens everything | covered | src.authority.diff-whole.test.ts::C-14ecd4b1: the constants are fixed and ALL widens every unreserved flag (passed, red_assertion) | - | 0.92 |
| C-b5f1f3fe | authority › A diff with nothing added is empty and an empty before makes everything an addition › Equal facts, narrowed facts and an empty before | covered | src.authority.diff-whole.test.ts::C-b5f1f3fe: A1 T4 E1 equal and narrowed facts are empty while an empty before adds everything (passed, red_assertion) | - | 0.91 |
| C-a5cb256c | authority › Tools, effects, egress, credentials, skills and context widen only by addition › Each flag takes the added items, sorted, and a removed or read item sets nothing | covered | src.authority.diff-flags.test.ts::C-a5cb256c: T1 adds a tool with a pay effect (passed, red_assertion); src.authority.diff-flags.test.ts::C-a5cb256c: T2 a version bump is a new tool but no new effect (passed, red_assertion); src.authority.diff-flags.test.ts::C-a5cb256c: T3 adds send and write effect... | - | - |
| C-159217b4 | authority › A new provider and region pair, or a provider's region change, widens residency › A new pair, a replaced region, a removed pair and sorted items | covered | src.authority.diff-residency-grants.test.ts::C-159217b4: R1 a new provider region pair widens residency without widening egress (passed, red_assertion); src.authority.diff-residency-grants.test.ts::C-159217b4: R2 a region change widens residency and names the provider change (passed, red_assertion);... | - | 0.92 |
| C-7b5aac0e | authority › Re-confirmations and new consequential nodes widen grants › Grant ids, new nodes, both groups, and a removed node | covered | src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G1 two grant ids from three re-confirmations widen grants (passed, red_assertion); src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G2 a new consequential node widens grants with its node id (passed, red_assertion); src.authority.diff-... | - | 0.94 |
| C-3c9cbf52 | authority › A guard that is new or whose digest changed makes the change consequential › A changed digest, a new guard, a removed guard and an id with two digests | covered | src.authority.diff-guards.test.ts::C-3c9cbf52: U1 a changed guard digest is consequential without widening (passed, red_assertion); src.authority.diff-guards.test.ts::C-3c9cbf52: U2 a new guard is consequential and the unchanged one is not (passed, red_assertion); src.authority.diff-guards.test.ts::... | - | 0.92 |
| C-3301547b | authority › The output is complete, ordered and independent of its inputs › Permuted and duplicated inputs give byte-equal outputs, frozen inputs are untouched, the subject changes only the hash | covered | src.authority.diff-order.test.ts::C-3301547b: O1 the full diff is ordered and reports every addition (passed, red_assertion); src.authority.diff-order.test.ts::C-3301547b: O2 permuted and duplicated inputs give the same output (passed, red_assertion); src.authority.diff-order.test.ts::C-3301547b: O3... | - | 0.91 |
| C-acb3ed3e | authority › `diffHash` names a subject, stable under member order › Prefix, swapped hashes, the four kinds, member order and the diff's own hash | covered | src.authority.diff-hash.test.ts::C-acb3ed3e: H1 diffHash has the prefix and equals sha256 of the sorted-key subject (passed, red_assertion); src.authority.diff-hash.test.ts::C-acb3ed3e: H2 swapping the flow version hashes differs from H1 (passed, red_assertion); src.authority.diff-hash.test.ts::C-ac... | - | 0.93 |
| C-f3ee2969 | authority › `authorityFactsOf` lists what a flow can call, send and pay › `rf-1-core` gives four tools, three effects, two consequential nodes, one guard and one pair | covered | src.authority.facts-guards.test.ts::C-f3ee2969 rf-1-core gives four tools, three effects, two consequential nodes, one guard and one pair (passed, red_assertion) | - | 0.93 |
| C-947a797e | authority › `authorityFactsOf` lists what a flow can call, send and pay › Hooks, agent tools, skills and context are walked and the node kinds that take no hooks add none | covered | src.authority.facts.test.ts::C-947a797e hooks, agent tools, skills and context are walked and an agent takes no hooks (passed, red_assertion) | - | 0.94 |
| C-fd5c4af3 | authority › A guard is a decide node that can reach a send or a pay, and its digest names its behaviour › Reach through a switch and through a hook route, no guard for a read, a write or a loop, and the digest rule | covered | src.authority.facts-guards.test.ts::C-fd5c4af3 a decide node that reaches a send or a pay is a guard and a read, a write or a loop is not (passed, red_assertion); src.authority.facts-guards.test.ts::C-fd5c4af3 each field of the digest changes it and tags do not (passed, red_assertion) | - | 0.93 |
| C-447c7d7e | authority › `authorityFactsOf` tolerates unknown tools, unresolved answers and malformed nodes and passes a lookup's failure through › Empty and malformed flows, an unknown tool, and a throwing lookup | covered | src.authority.facts.test.ts::C-447c7d7e a throwing resolver or catalogue reaches the caller as the same error (passed, red_assertion); src.authority.facts.test.ts::C-447c7d7e an unknown tool and malformed fields are tolerated (passed, red_assertion); src.authority.facts.test.ts::C-447c7d7e empty and... | - | 0.90 |
| C-aa20d6cd | authority › The module is pure and imports only what the graph allows › Import scan, index exports, and calls with the clock and the random source made to throw | covered | src.authority.module.test.ts::C-aa20d6cd both functions answer the same with the clock and the random source throwing (passed, red_assertion); src.authority.module.test.ts::C-aa20d6cd index exports the five values and the nine types (passed, red_assertion); src.authority.module.test.ts::C-aa20d6cd t... | - | 0.94 |

## Evidence

### Needs attention

- tests are not all green (a failed or errored test, or a new test that did not pass)

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-authority-differ/.l4/ledger/r-20261205T0726Z-455d.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-authority-differ/.l4/ledger/r-20261205T0954Z-651c.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-authority-differ/.l4/ledger/r-20261205T1216Z-4ef5.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-authority-differ/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/authority/diff-flags.test.ts` |  | relevant | new test file |
| `src/authority/diff-guards.test.ts` |  | relevant | new test file |
| `src/authority/diff-hash.test.ts` |  | relevant | new test file |
| `src/authority/diff-order.test.ts` |  | relevant | new test file |
| `src/authority/diff-residency-grants.test.ts` |  | relevant | new test file |
| `src/authority/diff-whole.test.ts` |  | relevant | new test file |
| `src/authority/diff.ts` | authority | relevant | named in the spec |
| `src/authority/facts-guards.test.ts` |  | relevant | new test file |
| `src/authority/facts.test.ts` |  | relevant | new test file |
| `src/authority/facts.ts` | authority | relevant | named in the spec |
| `src/authority/index.ts` | authority | relevant | named in the spec |
| `src/authority/module.test.ts` |  | relevant | new test file |
| `src/authority/types.ts` | authority | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/authority/diff.ts, src/authority/facts.ts, src/authority/index.ts, src/authority/types.ts

### Tests

3730 of 3731 passed, 1 failed, 0 errored, 0 skipped.
44 of 44 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-14ecd4b1 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5f1f3fe | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a5cb256c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-159217b4 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7b5aac0e | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3c9cbf52 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3301547b | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-acb3ed3e | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f3ee2969 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-947a797e | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fd5c4af3 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-447c7d7e | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-aa20d6cd | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-14ecd4b1 | authority › The flag set is fixed and two flags are reserved › The ten names, the two reserved flags and a diff that widens everything | pass | pass | the judge passed it and a discriminating test passes |
| C-b5f1f3fe | authority › A diff with nothing added is empty and an empty before makes everything an addition › Equal facts, narrowed facts and an empty before | pass | pass | the judge passed it and a discriminating test passes |
| C-a5cb256c | authority › Tools, effects, egress, credentials, skills and context widen only by addition › Each flag takes the added items, sorted, and a removed or read item sets nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-159217b4 | authority › A new provider and region pair, or a provider's region change, widens residency › A new pair, a replaced region, a removed pair and sorted items | pass | pass | the judge passed it and a discriminating test passes |
| C-7b5aac0e | authority › Re-confirmations and new consequential nodes widen grants › Grant ids, new nodes, both groups, and a removed node | pass | pass | the judge passed it and a discriminating test passes |
| C-3c9cbf52 | authority › A guard that is new or whose digest changed makes the change consequential › A changed digest, a new guard, a removed guard and an id with two digests | pass | pass | the judge passed it and a discriminating test passes |
| C-3301547b | authority › The output is complete, ordered and independent of its inputs › Permuted and duplicated inputs give byte-equal outputs, frozen inputs are untouched, the subject changes only the hash | pass | pass | the judge passed it and a discriminating test passes |
| C-acb3ed3e | authority › `diffHash` names a subject, stable under member order › Prefix, swapped hashes, the four kinds, member order and the diff's own hash | pass | pass | the judge passed it and a discriminating test passes |
| C-f3ee2969 | authority › `authorityFactsOf` lists what a flow can call, send and pay › `rf-1-core` gives four tools, three effects, two consequential nodes, one guard and one pair | pass | pass | the judge passed it and a discriminating test passes |
| C-947a797e | authority › `authorityFactsOf` lists what a flow can call, send and pay › Hooks, agent tools, skills and context are walked and the node kinds that take no hooks add none | pass | pass | the judge passed it and a discriminating test passes |
| C-fd5c4af3 | authority › A guard is a decide node that can reach a send or a pay, and its digest names its behaviour › Reach through a switch and through a hook route, no guard for a read, a write or a loop, and the digest rule | pass | pass | the judge passed it and a discriminating test passes |
| C-447c7d7e | authority › `authorityFactsOf` tolerates unknown tools, unresolved answers and malformed nodes and passes a lookup's failure through › Empty and malformed flows, an unknown tool, and a throwing lookup | pass | pass | the judge passed it and a discriminating test passes |
| C-aa20d6cd | authority › The module is pure and imports only what the graph allows › Import scan, index exports, and calls with the clock and the random source made to throw | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.authority.diff-flags.test.ts::C-a5cb256c: T1 adds a tool with a pay effect` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T2 a version bump is a new tool but no new effect` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T3 adds send and write effects in sorted order` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T4 an empty after sets no flag` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T5 adds two egress hosts in sorted order and no tool` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T6 a replaced egress host is an addition of the new host` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T7 adds a credential id` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T8 adds a context token to skills and context` (task 2.1): passed
- `src.authority.diff-flags.test.ts::C-a5cb256c: T9 a read added to empty effects sets no flag` (task 2.1): passed
- `src.authority.diff-guards.test.ts::C-3c9cbf52: U1 a changed guard digest is consequential without widening` (task 4.1): passed
- `src.authority.diff-guards.test.ts::C-3c9cbf52: U2 a new guard is consequential and the unchanged one is not` (task 4.1): passed
- `src.authority.diff-guards.test.ts::C-3c9cbf52: U3 U4 a removed or equal guard sets no flag while a changed one does` (task 4.1): passed
- `src.authority.diff-guards.test.ts::C-3c9cbf52: U5 a guard held with two digests before and one after sets no flag while a new digest does` (task 4.1): passed
- `src.authority.diff-hash.test.ts::C-acb3ed3e: H1 diffHash has the prefix and equals sha256 of the sorted-key subject` (task 1.1): passed
- `src.authority.diff-hash.test.ts::C-acb3ed3e: H2 swapping the flow version hashes differs from H1` (task 1.1): passed
- `src.authority.diff-hash.test.ts::C-acb3ed3e: H3 an alias move is member-order stable and toVersion 3 changes it` (task 1.1): passed
- `src.authority.diff-hash.test.ts::C-acb3ed3e: H4 a profile version names its own hash` (task 1.1): passed
- `src.authority.diff-hash.test.ts::C-acb3ed3e: H5 a provider region change names its own hash` (task 1.1): passed
- `src.authority.diff-order.test.ts::C-3301547b: O1 the full diff is ordered and reports every addition` (task 4.1): passed
- `src.authority.diff-order.test.ts::C-3301547b: O2 permuted and duplicated inputs give the same output` (task 4.1): passed
- `src.authority.diff-order.test.ts::C-3301547b: O3 deeply frozen inputs are untouched and the result shares no array` (task 4.1): passed
- `src.authority.diff-order.test.ts::C-3301547b: O4 two subjects change only the hash and not the flags or details` (task 4.1): passed
- `src.authority.diff-residency-grants.test.ts::C-159217b4: R1 a new provider region pair widens residency without widening egress` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-159217b4: R2 a region change widens residency and names the provider change` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-159217b4: R3 a removed residency pair sets no flag while an added pair does` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-159217b4: R4 two new residency pairs are sorted by provider then region` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G1 two grant ids from three re-confirmations widen grants` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G2 a new consequential node widens grants with its node id` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G3 grant ids and new node ids keep their two group order` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G4 a removed consequential node sets no flag while a new one does` (task 3.1): passed
- `src.authority.diff-residency-grants.test.ts::C-7b5aac0e: G5 equal nodes and no re-confirmations leave grants closed` (task 3.1): passed
- `src.authority.diff-whole.test.ts::C-14ecd4b1: the constants are fixed and ALL widens every unreserved flag` (task 4.1): passed
- `src.authority.diff-whole.test.ts::C-b5f1f3fe: A1 T4 E1 equal and narrowed facts are empty while an empty before adds everything` (task 4.1): passed
- `src.authority.facts-guards.test.ts::C-f3ee2969 rf-1-core gives four tools, three effects, two consequential nodes, one guard and one pair` (task 6.1): passed
- `src.authority.facts-guards.test.ts::C-fd5c4af3 a decide node that reaches a send or a pay is a guard and a read, a write or a loop is not` (task 6.1): passed
- `src.authority.facts-guards.test.ts::C-fd5c4af3 each field of the digest changes it and tags do not` (task 6.1): passed
- `src.authority.facts.test.ts::C-447c7d7e a throwing resolver or catalogue reaches the caller as the same error` (task 5.1): passed
- `src.authority.facts.test.ts::C-447c7d7e an unknown tool and malformed fields are tolerated` (task 5.1): passed
- `src.authority.facts.test.ts::C-447c7d7e empty and malformed flows give empty facts and no resolver call` (task 5.1): passed
- `src.authority.facts.test.ts::C-947a797e hooks, agent tools, skills and context are walked and an agent takes no hooks` (task 5.1): passed
- `src.authority.module.test.ts::C-aa20d6cd both functions answer the same with the clock and the random source throwing` (task 7.1): passed
- `src.authority.module.test.ts::C-aa20d6cd index exports the five values and the nine types` (task 7.1): passed
- `src.authority.module.test.ts::C-aa20d6cd the files import only what the graph allows and name no banned identifier` (task 7.1): passed
- `src.authority.module.test.ts::C-aa20d6cd the non-test files are exactly diff facts index types` (task 7.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (task 5.1 green attempt 1)
- test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (task 5.1 green attempt 1)
