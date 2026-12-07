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
