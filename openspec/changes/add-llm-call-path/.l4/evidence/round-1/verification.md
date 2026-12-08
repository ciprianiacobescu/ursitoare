# Verification: openspec:add-llm-call-path: PASS (round 1)

traceability: 17/17 criteria covered by a discriminating test

- Base: `abe7d01dbd72c3dc74f0653be7b87e1e6f5b024c`
- Head: `7db1e8b4301aac6d288f2d081b9b2516136f9fae`
- Implementer profiles: hy4, claude-sonnet, deepseek-free
- Judge: nemotron-judge-oc2, 2 call(s), judged in 2 parts, prompt sha256 `8d9cb558925d0f7294346ed8d661ca7d8283d7397cf7e79a8a07200b12a2fc72`
  - part 1: 20 file(s), 116791 characters, profile nemotron-judge-oc2, reply repaired
  - part 2: 4 file(s), 22779 characters, profile nemotron-judge-oc2, reply valid
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 1, repaired 1, retried 0, discarded 0; this round: repaired
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), hy4 tencent (declared), claude-sonnet anthropic (tool), deepseek-free deepseek (declared)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.4 | base merged: main@abe7d01dbd as 7db1e8b430 (4 commits) |
| 1 | integrity | ok | 1583.1 | 11 sub-checks (+3 unfrozen by human answers); scope: 31 changed file(s) |
| 2 | build | ok | 58.3 |  |
| 3 | tests | ok | 809.5 |  |
| 4 | traceability | ok | 0.4 | 17/17 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/llm/adapters.ts, src/llm/anthropic.ts, src/llm/egress.ts, src/llm/index.ts, src/llm/request.ts and 4 more |
| 8 | s1 judge | ok | 1.1 | 15/17 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 557.3 | 2 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261207T2329Z-e774/018-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261207T2329Z-e774/019-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261207T2329Z-e774/020-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261207T2329Z-e774/021-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261207T2329Z-e774/022-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261207T2329Z-e774/023-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261207T2329Z-e774/024-e2e.log |

## Files by part

- part 1: src/llm/adapters.ts (649 characters)
- part 1: src/llm/anthropic.ts (4812 characters)
- part 1: src/llm/anthropic-build.test.ts (7393 characters)
- part 1: src/llm/anthropic-events.test.ts (6829 characters)
- part 1: src/pdp/cedar-schema.ts (514 characters)
- part 1: src/pdp/cedar-schema-llm.test.ts (5668 characters)
- part 1: src/llm/collect.test.ts (4691 characters)
- part 1: src/pdp/contexts.ts (300 characters)
- part 1: src/llm/egress.ts (10241 characters)
- part 1: src/credentials/egress-site.test.ts (530 characters)
- part 1: src/llm/egress-site.test.ts (2507 characters)
- part 1: src/tools/mcp/egress-site.test.ts (1796 characters)
- part 1: test/arch/egress-sites.test.ts (517 characters)
- part 1: src/llm/failures.db.test.ts (20952 characters)
- part 1: src/llm/index.ts (1055 characters)
- part 1: src/llm/prepare.db.test.ts (21748 characters)
- part 1: src/llm/request.test.ts (4686 characters)
- part 1: src/llm/request.ts (2344 characters)
- part 1: src/runtimes/invoke/request.test.ts (524 characters)
- part 1: src/llm/send.db.test.ts (19035 characters)
- part 2: src/llm/sse.test.ts (8342 characters)
- part 2: src/llm/sse.ts (2874 characters)
- part 2: openspec/changes/add-llm-call-path/tasks.md (9564 characters)
- part 2: src/llm/types.ts (1999 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 4 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 6 task(s): red and green compared (+3 unfrozen by a delegate or an agent) |
| test path freeze | ok | 6 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/credentials/egress-site.test.ts, src/llm/adapters.ts, src/llm/anthropic-build.test.ts, src/llm/anthropic-events.test.ts, src/llm/anthropic.ts (+18 more) |
| tdd history | ok | 6 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3659 of 3659 base tests pass on the unit's code with its 11 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/llm/anthropic-events.test.ts kept at head for the run (task 2.1: unfrozen by Q-002)
- src/llm/failures.db.test.ts kept at head for the run (task 6.1: unfrozen by Q-003)
- src/llm/sse.test.ts kept at head for the run (task 1.1: unfrozen by Q-001)
- src.credentials.egress-site.test.ts::C-0c230dcb the credentials module is one inventoried egress site (named by the task text, plan:m9@71444101f17e61ae)
- src.runtimes.invoke.request.test.ts::C-2a04f1cb only request ts is an egress site of runtimes (named by the task text, plan:m9@71444101f17e61ae)
- src.tools.mcp.egress-site.test.ts::C-2a04f1cb the four path inventory keeps request ts the only runtimes site (named by the task text, plan:m9@71444101f17e61ae)
- src.tools.mcp.egress-site.test.ts::C-dbc74b9d discover ts is the one MCP egress site and the four path inventory is clean (named by the task text, plan:m9@71444101f17e61ae)
- test.arch.egress-sites.test.ts::C-76ead8ea the engine's egress sites are exactly the inventory (named by the task text, plan:m9@71444101f17e61ae)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/llm/sse.test.ts (task 1.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- src/llm/anthropic-events.test.ts (task 2.1, unfrozen by Q-002 (delegate_override, claude-fable-5-1))
- src/llm/failures.db.test.ts (task 6.1, unfrozen by Q-003 (delegate_override, claude-fable-5-1))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-84ee907a | llm-providers › The SSE reader splits a stream into events and bounds each one › Events split at any byte boundary and an oversized event is refused | covered | src.llm.sse.test.ts::C-84ee907a E1 TEXT_A yields two events whole at every byte boundary (passed, red_assertion); src.llm.sse.test.ts::C-84ee907a E2 CRLF and lone CR endings survive one byte chunks (passed, red_assertion); src.llm.sse.test.ts::C-84ee907a E3 multi-byte UTF-8 data survives one byte ch... | - | - |
| C-6e19a6b7 | llm-providers › Stream events fold into one result or fail with a code › Events fold into text, usage and a stop, and a bad stream is refused | covered | src.llm.collect.test.ts::C-6e19a6b7 C1 deltas snapshot usage and stop fold into one result (passed, red_assertion); src.llm.collect.test.ts::C-6e19a6b7 C2 the later snapshot wins and partial usage is dropped (passed, red_assertion); src.llm.collect.test.ts::C-6e19a6b7 C3 text without a snapshot or u... | - | 0.94 |
| C-787a637c | llm-providers › The Anthropic adapter builds one fixed request with no provider-side tool › The request is exact, the table holds the adapter and a bad request is refused | covered | src.llm.anthropic-build.test.ts::C-787a637c B1 builds the exact Anthropic request with its headers and digest (passed, red_assertion); src.llm.anthropic-build.test.ts::C-787a637c B2 places temperature last in the body (passed, red_assertion); src.llm.anthropic-build.test.ts::C-787a637c B3 adds the s... | - | - |
| C-2d566a1f | llm-providers › The Anthropic adapter maps the provider stream to events › The documented stream events map to snapshot, text, usage and stop | covered | src.llm.anthropic-events.test.ts::C-2d566a1f V1 the documented stream maps to seven ordered events (passed, red_assertion); src.llm.anthropic-events.test.ts::C-2d566a1f V2 provider error events map to code and message (passed, red_assertion); src.llm.anthropic-events.test.ts::C-2d566a1f V3 other eve... | - | 0.95 |
| C-9fa721b5 | llm-providers › The invoke_llm request is built from its input alone › The request is exact for each input | covered | src.llm.request.test.ts::C-9fa721b5 Q1 the request is exact for each input (passed, red_assertion); src.llm.request.test.ts::C-9fa721b5 Q2 a model profile joins the alias in args (passed, red_assertion); src.llm.request.test.ts::C-9fa721b5 Q3 a null egress leaves no egress key (passed, red_assertion... | - | 0.96 |
| C-c1296d29 | llm-providers › prepareCall decides, records and seals the call before anything is sent › A permitted call is decided, recorded and sealed with its digest and no network call | covered | src.llm.prepare.db.test.ts::C-c1296d29 P1 a permitted call is decided, recorded and sealed with its digest and no network call (passed, red_assertion) | - | 0.94 |
| C-c9db0a33 | llm-providers › prepareCall decides, records and seals the call before anything is sent › A call that cannot be prepared stops with a named code and sends nothing | covered | src.llm.prepare.db.test.ts::C-c9db0a33 P2 to P18 a call that cannot be prepared stops with a named code and sends nothing (passed, red_assertion) | - | 0.92 |
| C-5c9fdba7 | llm-providers › sendCall sends the sealed bytes once, while the permit is fresh › A prepared call streams through the broker with its call id and its credential | covered | src.llm.send.db.test.ts::C-5c9fdba7 S1 a prepared call streams through the broker with its call id and its credential (passed, red_assertion); src.llm.send.db.test.ts::C-5c9fdba7 S8 the send options reach the gateway only when given (passed, red_assertion); src.llm.send.db.test.ts::C-5c9fdba7 S9 the... | - | 0.91 |
| C-bc59af69 | llm-providers › sendCall sends the sealed bytes once, while the permit is fresh › A prepared call is sent once, unaltered and while fresh | covered | src.llm.send.db.test.ts::C-bc59af69 S2 and S3 a copy is refused, a later change is not sent, and the call is sent once (passed, red_assertion); src.llm.send.db.test.ts::C-bc59af69 S4 and S5 a bad tag is refused, marks the call sent and sends nothing (passed, red_assertion); src.llm.send.db.test.ts::... | - | 0.93 |
| C-70a0fdc2 | llm-providers › Statuses and failures become LlmError codes and carry no provider text › Each status and each gateway or stream failure maps to its code and stage | covered | src.llm.failures.db.test.ts::C-70a0fdc2 F1 and F2 statuses map to codes and answered statuses are answered (passed, red_assertion); src.llm.failures.db.test.ts::C-70a0fdc2 F3 and F4 token and send rejects map to unavailable stages (passed, red_assertion); src.llm.failures.db.test.ts::C-70a0fdc2 F5 a... | - | 0.88 |
| C-b5a77550 | policy-catalogue › The Cedar schema is built from the catalogue › The default schema loads | covered | src.pdp.cedar-schema.test.ts::C-b5a77550 the default schema loads (passed, pass_to_pass) | - | 0.75 |
| C-7e0c5960 | policy-catalogue › The Cedar schema is built from the catalogue › One fragment per action, in order | covered | src.pdp.cedar-schema.test.ts::C-7e0c5960 one fragment per action in order (passed, pass_to_pass); src.pdp.emit-audit-catalogue.test.ts::C-7e0c5960 the schema holds 26 action lines and loads (passed, pass_to_pass) | - | 0.90 |
| C-faeed384 | policy-catalogue › The Cedar schema is built from the catalogue › Extra tool arguments | covered | src.pdp.cedar-schema.test.ts::C-faeed384 extra tool arguments (passed, pass_to_pass) | - | 0.82 |
| C-fb092529 | policy-catalogue › The Cedar schema is built from the catalogue › Bad tool arguments | covered | src.pdp.cedar-schema.test.ts::C-fb092529 bad tool arguments are refused (passed, pass_to_pass) | - | 0.72 |
| C-3bc877a5 | policy-catalogue › The Cedar schema is built from the catalogue › The LlmArgs type names the model alias and a policy can read it | covered | src.pdp.cedar-schema-llm.test.ts::C-3bc877a5 M1 the schema line names the model alias exactly once (passed, red_assertion); src.pdp.cedar-schema-llm.test.ts::C-3bc877a5 M2 the tenant policy reads the model alias from the request (passed, red_assertion); src.pdp.cedar-schema-llm.test.ts::C-3bc877a5 M... | - | 0.92 |
| C-2a04f1cb | tool-invocation › The gateway has one more inventoried caller › Only request.ts is an egress site of runtimes | covered | src.runtimes.invoke.request.test.ts::C-2a04f1cb only request ts is an egress site of runtimes (passed, red_assertion); src.tools.mcp.egress-site.test.ts::C-2a04f1cb the four path inventory keeps request ts the only runtimes site (passed, red_assertion) | - | 0.79 |
| C-01501532 | tool-invocation › The gateway has one more inventoried caller › src/llm/egress.ts is the one egress site of llm | covered | src.llm.egress-site.test.ts::C-01501532 src/llm/egress.ts is the one egress site of llm (passed, red_assertion) | - | 0.88 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T1450Z-c638.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T1540Z-9a19.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T1643Z-b101.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T1957Z-9e43.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T2129Z-9558.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/.l4/ledger/r-20261207T2329Z-e774.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-call-path/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/credentials/egress-site.test.ts` |  | relevant | named in the spec |
| `src/llm/adapters.ts` | llm | relevant | named in the spec |
| `src/llm/anthropic-build.test.ts` |  | relevant | new test file |
| `src/llm/anthropic-events.test.ts` |  | relevant | new test file |
| `src/llm/anthropic.ts` | llm | relevant | named in the spec |
| `src/llm/collect.test.ts` |  | relevant | new test file |
| `src/llm/egress-site.test.ts` |  | relevant | new test file |
| `src/llm/egress.ts` | llm | relevant | named in the spec |
| `src/llm/failures.db.test.ts` |  | relevant | new test file |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/prepare.db.test.ts` |  | relevant | new test file |
| `src/llm/request.test.ts` |  | relevant | new test file |
| `src/llm/request.ts` | llm | relevant | named in the spec |
| `src/llm/send.db.test.ts` |  | relevant | new test file |
| `src/llm/sse.test.ts` |  | relevant | new test file |
| `src/llm/sse.ts` | llm | relevant | named in the spec |
| `src/llm/types.ts` | llm | relevant | named in the spec |
| `src/pdp/cedar-schema-llm.test.ts` |  | relevant | new test file |
| `src/pdp/cedar-schema.ts` | pdp | relevant | named in the spec |
| `src/pdp/contexts.ts` | pdp | relevant | named in the spec |
| `src/runtimes/invoke/request.test.ts` |  | relevant | named in the spec |
| `src/tools/mcp/egress-site.test.ts` |  | relevant | named in the spec |
| `test/arch/egress-sites.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/llm/adapters.ts, src/llm/anthropic.ts, src/llm/egress.ts, src/llm/index.ts, src/llm/request.ts and 4 more

### Tests

3872 of 3872 passed, 0 failed, 0 errored, 0 skipped.
54 of 54 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-84ee907a | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-6e19a6b7 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-787a637c | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-2d566a1f | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9fa721b5 | ok | 0.960 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c1296d29 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c9db0a33 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-5c9fdba7 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bc59af69 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-70a0fdc2 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-b5a77550 | ok | 0.750 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7e0c5960 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-faeed384 | ok | 0.820 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fb092529 | ok | 0.720 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-3bc877a5 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2a04f1cb | ok | 0.790 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-01501532 | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-84ee907a | llm-providers › The SSE reader splits a stream into events and bounds each one › Events split at any byte boundary and an oversized event is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-6e19a6b7 | llm-providers › Stream events fold into one result or fail with a code › Events fold into text, usage and a stop, and a bad stream is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-787a637c | llm-providers › The Anthropic adapter builds one fixed request with no provider-side tool › The request is exact, the table holds the adapter and a bad request is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-2d566a1f | llm-providers › The Anthropic adapter maps the provider stream to events › The documented stream events map to snapshot, text, usage and stop | pass | pass | the judge passed it and a discriminating test passes |
| C-9fa721b5 | llm-providers › The invoke_llm request is built from its input alone › The request is exact for each input | pass | pass | the judge passed it and a discriminating test passes |
| C-c1296d29 | llm-providers › prepareCall decides, records and seals the call before anything is sent › A permitted call is decided, recorded and sealed with its digest and no network call | pass | pass | the judge passed it and a discriminating test passes |
| C-c9db0a33 | llm-providers › prepareCall decides, records and seals the call before anything is sent › A call that cannot be prepared stops with a named code and sends nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-5c9fdba7 | llm-providers › sendCall sends the sealed bytes once, while the permit is fresh › A prepared call streams through the broker with its call id and its credential | pass | pass | the judge passed it and a discriminating test passes |
| C-bc59af69 | llm-providers › sendCall sends the sealed bytes once, while the permit is fresh › A prepared call is sent once, unaltered and while fresh | pass | pass | the judge passed it and a discriminating test passes |
| C-70a0fdc2 | llm-providers › Statuses and failures become LlmError codes and carry no provider text › Each status and each gateway or stream failure maps to its code and stage | pass | pass | the judge passed it and a discriminating test passes |
| C-b5a77550 | policy-catalogue › The Cedar schema is built from the catalogue › The default schema loads | pass | pass | the judge passed it and a discriminating test passes |
| C-7e0c5960 | policy-catalogue › The Cedar schema is built from the catalogue › One fragment per action, in order | pass | pass | the judge passed it and a discriminating test passes |
| C-faeed384 | policy-catalogue › The Cedar schema is built from the catalogue › Extra tool arguments | pass | pass | the judge passed it and a discriminating test passes |
| C-fb092529 | policy-catalogue › The Cedar schema is built from the catalogue › Bad tool arguments | pass | pass | the judge passed it and a discriminating test passes |
| C-3bc877a5 | policy-catalogue › The Cedar schema is built from the catalogue › The LlmArgs type names the model alias and a policy can read it | pass | pass | the judge passed it and a discriminating test passes |
| C-2a04f1cb | tool-invocation › The gateway has one more inventoried caller › Only request.ts is an egress site of runtimes | pass | pass | the judge passed it and a discriminating test passes |
| C-01501532 | tool-invocation › The gateway has one more inventoried caller › src/llm/egress.ts is the one egress site of llm | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.llm.anthropic-build.test.ts::C-787a637c B1 builds the exact Anthropic request with its headers and digest` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B2 places temperature last in the body` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B3 adds the schema paragraph and schema JSON to the system` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B4 an empty system has no leading line end and a null schema adds nothing` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B5 keeps three messages in order with temperature last` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B6 no tool member or credential header appears in any built request` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B7 an invalid request is refused with its field and reason` (task 2.1): passed
- `src.llm.anthropic-build.test.ts::C-787a637c B8 the adapter table holds the Anthropic provider twice over` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V1 the documented stream maps to seven ordered events` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V2 provider error events map to code and message` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V3 other event types and non objects are skipped` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V4 a data line that is not JSON is refused` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V5 invalid token counts become null and no stop is inferred` (task 2.1): passed
- `src.llm.anthropic-events.test.ts::C-2d566a1f V6 collecting the mapped stream gives the folded result` (task 2.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C1 deltas snapshot usage and stop fold into one result` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C2 the later snapshot wins and partial usage is dropped` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C3 text without a snapshot or usage still stops` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C4 usage missing a field is null` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C5 an error event is refused without provider text` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C6 events that end without a stop are refused` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C7 an empty event stream is refused` (task 1.1): passed
- `src.llm.collect.test.ts::C-6e19a6b7 C8 a source error is rethrown as the same object` (task 1.1): passed
- `src.llm.egress-site.test.ts::C-01501532 src/llm/egress.ts is the one egress site of llm` (task 4.1): passed
- `src.llm.failures.db.test.ts::C-70a0fdc2 F1 and F2 statuses map to codes and answered statuses are answered` (task 6.1): passed
- `src.llm.failures.db.test.ts::C-70a0fdc2 F3 and F4 token and send rejects map to unavailable stages` (task 6.1): passed
- `src.llm.failures.db.test.ts::C-70a0fdc2 F5 and F6 permit and invalid rejects map to their codes` (task 6.1): passed
- `src.llm.failures.db.test.ts::C-70a0fdc2 F7a idle and budget map and an early break cancels once` (task 6.1): passed
- `src.llm.failures.db.test.ts::C-70a0fdc2 F7b too large and body map and a real break cancels once` (task 6.1): passed
- `src.llm.prepare.db.test.ts::C-c1296d29 P1 a permitted call is decided, recorded and sealed with its digest and no network call` (task 4.1): passed
- `src.llm.prepare.db.test.ts::C-c9db0a33 P2 to P18 a call that cannot be prepared stops with a named code and sends nothing` (task 4.1): passed
- `src.llm.request.test.ts::C-9fa721b5 Q1 the request is exact for each input` (task 3.1): passed
- `src.llm.request.test.ts::C-9fa721b5 Q2 a model profile joins the alias in args` (task 3.1): passed
- `src.llm.request.test.ts::C-9fa721b5 Q3 a null egress leaves no egress key` (task 3.1): passed
- `src.llm.request.test.ts::C-9fa721b5 Q4 the taint is copied and an empty taint stays empty` (task 3.1): passed
- `src.llm.request.test.ts::C-9fa721b5 Q5 the principal keeps its own tenant while the resource keeps tenant_a` (task 3.1): passed
- `src.llm.send.db.test.ts::C-5c9fdba7 S1 a prepared call streams through the broker with its call id and its credential` (task 5.1): passed
- `src.llm.send.db.test.ts::C-5c9fdba7 S8 the send options reach the gateway only when given` (task 5.1): passed
- `src.llm.send.db.test.ts::C-5c9fdba7 S9 the index exports the path and a denied call sends nothing` (task 5.1): passed
- `src.llm.send.db.test.ts::C-bc59af69 S2 and S3 a copy is refused, a later change is not sent, and the call is sent once` (task 5.1): passed
- `src.llm.send.db.test.ts::C-bc59af69 S4 and S5 a bad tag is refused, marks the call sent and sends nothing` (task 5.1): passed
- `src.llm.send.db.test.ts::C-bc59af69 S6 and S7 a send at 60,000 ms succeeds and at 60,001 ms is expired` (task 5.1): passed
- `src.llm.sse.test.ts::C-84ee907a E1 TEXT_A yields two events whole at every byte boundary` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E2 CRLF and lone CR endings survive one byte chunks` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E3 multi-byte UTF-8 data survives one byte chunks` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E4 field colons and multiple data lines join with LF` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E5 other fields are ignored and unterminated events are dropped` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E6 an event of 1048569 data characters passes` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E7 events over the character bound are refused` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E8 stopping early cancels the source once` (task 1.1): passed
- `src.llm.sse.test.ts::C-84ee907a E9 a source error is rethrown as the same object` (task 1.1): passed
