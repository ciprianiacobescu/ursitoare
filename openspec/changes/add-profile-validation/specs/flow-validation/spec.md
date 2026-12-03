## MODIFIED Requirements

### Requirement: Catalogue lookups follow the Catalogue interface
L2 SHALL report an unknown block, role, flow or model profile from the `Catalogue` it is given, and SHALL tell an unknown delegate target from an unknown workflow only when the catalogue offers `delegateWorkflows`. A node's `model_profile` SHALL be asked of the catalogue as written and a node's `profile` SHALL be asked as written only when it parses as `name@alias`; each unknown or malformed one is one `L2_UNKNOWN_MODEL_PROFILE` at the node's `/model_profile` or `/profile`, and a node with neither field gets none.

#### Scenario: The two delegate codes
- **WHEN** `l2-unknown-delegate-target` (target `zapier`), `l2-unknown-delegate-workflow` (`n8n`, workflow `do-everything`) and `l2-unknown-delegate-target-prototype-name` (target `constructor`) are validated against `caseCatalogue()`, and the second again against `loadTestCatalogue()` (no `delegateWorkflows`)
- **THEN** the first and third give exactly `L2_UNKNOWN_DELEGATE_TARGET`, the second exactly `L2_UNKNOWN_DELEGATE_WORKFLOW`, and the second against `loadTestCatalogue()` gives exactly `L2_UNKNOWN_DELEGATE_TARGET`; no message holds the text `available`

#### Scenario: A profile reference is checked in L2 against name@alias
- **WHEN** rows L1 to L9 of `test-plan.md` § L2 rows validate an `llm.extract` node `n` (and an `llm.decide` and an `agent`) with a catalogue that records what it is asked
- **THEN** L1 has no error and the catalogue was asked `["invoice-extract@production"]`; L2 has the one error `L2_UNKNOWN_MODEL_PROFILE` at `/nodes/n/profile` with message `profile "invoice-extract@candidate" does not exist`; L3 and L4 have the message `... must be name@alias` and the catalogue is not asked; L5 has no error and no question; L6 has none and L7 has the old error at `/nodes/n/model_profile`; L8 has that one error and the questions `["turbo", "invoice-extract@production"]`; L9 gives the same `/profile` error for the decide and the agent node
