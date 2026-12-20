# author-store Specification

## Purpose
The tables, store and configuration of the LLM author. The routes that use them are those of `add-author-rounds`.

## Requirements

### Requirement: The two tables are tenant-scoped and column-limited
Migration `0720_llm_author.sql` SHALL create `ursitoare.author_request` and `ursitoare.author_round` (`design-tables.md`) with forced row security by tenant, tenant-scoped foreign keys and UPDATE rights on the listed columns only; the app role has no DELETE.

#### Scenario: The migration constrains both tables
- **WHEN** row R24 runs on the migrated database
- **THEN** version 720 is applied and `checkTenancyCatalog` answers `[]`; an `actor_chain` whose first member is not `requested_by`, `open` with an end reason, `ended` with `clean`, a `round_count` of 6, an empty description, a `done` round without an outcome and a `running` round with one each fail `23514`, and so does round 6; the app role fails `42501` for UPDATE of `model_alias` and `description` and for DELETE; tenant B reads 0 rows and its insert naming tenant A's flow fails `23503`

### Requirement: The store guards each state move
`src/registry/author-store.ts` SHALL refuse with `AuthorStoreError`: `AUTHOR_NOT_FOUND` (absent, or another user's), `AUTHOR_ENDED` (state `converged` or `ended`), `AUTHOR_EXHAUSTED` (state `exhausted`, or `open` at `round_count` 5), `AUTHOR_RUNNING` (a round inside the lease), `AUTHOR_NOT_RUNNING` (a finish for a round that is not `running`) and `AUTHOR_INVALID` (`details` `{ field, reason }` for a bad description, outcome or id). `startRoundTx` SHALL refuse in the order `AUTHOR_NOT_FOUND`, `AUTHOR_ENDED`, `AUTHOR_EXHAUSTED`, `AUTHOR_RUNNING`, and SHALL close a round past the lease as `abandoned` first; `closeStaleRoundTx` SHALL do the same for a replay and, for round 5, exhaust the request. A refused call SHALL write no row and no event. `createAuthorRequestTx` appends `author.request_created` and `finishRoundTx` appends `author.round_completed` in the writing transaction, with the payloads of `design-tables.md` § Audit.

#### Scenario: The store refuses what it must and writes its events
- **WHEN** row R30 runs: `startRoundTx` on an unknown id, a converged request, a request exhausted after round 5 (state `exhausted`), an `open` request whose round 5 is running inside the lease (`round_count` 5) and a request whose round 1 is running inside the lease; `createAuthorRequestTx` with a 0-character description; `finishRoundTx` with outcome `abandoned`, for a `done` round and with a `save` that throws (in a transaction that rolls back); then one request created and finished `clean`; then, after the clock moves 180,001 ms, `closeStaleRoundTx` on the request whose round 1 is running and on the request whose round 5 is running, and `startRoundTx` on the first of those
- **THEN** `AUTHOR_NOT_FOUND`, `AUTHOR_ENDED`, `AUTHOR_EXHAUSTED` twice, `AUTHOR_RUNNING`, `AUTHOR_INVALID` `{ field: "description", reason: "empty" }`, `AUTHOR_INVALID` `{ field: "outcome", reason: "bad_value" }`, `AUTHOR_NOT_RUNNING`, and the `save` error, each writing 0 rows and 0 events (the round stays `running`); the request ends `converged`/`clean`, `round_count` 1, with the two events (payload keys `usageIn`, `usageOut`; none with `token`); round 1 answers `abandoned` with its request `open`, round 5 answers `abandoned` with its request `exhausted`/`cap`, and `startRoundTx` on the first inserts round 2

### Requirement: The author alias is read by loadAuthorConfig and named in the operations guide
`loadAuthorConfig(env)` SHALL read `URSITOARE_AUTHOR_MODEL_ALIAS` (`^[a-z][a-z0-9_-]{0,63}$`) and answer `undefined` when it is unset or empty; `loadConfig` SHALL add `author` only when it is set; a bad value SHALL throw `ConfigError` `CONFIG_INVALID` naming the variable and not its value. `docs/operations.md` SHALL name the variable once, under `## Upgrade`, and keep its five `##` headings.

#### Scenario: The author alias is configured through loadConfig
- **WHEN** row R20 runs: `loadAuthorConfig` and `loadConfig({})` with the variable unset, `haiku-fast`, empty and `Bad Alias`; then `docs/operations.md` is read
- **THEN** `undefined` and a config with no `author` key; `{ modelAlias: "haiku-fast" }` and `config.author` equal to it; `undefined`; `CONFIG_INVALID` whose message holds `URSITOARE_AUTHOR_MODEL_ALIAS` and not `Bad Alias`; the document holds the name once, below `## Upgrade` and above `## Change a live realm`, with the five headings unchanged

### Requirement: main registers the author routes with the alias and the LLM dependencies
`src/main.ts` SHALL call `registerAuthorRoutes` beside `registerFlowRoutes` with `authorAlias` `config.author?.modelAlias ?? "author"` and with `llm` built in the route block when egress, the policy runtime and the pool exist, else `null`. `docs/api/openapi.json` SHALL list the two operations.

#### Scenario: The routes are defined and documented
- **WHEN** rows R33a and R33b run: `main` without a database, and the committed OpenAPI document
- **THEN** the defined routes under `/api/v1/author-requests` are `POST /api/v1/author-requests` and `POST /api/v1/author-requests/:id/rounds`, each `session` with action `author_flow` and each answering 503 `AUTHZ_UNAVAILABLE`; the document holds `post_api_v1_author_requests` and `post_api_v1_author_requests_id_rounds` and 79 paths
