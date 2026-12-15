## MODIFIED Requirements

### Requirement: Every error code is registered
`ERROR_CODES` SHALL hold the status and default message of every error code the API can answer so far, and a test SHALL fail when a non-test `src/**/*.ts` file constructs `new ApiError(` with a literal code not in it or a defined route lists one in `errors`.

`add-admin-api` added six codes, `add-flow-registry` added `FLOW_TEXT_INVALID`, `add-runs-api` added `RUNS_UNAVAILABLE`, `add-mock-test-runs` adds `TEST_MOCK_MISSING` and `TEST_MOCK_INVALID` (requirement "The test endpoint refuses what it cannot run" of `flow-testing`) and `add-credentials` adds `EGRESS_UNAVAILABLE` (requirement "The routes provision, rotate and list for tenant admins and answer 503 without a vault") and `add-context-sources` adds `CONTEXT_SOURCE_RETIRED` (requirement "The context-source routes list names, show detail to the admin and write idempotently" of `context-sources`); a later unit that adds a code adds it to `ERROR_CODES`. Declared route `errors` and `DefinedRoute.errors` (implied codes included) are all registered.

#### Scenario: The registry
- **WHEN** `ERROR_CODES` is read
- **THEN** it has exactly these 28 entries, `CODE status "message"`, and `isRegisteredCode` is true for each and false for `cursor_invalid`, `""` and `NOT_A_CODE`: `NOT_FOUND 404 "Route not found"`, `VALIDATION_FAILED 400 "Request validation failed"`, `PAYLOAD_TOO_LARGE 413 "Payload too large"`, `UNSUPPORTED_MEDIA_TYPE 415 "Unsupported media type"`, `BAD_REQUEST 400 "Bad request"`, `INTERNAL 500 "Internal server error"`, `WEB_NOT_BUILT 503 "Web app is not built"`, `UNAUTHENTICATED 401 "Authentication required"`, `FORBIDDEN 403 "Action not permitted"`, `CSRF_INVALID 403 "CSRF token missing or invalid"`, `OIDC_CSRF_INVALID 403 "CSRF token missing or invalid"`, `OIDC_NOT_CONFIGURED 503 "Sign-in is not configured"`, `AUTHZ_UNAVAILABLE 503 "Authorization is unavailable"`, `CURSOR_INVALID 400 "Cursor is invalid"`, `IDEMPOTENCY_KEY_REUSED 422 "Idempotency key was used with a different request"`, `IDEMPOTENCY_IN_PROGRESS 409 "A request with this idempotency key is in progress"`, `ALREADY_EXISTS 409 "Resource already exists"`, `IN_USE 409 "Resource is in use"`, `ELEVATION_REFUSED 403 "Role cannot be granted by this principal"`, `UNKNOWN_ISSUER 422 "Issuer is not routed to this tenant"`, `OPERATION_REFUSED 422 "Operation is refused"`, `ENGINE_KEY_REQUIRED 503 "Paging needs the engine key (URSITOARE_ENGINE_KEY_FILE)"`, `FLOW_TEXT_INVALID 422 "Flow text is not a readable flow document"`, `RUNS_UNAVAILABLE 503 "Runs are unavailable"`, `TEST_MOCK_MISSING 422 "A block node has no mock"`, `TEST_MOCK_INVALID 422 "A mock does not fit its node"`, `EGRESS_UNAVAILABLE 503 "The egress broker or vault is unavailable"`, `CONTEXT_SOURCE_RETIRED 409 "The context source is retired"`

#### Scenario: An unregistered literal code fails the scan
- **WHEN** `checkApiErrorCodes` runs on a snapshot whose `src/x/a.ts` has `throw new ApiError(409, "FLOW_EXISTS", "x")` on line 3, with the registered list `["NOT_FOUND"]`
- **THEN** it returns one violation with code `ARCH_API_ERROR_CODE`, file `src/x/a.ts`, line 3, and a message that names `FLOW_EXISTS` and `src/api/error-codes.ts`

#### Scenario: Registered, dynamic and test uses pass
- **WHEN** a snapshot holds `new ApiError(404, "NOT_FOUND", "m")`, `new ApiError(500, code, "m")` and a `src/x/a.test.ts` with the literal `"FLOW_EXISTS"`
- **THEN** `checkApiErrorCodes` returns `[]`, and also `[]` over `readSnapshot()` with the default registry

#### Scenario: Route errors
- **WHEN** `unregisteredRouteErrors` gets `GET /a` with errors `["NOT_FOUND", "NOPE"]` and `POST /b` with `[]`
- **THEN** it returns `["GET /a: NOPE"]`, and `[]` for no routes (the real engine's routes are checked in "The real engine" of the OpenAPI requirement)

#### Scenario: A context source code is registered and its routes list registered codes
- **WHEN** `ERROR_CODES.CONTEXT_SOURCE_RETIRED` is read and `unregisteredRouteErrors` gets the routes that `registerContextSourceRoutes` defines on a bare server
- **THEN** the entry is `{ status: 409, message: "The context source is retired" }`, `isRegisteredCode("CONTEXT_SOURCE_RETIRED")` is true and the list is `[]`
