## Purpose

The wiring of the author routes. The tables, the store and the configuration are those of `add-llm-author`.

## ADDED Requirements

### Requirement: main registers the author routes with the alias and the LLM dependencies
`src/main.ts` SHALL call `registerAuthorRoutes` beside `registerFlowRoutes` with `authorAlias` `config.author?.modelAlias ?? "author"` and with `llm` built in the route block when egress, the policy runtime and the pool exist, else `null`. `docs/api/openapi.json` SHALL list the two operations.

#### Scenario: The routes are defined and documented
- **WHEN** rows R33a and R33b run: `main` without a database, and the committed OpenAPI document
- **THEN** the defined routes under `/api/v1/author-requests` are `POST /api/v1/author-requests` and `POST /api/v1/author-requests/:id/rounds`, each `session` with action `author_flow` and each answering 503 `AUTHZ_UNAVAILABLE`; the document holds `post_api_v1_author_requests` and `post_api_v1_author_requests_id_rounds` and 79 paths
