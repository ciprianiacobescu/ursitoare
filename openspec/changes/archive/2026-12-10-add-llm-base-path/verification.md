# Verification: openspec:add-llm-base-path: PASS (round 1)

traceability: 9/9 criteria covered by a discriminating test

- Base: `2dd791e28c775cf8d98a63c0b3fe38e6262aaf01`
- Head: `1e2d2926c61e82273217b0fa56d85597c0786831`
- Implementer profiles: deepseek-free, claude-sonnet, hy4
- Judge: nemotron-judge-oc2, 3 call(s), judged in 2 parts, prompt sha256 `806f702e9ca481302fe640a3b926ebb108340bcfc4d8a58756ba02dc85189f09`
  - part 1: 23 file(s), 117533 characters, profile nemotron-judge-oc2, reply retried
  - part 2: 6 file(s), 25255 characters, profile nemotron-judge-oc2, reply repaired
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool), hy4 tencent (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@2dd791e28c contained |
| 1 | integrity | ok | 1471.6 | 11 sub-checks (+1 unfrozen by human answers); scope: 33 changed file(s) |
| 2 | build | ok | 47.8 |  |
| 3 | tests | ok | 741.0 |  |
| 4 | traceability | ok | 0.3 | 9/9 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-provider-routes.ts, src/api/provider-region-route.ts, src/llm/egress.ts, src/llm/index.ts and 6 more |
| 8 | s1 judge | ok | 0.5 | 7/9 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 1099.5 | 3 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261210T1125Z-54e0/036-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261210T1125Z-54e0/037-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261210T1125Z-54e0/038-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261210T1125Z-54e0/039-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261210T1125Z-54e0/040-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261210T1125Z-54e0/041-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261210T1125Z-54e0/042-e2e.log |

## Files by part

- part 1: src/db/migrations/0645_llm_provider_settings.sql (523 characters)
- part 1: src/llm/base-path-prepare.db.test.ts (15040 characters)
- part 1: src/llm/base-path-send.db.test.ts (12113 characters)
- part 1: src/llm/egress.ts (1577 characters)
- part 1: src/api/index.ts (427 characters)
- part 1: src/llm/index.ts (432 characters)
- part 1: test/support/fake-llm/index.ts (1055 characters)
- part 1: src/api/llm-provider-base-path.db.test.ts (14089 characters)
- part 1: src/api/llm-provider-routes.ts (1514 characters)
- part 1: src/main.conventions.test.ts (662 characters)
- part 1: src/main.provider-region.test.ts (6095 characters)
- part 1: src/main.ts (837 characters)
- part 1: docs/api/openapi.json (7592 characters)
- part 1: src/api/people-openapi.test.ts (649 characters)
- part 1: src/llm/provider-base-path.db.test.ts (10633 characters)
- part 1: src/llm/provider-base-path-schema.db.test.ts (6596 characters)
- part 1: src/llm/provider-region.db.test.ts (5361 characters)
- part 1: src/llm/provider-region.ts (2400 characters)
- part 1: src/api/provider-region-route.db.test.ts (18243 characters)
- part 1: src/api/provider-region-route.ts (5639 characters)
- part 1: src/llm/provider-schema.db.test.ts (463 characters)
- part 1: src/llm/providers.ts (3830 characters)
- part 1: test/support/stack/real-provider.ts (1763 characters)
- part 2: test/support/stack/real-provider-base-path.test.ts (6910 characters)
- part 2: test/support/stack/reset-main.test.ts (857 characters)
- part 2: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: test/support/fake-llm/server.ts (853 characters)
- part 2: openspec/changes/add-llm-base-path/tasks.md (14346 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 6 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared (+1 unfrozen by a delegate or an agent) |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/index.ts, src/api/llm-provider-base-path.db.test.ts, src/api/llm-provider-routes.ts, src/api/people-openapi.test.ts, src/api/provider-region-route.db.test.ts (+21 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4059 of 4059 base tests pass on the unit's code with its 13 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/llm/provider-region.db.test.ts kept at head for the run (task 5.1: unfrozen by Q-002)
- src/llm/provider-schema.db.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)
- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@489312448f6dd19a)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@489312448f6dd19a)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@489312448f6dd19a)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@489312448f6dd19a)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@489312448f6dd19a)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/llm/provider-region.db.test.ts (task 5.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-2216b175 | llm-openai-ollama › A real-provider leg may name a base path › A leg under a base path is checked and sent to the composed path | covered | test.support.stack.real-provider-base-path.test.ts::C-2216b175 Y1 and Y2 a base path is checked per leg (passed, red_assertion); test.support.stack.real-provider-base-path.test.ts::C-2216b175 Y3 a leg under a base path sends the composed path and keeps the origin (passed, red_assertion); test.suppor... | - | 0.93 |
| C-f0f9c9fd | llm-provider-region › A provider's region changes once, with its event › A provider's region changes once, with its event, and an unknown provider changes nothing | covered | src.llm.provider-region.db.test.ts::C-f0f9c9fd G1 to G5 a provider's region changes once, with its event, and an unknown provider changes nothing (passed, red_assertion) | - | 0.75 |
| C-9749317f | llm-provider-region › A provider's region changes at once for new runs and is reported › A provider's region changes at once for new runs and is reported with the flows it affects | covered | src.api.provider-region-route.db.test.ts::C-9749317f R1 a region change answers its flows and writes one event and no confirmation (passed, red_assertion); src.api.provider-region-route.db.test.ts::C-9749317f R2 a later run pins the new region and an earlier one keeps the old (passed, red_assertion)... | - | - |
| C-5b13f374 | llm-provider-region › Main registers the region route and the OpenAPI document lists the new members › Main registers the region route and the document lists it with the new provider members | covered | src.main.provider-region.test.ts::C-5b13f374 A1 main registers the region route with the provider routes (passed, red_assertion); src.main.provider-region.test.ts::C-5b13f374 A2 A3 A4 the document lists the region path and the provider members and equals the served text (passed, red_assertion) | - | 0.88 |
| C-af06918b | llm-providers › A provider's base path is stored under a database check and no grant changes it › Migration 0645 adds the base path column and its checks | covered | src.llm.provider-base-path-schema.db.test.ts::C-af06918b migration 0645 adds the base path column and its checks (passed, red_assertion) | - | 0.91 |
| C-b3d2d14d | llm-providers › A provider is registered with an optional base path › A base path is registered with its record and event and each bad value is refused | covered | src.llm.provider-base-path.db.test.ts::C-b3d2d14d B1 to B5 a base path is registered with its record and event (passed, red_assertion); src.llm.provider-base-path.db.test.ts::C-b3d2d14d B6 to B8 a bad base path is refused after the existing checks (passed, red_assertion); src.llm.provider-base-path.... | - | 0.94 |
| C-3e4ff34c | llm-providers › The provider routes accept and show a base path › The route registers a base path, shows it in every view and refuses a bad one with 400 | covered | src.api.llm-provider-base-path.db.test.ts::C-3e4ff34c the route registers a base path in every view and refuses a bad one with 400 (passed, red_assertion) | - | 0.80 |
| C-6482728e | llm-providers › prepareCall puts the stored base path into the request path and the permit › The permit and the sealed request carry the composed path and a bad stored path stops the call | covered | src.llm.base-path-prepare.db.test.ts::C-6482728e C1 and C2 a leg without a base path keeps its path and a leg under /zen composes it (passed, red_assertion); src.llm.base-path-prepare.db.test.ts::C-6482728e C3 and C8 an openai leg composes its path and a valid path still needs its adapter (passed, r... | - | - |
| C-935d637f | llm-providers › A call under a base path reaches the composed path through the broker › A call under a base path streams to the composed path while the credential target stays the origin | covered | src.llm.base-path-send.db.test.ts::C-935d637f F1 to F3 and X1 a base path serves the composed path and the broker streams it (passed, red_assertion); src.llm.base-path-send.db.test.ts::C-935d637f F4 and F5 with X2 a missing base path keeps the old paths and another path is a 404 (passed, red_asserti... | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-base-path/.l4/ledger/r-20261210T0811Z-51ea.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-base-path/.l4/ledger/r-20261210T0903Z-8d10.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-base-path/.l4/ledger/r-20261210T1125Z-54e0.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-base-path/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-base-path/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/llm-provider-base-path.db.test.ts` |  | relevant | new test file |
| `src/api/llm-provider-routes.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/api/provider-region-route.db.test.ts` |  | relevant | new test file |
| `src/api/provider-region-route.ts` | api | relevant | named in the spec |
| `src/db/migrations/0645_llm_provider_settings.sql` | db | relevant | named in the spec |
| `src/llm/base-path-prepare.db.test.ts` |  | relevant | new test file |
| `src/llm/base-path-send.db.test.ts` |  | relevant | new test file |
| `src/llm/egress.ts` | llm | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/provider-base-path-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/provider-base-path.db.test.ts` |  | relevant | new test file |
| `src/llm/provider-region.db.test.ts` |  | relevant | new test file |
| `src/llm/provider-region.ts` | llm | relevant | named in the spec |
| `src/llm/provider-schema.db.test.ts` |  | relevant | named in the spec |
| `src/llm/providers.ts` | llm | relevant | named in the spec |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.provider-region.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `test/support/fake-llm/index.ts` | test | relevant | named in the spec |
| `test/support/fake-llm/server.ts` | test | relevant | named in the spec |
| `test/support/stack/real-provider-base-path.test.ts` |  | relevant | new test file |
| `test/support/stack/real-provider.ts` | test | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/index.ts, src/api/llm-provider-routes.ts, src/api/provider-region-route.ts, src/llm/egress.ts, src/llm/index.ts and 6 more

### Tests

4245 of 4245 passed, 0 failed, 0 errored, 0 skipped.
27 of 27 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-2216b175 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f0f9c9fd | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9749317f | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-5b13f374 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-af06918b | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b3d2d14d | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3e4ff34c | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6482728e | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-935d637f | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-2216b175 | llm-openai-ollama › A real-provider leg may name a base path › A leg under a base path is checked and sent to the composed path | pass | pass | the judge passed it and a discriminating test passes |
| C-f0f9c9fd | llm-provider-region › A provider's region changes once, with its event › A provider's region changes once, with its event, and an unknown provider changes nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-9749317f | llm-provider-region › A provider's region changes at once for new runs and is reported › A provider's region changes at once for new runs and is reported with the flows it affects | pass | pass | the judge passed it and a discriminating test passes |
| C-5b13f374 | llm-provider-region › Main registers the region route and the OpenAPI document lists the new members › Main registers the region route and the document lists it with the new provider members | pass | pass | the judge passed it and a discriminating test passes |
| C-af06918b | llm-providers › A provider's base path is stored under a database check and no grant changes it › Migration 0645 adds the base path column and its checks | pass | pass | the judge passed it and a discriminating test passes |
| C-b3d2d14d | llm-providers › A provider is registered with an optional base path › A base path is registered with its record and event and each bad value is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-3e4ff34c | llm-providers › The provider routes accept and show a base path › The route registers a base path, shows it in every view and refuses a bad one with 400 | pass | pass | the judge passed it and a discriminating test passes |
| C-6482728e | llm-providers › prepareCall puts the stored base path into the request path and the permit › The permit and the sealed request carry the composed path and a bad stored path stops the call | pass | pass | the judge passed it and a discriminating test passes |
| C-935d637f | llm-providers › A call under a base path reaches the composed path through the broker › A call under a base path streams to the composed path while the credential target stays the origin | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] region validation runs before provider-existence check (spec gap) (criterion C-f0f9c9fd): changeProviderRegionTx validates the region against ^[a-z][a-z0-9-]{0,31}$ before reading the provider row FOR UPDATE, so an unknown provider with a malformed region throws LLM_REQUEST_INVALID { field: region, reason: bad_value } instead of returning null. G3 (unknown provider, valid region -> null) and G4 (known provider, bad region -> throw) are pinned, but the unknown-plus-bad-region combination is unpinned, and two reasonable implementations differ (existence-first would return null).
- [minor, judge] task 3.1: main.llm-providers.test.ts not extended to assert the eleven-property view (criterion C-5b13f374): task 3.1's red step says to change src/main.llm-providers.test.ts::C-558d642d so row A2's provider view has eleven properties and fails by assertion at red, but that file is absent from the diff. The eleven-property-view assertion for C-5b13f374 A3 is instead covered by src/main.provider-region.test.ts (which passes), so no criterion verdict is affected.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.llm-provider-base-path.db.test.ts::C-3e4ff34c the route registers a base path in every view and refuses a bad one with 400` (task 3.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R1 a region change answers its flows and writes one event and no confirmation` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R2 a later run pins the new region and an earlier one keeps the old` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R3 the same region lists no flow and a provider no flow uses lists none` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R4 an unknown provider and another tenant are not found` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R5 bad bodies are refused with their field and write nothing` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R6 principals without the action are refused with one denial each` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R7 the request waits on the advisory lock and answers as R1 after release` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R8 an idempotency key replays the answer and refuses a changed body` (task 6.1): passed
- `src.api.provider-region-route.db.test.ts::C-9749317f R9 a server without a pool answers unavailable` (task 6.1): passed
- `src.llm.base-path-prepare.db.test.ts::C-6482728e C1 and C2 a leg without a base path keeps its path and a leg under /zen composes it` (task 4.1): passed
- `src.llm.base-path-prepare.db.test.ts::C-6482728e C3 and C8 an openai leg composes its path and a valid path still needs its adapter` (task 4.1): passed
- `src.llm.base-path-prepare.db.test.ts::C-6482728e C4 the send receives a permit and a request that both carry the composed path` (task 4.1): passed
- `src.llm.base-path-prepare.db.test.ts::C-6482728e C5 a bad stored base path stops the call before any lookup, check or row` (task 4.1): passed
- `src.llm.base-path-prepare.db.test.ts::C-6482728e C6 and C7 a disabled leg is refused first and a bad stored path before the missing adapter` (task 4.1): passed
- `src.llm.base-path-send.db.test.ts::C-935d637f F1 to F3 and X1 a base path serves the composed path and the broker streams it` (task 4.1): passed
- `src.llm.base-path-send.db.test.ts::C-935d637f F4 and F5 with X2 a missing base path keeps the old paths and another path is a 404` (task 4.1): passed
- `src.llm.provider-base-path-schema.db.test.ts::C-af06918b migration 0645 adds the base path column and its checks` (task 1.1): passed
- `src.llm.provider-base-path.db.test.ts::C-b3d2d14d B1 to B5 a base path is registered with its record and event` (task 2.1): passed
- `src.llm.provider-base-path.db.test.ts::C-b3d2d14d B6 to B8 a bad base path is refused after the existing checks` (task 2.1): passed
- `src.llm.provider-base-path.db.test.ts::C-b3d2d14d V1 to V3 the rule accepts the valid paths and refuses every bad value` (task 2.1): passed
- `src.llm.provider-region.db.test.ts::C-f0f9c9fd G1 to G5 a provider's region changes once, with its event, and an unknown provider changes nothing` (task 5.1): passed
- `src.main.provider-region.test.ts::C-5b13f374 A1 main registers the region route with the provider routes` (task 6.1): passed
- `src.main.provider-region.test.ts::C-5b13f374 A2 A3 A4 the document lists the region path and the provider members and equals the served text` (task 6.1): passed
- `test.support.stack.real-provider-base-path.test.ts::C-2216b175 Y1 and Y2 a base path is checked per leg` (task 2.1): passed
- `test.support.stack.real-provider-base-path.test.ts::C-2216b175 Y3 a leg under a base path sends the composed path and keeps the origin` (task 2.1): passed
- `test.support.stack.real-provider-base-path.test.ts::C-2216b175 Y4 a leg under a base path against a fake without it answers status 404` (task 2.1): passed

## Guard events

- guard.test_tamper: src/llm/provider-schema.db.test.ts
- guard.violation: test/support/stack/real-provider.ts
