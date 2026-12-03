## MODIFIED Requirements

### Requirement: The format is documented and the documentation is checked
`docs/authoring/format.md` SHALL name every top-level field, node kind, v0.2 field (the LLM budget and abstain fields `budget`, `max_calls`, `max_cost_micros` and `abstain_outcome` included), hook field, reference root and scope, `FORMAT_*` code and parse limit the module defines, as inline code spans, and `missingDocTerms` SHALL report the terms it lacks.

#### Scenario: The documentation names every term
- **WHEN** the test checks that `docs/authoring/format.md` exists, reads it and calls `documentedTerms()` and `missingDocTerms` on the file, on `""`, and on the file with every `` `hooks` `` removed
- **THEN** the file exists; `documentedTerms()` has no duplicates and includes the 14 kinds (`block`, `code`, `llm.extract`, `llm.generate`, `llm.decide`, `agent`, `switch`, `human.approval`, `human.form`, `foreach`, `subflow`, `delegate`, `wait`, `end`), the 9 top-level fields (`ursitoare`, `flow`, `version`, `description`, `inputs`, `start`, `nodes`, `hooks`, `expose`), `skill_mode`, `context_budget`, `max_retries`, `hook`, `FORMAT_NOT_JSON`, `sha256`, `maxBytes`, `1048576`, `maxDepth` and `maxAliasCount`; `missingDocTerms` of the file is `[]`, of `""` equals `documentedTerms()`, and of the file without `` `hooks` `` equals `["hooks"]`

#### Scenario: The documentation names the budget and abstain terms
- **WHEN** the test reads `docs/authoring/format.md`, calls `documentedTerms()` and `missingDocTerms` on the file and on the file without every `` `abstain_outcome` ``
- **THEN** `documentedTerms()` includes `budget`, `max_calls`, `max_cost_micros` and `abstain_outcome`; `missingDocTerms` of the file is `[]` and of the file without `` `abstain_outcome` `` is `["abstain_outcome"]`; the file includes the paragraph of `design.md` decision 10 verbatim
