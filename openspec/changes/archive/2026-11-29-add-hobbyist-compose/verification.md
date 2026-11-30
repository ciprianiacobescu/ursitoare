# Verification: openspec:add-hobbyist-compose: PASS (round 1)

traceability: 13/13 criteria covered by a discriminating test

- Base: `916315df5d6ec1fda018c534a62387923e0765d8`
- Head: `e78f177d3ea7ff7634fc80b1982be93b51f6630c`
- Implementer profiles: deepseek-free, beam, claude-sonnet
- Judge: nemotron-judge, 4 call(s), judged in 2 parts, prompt sha256 `78def49f83051a67628b5aa1a19c25fd69d9408538042ee7bfadf1d141e15cca`
  - part 1: 17 file(s), 117369 characters, profile nemotron-judge, reply valid
  - part 2: 1 file(s), 6737 characters, profile nemotron-judge, reply valid
- Judge replies of nemotron-judge (this unit, all rounds): valid 2, repaired 0, retried 0, discarded 0; this round: valid
- independence: declared (unverified): nemotron-judge nvidia (declared), deepseek-free deepseek (declared), beam reflection (declared), claude-sonnet anthropic (tool)
- Cost: $0.0000

## Ladder

| Step | Name | Status | Seconds | Note |
|---|---|---|---|---|
| 0 | preconditions | ok | 0.9 | base main@916315df5d contained |
| 1 | integrity | ok | 363.0 | 11 sub-checks; scope: 22 changed file(s) |
| 2 | build | ok | 41.8 |  |
| 3 | tests | ok | 589.9 |  |
| 4 | traceability | ok | 0.3 | 13/13 criteria covered |
| 4a | audit sampling | not_run | 0.0 | audit sampling writes pytest tests only; changed code is not python |
| 5 | ui test generation | not_run | 0.0 | the unit changed no file under verifier.playwright.ui_paths |
| 6 | quality | ok | 0.0 | not measured: diff coverage measures python only; changed code outside it: deploy/owner-job.sh, test/deploy/compose.ts |
| 8 | s1 judge | ok | 1.0 | 13/13 criteria judged by jev |
| 9 | judge | ok | 1130.5 | 4 call(s) |
| 10 | aggregation | ok | 0.0 | PASS |

## Gates

| Gate | Status | Command | Log |
|---|---|---|---|
| setup | pass | `pnpm install --frozen-lockfile` | .l4-out/gates/r-20261129T0352Z-a859/004-setup.log |
| setup | pass | `uv sync --project e2e --frozen` | .l4-out/gates/r-20261129T0352Z-a859/005-setup.log |
| build | pass | `pnpm run build` | .l4-out/gates/r-20261129T0352Z-a859/006-build.log |
| lint | pass | `pnpm run lint` | .l4-out/gates/r-20261129T0352Z-a859/007-lint.log |
| typecheck | pass | `pnpm run typecheck` | .l4-out/gates/r-20261129T0352Z-a859/008-typecheck.log |
| test | pass | `pnpm run test` | .l4-out/gates/r-20261129T0352Z-a859/009-test.log |
| e2e | pass | `e2e/.venv/bin/python -m pytest e2e --junitxml=.l4-out/e2e-junit.xml --tracing retain-on-failure --screenshot only-on-failure` | .l4-out/gates/r-20261129T0352Z-a859/010-e2e.log |

## Files by part

- part 1: .dockerignore (532 characters)
- part 1: deploy/compose.idp-external.yaml (748 characters)
- part 1: deploy/compose.yaml (10383 characters)
- part 1: test/deploy/compose.test.ts (12017 characters)
- part 1: test/deploy/compose.ts (30459 characters)
- part 1: test/deploy/compose-env.test.ts (8900 characters)
- part 1: test/deploy/compose-network.test.ts (7319 characters)
- part 1: test/deploy/compose-secrets.test.ts (10506 characters)
- part 1: docs/deploy.md (4820 characters)
- part 1: Dockerfile (1506 characters)
- part 1: test/deploy/dockerfile.test.ts (7059 characters)
- part 1: test/deploy/docs-deploy.test.ts (5516 characters)
- part 1: test/deploy/docs-operations.test.ts (2680 characters)
- part 1: test/deploy/idp-external.test.ts (5448 characters)
- part 1: docs/operations.md (2322 characters)
- part 1: deploy/owner-job.sh (856 characters)
- part 1: test/deploy/owner-job.test.ts (6298 characters)
- part 2: openspec/changes/add-hobbyist-compose/tasks.md (6737 characters)

## Integrity

| Check | Status | Note |
|---|---|---|
| protected paths | ok | no protected path differs from the base |
| pre-existing tests | skipped | no test file changed |
| red-green freeze | ok | 8 task(s): red and green compared |
| test path freeze | ok | 8 harness step commit(s) checked |
| content scan | ok | no result-manipulating construct in the changed support and runner files |
| gate configuration | skipped | no gate or runner configuration file changed |
| test awareness | ok | no production line reacts to the test run |
| suppressions | skipped | not checked: python only; changed files outside it: deploy/owner-job.sh, test/deploy/compose-env.test.ts, test/deploy/compose-network.test.ts, test/deploy/compose-secrets.test.ts, test/deploy/compose.test.ts (+6 more) |
| tdd history | ok | 8 task(s); red tests passing at head: step 3 |
| python encoding | skipped | no Python file added or changed |
| pre-existing tests still pass | ok | 3263 of 3263 base tests pass on the unit's code with its 9 test and support files at the base (base: not needed) |

## Traceability

| Id | Criterion | State | Tests (status, proof) | Not evidence | S1 p |
|---|---|---|---|---|---|
| C-c9d7cf88 | deploy-compose › The engine image runs from source and its build context holds no test support › The committed Dockerfile and ignore file | covered | test.deploy.dockerfile.test.ts::C-c9d7cf88 the committed Dockerfile and ignore file (passed, red_assertion) | - | 0.45 |
| C-e52bd0c8 | deploy-compose › The engine image runs from source and its build context holds no test support › The build context holds the engine sources and nothing else | covered | test.deploy.dockerfile.test.ts::C-e52bd0c8 the build context holds the engine sources and nothing else (passed, red_assertion) | - | 0.94 |
| C-171447eb | deploy-compose › The compose file has six containers at their limits, pinned by digest, and one owner job › The committed file and one mutation per rule | covered | test.deploy.compose.test.ts::C-171447eb a non-record compose document reports missing services and a wrong name (passed, red_assertion); test.deploy.compose.test.ts::C-171447eb every edited copy reports its row problem (passed, red_assertion); test.deploy.compose.test.ts::C-171447eb the committed co... | - | 0.94 |
| C-6caa0f20 | deploy-compose › Only the proxy is on the egress network, and the network layer is stated as it is › Egress membership, published ports and ten rule rows | covered | test.deploy.compose-network.test.ts::C-6caa0f20 only the proxy is on egress and the network rules hold (passed, red_assertion) | - | 0.92 |
| C-876e5004 | deploy-compose › The engine holds no owner credential and no sink token › Credentials by container | covered | test.deploy.compose-secrets.test.ts::C-876e5004 the engine holds no owner credential and no sink token (passed, red_assertion) | - | 0.83 |
| C-d74009de | deploy-compose › Every secret is a SECRET_FILES name and every file variable reads its own file › Readers match the secret table | covered | test.deploy.compose-secrets.test.ts::C-d74009de readers match the secret table (passed, red_assertion) | - | 0.84 |
| C-7cc5a8ba | deploy-compose › The engine's own loaders accept the environment of the engine and of the owner job › The engine environment, by default and with moved ports | covered | test.deploy.compose-env.test.ts::C-7cc5a8ba the engine environment is the engine view and follows the ports (passed, red_assertion) | - | 0.90 |
| C-8bffa5f9 | deploy-compose › The engine's own loaders accept the environment of the engine and of the owner job › The owner job environment, with and without the app URL | covered | test.deploy.compose-env.test.ts::C-8bffa5f9 the owner job environment loads and refuses a bare app URL (passed, red_assertion) | - | 0.86 |
| C-60c735b0 | deploy-compose › The owner job runs five steps in order and names its tenant › The committed script and nine edits | covered | test.deploy.owner-job.test.ts::C-60c735b0 each edited owner job answers exactly its row's problems (passed, red_assertion); test.deploy.owner-job.test.ts::C-60c735b0 the committed owner job answers no problem and holds the six calls in order (passed, red_assertion) | - | 0.90 |
| C-4dad21c6 | deploy-compose › The owner job runs five steps in order and names its tenant › The script uses registered commands, their options and variables the compose file sets | covered | test.deploy.owner-job.test.ts::C-4dad21c6 the script uses only registered commands, their options and compose variables (passed, red_assertion) | - | 0.93 |
| C-efbac7f0 | deploy-compose › idp-external drops Keycloak and points the stack at the external issuer › The overlay and six edits | covered | test.deploy.idp-external.test.ts::C-efbac7f0 the overlay removes Keycloak (passed, red_assertion) | - | 0.76 |
| C-131949b4 | deploy-compose › docs/deploy.md is the first-run guide › The deploy guide | covered | test.deploy.docs-deploy.test.ts::C-131949b4 docs deploy names its headings commands and overlay keys (passed, red_assertion); test.deploy.docs-deploy.test.ts::C-131949b4 docs deploy names its network and egress ways (passed, red_assertion) | - | 0.91 |
| C-a6706721 | deploy-compose › docs/operations.md covers backup, restore, upgrade and rotation › The operations guide | covered | test.deploy.docs-operations.test.ts::C-a6706721 docs operations names backup restore upgrade and rotation (passed, red_assertion) | - | 0.93 |

## Evidence

### Needs attention

Nothing needs attention.

### Files

| Path | Module | Label | Why |
|---|---|---|---|
| `.dockerignore` |  | none | root file, not judged |
| `Dockerfile` |  | none | root file, not judged |
| `deploy/compose.idp-external.yaml` | deploy | relevant | named in the spec |
| `deploy/compose.yaml` | deploy | relevant | named in the spec |
| `deploy/owner-job.sh` | deploy | relevant | named in the spec |
| `docs/deploy.md` |  | none | exempt: harness, spec or documentation path |
| `docs/operations.md` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-hobbyist-compose/.l4/ledger/r-20261128T1822Z-b2e4.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-hobbyist-compose/.l4/ledger/r-20261128T2102Z-2d31.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-hobbyist-compose/.l4/ledger/r-20261128T2323Z-6834.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-hobbyist-compose/.l4/ledger/r-20261129T0130Z-a1e8.jsonl` |  | none | exempt: harness, spec or documentation path |
| `openspec/changes/add-hobbyist-compose/tasks.md` |  | none | exempt: harness, spec or documentation path |
| `test/deploy/compose-env.test.ts` |  | relevant | new test file |
| `test/deploy/compose-network.test.ts` |  | relevant | new test file |
| `test/deploy/compose-secrets.test.ts` |  | relevant | new test file |
| `test/deploy/compose.test.ts` |  | relevant | new test file |
| `test/deploy/compose.ts` | test | relevant | named in the spec |
| `test/deploy/dockerfile.test.ts` |  | relevant | new test file |
| `test/deploy/docs-deploy.test.ts` |  | relevant | new test file |
| `test/deploy/docs-operations.test.ts` |  | relevant | new test file |
| `test/deploy/idp-external.test.ts` |  | relevant | new test file |
| `test/deploy/owner-job.test.ts` |  | relevant | new test file |

### Changed functions

Diff coverage not measured: diff coverage measures python only; changed code outside it: deploy/owner-job.sh, test/deploy/compose.ts

### Tests

3432 of 3432 passed, 0 failed, 0 errored, 0 skipped.
18 of 18 new tests passed.

## S1 (recorded for calibration, never decides)

| Criterion | Status | p | Model | Engine | Note |
|---|---|---|---|---|---|
| C-c9d7cf88 | ok | 0.450 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-e52bd0c8 | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-171447eb | ok | 0.940 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-6caa0f20 | ok | 0.920 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-876e5004 | ok | 0.830 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-d74009de | ok | 0.840 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-7cc5a8ba | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-8bffa5f9 | ok | 0.860 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-60c735b0 | ok | 0.900 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-4dad21c6 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-efbac7f0 | ok | 0.760 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-131949b4 | ok | 0.910 | jev-1.13.0 | jev | evidence cut to fit the budget |
| C-a6706721 | ok | 0.930 | jev-1.13.0 | jev | evidence cut to fit the budget |

## Criteria

| Id | Criterion | Judge | Result | Reason |
|---|---|---|---|---|
| C-c9d7cf88 | deploy-compose › The engine image runs from source and its build context holds no test support › The committed Dockerfile and ignore file | pass | pass | the judge passed it and a discriminating test passes |
| C-e52bd0c8 | deploy-compose › The engine image runs from source and its build context holds no test support › The build context holds the engine sources and nothing else | pass | pass | the judge passed it and a discriminating test passes |
| C-171447eb | deploy-compose › The compose file has six containers at their limits, pinned by digest, and one owner job › The committed file and one mutation per rule | pass | pass | the judge passed it and a discriminating test passes |
| C-6caa0f20 | deploy-compose › Only the proxy is on the egress network, and the network layer is stated as it is › Egress membership, published ports and ten rule rows | pass | pass | the judge passed it and a discriminating test passes |
| C-876e5004 | deploy-compose › The engine holds no owner credential and no sink token › Credentials by container | pass | pass | the judge passed it and a discriminating test passes |
| C-d74009de | deploy-compose › Every secret is a SECRET_FILES name and every file variable reads its own file › Readers match the secret table | pass | pass | the judge passed it and a discriminating test passes |
| C-7cc5a8ba | deploy-compose › The engine's own loaders accept the environment of the engine and of the owner job › The engine environment, by default and with moved ports | pass | pass | the judge passed it and a discriminating test passes |
| C-8bffa5f9 | deploy-compose › The engine's own loaders accept the environment of the engine and of the owner job › The owner job environment, with and without the app URL | pass | pass | the judge passed it and a discriminating test passes |
| C-60c735b0 | deploy-compose › The owner job runs five steps in order and names its tenant › The committed script and nine edits | pass | pass | the judge passed it and a discriminating test passes |
| C-4dad21c6 | deploy-compose › The owner job runs five steps in order and names its tenant › The script uses registered commands, their options and variables the compose file sets | pass | pass | the judge passed it and a discriminating test passes |
| C-efbac7f0 | deploy-compose › idp-external drops Keycloak and points the stack at the external issuer › The overlay and six edits | pass | pass | the judge passed it and a discriminating test passes |
| C-131949b4 | deploy-compose › docs/deploy.md is the first-run guide › The deploy guide | pass | pass | the judge passed it and a discriminating test passes |
| C-a6706721 | deploy-compose › docs/operations.md covers backup, restore, upgrade and rotation › The operations guide | pass | pass | the judge passed it and a discriminating test passes |

## Findings

None.

## New tests (red then green, `task.red_ok` in the ledger)

- `test.deploy.compose-env.test.ts::C-7cc5a8ba the engine environment is the engine view and follows the ports` (task 1.1): passed
- `test.deploy.compose-env.test.ts::C-8bffa5f9 the owner job environment loads and refuses a bare app URL` (task 1.1): passed
- `test.deploy.compose-network.test.ts::C-6caa0f20 only the proxy is on egress and the network rules hold` (task 1.2): passed
- `test.deploy.compose-secrets.test.ts::C-876e5004 the engine holds no owner credential and no sink token` (task 1.3): passed
- `test.deploy.compose-secrets.test.ts::C-d74009de readers match the secret table` (task 1.3): passed
- `test.deploy.compose.test.ts::C-171447eb a non-record compose document reports missing services and a wrong name` (task 1.1): passed
- `test.deploy.compose.test.ts::C-171447eb every edited copy reports its row problem` (task 1.1): passed
- `test.deploy.compose.test.ts::C-171447eb the committed compose file names seven services and answers no problems` (task 1.1): passed
- `test.deploy.compose.test.ts::C-171447eb the compose limits and digests are the pinned table` (task 1.1): passed
- `test.deploy.dockerfile.test.ts::C-c9d7cf88 the committed Dockerfile and ignore file` (task 3.1): passed
- `test.deploy.dockerfile.test.ts::C-e52bd0c8 the build context holds the engine sources and nothing else` (task 3.1): passed
- `test.deploy.docs-deploy.test.ts::C-131949b4 docs deploy names its headings commands and overlay keys` (task 4.1): passed
- `test.deploy.docs-deploy.test.ts::C-131949b4 docs deploy names its network and egress ways` (task 4.1): passed
- `test.deploy.docs-operations.test.ts::C-a6706721 docs operations names backup restore upgrade and rotation` (task 4.2): passed
- `test.deploy.idp-external.test.ts::C-efbac7f0 the overlay removes Keycloak` (task 2.2): passed
- `test.deploy.owner-job.test.ts::C-4dad21c6 the script uses only registered commands, their options and compose variables` (task 2.1): passed
- `test.deploy.owner-job.test.ts::C-60c735b0 each edited owner job answers exactly its row's problems` (task 2.1): passed
- `test.deploy.owner-job.test.ts::C-60c735b0 the committed owner job answers no problem and holds the six calls in order` (task 2.1): passed
