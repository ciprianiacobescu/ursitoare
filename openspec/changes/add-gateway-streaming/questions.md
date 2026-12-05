# Questions — add-gateway-streaming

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
| Q-001 | accepted | 5.1 | technical | src/gateway/stream-timers.test.ts:307-311 and :324-326: a settled race is awaited again |
<!-- l4:index:end -->

---

## Q-001: src/gateway/stream-timers.test.ts:307-311 and :324-326: a settled race is awaited again

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-05T18:28Z by claude-sonnet, run r-20261205T1650Z-a841, task 5.1

### Context
At lines 307 and 311, and at 324 and 326, the test awaits `settle(reader.read())` while the read is pending, so it resolves to `{state:"pending"}`. It then awaits the same promise again after the idle timer fires and expects `{state:"error"}`. A settled Promise.race cannot change, so both tests (C-07d28d81) fail whatever `sendStream` does. The code does abort the signal and cancel the upstream at 30000 ms. The B1 test avoids this by creating `settle` after its last tick.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/gateway/stream-timers.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-gateway-streaming`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/gateway/stream-timers.test.ts`: in the two C-07d28d81 idle tests, keep the raw `reader.read()` promise in a variable and, after the final `tick`, call `settle(thatPromise)` afresh for `expectError`, instead of re-awaiting the earlier `settle` result.

### Clarifier suggestion
Edit `src/gateway/stream-timers.test.ts`: in the two C-07d28d81 idle tests, keep the raw `reader.read()` promise in a variable and, after the final `tick`, call `settle(thatPromise)` afresh for `expectError`, instead of re-awaiting the earlier `settle` result.

### Answer
<!-- write below this line -->
