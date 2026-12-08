# Ursitoare: rules for coding agents

Ursitoare is a durable workflow engine that mixes deterministic and agentic steps. Every outbound call is
policy-checked and credential-free. `docs/architecture/README.md` summarises the architecture; every spec restates
what it needs. Work arrives as OpenSpec changes under `openspec/changes/`, ordered by `docs/roadmap.md`, and is
implemented by the L4 harness one change per pull request.

## Never

- Edit `.l4/`, `.github/workflows/`, `verification.md`, or Outcome blocks and index tables written by L4.
- Write a secret, token or key into any file, log, test, fixture or commit. Tests use generated throwaway values.
- Make an outbound network call outside `src/gateway/` (tools, LLMs, delegates), `src/identity/` (OIDC) and
  `src/observability/` (OTLP) (no `fetch`, `http.request`, `undici`, WebSocket or DNS elsewhere). OIDC discovery and
  token calls go through `src/identity/` only. Tests use loopback only.
- Call a tool, an LLM or a delegate without a `permit` from `src/pdp/` for that exact request first.
- Read the tenant or the principal from a request body. Both come from authentication (or a trigger's `run_as`).
- Import from `seed/`. It is read-only reference code from the Phase-0 spikes: port it with tests.
- Edit a migration that is already on `main`. Add a new one.
- Weaken, skip or delete an existing test.

## Stack and conventions

- Node 24, pnpm 10, TypeScript 6 (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`). ESM only.
- **Erasable syntax only** (Node runs `.ts` directly): no `enum`, no `namespace`, no parameter properties. Use union
  types and `as const` objects. Relative imports carry the `.ts` extension.
- Named exports only. One module per directory under `src/<module>/`; other modules import only its `index.ts`.
- Errors: throw or return typed errors with a stable string `code` (for example `FLOW_NOT_FOUND`). API errors are
  `{ "error": { "code", "message", "details"? } }`. Never put secrets or payload data in an error message.
- Time, randomness and ids come from injected `Clock` and `IdSource` interfaces, so tests are deterministic.
- Logging: the structured logger from `src/observability/`; never `console`. Redact before logging.
- Database: Postgres 18. Every table except U03's closed allowlist (`tenant`, `schema_migration`, `tenant_route`) has
  `tenant_id` as the leading column of its primary key and of every unique index, and row-level security on
  `app.tenant_id`. Access goes through repositories that take a `TenantContext`. Migrations:
  `src/db/migrations/NNNN_<name>.sql`, forward-only.

## Module boundaries (architecture Annex A.3)

The allowed dependencies between `src/` modules are data in `test/arch/modules.ts` (change `add-architecture-fitness`),
enforced by `test/arch/`. The graph is the appendix of `docs/roadmap.md`; a unit that needs a new module or edge changes
`test/arch/modules.ts` in its red step and says why in its design. The fixed prohibitions: `sandbox` (code nodes and
code hooks) uses no host I/O; LLM runtimes never write skills or approved facts; only `gateway` calls tools, LLMs and
delegates; only `identity` talks to the OIDC provider; only `observability` exports telemetry; no `src/` file imports
`test/` or `seed/`.

## Extension points (never edit another unit's shared file without naming it in a task)

`registerFeature` (web routes), `stepRenderers` (timeline), `registerNodeRuntime` (node kinds), policy fragments in
`src/<module>/policy/*.cedar`, the CLI command registry, and part files under `test/support/e2e-stack/parts/`
(discovered, file-name order).

## Tests

- Node's test runner; `*.test.ts` next to the code. `pnpm test` writes `.l4-out/junit.xml` through the owner reporter
  `tools/node-test-junit.mjs` (`docs/decisions/0002-l4-typescript-test-gate.md`).
- The only shell command an implementer may run is the test gate, `pnpm run test`. **Give it files:**
  `pnpm run test src/x/a.test.ts test/arch/*.test.ts` runs only those, in seconds to a minute; without a file it runs
  the whole suite, about 6 minutes. Check your work with the task's test files, the tests next to the code you changed
  and `test/arch/*.test.ts`. Do not run the whole suite yourself: the harness always runs it on your finished code.
  `node`, `tsc` and `eslint` are refused, so check types and lint by reading before you finish: a literal outside a
  row type's union fails typecheck, and an initial value that every path overwrites fails lint
  (`no-useless-assignment`). To regenerate `docs/api/openapi.json` after a route or `src/main.ts` change, run
  `pnpm run test test/support/openapi-docs.ts` once: the runner executes that file, which writes the document.
- Red steps: a new test fails by assertion or because a stub throws `new Error("not implemented")`, never with
  another error, and each criterion has at least one test that fails by assertion: L4 does not count a stub's
  not-implemented error, so a test whose call reaches a stub wraps it in `assert.doesNotThrow(() => { ... })` or
  `await assert.doesNotReject(async () => { ... })` (`src/observability/logger.test.ts`). A call that the test expects
  to fail never goes through such a wrapper, nor through a helper that has one (`settle`, `mapped`): the wrapper
  replaces the real error with an `AssertionError`, so no green can pass. Give the unwrapped promise to
  `assert.rejects` with a check of the error; a stub's error then fails that check by assertion. Test names contain no
  `.`, `[` or `::`. Every task adds at least one Node test (a browser journey alone is not a red step).
- Green implements only what its task names. A later task's new tests must fail at red, so behaviour built ahead of
  its task (option checks in the task that only spawns one worker, say) makes that red fail with "new tests passed
  before implementation". When earlier code already makes some rows of a scenario true, fold those rows into a test
  that also asserts what this task adds: every new test function needs one assertion that only this task makes true.
- Only a new test traces a criterion: red fails with "no new test traces C-…" for each criterion the task implements
  that no new test id names. A task that changes a frozen test in place (its name stays) still writes, for each
  criterion of that test it implements, at least one new test named with the id that fails at red (for example
  `registry.test.ts` gains `C-f3de9ac6 code is built in and runs codeRuntime` beside the edited old test). A new test
  carries this unit's own id only: one named with another unit's id (a frozen test's, say) fails red with "criteria
  that are not one of this unit's".
- A test never lets a driver or SQL error escape (L4 cannot read its kind): a test of a migration first asserts that its
  objects exist (`to_regclass`, `to_regprocedure`) or that the ledger holds the expected versions, and an expected
  failure is `await assert.rejects(p, { code })`. Every symbol a test imports is in its change's Interfaces, so the
  milestone scaffold provides it.
- A red step changes no production file: L4 restores any it touches, so a member that a change adds to an existing
  type (its proposal lists it as not scaffolded) does not exist until green. A red test that sets or reads such a
  member reaches it through a cast and types its callback parameters, for example
  `{ ...deps, hookObserver: (nodeId: string, entry: HookTraceEntry): void => {} } as InterpreterDeps`
  (`src/interpreter/hooks/visit-pre.test.ts`), so it compiles and fails by assertion at red and needs no change after
  green.
- Helpers, fakes and e2e-stack parts under `test/` are ordinary code that green writes; their `*.test.ts` files are
  frozen like every test. `test/arch/modules.ts` and `test/arch/licence-policy.ts` change only in a red step or by a
  person. Never call a directory `fixtures`, `mocks`, `__mocks__`, `testdata` or `helpers`. Test-support code under
  `test/` never reads `L4_*` variables or `.l4-out` paths.
- Database tests use the shared embedded Postgres from `test/support/` (no Docker anywhere in the gates).
- Fakes for Keycloak (OIDC), the Mintkey proxy, LLM providers, MCP servers and n8n live in `test/support/`; each
  has a contract test. Test-support files change only in a task that names them.
- Browser tests are Python pytest-playwright under `e2e/` (`docs/testing.md`). Use role and label locators and take
  the address from the `base_url` fixture of `e2e/conftest.py`. A red step runs only the Node gate, so its
  `criteria_ids` lists only ids that its new Node tests trace. Tag a browser test with `@pytest.mark.l4("C-…")`, but
  leave a criterion that only browser tests check out of `criteria_ids`: the verifier checks it.
- No sleeps or wall-clock assertions without a tolerance; inject the clock.

## Security checklist for every change

1. Is every new endpoint behind authentication and a PEP action (reads included)?
2. Is every outbound call after a `permit`, through `gateway`, with the request equal to the permit?
3. Is the tenant on every new table, query and cache key, and covered by a two-tenant test?
4. Are inputs validated at the boundary (JSON Schema), and untrusted data labelled with taint?
5. Does anything new reach logs, errors, prompts or the sandbox that could hold a secret or private data?

## UI (`web/`)

React and Vite. Every control has an accessible name. The UI calls the REST API only; it never decides policy.
