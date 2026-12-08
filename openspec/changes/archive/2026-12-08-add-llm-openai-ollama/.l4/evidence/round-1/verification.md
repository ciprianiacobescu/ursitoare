# Verification: openspec:add-llm-openai-ollama: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `c39441f49ab3d88817aefe1291f92c1b54c16faa`
- Head: `0ba4aa080799dc6432c13d14f7b1f73c3abc9c85`
- Implementer profiles: deepseek-free, hy4, claude-sonnet
- Judge: nemotron-judge-oc2, 3 call(s), judged in 2 parts, prompt sha256 `2d86c8ab15fe20327e86bd67316dbdf66eb657034b2d1cd35efb0e871fd3f30a`
  - part 1: 21 file(s), 116350 characters, profile nemotron-judge-oc2, reply repaired
  - part 2: 5 file(s), 37554 characters, profile nemotron-judge-oc2, reply retried
- Judge replies of nemotron-judge-oc2 (this unit, all rounds): valid 0, repaired 1, retried 1, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge-oc2 nvidia (declared), deepseek-free deepseek (declared), hy4 tencent (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.9 | base main@c39441f49a contained |
| 1 | integrity | ok | 436.6 | 11 sub-checks (+2 unfrozen by human answers); scope: 31 changed file(s) |
| 2 | build | ok | 50.1 |  |
| 3 | tests | ok | 697.7 |  |
| 4 | traceability | ok | 0.3 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python (the changed Python files are tests or test support: e2e/test_stack_conformance.py) |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/46-real-provider.sh, src/llm/adapters.ts, src/llm/build-common.ts, src/llm/capabilities.ts, src/llm/index.ts and 5 more |
| 8 | s1 judge | ok | 1.0 | 10/13 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 645.8 | 3 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261208T0623Z-9a8d/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261208T0623Z-9a8d/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261208T0623Z-9a8d/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261208T0623Z-9a8d/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261208T0623Z-9a8d/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261208T0623Z-9a8d/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261208T0623Z-9a8d/010-e2e.log |

## Files by part

- part 1: scripts/stack-e2e.d/46-real-provider.sh (551 characters)
- part 1: src/llm/adapters.ts (837 characters)
- part 1: src/llm/adapters-table.test.ts (2925 characters)
- part 1: src/llm/build-common.ts (1800 characters)
- part 1: src/llm/capabilities.test.ts (5232 characters)
- part 1: src/llm/capabilities.ts (3665 characters)
- part 1: test/support/stack/entry-points.test.ts (3408 characters)
- part 1: src/llm/index.ts (902 characters)
- part 1: src/llm/ndjson.test.ts (7904 characters)
- part 1: src/llm/ndjson.ts (2316 characters)
- part 1: src/llm/ollama.ts (3205 characters)
- part 1: src/llm/ollama-build.test.ts (8130 characters)
- part 1: src/llm/ollama-events.test.ts (7161 characters)
- part 1: src/llm/openai-chat.ts (4190 characters)
- part 1: src/llm/openai-chat-build.test.ts (9236 characters)
- part 1: src/llm/openai-chat-events.test.ts (10495 characters)
- part 1: src/llm/openai-responses.ts (4524 characters)
- part 1: src/llm/openai-responses-build.test.ts (8683 characters)
- part 1: src/llm/openai-responses-events.test.ts (8304 characters)
- part 1: test/support/stack/real-provider.test.ts (9961 characters)
- part 1: test/support/stack/real-provider.ts (12921 characters)
- part 2: test/support/stack/real-provider-entry.test.ts (7027 characters)
- part 2: test/support/stack/real-provider-run.test.ts (16547 characters)
- part 2: e2e/test_stack_conformance.py (723 characters)
- part 2: openspec/changes/add-llm-openai-ollama/tasks.md (11169 characters)
- part 2: docs/testing.md (2088 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | ok | 1 test file(s) compared with the base; 1 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 9 task(s): red and green compared (+2 unfrozen by a delegate or an agent) |
| test path freeze | ok | 9 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: scripts/stack-e2e.d/46-real-provider.sh, src/llm/adapters-table.test.ts, src/llm/adapters.ts, src/llm/build-common.ts, src/llm/capabilities.test.ts (+18 more) |
| tdd history | ok | 9 task(s); red tests passing at head: step 3 |
| python encoding | ok | 1 Python file(s) added or changed, each read, none declares another encoding |
| pre-existing tests still pass | ok | 3729 of 3729 base tests pass on the unit's code with its 12 test and support files at the base (base: not needed) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/llm/ollama-build.test.ts kept at head for the run (task 5.1: unfrozen by Q-002)
- src/llm/openai-chat-events.test.ts kept at head for the run (task 3.1: unfrozen by Q-001)

## Tests unfrozen by a delegate or an agent (allowed, L4-IMP-002)

- src/llm/openai-chat-events.test.ts (task 3.1, unfrozen by Q-001 (delegate_override, claude-fable-5-1))
- src/llm/ollama-build.test.ts (task 5.1, unfrozen by Q-002 (agent))

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-240f1d1e | llm-openai-ollama › The NDJSON reader yields one JSON value per line and bounds each line › Lines split at any byte boundary and an oversized line is refused | covered | src.llm.ndjson.test.ts::C-240f1d1e N1 five values at every two-chunk cut and one byte per chunk (passed, red_assertion); src.llm.ndjson.test.ts::C-240f1d1e N2 CRLF and multi-byte text at one byte per chunk (passed, red_assertion); src.llm.ndjson.test.ts::C-240f1d1e N3 unterminated last line, empty a... | - | 0.96 |
| C-6a9f7cf2 | llm-openai-ollama › The Chat Completions adapter builds one fixed request with no provider-side tool › The Chat request is exact and a bad request is refused | covered | src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB1 builds the exact Chat request with its headers and bytes (passed, red_assertion); src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB2 places temperature last in the body (passed, red_assertion); src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB3 adds a ... | - | - |
| C-bd5f2d6f | llm-openai-ollama › The Chat Completions adapter maps the provider stream to events › The Chat chunks map to snapshot, text, stop and usage | covered | src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV1 maps the documented chunks to snapshot, text, stop and usage (passed, red_assertion); src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV2 a stream with no usage chunk collects usage null (passed, red_assertion); src.llm.openai-chat-events.test.ts::C-... | - | - |
| C-f5f2d0cd | llm-openai-ollama › The Responses adapter builds one fixed request with no provider-side tool › The Responses request is exact and a bad request is refused | covered | src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB1 builds the exact Responses request with its headers and bytes (passed, red_assertion); src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB2 places temperature last in the body (passed, red_assertion); src.llm.openai-responses-build.test.ts::C-... | - | 0.95 |
| C-6f1fef33 | llm-openai-ollama › The Responses adapter maps the provider stream to events › The Responses events map to snapshot, text, usage and stop | covered | src.llm.openai-responses-events.test.ts::C-6f1fef33 RV1 maps the documented events to snapshot, text, usage and stop (passed, red_assertion); src.llm.openai-responses-events.test.ts::C-6f1fef33 RV2 maps incomplete with a reason and with no reason (passed, red_assertion); src.llm.openai-responses-eve... | - | 0.94 |
| C-19f9928c | llm-openai-ollama › The Ollama adapter builds one fixed request with no provider-side tool › The Ollama request is exact and a bad request is refused | covered | src.llm.ollama-build.test.ts::C-19f9928c OB1 builds the exact Ollama request with its headers and bytes (passed, red_assertion); src.llm.ollama-build.test.ts::C-19f9928c OB2 places temperature inside options (passed, red_assertion); src.llm.ollama-build.test.ts::C-19f9928c OB3 adds think false last ... | - | 0.95 |
| C-f9ae4427 | llm-openai-ollama › The Ollama adapter maps the NDJSON stream to events › The Ollama lines map to snapshot, text, usage and stop | covered | src.llm.ollama-events.test.ts::C-f9ae4427 OV1 maps the documented lines to snapshot, text, usage and stop (passed, red_assertion); src.llm.ollama-events.test.ts::C-f9ae4427 OV2 reads a length stop and its token counts (passed, red_assertion); src.llm.ollama-events.test.ts::C-f9ae4427 OV3 an error li... | - | 0.94 |
| C-74ad6e65 | llm-openai-ollama › The capability table answers by kind and longest model prefix › The table answers by longest prefix and a missing capability is refused | covered | src.llm.capabilities.test.ts::C-74ad6e65 K1 the anthropic row is answered by kind (passed, red_assertion); src.llm.capabilities.test.ts::C-74ad6e65 K2 the openai chat row and its strict model prefixes (passed, red_assertion); src.llm.capabilities.test.ts::C-74ad6e65 K3 the openai responses row and i... | - | 0.85 |
| C-ad105f96 | llm-openai-ollama › The default adapter table holds all four kinds and the index exports the new names › The adapter table holds the four kinds and the index exports the names | covered | src.llm.adapters-table.test.ts::C-ad105f96 T1 the default adapter table holds all four kinds (passed, red_assertion); src.llm.adapters-table.test.ts::C-ad105f96 T2 the index exports the new and existing names (passed, red_assertion) | - | 0.86 |
| C-f6586c58 | llm-openai-ollama › The real-provider entry checks its legs, skips when none is configured and judges the record › Legs are checked, none configured is skipped, a bad mode prints its usage and the verdict reads the record | covered | test.support.stack.real-provider.test.ts::C-f6586c58 E1 a missing config skips and writes an empty record (passed, red_assertion); test.support.stack.real-provider.test.ts::C-f6586c58 E2 config problems are printed and recorded (passed, red_assertion); test.support.stack.real-provider.test.ts::C-f65... | - | 0.93 |
| C-51b29798 | llm-openai-ollama › A leg is one brokered streaming call and its record holds no secret › A leg runs through the broker and the vault and each failure is named | covered | test.support.stack.real-provider-run.test.ts::C-51b29798 G1 three legs print their ok lines and record them (passed, red_assertion); test.support.stack.real-provider-run.test.ts::C-51b29798 G2 the fake LLM sees one fixed stream call per leg (passed, red_assertion); test.support.stack.real-provider-r... | - | - |
| C-ad4a292a | llm-openai-ollama › The step and the stack test follow the entry rules › The step is clean, the entry lists are extended and the stack test asserts the line | covered | test.support.stack.real-provider-entry.test.ts::C-ad4a292a each altered step copy names its problem (passed, red_assertion); test.support.stack.real-provider-entry.test.ts::C-ad4a292a the Python file holds the stack test with its marks (passed, red_assertion); test.support.stack.real-provider-entry.... | - | 0.90 |
| C-19f604c7 | llm-openai-ollama › The documents name the real-provider legs › The documents name the real-provider legs | covered | test.support.stack.real-provider-entry.test.ts::C-19f604c7 the documents name the real-provider legs (passed, red_assertion) | - | 0.83 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/testing.md` |  | none | exempt: harness, spec or documentation path |
| `e2e/test_stack_conformance.py` |  | relevant | named in the spec |
| `openspec/changes/add-llm-openai-ollama/.l4/ledger/r-20261208T0126Z-f9be.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-openai-ollama/.l4/ledger/r-20261208T0221Z-e5fe.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-openai-ollama/.l4/ledger/r-20261208T0239Z-be0c.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-openai-ollama/.l4/ledger/r-20261208T0342Z-958b.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-openai-ollama/questions.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-openai-ollama/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `scripts/stack-e2e.d/46-real-provider.sh` | scripts | relevant | named in the spec |
| `src/llm/adapters-table.test.ts` |  | relevant | new test file |
| `src/llm/adapters.ts` | llm | relevant | named in the spec |
| `src/llm/build-common.ts` | llm | relevant | named in the spec |
| `src/llm/capabilities.test.ts` |  | relevant | new test file |
| `src/llm/capabilities.ts` | llm | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/ndjson.test.ts` |  | relevant | new test file |
| `src/llm/ndjson.ts` | llm | relevant | named in the spec |
| `src/llm/ollama-build.test.ts` |  | relevant | new test file |
| `src/llm/ollama-events.test.ts` |  | relevant | new test file |
| `src/llm/ollama.ts` | llm | relevant | named in the spec |
| `src/llm/openai-chat-build.test.ts` |  | relevant | new test file |
| `src/llm/openai-chat-events.test.ts` |  | relevant | new test file |
| `src/llm/openai-chat.ts` | llm | relevant | named in the spec |
| `src/llm/openai-responses-build.test.ts` |  | relevant | new test file |
| `src/llm/openai-responses-events.test.ts` |  | relevant | new test file |
| `src/llm/openai-responses.ts` | llm | relevant | named in the spec |
| `test/support/stack/entry-points.test.ts` |  | relevant | named in the spec |
| `test/support/stack/real-provider-entry.test.ts` |  | relevant | new test file |
| `test/support/stack/real-provider-run.test.ts` |  | relevant | new test file |
| `test/support/stack/real-provider.test.ts` |  | relevant | new test file |
| `test/support/stack/real-provider.ts` | test | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: scripts/stack-e2e.d/46-real-provider.sh, src/llm/adapters.ts, src/llm/build-common.ts, src/llm/capabilities.ts, src/llm/index.ts and 5 more

### Tests

3949 of 3949 passed, 0 failed, 0 errored, 0 skipped.
77 of 77 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-240f1d1e | ok | 0.960 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6a9f7cf2 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-bd5f2d6f | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-f5f2d0cd | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6f1fef33 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-19f9928c | ok | 0.950 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f9ae4427 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-74ad6e65 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-ad105f96 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f6586c58 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-51b29798 | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-ad4a292a | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-19f604c7 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-240f1d1e | llm-openai-ollama › The NDJSON reader yields one JSON value per line and bounds each line › Lines split at any byte boundary and an oversized line is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-6a9f7cf2 | llm-openai-ollama › The Chat Completions adapter builds one fixed request with no provider-side tool › The Chat request is exact and a bad request is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-bd5f2d6f | llm-openai-ollama › The Chat Completions adapter maps the provider stream to events › The Chat chunks map to snapshot, text, stop and usage | pass | pass | the judge passed it and a discriminating test passes |
| C-f5f2d0cd | llm-openai-ollama › The Responses adapter builds one fixed request with no provider-side tool › The Responses request is exact and a bad request is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-6f1fef33 | llm-openai-ollama › The Responses adapter maps the provider stream to events › The Responses events map to snapshot, text, usage and stop | pass | pass | the judge passed it and a discriminating test passes |
| C-19f9928c | llm-openai-ollama › The Ollama adapter builds one fixed request with no provider-side tool › The Ollama request is exact and a bad request is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-f9ae4427 | llm-openai-ollama › The Ollama adapter maps the NDJSON stream to events › The Ollama lines map to snapshot, text, usage and stop | pass | pass | the judge passed it and a discriminating test passes |
| C-74ad6e65 | llm-openai-ollama › The capability table answers by kind and longest model prefix › The table answers by longest prefix and a missing capability is refused | pass | pass | the judge passed it and a discriminating test passes |
| C-ad105f96 | llm-openai-ollama › The default adapter table holds all four kinds and the index exports the new names › The adapter table holds the four kinds and the index exports the names | pass | pass | the judge passed it and a discriminating test passes |
| C-f6586c58 | llm-openai-ollama › The real-provider entry checks its legs, skips when none is configured and judges the record › Legs are checked, none configured is skipped, a bad mode prints its usage and the verdict reads the record | pass | pass | the judge passed it and a discriminating test passes |
| C-51b29798 | llm-openai-ollama › A leg is one brokered streaming call and its record holds no secret › A leg runs through the broker and the vault and each failure is named | pass | pass | the judge passed it and a discriminating test passes |
| C-ad4a292a | llm-openai-ollama › The step and the stack test follow the entry rules › The step is clean, the entry lists are extended and the stack test asserts the line | pass | pass | the judge passed it and a discriminating test passes |
| C-19f604c7 | llm-openai-ollama › The documents name the real-provider legs › The documents name the real-provider legs | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] a lone CR inside a line is dropped instead of kept or terminated (spec gap) (criterion C-240f1d1e): parseNdjson treats \r only as the lead of CRLF: on \r it sets skipLf and appends nothing, so input like "a\rb\n" yields "ab" with the CR removed. No scenario pins lone-CR handling; a reasonable implementation could keep the CR or treat it as a line end.
- [minor, judge] a non-object non-string stream error member maps to an empty message (spec gap) (criterion C-bd5f2d6f): In openaiChatProvider.events, an error member that is neither a record nor a string (e.g. a number) yields { type: "error", code: "unknown", message: "" }. The spec pins string/object errors only; implementations differ on whether to stringify other values.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.llm.adapters-table.test.ts::C-ad105f96 T1 the default adapter table holds all four kinds` (task 5.2): passed
- `src.llm.adapters-table.test.ts::C-ad105f96 T2 the index exports the new and existing names` (task 5.2): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K1 the anthropic row is answered by kind` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K2 the openai chat row and its strict model prefixes` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K3 the openai responses row and its strict model prefix` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K4 the ollama row and the qwen3 prefix` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K5 an unknown kind is refused and each answer is a copy` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K6 a missing capability is refused in the fixed order` (task 2.1): passed
- `src.llm.capabilities.test.ts::C-74ad6e65 K7 a met or unset capability requirement returns` (task 2.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N1 five values at every two-chunk cut and one byte per chunk` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N2 CRLF and multi-byte text at one byte per chunk` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N3 unterminated last line, empty and blank input` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N4 bad JSON ends the iteration after earlier values` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N5 a line of 1048576 passes and 1048577 is too large` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N6 stopping early cancels the source once` (task 1.1): passed
- `src.llm.ndjson.test.ts::C-240f1d1e N7 a source error is rethrown as the same object` (task 1.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB1 builds the exact Ollama request with its headers and bytes` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB2 places temperature inside options` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB3 adds think false last for a reasoning model` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB4 puts format before think and matches the fake record digest` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB5 sends format without think for a non reasoning model` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c OB6 omits an empty system and keeps messages and options in order` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c V1 to V3 refuse a bad request with its field and reason` (task 5.1): passed
- `src.llm.ollama-build.test.ts::C-19f9928c V4 no built body carries a tool member or a credential header` (task 5.1): passed
- `src.llm.ollama-events.test.ts::C-f9ae4427 OV1 maps the documented lines to snapshot, text, usage and stop` (task 5.1): passed
- `src.llm.ollama-events.test.ts::C-f9ae4427 OV2 reads a length stop and its token counts` (task 5.1): passed
- `src.llm.ollama-events.test.ts::C-f9ae4427 OV3 an error line maps to an error event and collect hides the marker` (task 5.1): passed
- `src.llm.ollama-events.test.ts::C-f9ae4427 OV4 invalid counts are null, non objects are skipped and a last line needs no end` (task 5.1): passed
- `src.llm.ollama-events.test.ts::C-f9ae4427 OV5 no stop, bad JSON and no event after the done line` (task 5.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB1 builds the exact Chat request with its headers and bytes` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB2 places temperature last in the body` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB3 adds a strict response format last for a capable model` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB4 puts the schema paragraph into the system for a model without strict schema` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB5 omits an empty system message and keeps a lone paragraph when a schema is set` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 CB6 keeps temperature before the response format and the messages in order` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 V1 to V3 refuse a bad request with its field and reason` (task 3.1): passed
- `src.llm.openai-chat-build.test.ts::C-6a9f7cf2 V4 no built body carries a tool member or a credential header` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV1 maps the documented chunks to snapshot, text, stop and usage` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV2 a stream with no usage chunk collects usage null` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV3 order is text, usage then stop within one record` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV4 error chunks map to error events and collect throws without the marker` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV5 comments, empty deltas and non objects are skipped` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV6 DONE ends the stream and stopping early cancels the source once` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV7 bad JSON, a missing DONE and a cut stream are judged` (task 3.1): passed
- `src.llm.openai-chat-events.test.ts::C-bd5f2d6f CV8 invalid token counts are null and only the first model snapshots` (task 3.1): passed
- `src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB1 builds the exact Responses request with its headers and bytes` (task 4.1): passed
- `src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB2 places temperature last in the body` (task 4.1): passed
- `src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB3 adds a strict text format last for a capable model` (task 4.1): passed
- `src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB4 puts the schema paragraph into instructions without a text member` (task 4.1): passed
- `src.llm.openai-responses-build.test.ts::C-f5f2d0cd RB5 omits empty instructions and keeps the input items in order` (task 4.1): passed
