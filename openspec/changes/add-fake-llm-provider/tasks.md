Tests follow `test-plan.md` and `test-plan-wire.md` (constants, bodies and builders: `test-plan.md` § Constants). Every test starts, inside its body, with a `typeof` assertion per function it calls, wraps a call that can reach a scaffold stub in `attempt` (the value or `{ thrown }`) so a stub's throw fails by assertion, closes its fakes in `finally`, and uses `node:assert/strict` and `node:http`. Red tests import each name from the file `design.md` § Interfaces names (`test/support/fake-llm/index.ts`, `contract.ts`), never through another file. No frozen test changes; nothing in `src/`; no task runs anything but `pnpm run test <path>`. Each test file declares its own `post`, `H`, body texts and parsers from `test-plan.md` § Constants; the unit creates no shared helper file. A feature a later task adds is absent until then: after 1.1 every request that passes the checks answers 404 `fake_llm_no_rule` (a `fallback` is read from 2.1); the `rules` option and `addRule` come in 5.1, `json` in 5.1, the knobs and `setDefaults` in 6.1, `status` in 6.2, `reset`, the waking `close()` and the other argument checks in 7.1, and until then a reply member that belongs to them is ignored. Until a shape's task, a reply of that shape answers 500 `{"error":"internal"}`. The unit has no STACK-ONLY criterion.

## 1. The refusal pipeline

- [x] 1.1 Proves scenario "Refusals come in the fixed order and each has its own body". Write `test/support/fake-llm/transport.test.ts` first (rows T1 to T15, every passing request on F1 so it answers 404 `fake_llm_no_rule`; the `calls()` parts of T1, T5, T10, T11 and T12 are task 4.1's), then replace the constants and the `startFakeLlm` stub in `test/support/fake-llm/index.ts` (listener on port 0 opened last, `close()` memoised; `calls`, `addRule`, `setDefaults` and `reset` still throw) and create `test/support/fake-llm/server.ts` (checks 1 to 6, the two diagnostic headers, 404 `fake_llm_no_rule` for everything that passes) and `test/support/fake-llm/shapes.ts` (`parseRequest` only: the strict body rules of the first requirement). Run `pnpm run test test/support/fake-llm/transport.test.ts`

## 2. Anthropic Messages

- [ ] 2.1 Proves scenario "Buffered and streaming Anthropic answers" and the Anthropic part of "Structured replies, default and explicit usage, model and stop" (S6 to S8 on `RQ_A0`). Write `test/support/fake-llm/anthropic.test.ts` first (A1 to A3, plus S6 to S8 for this shape through `fallback`), then add the reply resolution (text, default usage, model, stop, fixed `chunks` 3), the SSE writer and the Anthropic builders to `shapes.ts` and `server.ts`. Run `pnpm run test test/support/fake-llm/anthropic.test.ts`

## 3. Chat Completions, Responses, Ollama

- [ ] 3.1 Proves scenario "Chat answers with and without the usage chunk" and the Chat part of S6 to S8. Write `test/support/fake-llm/chat.test.ts` first (C1 to C4), then add the Chat builders. Run `pnpm run test test/support/fake-llm/chat.test.ts`
- [ ] 3.2 Proves scenario "Responses answers and their terminal event" and the Responses part of S6 to S8. Write `test/support/fake-llm/responses.test.ts` first (R1 to R3), then add the Responses builders. Run `pnpm run test test/support/fake-llm/responses.test.ts`
- [ ] 3.3 Proves scenario "Ollama streams by default" and the Ollama part of S6 to S8. Write `test/support/fake-llm/ollama.test.ts` first (O1 to O3), then add the NDJSON writer and the Ollama builders. Run `pnpm run test test/support/fake-llm/ollama.test.ts`

## 4. Records and the fake egress

- [ ] 4.1 Proves scenarios "Records hold the facts, the flattened prompts and none of the secrets" and "Three credentialed services reach the fake through the fake egress". Write `test/support/fake-llm/records.test.ts` first (Q1 to Q7 and the `calls()` parts of T1, T5, T10, T11, T12 from `test-plan.md`) and `test/support/fake-llm/egress.test.ts` (X1 to X4; it imports `startFakeEgress` from `test/support/fake-egress/index.ts` and `putCredential` from `test/support/fake-egress/vault-client.ts`), then implement `calls()` and the records in `index.ts` and `server.ts` (the flattening and `schemaKeys` are in `parseRequest`). Run `pnpm run test test/support/fake-llm/records.test.ts` and `pnpm run test test/support/fake-llm/egress.test.ts`

## 5. Rules

- [ ] 5.1 Proves scenario "Rule order, lists, retirement and added rules" and the `json` half of "Structured replies, default and explicit usage, model and stop". Write `test/support/fake-llm/rules.test.ts` first (S1 to S5; `addRule` throws at red), then implement the `rules` option, matching, reply lists, `times`, `addRule`, the rule-id checks (pattern and uniqueness, `RangeError`, for `startFakeLlm` and `addRule`) and `json` (`ruleId` in the records). Run `pnpm run test test/support/fake-llm/rules.test.ts`

## 6. Stream knobs and errors

- [ ] 6.1 Proves scenario "Chunks, cadence, header delay and a dropped connection". Write `test/support/fake-llm/knobs.test.ts` first (K1 to K7; `setDefaults` throws at red; the tests read events as they arrive and only assert lower bounds), then implement `chunks`, `cadenceMs`, `headerDelayMs`, `dropAfterEvents` and `setDefaults`. Run `pnpm run test test/support/fake-llm/knobs.test.ts`
- [ ] 6.2 Proves scenario "Errors in each shape". Write `test/support/fake-llm/errors.test.ts` first (E1 to E6), then implement `status` replies and the error bodies. Run `pnpm run test test/support/fake-llm/errors.test.ts`

## 7. Lifecycle and the contract suite

- [ ] 7.1 Proves scenario "Reset, close and bad arguments". Write `test/support/fake-llm/lifecycle.test.ts` first (L1 to L4; `reset` throws at red), then implement `reset()`, the waking `close()` and the remaining argument checks of `startFakeLlm`, `addRule` and `setDefaults` (every member of L4 but the rule id). Run `pnpm run test test/support/fake-llm/lifecycle.test.ts`
- [ ] 7.2 Proves scenario "The suite passes on the fake and fails on broken targets". Write `test/support/fake-llm/contract.test.ts` first (M1 to M4; the mutant servers close in `finally`), then replace the `fakeLlmContract` stub in `test/support/fake-llm/contract.ts` (its own parsers, `node:http` and `node:https`, a 15 s limit per request). Run `pnpm run test test/support/fake-llm/contract.test.ts`
