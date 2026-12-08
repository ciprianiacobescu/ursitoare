# Questions — add-llm-openai-ollama

<!-- l4:questions v1
How to answer: write under "### Answer" and set **Status** to `answered`.
To accept the clarifier's suggestion as-is, set **Status** to `accepted`.
Status values: open · answered · accepted · answered-by-clarifier · dismissed · superseded
Kind values: technical · product · ambiguous · verdict · harness. For a `verdict` question, start the answer with `accept` or
`reject`, then give your reason; for a `harness` question, with `accept` or `retry`.
Do not change question IDs. Commit and push to the l4/… branch to resume the run. -->

<!-- l4:index:start -->
| ID | Status | Blocking | Kind | Question |
|----|--------|----------|------|----------|
| Q-001 | accepted | 3.1 | technical | src/llm/openai-chat-events.test.ts:199,215,278 - CV3, CV4 and CV7 cannot pass against any spec-conforming events() |
| Q-002 | accepted | 5.1 | technical | src/llm/ollama-build.test.ts:64 - rq() sends free-model-x but the expected bodies require tinyllama |
<!-- l4:index:end -->

---

## Q-001: src/llm/openai-chat-events.test.ts:199,215,278 - CV3, CV4 and CV7 cannot pass against any spec-conforming events()

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-08T02:35Z by deepseek-free, run r-20261208T0221Z-e5fe, task 3.1

### Context
CV3 (line 199) expects no snapshot for ch({content:"t"}) + ch({},"length") and for a single ch({content:"a"},"stop",{usage}) record, although both records carry model "gpt-x"; CV6 and CV8 assert that the first non-empty model yields exactly one snapshot (spec: "the first non-empty string `model` gives one `snapshot`"), so the same record shape cannot both yield and not yield it. CV4 (lines 222/226/230) and CV7 (lines 279/286) route the rejection through `mapped`/`collected`, which wrap the promise in `settle` -> `assert.doesNotReject`; that helper replaces the awaited LlmError with an AssertionError, so `errorEvent`/`streamError` always see a non-LlmError. The spec requires LLM_STREAM_INVALID with {reason:"error_event"}, {reason:"bad_json"} and {reason:"no_stop"}. I verified a spec-conforming implementation passes all 16 rows once these are fixed.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/openai-chat-events.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-openai-ollama`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/openai-chat-events.test.ts`: (1) in `mapped` replace `return settle(drain(attempt(() => openaiChatProvider.events(bytesStream(text, 7)))));` with `return drain(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));` and in `collected` replace `return settle(collectEvents(attempt(() => openaiChatProvider.events(bytesStream(text, 7)))));` with `return collectEvents(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));`; (2) in CV3 add `{ type: "snapshot", model: "gpt-x" },` as the first element of both expected arrays (before `{ type: "text", delta: "t" }` and before `{ type: "text", delta: "a" }`).
2. Keep `src/llm/openai-chat-events.test.ts` frozen and leave task 3.1 blocked until it is corrected.

### Clarifier suggestion
Edit `src/llm/openai-chat-events.test.ts`: (1) in `mapped` replace `return settle(drain(attempt(() => openaiChatProvider.events(bytesStream(text, 7)))));` with `return drain(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));` and in `collected` replace `return settle(collectEvents(attempt(() => openaiChatProvider.events(bytesStream(text, 7)))));` with `return collectEvents(attempt(() => openaiChatProvider.events(bytesStream(text, 7))));`; (2) in CV3 add `{ type: "snapshot", model: "gpt-x" },` as the first element of both expected arrays (before `{ type: "text", delta: "t" }` and before `{ type: "text", delta: "a" }`).

### Answer
<!-- write below this line -->

---

## Q-002: src/llm/ollama-build.test.ts:64 - rq() sends free-model-x but the expected bodies require tinyllama

- **Status:** accepted
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): the reply was discarded: names the frozen path src/llm/ollama-build.test.ts of task 5.1; only the clarifier suggestion may unfreeze it
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-08T03:32Z by hy4, run r-20261208T0239Z-be0c, task 5.1

### Context
Line 64 sets `model: FREE` with FREE = "free-model-x" (line 16), while OB1_BODY (line 75) sets `model: TINY` with TINY = "tinyllama" and OB1 asserts bodyText(rq()) equals JSON.stringify(OB1_BODY) and is 143 bytes (lines 87-88); OB2 (line 97), OB5 (line 142), OB6 (line 156) and V1-V3 (line 213) repeat that expectation. The spec requires the body's `model` to be the request's model and test-plan.md row OB1 uses RQ(TINY), so a conforming implementation yields free-model-x and 144 bytes for rq(): OB1, OB2, OB5, OB6 and V1-V3 fail only on that model. OB3, OB4, V4 and every Ollama events row pass. Answering this would unfreeze exactly the build test.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/ollama-build.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-openai-ollama`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/ollama-build.test.ts`: in `rq()` (line 64) change `model: FREE,` to `model: TINY,`.
2. Keep `src/llm/ollama-build.test.ts` frozen and leave task 5.1 blocked until the test is corrected.

### Clarifier suggestion
Edit `src/llm/ollama-build.test.ts`: in `rq()` (line 64) change `model: FREE,` to `model: TINY,`.

### Answer
<!-- write below this line -->
