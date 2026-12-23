# Spec Delta

## Purpose
Regression scenarios for the web-llm capability, found by the verifier in add-web-llm-runs.

## ADDED Requirements

### Requirement: Cards on the run page keep their content at the top — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: Cards on the run page keep their content at the top
- **WHEN** a completed run with one LLM call is open at 1366 px, its LLM step is selected and the Step details card holds more content than the Timeline card, which the page stretches to the same height
- **THEN** in each card the first content element starts directly under the text of the title, with the same gap in the card with little content as in the full one

### Requirement: An LLM call shows how long it took — feedback FB-002
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: An LLM call shows how long it took
- **WHEN** the run page shows an LLM call that started at 10:00:00.000 and ended at 10:00:07.300, and one that has not ended
- **THEN** the first entry has the detail Duration with 7.3 s in the page's duration format, and the second has no Duration detail
