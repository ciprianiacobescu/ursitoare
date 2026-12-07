# Verification: openspec:add-llm-providers: PASS (round 1)

traceability: 19/19 criteria covered by a discriminating test

- Base: `eb9a1339ce96d5c2bbe1e521ff57cff87986b0aa`
- Head: `be642b6e52e447168a3f6fca7384ed4d2ac61c52`
- Implementer profiles: deepseek-free, claude-sonnet
- Judge: nemotron-judge, 5 call(s), judged in 3 parts, prompt sha256 `bfb369de4fc8b20252531bc3789687edc42c36f30af59e2a4c20d22b6a676a0b`
  - part 1: 17 file(s), 100851 characters, profile nemotron-judge, reply retried
  - part 2: 16 file(s), 113461 characters, profile nemotron-judge, reply retried
  - part 3: 3 file(s), 12011 characters, profile nemotron-judge, reply valid
- Judge replies of nemotron-judge (this unit, all rounds): valid 1, repaired 0, retried 2, discarded 0; this round: retried
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.3 | base main@eb9a1339ce contained |
| 1 | integrity | ok | 1036.6 | 11 sub-checks; scope: 39 changed file(s) |
| 2 | build | ok | 39.2 |  |
| 3 | tests | ok | 596.2 |  |
| 4 | traceability | ok | 0.3 | 19/19 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: src/api/credential-routes.ts, src/api/index.ts, src/api/llm-provider-routes.ts, src/credentials/index.ts, src/credentials/provision.ts and 10 more |
| 8 | s1 judge | ok | 1.8 | 18/19 criteria judged by jev; the state does not fit 450 tokens even without the excerpt |
| 9 | judge | ok | 957.8 | 5 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261207T0344Z-d303/008-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261207T0344Z-d303/009-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261207T0344Z-d303/010-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261207T0344Z-d303/011-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261207T0344Z-d303/012-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261207T0344Z-d303/013-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261207T0344Z-d303/014-e2e.log |

## Files by part

- part 1: src/db/migrations/0630_llm_provider.sql (2024 characters)
- part 1: src/api/credential-routes.ts (2283 characters)
- part 1: src/llm/errors.test.ts (1437 characters)
- part 1: src/llm/errors.ts (736 characters)
- part 1: src/api/index.ts (708 characters)
- part 1: src/credentials/index.ts (762 characters)
- part 1: src/llm/index.ts (1150 characters)
- part 1: test/arch/llm-edges.test.ts (3160 characters)
- part 1: src/api/llm-provider-keys.db.test.ts (15643 characters)
- part 1: src/api/llm-provider-placeholder.db.test.ts (16451 characters)
- part 1: src/api/llm-provider-routes.db.test.ts (15324 characters)
- part 1: src/api/llm-provider-routes.ts (16317 characters)
- part 1: src/api/llm-provider-secrets.db.test.ts (11889 characters)
- part 1: src/main.conventions.test.ts (666 characters)
- part 1: src/main.llm-providers.test.ts (11235 characters)
- part 1: src/main.ts (736 characters)
- part 1: test/arch/modules.ts (330 characters)
- part 2: docs/api/openapi.json (31497 characters)
- part 2: src/credentials/owner-rotate.db.test.ts (15070 characters)
- part 2: src/credentials/owner-schema.db.test.ts (8098 characters)
- part 2: src/api/people-openapi.test.ts (649 characters)
- part 2: src/llm/provider-schema.db.test.ts (7811 characters)
- part 2: src/llm/providers.db.test.ts (9773 characters)
- part 2: src/llm/providers.ts (6548 characters)
- part 2: src/credentials/provision.ts (9470 characters)
- part 2: src/credentials/provision-provider.db.test.ts (12816 characters)
- part 2: test/support/stack/reset-main.test.ts (857 characters)
- part 2: test/support/stack/reset-recovery.test.ts (1643 characters)
- part 2: test/support/stack/reset-template.test.ts (646 characters)
- part 2: src/credentials/resolver.ts (1946 characters)
- part 2: src/credentials/rotate.ts (3019 characters)
- part 2: src/credentials/schema.test.ts (469 characters)
- part 2: src/credentials/store.ts (3149 characters)
- part 3: openspec/changes/add-llm-providers/tasks.md (10318 characters)
- part 3: src/credentials/types.ts (467 characters)
- part 3: src/credentials/validate.ts (1226 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no Python test file changed; 6 other test file(s) are checked by the run of pre-existing tests |
| red-green freeze | ok | 8 task(s): red and green compared |
| test path freeze | ok | 8 harness step commit(s) checked |
| content scan | skipped | not checked: python only; changed files outside it: test/arch/modules.ts |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: src/api/credential-routes.ts, src/api/index.ts, src/api/llm-provider-keys.db.test.ts, src/api/llm-provider-placeholder.db.test.ts, src/api/llm-provider-routes.db.test.ts (+28 more) |
| tdd history | ok | 7 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3636 of 3636 base tests pass on the unit's code with its 16 test and support files at the base (base: base worktree) |

## Pre-existing tests changed with an allowance (L4-VER-031)

- src/llm/providers.db.test.ts kept at head for the run (task 2.2: [test-infra])
- test/arch/llm-edges.test.ts kept at head for the run (task 2.2: [test-infra])
- test/arch/modules.ts kept at head for the run (task 2.2: [test-infra])
- src.api.people-openapi.test.ts::C-fb2cd0d1 the committed OpenAPI document describes both people routes (named by the task text, plan:m9@379870e5ab6aaedd)
- src.credentials.schema.test.ts::C-aebcc921 migration 0480 stores references and no value (named by the task text, plan:m9@379870e5ab6aaedd)
- src.main.conventions.test.ts::C-d150bfa4 the committed OpenAPI document equals the text the real engine serves (named by the task text, plan:m9@379870e5ab6aaedd)
- test.support.stack.reset-main.test.ts::C-a4af60ed resetMain prepare wait refuse bad input and compose (named by the task text, plan:m9@379870e5ab6aaedd)
- test.support.stack.reset-recovery.test.ts::C-fe275e04 an interrupted reset recovers at the next start (named by the task text, plan:m9@379870e5ab6aaedd)
- test.support.stack.reset-template.test.ts::C-654b40e1 prepareTemplate create repeat behind and refusals (named by the task text, plan:m9@379870e5ab6aaedd)

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-26b1b658 | architecture-rules › The llm module may import audit and nothing above it › The llm row lists audit, the layers above stay refused and the store uses the edge | covered | test.arch.llm-edges.test.ts::C-26b1b658 the llm row lists audit, the layers above stay refused and the store uses the edge (passed, red_assertion) | - | 0.91 |
| C-aebcc921 | credentials › Credential references are stored per tenant and hold no value › Migration 0480 stores references and no value | covered | src.credentials.schema.test.ts::C-aebcc921 migration 0480 stores references and no value (passed, red_assertion) | - | 0.63 |
| C-bc2e752b | credentials › Credential references are stored per tenant and hold no value › Migration 0550 lets the app role change the scheme and header and nothing else | covered | src.credentials.rotate-scheme.test.ts::C-bc2e752b migration 0550 lets the app role change the scheme and header and nothing else (passed, pass_to_pass) | - | 0.93 |
| C-fa80b274 | credentials › Credential references are stored per tenant and hold no value › Migration 0630 lets a credential belong to a provider or to a tool server | covered | src.credentials.owner-schema.db.test.ts::C-fa80b274 migration 0630 lets a credential belong to a provider or to a tool server (passed, red_assertion) | - | 0.85 |
| C-41cf1ff5 | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › Provision puts first, stores the reference and refuses what is invalid, unknown or taken | covered | src.credentials.provision.test.ts::C-41cf1ff5 provision puts first then stores the reference and the audit event (passed, pass_to_pass); src.credentials.provision.test.ts::C-41cf1ff5 provision refuses what is invalid, unknown or taken and changes nothing (passed, pass_to_pass) | - | 0.83 |
| C-842be4dd | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › Vault and insert failures write nothing and a later put counts on | covered | src.credentials.provision-failures.test.ts::C-842be4dd a transaction abort and a down pool write nothing (passed, pass_to_pass); src.credentials.provision-failures.test.ts::C-842be4dd an insert failure leaves the vault entry and the repeat counts on (passed, pass_to_pass); src.credentials.provision-... | - | - |
| C-422b4187 | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › A provider owner is provisioned from the provider's pinned origin | covered | src.credentials.provision-provider.db.test.ts::C-422b4187 a provider owner is provisioned from the provider's pinned origin (passed, red_assertion) | - | 0.84 |
| C-9507eedb | credentials › Rotation, listing and the resolver › Rotate moves the key version, refusals change nothing, list shows metadata | covered | src.credentials.rotate.test.ts::C-9507eedb rotate bumps the key version records the caller and lists tenant metadata (passed, pass_to_pass); src.credentials.rotate.test.ts::C-9507eedb rotation refusals change nothing and concurrent rotations serialise (passed, pass_to_pass) | - | 0.92 |
| C-c3669299 | credentials › Rotation, listing and the resolver › The resolver answers per tenant and seedServiceId matches its vectors | covered | src.credentials.resolver.test.ts::C-c3669299 a down pool rejects with db down (passed, pass_to_pass); src.credentials.resolver.test.ts::C-c3669299 resolve answers per tenant before and after rotation and seedServiceId matches its vectors (passed, pass_to_pass) | - | 0.92 |
| C-88a8675e | credentials › Rotation, listing and the resolver › Rotation takes an owner and the list and the resolver know providers | covered | src.credentials.owner-rotate.db.test.ts::C-88a8675e rotation takes an owner, the list filters and the resolver knows providers (passed, red_assertion) | - | 0.89 |
| C-297bfcb9 | llm-providers › A provider is stored per tenant with its pinned origin and its region › Migration 0630 stores providers and constrains them | covered | src.llm.provider-schema.db.test.ts::C-297bfcb9 migration 0630 stores providers and constrains them (passed, red_assertion) | - | 0.93 |
| C-f44fb44a | llm-providers › A provider is registered with its audit event in one transaction › A provider is registered with its audit event, rolled back with it and read per tenant | covered | src.llm.providers.db.test.ts::C-f44fb44a a provider is registered with its audit event, rolled back with it and read per tenant (passed, red_assertion) | - | 0.90 |
| C-2b56c722 | llm-providers › A provider is registered with its audit event in one transaction › A registration is refused with its code and writes nothing | covered | src.llm.providers.db.test.ts::C-2b56c722 a registration is refused with its code and writes nothing (passed, red_assertion) | - | 0.78 |
| C-78be221b | llm-providers › LlmError carries a code and a string map › Each of the thirteen codes builds an LlmError | covered | src.llm.errors.test.ts::C-78be221b each of the thirteen codes builds an LlmError (passed, red_assertion) | - | 0.83 |
| C-d413e109 | llm-providers › The provider routes register, list and read providers for the right roles › Carol registers and reads, others are refused, each answer is exact | covered | src.api.llm-provider-routes.db.test.ts::C-d413e109 Carol registers and reads and the answers are exact (passed, red_assertion) | - | 0.91 |
| C-679e551e | llm-providers › The key routes put and rotate a provider's credential and answer 503 without a vault › A key is put once, rotated, replayed by key and refused with exact answers | covered | src.api.llm-provider-keys.db.test.ts::C-679e551e a key is put once, rotated, replayed by key and refused with exact answers (passed, red_assertion) | - | 0.93 |
| C-0f438e16 | llm-providers › A key-less local provider is stored with a placeholder credential through the same path › The placeholder is provisioned with the provider and injected on a proxied call | covered | src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 a placeholder without a vault or over a closed vault leaves no row (passed, red_assertion); src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 a registration without noKeyNeeded needs no vault (passed, red_assertion); src.api.llm-provider-... | - | 0.80 |
| C-f0f2849c | llm-providers › A key value reaches no log, row, audit payload, response or fake record › A canary key and the placeholder are found in no sink | covered | src.api.llm-provider-secrets.db.test.ts::C-f0f2849c a canary key and the placeholder are found in no sink (passed, red_assertion) | - | 0.88 |
| C-558d642d | llm-providers › Main registers the provider routes and the OpenAPI document lists them › The public server defines five routes and the document lists them | covered | src.main.llm-providers.test.ts::C-558d642d main defines the five provider routes with their actions (passed, red_assertion); src.main.llm-providers.test.ts::C-558d642d main registers a placeholder provider over a database with and without a vault (passed, red_assertion); src.main.llm-providers.test.... | - | 0.88 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `docs/api/openapi.json` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-providers/.l4/ledger/r-20261206T1053Z-559a.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-providers/.l4/ledger/r-20261206T1307Z-8669.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-providers/.l4/ledger/r-20261206T2228Z-49f0.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-llm-providers/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `src/api/credential-routes.ts` | api | relevant | named in the spec |
| `src/api/index.ts` | api | relevant | named in the spec |
| `src/api/llm-provider-keys.db.test.ts` |  | relevant | new test file |
| `src/api/llm-provider-placeholder.db.test.ts` |  | relevant | new test file |
| `src/api/llm-provider-routes.db.test.ts` |  | relevant | new test file |
| `src/api/llm-provider-routes.ts` | api | relevant | named in the spec |
| `src/api/llm-provider-secrets.db.test.ts` |  | relevant | new test file |
| `src/api/people-openapi.test.ts` |  | relevant | named in the spec |
| `src/credentials/index.ts` | credentials | relevant | named in the spec |
| `src/credentials/owner-rotate.db.test.ts` |  | relevant | new test file |
| `src/credentials/owner-schema.db.test.ts` |  | relevant | new test file |
| `src/credentials/provision-provider.db.test.ts` |  | relevant | new test file |
| `src/credentials/provision.ts` | credentials | relevant | named in the spec |
| `src/credentials/resolver.ts` | credentials | relevant | named in the spec |
| `src/credentials/rotate.ts` | credentials | relevant | named in the spec |
| `src/credentials/schema.test.ts` |  | relevant | named in the spec |
| `src/credentials/store.ts` | credentials | relevant | named in the spec |
| `src/credentials/types.ts` | credentials | relevant | named in the spec |
| `src/credentials/validate.ts` | credentials | relevant | named in the spec |
| `src/db/migrations/0630_llm_provider.sql` | db | relevant | named in the spec |
| `src/llm/errors.test.ts` |  | relevant | new test file |
| `src/llm/errors.ts` | llm | relevant | named in the spec |
| `src/llm/index.ts` | llm | relevant | named in the spec |
| `src/llm/provider-schema.db.test.ts` |  | relevant | new test file |
| `src/llm/providers.db.test.ts` |  | relevant | new test file |
| `src/llm/providers.ts` | llm | relevant | named in the spec |
| `src/main.conventions.test.ts` |  | relevant | named in the spec |
| `src/main.llm-providers.test.ts` |  | relevant | new test file |
| `src/main.ts` | main | relevant | named in the spec |
| `test/arch/llm-edges.test.ts` |  | relevant | new test file |
| `test/arch/modules.ts` | test | relevant | named in the spec |
| `test/support/stack/reset-main.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-recovery.test.ts` |  | relevant | named in the spec |
| `test/support/stack/reset-template.test.ts` |  | relevant | named in the spec |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: src/api/credential-routes.ts, src/api/index.ts, src/api/llm-provider-routes.ts, src/credentials/index.ts, src/credentials/provision.ts and 10 more

### Tests

3814 of 3814 passed, 0 failed, 0 errored, 0 skipped.
18 of 18 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-26b1b658 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-aebcc921 | ok | 0.630 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-bc2e752b | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-fa80b274 | ok | 0.850 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-41cf1ff5 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-842be4dd | unavailable | - | - | jev | the state does not fit 450 tokens even without the excerpt |
| C-422b4187 | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-9507eedb | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-c3669299 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-88a8675e | ok | 0.890 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-297bfcb9 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f44fb44a | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-2b56c722 | ok | 0.780 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-78be221b | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d413e109 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-679e551e | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-0f438e16 | ok | 0.800 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-f0f2849c | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-558d642d | ok | 0.880 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-26b1b658 | architecture-rules › The llm module may import audit and nothing above it › The llm row lists audit, the layers above stay refused and the store uses the edge | pass | pass | the judge passed it and a discriminating test passes |
| C-aebcc921 | credentials › Credential references are stored per tenant and hold no value › Migration 0480 stores references and no value | pass | pass | the judge passed it and a discriminating test passes |
| C-bc2e752b | credentials › Credential references are stored per tenant and hold no value › Migration 0550 lets the app role change the scheme and header and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-fa80b274 | credentials › Credential references are stored per tenant and hold no value › Migration 0630 lets a credential belong to a provider or to a tool server | pass | pass | the judge passed it and a discriminating test passes |
| C-41cf1ff5 | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › Provision puts first, stores the reference and refuses what is invalid, unknown or taken | pass | pass | the judge passed it and a discriminating test passes |
| C-842be4dd | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › Vault and insert failures write nothing and a later put counts on | pass | pass | the judge passed it and a discriminating test passes |
| C-422b4187 | credentials › Provisioning writes the vault first, then the reference and the audit event, and leaves nothing behind on failure › A provider owner is provisioned from the provider's pinned origin | pass | pass | the judge passed it and a discriminating test passes |
| C-9507eedb | credentials › Rotation, listing and the resolver › Rotate moves the key version, refusals change nothing, list shows metadata | pass | pass | the judge passed it and a discriminating test passes |
| C-c3669299 | credentials › Rotation, listing and the resolver › The resolver answers per tenant and seedServiceId matches its vectors | pass | pass | the judge passed it and a discriminating test passes |
| C-88a8675e | credentials › Rotation, listing and the resolver › Rotation takes an owner and the list and the resolver know providers | pass | pass | the judge passed it and a discriminating test passes |
| C-297bfcb9 | llm-providers › A provider is stored per tenant with its pinned origin and its region › Migration 0630 stores providers and constrains them | pass | pass | the judge passed it and a discriminating test passes |
| C-f44fb44a | llm-providers › A provider is registered with its audit event in one transaction › A provider is registered with its audit event, rolled back with it and read per tenant | pass | pass | the judge passed it and a discriminating test passes |
| C-2b56c722 | llm-providers › A provider is registered with its audit event in one transaction › A registration is refused with its code and writes nothing | pass | pass | the judge passed it and a discriminating test passes |
| C-78be221b | llm-providers › LlmError carries a code and a string map › Each of the thirteen codes builds an LlmError | pass | pass | the judge passed it and a discriminating test passes |
| C-d413e109 | llm-providers › The provider routes register, list and read providers for the right roles › Carol registers and reads, others are refused, each answer is exact | pass | pass | the judge passed it and a discriminating test passes |
| C-679e551e | llm-providers › The key routes put and rotate a provider's credential and answer 503 without a vault › A key is put once, rotated, replayed by key and refused with exact answers | pass | pass | the judge passed it and a discriminating test passes |
| C-0f438e16 | llm-providers › A key-less local provider is stored with a placeholder credential through the same path › The placeholder is provisioned with the provider and injected on a proxied call | pass | pass | the judge passed it and a discriminating test passes |
| C-f0f2849c | llm-providers › A key value reaches no log, row, audit payload, response or fake record › A canary key and the placeholder are found in no sink | pass | pass | the judge passed it and a discriminating test passes |
| C-558d642d | llm-providers › Main registers the provider routes and the OpenAPI document lists them › The public server defines five routes and the document lists them | pass | pass | the judge passed it and a discriminating test passes |

## Findings

- [minor, judge] Migration 0630 nullability wording mismatch (spec gap) (criterion C-fa80b274): The spec scenario O9 says 'both owner columns nullable and the other ten not', but header_name and rotated_at are already nullable from migration 0480 and 0630 does not alter them; the committed code and test show four nullable columns (header_name, llm_provider_id, rotated_at, tool_server_id) and eight NOT NULL columns.

## New tests (red then green, `task.red_ok` in the ledger)

- `src.api.llm-provider-keys.db.test.ts::C-679e551e a key is put once, rotated, replayed by key and refused with exact answers` (task 6.1): passed
- `src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 a placeholder without a vault or over a closed vault leaves no row` (task 5.1): passed
- `src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 a registration without noKeyNeeded needs no vault` (task 5.1): passed
- `src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 the placeholder is injected on a proxied call and never recorded` (task 5.1): passed
- `src.api.llm-provider-placeholder.db.test.ts::C-0f438e16 the placeholder is provisioned with the provider and replayed without a second put` (task 5.1): passed
- `src.api.llm-provider-routes.db.test.ts::C-d413e109 Carol registers and reads and the answers are exact` (task 5.1): passed
- `src.api.llm-provider-secrets.db.test.ts::C-f0f2849c a canary key and the placeholder are found in no sink` (task 6.1): passed
- `src.credentials.owner-rotate.db.test.ts::C-88a8675e rotation takes an owner, the list filters and the resolver knows providers` (task 4.1): passed
- `src.credentials.owner-schema.db.test.ts::C-fa80b274 migration 0630 lets a credential belong to a provider or to a tool server` (task 1.1): passed
- `src.credentials.provision-provider.db.test.ts::C-422b4187 a provider owner is provisioned from the provider's pinned origin` (task 3.1): passed
- `src.llm.errors.test.ts::C-78be221b each of the thirteen codes builds an LlmError` (task 2.1): passed
- `src.llm.provider-schema.db.test.ts::C-297bfcb9 migration 0630 stores providers and constrains them` (task 1.1): passed
- `src.llm.providers.db.test.ts::C-2b56c722 a registration is refused with its code and writes nothing` (task 2.2): passed
- `src.llm.providers.db.test.ts::C-f44fb44a a provider is registered with its audit event, rolled back with it and read per tenant` (task 2.2): passed
- `src.main.llm-providers.test.ts::C-558d642d main defines the five provider routes with their actions` (task 7.1): passed
- `src.main.llm-providers.test.ts::C-558d642d main registers a placeholder provider over a database with and without a vault` (task 7.1): passed
- `src.main.llm-providers.test.ts::C-558d642d the OpenAPI document lists the provider operations and equals the served text` (task 7.1): passed
- `test.arch.llm-edges.test.ts::C-26b1b658 the llm row lists audit, the layers above stay refused and the store uses the edge` (task 2.2): passed

## Pre-existing tests that passed on a task step's re-run (L4-IMP-105)

- test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (task 6.1 green attempt 1)
- test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (task 6.1 green attempt 1)
