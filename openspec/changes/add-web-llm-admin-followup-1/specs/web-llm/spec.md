# Spec Delta

## Purpose
Regression scenarios for the web-llm capability, found by the verifier in add-web-llm-admin.

## ADDED Requirements

### Requirement: registerProvider refuses a body without a valid provider id before any call — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: registerProvider refuses a body without a valid provider id before any call
- **WHEN** registerProvider is called with a record body whose id is missing, is not a string, or does not match the provider id pattern (for example { id: "Bad" }, {}, { id: 7 })
- **THEN** it rejects with RangeError "The provider id is not valid." and the api's post is called 0 times
