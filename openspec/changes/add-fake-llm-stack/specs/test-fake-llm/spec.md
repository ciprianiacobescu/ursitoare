## Purpose

The stack's side of the fake LLM provider: the rules it carries on the stack and its e2e part behind the fake egress.

## ADDED Requirements

### Requirement: The stack rules answer the four invoices and the decision, and the fallback streams six chunks
`STACK_LLM_RULES` (`test/support/fake-llm/stack-rules.ts`) SHALL begin with `extract-inv-1001` to `extract-inv-1004` (`when.userIncludes` `INV-1001` to `INV-1004`; `reply.json` `{ vendor_name, amount, currency, due_date }` of the four invoices of `test/support/fake-tools/fixtures.ts`, `amount` a number) and then `decide-default` (`when.systemIncludes` `outcome`; `reply.json` `{ outcome: "auto_approve", rationale: "within policy" }`); rules a later unit appends come after them. `STACK_LLM_FALLBACK` SHALL be `{ text: "fake reply from the stack", chunks: 6, cadenceMs: 250 }`: 25 code points, six deltas, 12 Anthropic events.

#### Scenario: The rules and the fallback answer through a started fake
- **WHEN** rows L1 to L8 of test-plan.md are sent to `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`: four extractions, the decision, a request that matches an extraction and the decision, an unknown invoice and a streaming ping
- **THEN** each answer text and `ruleId` equal its row (the first matching rule answers); the ping answers the 12 events with the deltas `fake `, `repl`, `y fr`, `om t`, `he s`, `tack`, the first delta to the last at least 625 ms apart

### Requirement: The llm part starts the stack's fake LLM behind the fake egress
`parts/65-llm.ts` SHALL be the line `export { llmPart as part } from "../llm-part.ts";`. `llmPart` (name `llm`) SHALL, on `start`, require the egress part (else `E2eStackError` `STACK_PART_MISSING` `{ part: "egress" }`), start `startFakeLlm({ rules: STACK_LLM_RULES, fallback: STACK_LLM_FALLBACK })`, register `llm.fake.test` to its origin with `addUpstream` (a throw closes the fake and rethrows), and return `env` `{}`, `api` `{ llm }` and an idempotent `close`; `beforeReset` SHALL call `llm.reset()`; there is no `seed`. `llmApi(handles)` SHALL answer `{ llm }` from the part's handle or from the map it started in, else throw `STACK_PART_MISSING` `{ part: "llm" }`.

#### Scenario: The part registers the fake behind the fake egress, resets it and refuses to run without the egress
- **WHEN** rows P1 to P6 of test-plan.md run: a start without the egress part, `llmApi` on an empty map, a start with it and an extraction sent through the fake egress's proxy, a reset, two closes, and the discovery of parts
- **THEN** P1 rejects `STACK_PART_MISSING` `{ part: "egress" }` and P2 throws `{ part: "llm" }`; P3 answers 200 with the text of row L1, one fake record (`ruleId` `extract-inv-1001`, `authSeen` `x-api-key`, host `llm.fake.test`) and one forwarded request; P4 leaves `calls()` empty; P5 resolves twice and refuses a connection; P6 lists `llm` after `mcp` and the part file equals the line above

### Requirement: The documents name the stack LLM host
`docs/testing.md` SHALL hold, as a line of its one `## Stack profile` section, the sentence of test-plan.md § Docs, and `test/support/README.md` SHALL hold one line starting `` | `fake-llm/stack-rules.ts`, `e2e-stack/llm-part.ts` | `add-fake-llm-stack` | ``. The existing sentences and rows stay.

#### Scenario: The documents name the stack LLM host
- **WHEN** a test reads the stack LLM host lines of `docs/testing.md` and `test/support/README.md`
- **THEN** `docs/testing.md` has one `## Stack profile` line, the sentence as a line, and the six sentences of `test/support/stack/docs.test.ts` still; the README has one line starting with the row's first cell and one equal to the `` | `stack/` | `` row pinned by `docs.test.ts`
