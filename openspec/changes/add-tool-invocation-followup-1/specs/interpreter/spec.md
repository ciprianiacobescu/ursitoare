# Spec Delta

## Purpose
Regression scenarios for the interpreter capability, found by the verifier in add-tool-invocation.

## ADDED Requirements

### Requirement: A failed call keeps its allow decision on the step row — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: A failed call keeps its allow decision on the step row
- **WHEN** a block node's call is authorized (an allow decision row is written for it) and the call then fails before the node's step returns: an upstream HTTP 5xx, a not_json body, a token or send failure, or an output that fails the block's schema
- **THEN** the node's final failed step row carries that node's allow decision id as policyDecisionId, as a completed row and a denied row do; the INTERPRETER_TOOL_FAILED error details stay { stage, reason?, status? } with no decisionId added; a hook decision never becomes the row's id; a replay writes the...
