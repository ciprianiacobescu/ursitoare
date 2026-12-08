# Questions — add-llm-call-path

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
| Q-001 | accepted | 1.1 | technical | src/llm/sse.test.ts:216 — E8 passes a void promise to settle |
| Q-002 | accepted | 2.1 | technical | src/llm/anthropic-events.test.ts:157 V4 cannot observe the LlmError it asserts |
| Q-003 | accepted | 6.1 | technical | src/llm/failures.db.test.ts:400 expects zero body pulls but Node pulls the default stream once eagerly |
<!-- l4:index:end -->

---

## Q-001: src/llm/sse.test.ts:216 — E8 passes a void promise to settle

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-07T15:38Z by hy4, run r-20261207T1450Z-c638, task 1.1

### Context
E8 calls `settle((async () => { for await (...) { got.push(event); break; } })())`. The async IIFE resolves to `undefined`, but `settle` (line 61–68) assigns it to `value` and then asserts `value !== undefined` at line 66 with the message 'the promise resolved'. The test therefore always fails with that AssertionError, even with a correct `parseSse` that yields `{ event: null, data: "a" }` and cancels the source exactly once. The spec's E8 row requires only the first event and one cancellation, which the following assertions check. No implementation change can satisfy the broken helper.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/sse.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-call-path`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/sse.test.ts`: at line 216 change `await settle(` to `await assert.doesNotReject(`
2. Edit `src/llm/sse.test.ts`: remove the `settle( ... )` wrapper around lines 216–223 and `await` the async IIFE directly

### Clarifier suggestion
Edit `src/llm/sse.test.ts`: at line 216 change `await settle(` to `await assert.doesNotReject(`

### Answer
<!-- write below this line -->

---

## Q-002: src/llm/anthropic-events.test.ts:157 V4 cannot observe the LlmError it asserts

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-07T16:39Z by hy4, run r-20261207T1540Z-9a19, task 2.1

### Context
mapped() (lines 117-120) routes every rejection through settle() (lines 102-109); assert.doesNotReject there throws a fresh AssertionError ('Got unwanted rejection') with the original only as `actual`. V4's validator at line 162 asserts `error instanceof LlmError`, so it fails even when events() throws exactly LLM_STREAM_INVALID { reason: 'bad_json' } as the spec demands. Gate: 3685 pass, only V4 fails with AssertionError 'an LlmError' at line 162. The same suite's E7 (src/llm/sse.test.ts:197-209) and C5 (src/llm/collect.test.ts:106-119) assert rejections directly, without settle().

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/anthropic-events.test.ts`, `src/llm/collect.test.ts`, `src/llm/sse.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-call-path`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/anthropic-events.test.ts`: replace line 159 `await mapped("event: x\ndata: {nope\n\n");` with `await drain(attempt(() => anthropicProvider.events(bytesStream("event: x\ndata: {nope\n\n", 7))));` so the LlmError reaches assert.rejects unwrapped.
2. Add a `rejection` helper like src/llm/collect.test.ts:43 to src/llm/anthropic-events.test.ts and use it in V4 in place of mapped().

### Clarifier suggestion
Edit `src/llm/anthropic-events.test.ts`: replace line 159 `await mapped("event: x\ndata: {nope\n\n");` with `await drain(attempt(() => anthropicProvider.events(bytesStream("event: x\ndata: {nope\n\n", 7))));` so the LlmError reaches assert.rejects unwrapped.

### Answer
<!-- write below this line -->

---

## Q-003: src/llm/failures.db.test.ts:400 expects zero body pulls but Node pulls the default stream once eagerly

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-07T23:24Z by deepseek-free, run r-20261207T2129Z-9558, task 6.1

### Context
The test builds bodyWithBytes (a default ReadableStream, highWaterMark 1) before calling callProvider. Node 24 invokes its pull once on a microtask right after construction, before any await in prepareCall, so control.pulls is 1 no matter how sendCall cancels the unread body. Verified with node --test on an isolated reproduction; it also fails with the red stub. The plan row F1's 'body pulled 0 times' cannot hold with this helper, so no production implementation can satisfy line 400.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/failures.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-call-path`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/failures.db.test.ts`: in `bodyWithBytes`, change `return new ReadableStream<Uint8Array>({` to `return new ReadableStream<Uint8Array>({ type: "bytes",` so the stream has high-water mark 0 and is not pulled before a reader reads it.
2. Edit `src/llm/failures.db.test.ts`: at line 400 change `assert.equal(control.pulls, 0, `status ${status} never reads the body`);` to `assert.equal(control.pulls, 1, `status ${status} never reads the body`);`.

### Clarifier suggestion
Edit `src/llm/failures.db.test.ts`: in `bodyWithBytes`, change `return new ReadableStream<Uint8Array>({` to `return new ReadableStream<Uint8Array>({ type: "bytes",` so the stream has high-water mark 0 and is not pulled before a reader reads it.

### Answer
<!-- write below this line -->
