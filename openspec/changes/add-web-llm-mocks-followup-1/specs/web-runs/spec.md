# Spec Delta

## Purpose
Regression scenarios for the web-runs capability, found by the verifier in add-web-llm-mocks.

## ADDED Requirements

### Requirement: The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: The invalid-mock text is the node text in the catalogue, with no second copy or page rewrite
- **WHEN** the engine refuses a test run with 422 TEST_MOCK_INVALID and the first problem has an empty node id (nodeId "", reason "schema", detail "/status enum")
- **THEN** testRunFormErrors returns { mocks: "A mock does not fit its node. Check the mocks against the node's output. First problem: mocks (schema /status enum)." }, RUN_MESSAGES.TEST_MOCK_INVALID is "A mock does not fit its node. Check the mocks against the node's output.", and TestRunPanel shows testRun...
