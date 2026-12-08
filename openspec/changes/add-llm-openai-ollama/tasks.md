Every test file opens with `assert.equal(typeof <function under test>, "function")` per function it calls, wraps each call to new code (`attempt` sync, `settle` async) so a stub's throw fails by assertion, closes what it opens in `finally`, has no `.`, `[` or `::` in a test name, and names each test with the C-id of its scenario (printed below), then the scenario name. Helpers are local to each file (the Constants of both plans). Red tests import from the files the Interfaces header names, and from `src/llm/index.ts` only in task 5.2. Nothing here runs Docker or a provider. The STACK-ONLY rows of `test-plan-stack.md` are the delegate's stack run and are in no task's `criteria_ids`; the Node tests are their gate half.

## 1. The NDJSON reader

- [x] 1.1 Write `src/llm/ndjson.test.ts` first (scenario "Lines split at any byte boundary and an oversized line is refused" (`C-240f1d1e`), rows N1 to N7), then fill `parseNdjson` in `src/llm/ndjson.ts`. Run `pnpm run test src/llm/ndjson.test.ts`

## 2. The capability table

- [x] 2.1 Write `src/llm/capabilities.test.ts` first (scenario "The table answers by longest prefix and a missing capability is refused" (`C-74ad6e65`), rows K1 to K7), then fill `capabilitiesOf` and `assertCapabilities` in `src/llm/capabilities.ts`. Run `pnpm run test src/llm/capabilities.test.ts`

## 3. The Chat Completions adapter

- [x] 3.1 Write `src/llm/openai-chat-build.test.ts` first (scenario "The Chat request is exact and a bad request is refused" (`C-6a9f7cf2`), rows CB1 to CB6 and V1 to V4) and `src/llm/openai-chat-events.test.ts` ("The Chat chunks map to snapshot, text, stop and usage" (`C-bd5f2d6f`), rows CV1 to CV8), then create `src/llm/build-common.ts` (the request checks, the schema paragraph, `isRecord`, `count`) and fill `openaiChatProvider` in `src/llm/openai-chat.ts`. Run `pnpm run test src/llm/openai-chat-build.test.ts` and `pnpm run test src/llm/openai-chat-events.test.ts`

## 4. The Responses adapter

- [x] 4.1 Write `src/llm/openai-responses-build.test.ts` first (scenario "The Responses request is exact and a bad request is refused" (`C-f5f2d0cd`), rows RB1 to RB5 and V1 to V4) and `src/llm/openai-responses-events.test.ts` ("The Responses events map to snapshot, text, usage and stop" (`C-6f1fef33`), rows RV1 to RV5), then fill `openaiResponsesProvider` in `src/llm/openai-responses.ts`. Run `pnpm run test src/llm/openai-responses-build.test.ts` and `pnpm run test src/llm/openai-responses-events.test.ts`

## 5. The Ollama adapter, the table and the index

- [x] 5.1 Write `src/llm/ollama-build.test.ts` first (scenario "The Ollama request is exact and a bad request is refused" (`C-19f9928c`), rows OB1 to OB6 and V1 to V4) and `src/llm/ollama-events.test.ts` ("The Ollama lines map to snapshot, text, usage and stop" (`C-f9ae4427`), rows OV1 to OV5), then fill `ollamaProvider` in `src/llm/ollama.ts`. Run `pnpm run test src/llm/ollama-build.test.ts` and `pnpm run test src/llm/ollama-events.test.ts`
- [x] 5.2 Write `src/llm/adapters-table.test.ts` first (scenario "The adapter table holds the four kinds and the index exports the names" (`C-ad105f96`), rows T1 and T2), then give `defaultAdapters` in `src/llm/adapters.ts` its three new entries and add the export lines of `src/llm/index.ts` (`parseNdjson`, `capabilitiesOf`, `assertCapabilities`, the three providers, `export type { ModelCapabilities }`). Run `pnpm run test src/llm/adapters-table.test.ts`, then `pnpm run test src/llm/prepare.db.test.ts` and `pnpm run test src/llm/send.db.test.ts`

## 6. The entry: legs, modes, verdict

- [x] 6.1 Write `test/support/stack/real-provider.test.ts` first (scenario "Legs are checked, none configured is skipped, a bad mode prints its usage and the verdict reads the record" (`C-f6586c58`), rows L1 to L5, E1 to E4 and V1 to V5), then fill `legProblems` and the `run` mode up to the legs (the skipped line, the problem lines, the state-directory check, the run file), the `verdict` mode and the usage line in `test/support/stack/real-provider.ts`. Run `pnpm run test test/support/stack/real-provider.test.ts`

## 7. A leg through the broker and the vault

- [x] 7.1 Write `test/support/stack/real-provider-run.test.ts` first (scenario "A leg runs through the broker and the vault and each failure is named" (`C-51b29798`), rows G1 to G8, over `startFakeEgress` and `startFakeLlm`), then fill the leg run of `realProviderMain` in `test/support/stack/real-provider.ts`. Run `pnpm run test test/support/stack/real-provider-run.test.ts` and `pnpm run test test/support/stack/real-provider.test.ts`

## 8. The step, stack test, lists and documents

- [ ] 8.1 Write `test/support/stack/real-provider-entry.test.ts` first (scenarios "The step is clean, the entry lists are extended and the stack test asserts the line" (`C-ad4a292a`, rows T1 to T5) and "The documents name the real-provider legs" (`C-19f604c7`, row D1)). In red change `test/support/stack/entry-points.test.ts` and add `test_real_provider_legs` to `e2e/test_stack_conformance.py` (eight lines, row T4), and nothing else: `test/support/stack/entry-points.test.ts::every Node file the stack run starts has an entry block` (its list gains `test/support/stack/real-provider.ts`), `test/support/stack/entry-points.test.ts::the contract runner and the conformance checks answer a bad mode with their usage` (its cases gain `{ argv: ["test/support/stack/real-provider.ts"], usage: "usage: real-provider.ts run" }`) and `test/support/stack/entry-points.test.ts::a verdict with no run directory fails instead of passing` (its list gains `["test/support/stack/real-provider.ts", "verdict"]`). Then add the entry block to `test/support/stack/real-provider.ts` (`if (process.argv[1] === fileURLToPath(import.meta.url)) { ... }` that sets `process.exitCode` from `realProviderMain`), create `scripts/stack-e2e.d/46-real-provider.sh` (the three lines of row T3), add the `## Real-provider legs` section to `docs/testing.md` (`design.md` § Documents). Run `pnpm run test test/support/stack/real-provider-entry.test.ts`, then `pnpm run test test/support/stack/entry-points.test.ts`, `pnpm run test test/support/stack/steps.test.ts`, `pnpm run test test/support/stack/conformance-steps.test.ts` and `pnpm run test test/support/stack/docs.test.ts`
