## ADDED Requirements

### Requirement: The format document states the context rules
`docs/authoring/format.md` SHALL state in its node-kinds section the shape of a `context` entry, that its `scope` is plain text, the shape of `context_budget` and that a source must be registered; `missingDocTerms` SHALL stay `[]`.

#### Scenario: format.md states the context entry, its scope rule and the registration rule
- **WHEN** row D1 of `test-plan.md` § Document rows reads `docs/authoring/format.md` (its existence is asserted first) with its whitespace collapsed
- **THEN** it contains, each once, the sentences "A `context` entry names one approved fact: `source` is the uri of a source an admin has registered and not retired", "`scope` holds `tenant`, `role` and `step` as plain text (`run`, `actor`, `self` or a literal, never a reference) and narrows nothing while facts are tenant-wide", "`context_budget` needs `total_tokens`, an integer of at least 1." and "A source that is not registered, or is retired, is `L2_UNKNOWN_CONTEXT_SOURCE`, whatever `tier` the entry declares."; `missingDocTerms` of the file is `[]`
