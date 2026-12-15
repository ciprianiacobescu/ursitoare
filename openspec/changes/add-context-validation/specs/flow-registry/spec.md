## MODIFIED Requirements

### Requirement: A passing validation records the validator that made it
`validateVersion` SHALL write `validator_version = VALIDATOR_VERSION` in the same `UPDATE` that stores `state`, `validation` and `validated_at` only when the result is `ok`, and SHALL leave the stored `validator_version` unchanged when it is not, so a `tested` or `reviewed` version that keeps its state after a failing validation stays stale. `validatorVersionOf(tx, ctx, flowId, hash)` SHALL answer that column, or `null` for a missing row (unknown hash, unknown flow, another tenant) and for a NULL column. The event `flow.version_validated` and `VersionSummary` SHALL stay as they were.

#### Scenario: validateVersion stamps a passing validation and keeps the stamp on a failing one
- **WHEN** rows T1 to T7 of `test-plan-registry.md` § Stamp rows run on the `pay-once` versions of `seedMockRunFlows` (`validated` and `draft`) and on versions forced to another state by owner SQL
- **THEN** each row gives its `state`, `validationOk` and `validatorVersionOf`: a NULL draft validated with `emptyCatalogue` stays `draft` with `validationOk` false and NULL; with the test catalogue it becomes `validated` with 4; a `validated` row stamped 1 that fails drops to `draft` and keeps 1, and passing again gives `validated` with 4; a `reviewed` row with NULL that fails stays `reviewed` with NULL; an unknown row gives `null` (unknown flow, unknown hash and tenant B too); the `flow.version_validated` payload keys are still `flowId`, `ok`, `errors`, `warnings`, `state`, and the version detail keeps its 13 keys without `validatorVersion`

### Requirement: A non-draft version validated by an older validator is stale
`isValidationStale(state, validatorVersion)` SHALL return `state !== "draft" && (validatorVersion === null || validatorVersion < VALIDATOR_VERSION)`: a draft is never stale, a NULL is the validator before this change, and a number at or above the current one is current.

#### Scenario: The staleness table
- **WHEN** `isValidationStale` runs on the 11 rows of the THEN, each `(state, validatorVersion)`
- **THEN** `(draft, NULL)`, `(draft, 1)` and `(draft, 3)` give false; `(validated, NULL)`, `(validated, 1)` and `(validated, 3)` give true and `(validated, 4)` false; `(tested, NULL)` gives true; `(reviewed, 1)` gives true; `(published, 4)` gives false; `(deprecated, NULL)` gives true
