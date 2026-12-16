# authoring-llm Specification

## Purpose
The LLM author's own functions: the permit that lets a person ask, the prompt it sends, the draft it takes from a reply, the findings and the outcome a round reports, and the capabilities of a draft. The routes and the repair loop that call them are those of `add-author-rounds`; this change adds no route and makes no model call.

## Requirements

### Requirement: The author_flow permit goes to role author and nobody else
`src/assist/policy/author.cedar` SHALL permit `author_flow` to role `author` and nothing else, with no backslash and no bare `context` in its text (the whole-argument rule of `add-arg-precision`).

#### Scenario: The permit lets role author in and nobody else
- **WHEN** row R21 runs: the shipped fragments under `createPolicyEngine` over `defaultSrcDir()` decide `author_flow` on the Tenant for alice (`author`), bob (`approver`) and carol (`tenant_admin`); the empty-`srcDir` engine of `platform.test.ts` decides it; `usesWholeArgs` runs on the fragment's text
- **THEN** alice is allowed with reasons `["assist-author-flow-author"]`; bob and carol are denied with reasons `[]` and errors `[]`; the empty-`srcDir` engine still denies; `usesWholeArgs` answers `false`

### Requirement: The author prompt carries the guide, the closed catalogue and source names, never fact text
`buildAuthorPrompt` SHALL return the layout of design.md § Prompt. `AUTHOR_GUIDE` SHALL equal `docs/authoring/format.md`. It lists the blocks it is given (the caller passes at most 200) with the count of all, states when the list is shorter than that count and cuts each description to 200 code points; a part with no entry holds `none`. Its input names a context source by `uri` and `title` and has no member for a fact's text, so none can enter the prompt; block descriptions, profile refs and source names are registry reference text the human may already read. `feedbackLines` SHALL give at most 50 lines, then `(<n> more not shown)`.

#### Scenario: What the author sees
- **WHEN** rows R10 to R12 and R34 (the feedback half) run: `buildAuthorPrompt` over `P1` and `P2` of the test plan; over the first 200 of 210 blocks with `totalBlocks` 210 and one description of 300 characters; over an input with no blocks, roles, profiles or sources; over an input whose `system` is 120,001 characters; `feedbackLines` over 53 findings
- **THEN** the goldens match byte for byte; the `system` lists 200 blocks after `Only 200 of 210 blocks are listed; do not use a block that is not listed.` and cuts the description to 200 code points; the empty input holds `none` four times; the 120,001-character `system` is returned whole, its length over `AUTHOR_LIMITS.maxSystemChars`; the feedback is 50 JSON lines then `(3 more not shown)`

#### Scenario: The guide is the document
- **WHEN** row R22 compares `AUTHOR_GUIDE` with `docs/authoring/format.md` (trailing white space removed)
- **THEN** they are equal, and the guide holds `context` and `outcome`

### Requirement: extractDraft takes the body of the first fence of a reply
`extractDraft` SHALL take the body of the first yaml (or bare) fence of the reply, else the whole reply trimmed, and answer `null` for an empty body, one with U+0000 or one over 1,048,576 bytes.

#### Scenario: extractDraft takes the first fence body
- **WHEN** row R23 runs: a reply of one fenced body `a: 1`; the unfenced reply `a: 1 ` with a newline; a reply with two fences; `   `; an empty fence; a fenced body holding U+0000; a body of 1,048,577 bytes; a body of 1,048,576 bytes
- **THEN** `a: 1\n`; `a: 1`; the body of the first fence; `null` for each of the next four; the 1,048,576-byte body

### Requirement: The findings, the outcome and the request state follow fixed rules
`findingsOf(errors, lint)` SHALL list the validator's errors then the lint findings as `AuthorFinding` (the layer of the issue, `LINT` for a lint finding). `roundOutcome` SHALL be `clean` only with no error and no lint finding. `requestStateAfter` SHALL end a request `converged`/`clean` after a clean round, `exhausted`/`cap` after round 5 that is not clean (`errors` or `abandoned`), `ended`/`denied` or `ended`/`provider_error` after that outcome, and else leave it `open` with no end reason.

#### Scenario: The outcome and the request state follow the findings
- **WHEN** row R34 (the pure half) runs: `findingsOf` over one `L2` error and one lint finding; `roundOutcome` of `{ errors: 0, lint: 1 }` and of `{ errors: 0, lint: 0 }`; `requestStateAfter` of (5, `errors`), (3, `errors`), (2, `clean`), (1, `denied`), (5, `abandoned`)
- **THEN** the two findings in that order with layers `L2` and `LINT`; `errors` and `clean`; `exhausted`/`cap`, `open`/`null`, `converged`/`clean`, `ended`/`denied`, `exhausted`/`cap`

### Requirement: capabilitiesOf reports the three flags with their evidence
`capabilitiesOf(flow, catalogue)` SHALL answer `{ reads_untrusted, reads_private, has_send_or_pay, evidence }` of a parsed flow, each evidence list holding `{ at, tool }` sites.

#### Scenario: capabilitiesOf reports the flags and the sites
- **WHEN** row R35 runs `capabilitiesOf` over the `PAY` flow and over `HUMAN` with `loadTestCatalogue()`
- **THEN** for `PAY` the three flags are `true`, with `reads_untrusted` and `reads_private` at `/nodes/fetch/uses` (`invoices.get@1`) and `has_send_or_pay` at `/nodes/pay/uses` (`erp.create_payment@1`); for `HUMAN` the three flags are `false` and the three lists are empty
