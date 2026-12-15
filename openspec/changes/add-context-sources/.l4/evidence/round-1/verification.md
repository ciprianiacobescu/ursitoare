# Verification: openspec:add-context-sources: PASS (round 1)

traceability: 21/21 criteria covered by a discriminating test

- Base: `9d00e94af7b425c7ea3ab607da5aa56e3d843962`
- Head: `2960bc156b50f3fccca100e01e6532252de4eb7e`
- Implementer profiles: deepseek-free
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `a0fce22ab93010f64a4376fd2b7a348a99241f2a0a33163cda467f5ef891d07d`
  - part 1: 12 file(s), 99611 characters, profile nemotron-judge-oc2, reply valid
  - part 2: 16 file(s), 87822 characters, profile nemotron-judge-oc2, reply repaired
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@9d00e94af7 contained |
| 1 | integrity | ok | 1221.8 | 11 sub-checks (+3 unfrozen by human answers); scope: 33 changed file(s) |
| 2 | build | ok | 44.0 |  |
| 3 | tests | ok | 676.2 |  |
| 4 | traceability | ok | 0.4 | 21/21 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/context-source-routes.ts, src/api/error-codes.ts, src/api/index.ts, src/main.ts, src/pdp/actions.ts and 3 more |
| 8 | s1 judge | ok | 2.0 | 19/21 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 882.9 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261215T1637Z-cdf6/036-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261215T1637Z-cdf6/037-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261215T1637Z-cdf6/038-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261215T1637Z-cdf6/039-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261215T1637Z-cdf6/040-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261215T1637Z-cdf6/041-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261215T1637Z-cdf6/042-e2e.log |

## Files by part

- part 1: src/db/migrations/0710_context_source.sql (3012 characters)
- part 1: src/pdp/actions.ts (1297 characters)
- part 1: src/registry/policy/context.cedar (444 characters)
- part 1: src/api/context-assembly-audit.db.test.ts (5169 characters)
- part 1: src/registry/context-limits.db.test.ts (13737 characters)
- part 1: src/registry/context-policy.test.ts (2096 characters)
- part 1: src/registry/context-readers.db.test.ts (10534 characters)
- part 1: src/registry/context-schema.db.test.ts (8550 characters)
- part 1: src/api/context-source-codes.test.ts (1962 characters)
- part 1: src/api/context-source-routes.db.test.ts (23771 characters)
- part 1: src/api/context-source-routes.ts (12366 characters)
- part 1: src/registry/context-store.db.test.ts (16673 characters)
- part 2: src/registry/context-store.ts (22051 characters)
- part 2: src/api/error-codes.test.ts (565 characters)
- part 2: src/api/error-codes.ts (503 characters)
- part 2: src/api/index.ts (755 characters)
- part 2: src/pdp/index.ts (403 characters)
- part 2: src/registry/index.ts (1081 characters)
- part 2: src/main.context-sources.test.ts (5745 characters)
- part 2: src/main.conventions.test.ts (662 characters)
- part 2: src/main.ts (1034 characters)
- part 2: docs/api/openapi.json (34581 characters)
- part 2: src/api/people-openapi.test.ts (649 characters)
- part 2: src/pdp/read-context.test.ts (6403 characters)
- part 2: test/support/stack/reset-main.test.ts (857 characters)
- part 2: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: openspec/changes/add-context-sources/tasks.md (10244 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 6 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 7 task(s): red and green compared (+3 unfrozen by a delegate or an agent) |
| test path freeze | ok | 7 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/context-assembly-audit.db.test.ts, src/api/context-source-codes.test.ts, src/api/context-source-routes.db.test.ts, src/api/context-source-routes.ts, src/api/error-codes.test.ts (+19 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 4186 of 4186 base tests pass on the unit's code with its 13 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/api/context-source-codes.test.ts kept at head for the run (task 5.1: unfrozen by Q-003)
- src/registry/context-policy.test.ts kept at head for the run (task 4.1: unfrozen by Q-002)
- src/registry/context-store.db.test.ts kept at head for the run (task 2.1: unfrozen by Q-001)
- src.api.error-codes.test.ts::C-96e47324 The registry holds exactly the 16 codes of the API with status and message (named by the task text, plan:m10@1bd3848807ce91c9)
- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m10@1bd3848807ce91c9)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m10@1bd3848807ce91c9)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m10@1bd3848807ce91c9)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m10@1bd3848807ce91c9)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m10@1bd3848807ce91c9)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/registry/context-store.db.test.ts (task 2.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- src/registry/context-policy.test.ts (task 4.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))
- src/api/context-source-codes.test.ts (task 5.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-96e47324 | api-conventions › Every error code is registered › The registry | covered | src.api.error-codes.test.ts::C-96e47324 The registry holds exactly the 16 codes of the API with status and message (passed, red_assertion) | src.api.credential-codes.test.ts::C-96e47324 registers EGRESS_UNAVAILABLE with its status and message (no proof that it discriminates (no red, audit or generated record)); src.api.flow-errors.test.ts::C-96e47324 C-226d18fa: FLOW_TEXT_INVALID is registered with status 422 (no proof that it discrimina... | - |
| C-601275f9 | api-conventions › Every error code is registered › An unregistered literal code fails the scan | covered | test.arch.error-codes.test.ts::C-601275f9 An unregistered literal ApiError code fails the scan (passed, pass_to_pass) | - | 0.83 |
| C-05ca73a7 | api-conventions › Every error code is registered › Registered, dynamic and test uses pass | covered | test.arch.error-codes.test.ts::C-05ca73a7 Registered, dynamic and test code use passes the scan (passed, pass_to_pass) | - | 0.79 |
| C-541ef4f9 | api-conventions › Every error code is registered › Route errors | covered | src.api.error-codes.test.ts::C-541ef4f9 Route errors lists only routes whose declared codes are unregistered (passed, pass_to_pass) | - | 0.87 |
| C-d41222e5 | api-conventions › Every error code is registered › A context source code is registered and its routes list registered codes | covered | src.api.context-source-codes.test.ts::C-d41222e5 the context source code is registered and its routes list registered codes (passed, red_assertion) | - | 0.89 |
| C-eab487a3 | context-sources › The runtime readers answer from the stored rows › Facts and versions are read as stored | covered | src.registry.context-readers.db.test.ts::C-eab487a3 facts and versions are read as stored after add and retire (passed, red_assertion) | - | 0.91 |
| C-a495869a | context-sources › An assembly is recorded without the fact text › An assembly event lists included and absent entries and no text | covered | src.api.context-assembly-audit.db.test.ts::C-a495869a the audit route serves the assembly event to carol and denies alice (passed, red_assertion); src.registry.context-readers.db.test.ts::C-a495869a an assembly event lists entries in order without text (passed, red_assertion); src.registry.context-r... | - | 0.94 |
| C-b0063f25 | context-sources › The admin registers, every member reads, and a tenant policy can forbid one source › Who may register and who may read | covered | src.api.context-source-routes.db.test.ts::C-b0063f25 the admin registers every member lists and the routes refuse others (passed, red_assertion) | - | 0.93 |
| C-98349419 | context-sources › The admin registers, every member reads, and a tenant policy can forbid one source › The fragment holds two permits and a tenant policy forbids one source for a role | covered | src.pdp.read-context.test.ts::C-98349419 a tenant policy forbids the approver one source (passed, red_assertion); src.pdp.read-context.test.ts::C-98349419 cross-tenant reads are denied and the capabilities list the read (passed, red_assertion); src.pdp.read-context.test.ts::C-98349419 every member r... | - | - |
| C-dfdfe0b9 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › The list pages in uri order and carries names only | covered | src.api.context-source-routes.db.test.ts::C-dfdfe0b9 the list pages in uri order and carries names only (passed, red_assertion) | - | 0.72 |
| C-0d8e6441 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › A refusal answers a registered code and writes nothing | covered | src.api.context-source-routes.db.test.ts::C-0d8e6441 a null pool and a null engine key answer registered codes (passed, red_assertion); src.api.context-source-routes.db.test.ts::C-0d8e6441 refused posts answer registered codes and write nothing (passed, red_assertion); src.api.context-source-routes.... | - | 0.93 |
| C-9d07400c | context-sources › The context-source routes list names, show detail to the admin and write idempotently › Posts are idempotent | covered | src.api.context-source-routes.db.test.ts::C-9d07400c posts are idempotent (passed, red_assertion) | - | 0.89 |
| C-e49ae606 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › main serves the routes and the document lists them | covered | src.main.context-sources.test.ts::C-e49ae606 main registers the five context source operations with their actions (passed, red_assertion); src.main.context-sources.test.ts::C-e49ae606 the committed document equals the served text and lists the context source paths (passed, red_assertion) | - | 0.95 |
| C-bd0f0bd6 | context-sources › The digest and the token estimate are pure functions of the text › Helper values | covered | src.registry.context-store.db.test.ts::C-bd0f0bd6 helper values estimate tokens and digest (passed, red_assertion) | - | 0.91 |
| C-2bd4ea16 | context-sources › Sources and their versions are tenant tables and insert-only › Migration 0710 creates insert-only tenant tables | covered | src.registry.context-schema.db.test.ts::C-2bd4ea16 migration 0710 creates insert-only tenant tables (passed, red_assertion) | - | 0.82 |
| C-4ce9a2a4 | context-sources › Registering a source writes its first version and one audit event › A source is registered with its digest, estimate and event | covered | src.registry.context-store.db.test.ts::C-4ce9a2a4 a source is registered with its digest estimate and event (passed, red_assertion) | - | 0.91 |
| C-c6115c61 | context-sources › Registering a source writes its first version and one audit event › Defaults hold and a bad input writes nothing | covered | src.registry.context-store.db.test.ts::C-c6115c61 a bad input is refused and writes nothing (passed, red_assertion); src.registry.context-store.db.test.ts::C-c6115c61 defaults hold and a 32768 byte text is stored (passed, red_assertion) | - | 0.80 |
| C-0515bef5 | context-sources › A new text is a new version and nothing is edited › A new text is version 2, the same text again and a repeated uri are refused | covered | src.registry.context-store.db.test.ts::C-0515bef5 a new text is version 2 and duplicates are refused (passed, red_assertion) | - | 0.94 |
| C-5af0c1ef | context-sources › Retiring a source appends a retired version › Retiring is a new version and a second retire does nothing | covered | src.registry.context-store.db.test.ts::C-5af0c1ef retiring appends a retired version and a second retire does nothing (passed, red_assertion) | - | 0.90 |
| C-aceafb3c | context-sources › The limits hold and a failed write leaves nothing › The limits count active sources and versions | covered | src.registry.context-limits.db.test.ts::C-aceafb3c the source cap counts active sources and retirement frees a slot (passed, red_assertion); src.registry.context-limits.db.test.ts::C-aceafb3c the version cap refuses a new text and allows retirement at 101 (passed, red_assertion) | - | 0.94 |
| C-d855fdde | context-sources › The limits hold and a failed write leaves nothing › A failed audit append leaves nothing and two registrations at the limit are serialised | covered | src.registry.context-limits.db.test.ts::C-d855fdde a failed audit append rolls back and concurrent registrations serialise (passed, red_assertion) | - | 0.91 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/.l4/ledger/r-20261215T1337Z-14be.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/.l4/ledger/r-20261215T1426Z-7e9f.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/.l4/ledger/r-20261215T1545Z-4e72.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/.l4/ledger/r-20261215T1637Z-cdf6.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-context-sources/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/context-assembly-audit.db.test.ts` |  | relevant | new test file |
| `src/api/context-source-codes.test.ts` |  | relevant | new test file |
| `src/api/context-source-routes.db.test.ts` |  | relevant | new test file |
| `src/api/context-source-routes.ts` | api | relevant | named in the spec |
| `src/api/error-codes.test.ts` |  | relevant | named in the spec |
| `src/api/error-codes.ts` | api | relevant | module `api` is named in the spec |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/db/migrations/0710_context_source.sql` | db | relevant | named in the spec |
| `src/main.context-sources.test.ts` |  | relevant | new test file |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.ts` | main | relevant | named in the spec |
| `src/pdp/actions.ts` | pdp | relevant | named in the spec |
| `src/pdp/index.ts` | pdp | relevant | named in the spec |
| `src/pdp/read-context.test.ts` |  | relevant | new test file |
| `src/registry/context-limits.db.test.ts` |  | relevant | new test file |
| `src/registry/context-policy.test.ts` |  | relevant | new test file |
| `src/registry/context-readers.db.test.ts` |  | relevant | new test file |
| `src/registry/context-schema.db.test.ts` |  | relevant | new test file |
| `src/registry/context-store.db.test.ts` |  | relevant | new test file |
| `src/registry/context-store.ts` | registry | relevant | named in the spec |
| `src/registry/index.ts` | registry | relevant | named in the spec |
| `src/registry/policy/context.cedar` | registry | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/context-source-routes.ts, src/api/error-codes.ts, src/api/index.ts, src/main.ts, src/pdp/actions.ts and 3 more

### Tests

4401 of 4401 passed, 0 failed, 0 errored, 0 skipped.
28 of 28 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-96e47324 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-601275f9 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-05ca73a7 | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-541ef4f9 | ok | 0.870 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d41222e5 | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-eab487a3 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a495869a | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b0063f25 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-98349419 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-dfdfe0b9 | ok | 0.720 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0d8e6441 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9d07400c | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e49ae606 | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bd0f0bd6 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2bd4ea16 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4ce9a2a4 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c6115c61 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0515bef5 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5af0c1ef | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-aceafb3c | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d855fdde | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-96e47324 | api-conventions › Every error code is registered › The registry | pass | pass | the judge passed it and a discriminating test passes |
| C-601275f9 | api-conventions › Every error code is registered › An unregistered literal code fails the scan | pass | pass | the judge passed it and a discriminating test passes |
| C-05ca73a7 | api-conventions › Every error code is registered › Registered, dynamic and test uses pass | pass | pass | the judge passed it and a discriminating test passes |
| C-541ef4f9 | api-conventions › Every error code is registered › Route errors | pass | pass | the judge passed it and a discriminating test passes |
| C-d41222e5 | api-conventions › Every error code is registered › A context source code is registered and its routes list registered codes | pass | pass | the judge passed it and a discriminating test passes |
| C-eab487a3 | context-sources › The runtime readers answer from the stored rows › Facts and versions are read as stored | pass | pass | the judge passed it and a discriminating test passes |
| C-a495869a | context-sources › An assembly is recorded without the fact text › An assembly event lists included and absent entries and no text | pass | pass | the judge passed it and a discriminating test passes |
| C-b0063f25 | context-sources › The admin registers, every member reads, and a tenant policy can forbid one source › Who may register and who may read | pass | pass | the judge passed it and a discriminating test passes |
| C-98349419 | context-sources › The admin registers, every member reads, and a tenant policy can forbid one source › The fragment holds two permits and a tenant policy forbids one source for a role | pass | pass | the judge passed it and a discriminating test passes |
| C-dfdfe0b9 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › The list pages in uri order and carries names only | pass | pass | the judge passed it and a discriminating test passes |
| C-0d8e6441 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › A refusal answers a registered code and writes nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-9d07400c | context-sources › The context-source routes list names, show detail to the admin and write idempotently › Posts are idempotent | pass | pass | the judge passed it and a discriminating test passes |
| C-e49ae606 | context-sources › The context-source routes list names, show detail to the admin and write idempotently › main serves the routes and the document lists them | pass | pass | the judge passed it and a discriminating test passes |
| C-bd0f0bd6 | context-sources › The digest and the token estimate are pure functions of the text › Helper values | pass | pass | the judge passed it and a discriminating test passes |
| C-2bd4ea16 | context-sources › Sources and their versions are tenant tables and insert-only › Migration 0710 creates insert-only tenant tables | pass | pass | the judge passed it and a discriminating test passes |
| C-4ce9a2a4 | context-sources › Registering a source writes its first version and one audit event › A source is registered with its digest, estimate and event | pass | pass | the judge passed it and a discriminating test passes |
| C-c6115c61 | context-sources › Registering a source writes its first version and one audit event › Defaults hold and a bad input writes nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-0515bef5 | context-sources › A new text is a new version and nothing is edited › A new text is version 2, the same text again and a repeated uri are refused | pass | pass | the judge passed it and a discriminating test passes |
| C-5af0c1ef | context-sources › Retiring a source appends a retired version › Retiring is a new version and a second retire does nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-aceafb3c | context-sources › The limits hold and a failed write leaves nothing › The limits count active sources and versions | pass | pass | the judge passed it and a discriminating test passes |
| C-d855fdde | context-sources › The limits hold and a failed write leaves nothing › A failed audit append leaves nothing and two registrations at the limit are serialised | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, deterministic] a test is ignored as evidence (criterion C-96e47324): src.api.credential-codes.test.ts::C-96e47324 registers EGRESS_UNAVAILABLE with its status and message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96e47324): src.api.flow-errors.test.ts::C-96e47324 C-226d18fa: FLOW_TEXT_INVALID is registered with status 422: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96e47324): src.api.run-list.test.ts::C-96e47324 the runs failure code is registered with status and message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96e47324): src.api.test-run-codes.test.ts::C-96e47324 registers TEST_MOCK_INVALID with its status and message: no proof that it discriminates (no red, audit or generated record)
- [minor, deterministic] a test is ignored as evidence (criterion C-96e47324): src.api.test-run-codes.test.ts::C-96e47324 registers TEST_MOCK_MISSING with its status and message: no proof that it discriminates (no red, audit or generated record)
- [minor, judge] listContextSources fetches exactly `limit` rows, not `limit + 1` (spec gap) (criterion C-dfdfe0b9): Design decision 5 says the store asks for `limit + 1` rows so the route can detect a following page, but src/registry/context-store.ts applies `LIMIT $3` with `page.limit` (exactly `limit` rows). When the source count is an exact multiple of the limit the route cannot tell whether another page exists; the shipped scenario uses 3 sources with limit 2, so no criterion pins that case.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.context-assembly-audit.db.test.ts::C-a495869a the audit route serves the assembly event to carol and denies alice` (task 3.1): passed
- `src.api.context-source-codes.test.ts::C-d41222e5 the context source code is registered and its routes list registered codes` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-0d8e6441 a null pool and a null engine key answer registered codes` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-0d8e6441 refused posts answer registered codes and write nothing` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-0d8e6441 version and retire refusals answer registered codes and write nothing` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-9d07400c posts are idempotent` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-b0063f25 the admin registers every member lists and the routes refuse others` (task 5.1): passed
- `src.api.context-source-routes.db.test.ts::C-dfdfe0b9 the list pages in uri order and carries names only` (task 5.1): passed
- `src.main.context-sources.test.ts::C-e49ae606 main registers the five context source operations with their actions` (task 6.1): passed
- `src.main.context-sources.test.ts::C-e49ae606 the committed document equals the served text and lists the context source paths` (task 6.1): passed
- `src.pdp.read-context.test.ts::C-98349419 a tenant policy forbids the approver one source` (task 4.1): passed
- `src.pdp.read-context.test.ts::C-98349419 cross-tenant reads are denied and the capabilities list the read` (task 4.1): passed
- `src.pdp.read-context.test.ts::C-98349419 every member reads another source and a request without fields` (task 4.1): passed
- `src.pdp.read-context.test.ts::C-98349419 only the tenant admin registers a source` (task 4.1): passed
- `src.registry.context-limits.db.test.ts::C-aceafb3c the source cap counts active sources and retirement frees a slot` (task 2.2): passed
- `src.registry.context-limits.db.test.ts::C-aceafb3c the version cap refuses a new text and allows retirement at 101` (task 2.2): passed
- `src.registry.context-limits.db.test.ts::C-d855fdde a failed audit append rolls back and concurrent registrations serialise` (task 2.2): passed
- `src.registry.context-policy.test.ts::C-98349419 the fragment holds the two permits and read_context carries its context` (task 4.1): passed
- `src.registry.context-readers.db.test.ts::C-a495869a an assembly event lists entries in order without text` (task 3.1): passed
- `src.registry.context-readers.db.test.ts::C-a495869a an empty assembly writes nothing and an oversized one is refused` (task 3.1): passed
- `src.registry.context-readers.db.test.ts::C-eab487a3 facts and versions are read as stored after add and retire` (task 3.1): passed
- `src.registry.context-schema.db.test.ts::C-2bd4ea16 migration 0710 creates insert-only tenant tables` (task 1.1): passed
- `src.registry.context-store.db.test.ts::C-0515bef5 a new text is version 2 and duplicates are refused` (task 2.1): passed
- `src.registry.context-store.db.test.ts::C-4ce9a2a4 a source is registered with its digest estimate and event` (task 2.1): passed
- `src.registry.context-store.db.test.ts::C-5af0c1ef retiring appends a retired version and a second retire does nothing` (task 2.1): passed
- `src.registry.context-store.db.test.ts::C-bd0f0bd6 helper values estimate tokens and digest` (task 2.1): passed
- `src.registry.context-store.db.test.ts::C-c6115c61 a bad input is refused and writes nothing` (task 2.1): passed
- `src.registry.context-store.db.test.ts::C-c6115c61 defaults hold and a 32768 byte text is stored` (task 2.1): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- src.api.profile-editing-race.db.test.ts::C-f49e63ab X2 a confirmation and a move sent together end in one serial order five times (task 2.2 green attempt 1)
