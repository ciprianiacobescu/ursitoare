# test/support/: shared test infrastructure

For L4 these files are ordinary code (`docs/decisions/0002`): green writes them, and their `*.test.ts` contract tests
stay frozen. By convention only a task that names a file changes it, and only its owner change creates it. Each fake has a
contract test written against a base URL, so the same suite runs against the fake in the gates and against the real
service in the stack tier (`docs/testing.md`).

| Path | Owner change | What |
|---|---|---|
| `global-setup.ts` | `add-db-foundation` | Starts the shared embedded-Postgres cluster for the test run |
| `error-codes.ts` | `add-flow-validator` | `EXPECTED_ERROR_CODES`: the error codes of `codes.md` in order; `codes.test.ts` pins the list, other tests compare `FLOW_ERROR_CODES.length` with it |
| `pg.ts` | `add-db-foundation` | `withTestDatabase()`: a fresh migrated database with owner and app-role pools |
| `tenants.ts` | `add-tenancy-foundation` | Two seeded tenants for isolation tests |
| `e2e-stack/` | `add-e2e-stack` | The offline stack the e2e gate serves; it grows only through part files that other changes add (discovered in file-name order) |
| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |
| `fake-oidc/` | `add-fake-oidc` | Keycloak-shaped OIDC provider, two organisations, journey users, a bad-token minting helper |
| `catalogue/` | `add-test-catalogue` | The 20 mock blocks, RF-1, `rf-1-core`, `rf-1-core-approval` |
| `hook-flows/` | `add-test-catalogue` | Synthetic hook flows on the M5 node kinds; in M5 only `f-eff`, `f-ret` and `f-ret-exhausted` run |
| `hook-runs/` | `add-hook-runtime` | The nine runnable hook flows (`onion`, `mutate`, `redirect`, ...), their loader and `hookRunVersion` |
| `hook-runs/notify-pay` | `add-block-hooks` | `pay-once` with a post block hook `notify` (`slack.post_message@1`): `notifyPayVersion` (`strict`, `soft`) and `seedNotifyPay` |
| `hook-cases/` | `add-hook-checker` | The 12 hook case files (`invalid/`, `valid/`, `warnings/`) and `hookCases` |
| `taint-runs/` | `add-taint-runtime` | The `untrusted-code` and `trusted-code` fixtures for run taint labels |
| `crash/` | `add-crash-harness`; `add-effect-intents` (`pay-once.ts`, `flows/pay-once.yaml`, `intents-scenario.ts`); `add-block-hooks` (`hooks-scenario.ts`) | Spawn, kill and restart the engine; dedicated clusters |
| `crash/hooks-scenario` | `add-block-hooks` | The `hooks-scenario` engine start for the `onion`, `notify-pay` and `f-eff` SIGKILL proofs (C1, C2, C6) |
| `node-conformance.ts` | `add-interpreter-core` | The kit every node runtime passes |
| `mock-run-seed.ts` | `add-mock-test-runs` | Blocks and the `pay-once` and `rf-1-core` flows the mock test-run tests use |
| `run-wait.ts` | `add-interpreter-core` | `waitForRun`: polls a run until it reaches one of the given states or a deadline |
| `fake-egress/` | `add-fake-egress-proxy` | Broker, proxy and vault contract with per-service upstream routing |
| `fake-tools/` | `add-fake-tools` | The 20 test-catalogue blocks as loopback tool handlers (recorded calls, idempotent effects, delay and failure knobs), reached through the fake proxy as `tools.fake.test`; e2e part `50-tools` |
| `fake-mcp/` | `add-fake-mcp` | An MCP server (2026-07-28 and the older handshake, with or without a session; recorded requests, failure and surface knobs, JSON or SSE answers), reached through the fake proxy as `mcp.fake.test`; e2e part `55-mcp` |
| `fake-llm/` | `add-fake-llm-provider` | Anthropic, OpenAI and Ollama shapes with cassettes |
| `fake-n8n/` | `add-delegate-n8n` | n8n webhook in, signed callback out |
| `sandbox-escape.ts` | `add-code-sandbox` | The 42 escape cases as shared data and their verdict helper |
| `sandbox-exit-worker.ts` | `add-code-sandbox` | A worker that exits at its first message, for crash and respawn tests |
| `tool-surface.ts` | `add-tool-registry` | `fixtureSurface`: a tool surface built from test-catalogue blocks |
| `adapter-kit.ts` | `add-tool-adapters` | Stub HTTP, MCP and code adapters, the code runner and the adapter surfaces of the U47b tests |
| `invoke-runs/` | `add-tool-invocation` | The `read-then-pay`, `hooked-pay` and `untrusted-into-write` live-run flows, their loader (`invokeRunVersion`) and `acmeCatalogue` |
| `stack/keycloak-overlay.ts`, `stack/reset.ts`, `stack/fake-admin.ts` | `add-stack-realm-reset` | The realm overlay through Keycloak's admin API, the engine-database reset from a template, and the in-process fake admin server that tests them |
| `stack/control.ts`, `stack/keycloak-login.ts`, `stack/seed.ts` | `add-stack-seeding` | The stack control server of the pytest journeys, the sign-in through the provider's one-page form, and the seed of a freshly reset database |
| `stack/contracts.ts`, `stack/conformance.ts`, `stack/sink-probe.ts`, `stack/credential-probe.ts` | `add-stack-conformance` | The contract runner, exit checks, redacted snapshots and probes of the closing stack run |
| `fake-llm/stack-rules.ts`, `e2e-stack/llm-part.ts` | `add-fake-llm-stack` | The stack's built-in fake LLM rules and fallback, and the `65-llm` part that registers `llm.fake.test` behind the fake egress |
| `stack/exit11.ts` | `add-exit11-ladder` | The exit-11 ladder runner: rungs of concurrent streaming calls and their verdict |
| `e2e-stack/models-part.ts` | `add-models-seed` | The e2e part `66-models`: provider `fake_llm`, its key, alias `haiku-fast`, profiles `default`, `fast`, `careful` and the author grant, for each tenant routed to the fake issuer |

The files `global-setup.ts` and `e2e-stack/main.ts` began as bootstrap placeholders; `add-db-foundation` and `add-e2e-stack` replaced them.
