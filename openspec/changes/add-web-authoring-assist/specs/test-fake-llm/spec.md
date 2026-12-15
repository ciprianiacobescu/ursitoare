## MODIFIED Requirements

### Requirement: The stack rules answer the four invoices and the decision, and the fallback streams six chunks
`STACK_LLM_RULES` (`test/support/fake-llm/stack-rules.ts`) SHALL begin with `extract-inv-1001` to `extract-inv-1004` (`when.userIncludes` `INV-1001` to `INV-1004`; `reply.json` `{ vendor_name, amount, currency, due_date }` of the four invoices of `test/support/fake-tools/fixtures.ts`, `amount` a number), then `author-repair-unknown-block`, `author-draft-ap-limits` and `extract-fact-ap-limit` (the author and fact rules below), and then `decide-default` (`when.systemIncludes` `outcome`; `reply.json` `{ outcome: "auto_approve", rationale: "within policy" }`); rules a later unit appends come after them. `STACK_LLM_FALLBACK` SHALL be `{ text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }`: 25 code points, six deltas, 12 Anthropic events.

#### Scenario: The rules and the fallback answer through a started fake
- **WHEN** rows L1 to L8 of test-plan.md are sent to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`: four extractions, the decision, a request that matches an extraction and the decision, an unknown invoice and a streaming ping
- **THEN** each answer text and `ruleId` equal its row (the first matching rule answers); the ping answers the 12 events with the deltas `fake `, `repl`, `y fr`, `om t`, `he s`, `tack`, the first delta to the last at least 625 ms apart

#### Scenario: The nine rules keep the invoices and the decision where they answer
- **WHEN** `m10-order.test.ts` reads `STACK_LLM_RULES.map((r) => r.id)` and sends rows L1 and L5 of test-plan.md § Rules to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`, closing the fake in `finally`
- **THEN** the ids are `extract-inv-1001`, `extract-inv-1002`, `extract-inv-1003`, `extract-inv-1004`, `author-repair-unknown-block`, `author-draft-ap-limits`, `extract-fact-ap-limit`, `decide-default`, `extract-inv-1005` (nine); L1 answers the text of its row with `ruleId` `extract-inv-1001` and L5 answers `{"outcome":"auto_approve","rationale":"within policy"}` with `decide-default`

## ADDED Requirements

### Requirement: The author and fact rules answer by the author preamble, the finding code and the fact text
`test/support/fake-llm/m10-drafts.ts` SHALL export `AP_LIMIT_URI` (`resource://policies/ap-limits`), `AP_LIMIT_FACT_TEXT` (`AP-LIMIT-7500: Invoices up to 7500 EUR are auto-approved.`), `AUTHOR_DESCRIPTION` (`M10-JOURNEY-ASSIST: check an amount against the approved limit`), `AUTHOR_FLOW_ID` (`ap-limit-check`), `AUTHOR_BAD_DRAFT` and `AUTHOR_CLEAN_DRAFT` (test-plan.md § Drafts). `STACK_LLM_RULES` SHALL hold, after the four invoice rules and before `decide-default`, `author-repair-unknown-block` (system includes the preamble `You draft one Ursitoare flow as YAML for the person who asked.`, user includes `L2_UNKNOWN_BLOCK`; replies the clean draft in a yaml fence), `author-draft-ap-limits` (system includes the preamble, user includes `M10-JOURNEY-ASSIST`; the bad draft in a yaml fence) and `extract-fact-ap-limit` (system includes `[resource://policies/ap-limits@1]`, a line break and `AP-LIMIT-7500`; replies `{"limit":7500}`). The repair rule comes before the draft rule because the fake joins every user message and round 2 holds both keys; all three come before `decide-default` because the author prompt holds `outcome`. The rules hold no state; the preamble equals `AUTHOR_PREAMBLE` of `src/assist`.

#### Scenario: Each call is answered by its own rule
- **WHEN** rows K1 to K6 of test-plan.md § Key rows are sent to a started `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`: round 1 and round 2 of the author, the dry run's extraction with and without the word `outcome` in its system text, an `INV-1001` extraction, and a preamble-only request
- **THEN** each answer is its row's: K1 by `author-draft-ap-limits` (`AUTHOR_BAD_DRAFT` in a yaml fence), K2 by `author-repair-unknown-block` (`AUTHOR_CLEAN_DRAFT`), K3 and K4 by `extract-fact-ap-limit` (`{"limit":7500}`), K5 by `extract-inv-1001`, K6 by no rule (`ruleId` null, `fake reply from the stack`); `AUTHOR_PREAMBLE` of `src/assist` equals the preamble above

#### Scenario: The drafts are what the journey needs
- **WHEN** `validateFlowText` runs on `AUTHOR_BAD_DRAFT` and `AUTHOR_CLEAN_DRAFT` (yaml) with `loadTestCatalogue()` extended by a `contextSource` that answers `{ uri: AP_LIMIT_URI, tier: "approved", dataClass: "private" }` for that uri only, and `flowCapabilities` runs on the parsed clean draft
- **THEN** the bad draft gives exactly one error `{ layer: "L2", code: "L2_UNKNOWN_BLOCK", node: "lookup", path: "/nodes/lookup/uses", message: "block \"crm.lookup_account@1\" is not in the catalogue" }`; the clean draft gives `ok: true` and no warning, and `{ reads_untrusted: false, reads_private: true, has_send_or_pay: false }`; neither text holds `outcome`; the flow name of both is `ap-limit-check`
