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
| Q-002 | answered | 5.1 | technical | src/gateway/stream-timers.test.ts:226-232 and :256-262: the C-13a77ae9 tests await a settle snapshot taken before the header outcome |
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

---

## Q-002: src/gateway/stream-timers.test.ts:226-232 and :256-262: the C-13a77ae9 tests await a settle snapshot taken before the header outcome

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The defect is real: settle (stream-timers.test.ts:65-74) races the call against two setImmediate flushes, and H1 (lines 226-228) and H2 (lines 256-260) run two or more flushes before the answer or timeout, so the race is already {state:"pending"}. But option 1 is not a safe fix. (1) It leaves the headerTimeoutMs 1000 sub-case (lines 237-245) untouched, which has the same defect: `short` is settled at 237, then flush (240) and tick(999) (241) consume both immediates before the abort at 243, so line 245 would still fail. (2) In H2 it removes the only early handler on the sendStream promise: the timer rejection fires inside tick(1) at line 260 and the promise sits unhandled across a setImmediate before settle(call) at 262 attaches one, which node:test reports as an unhandledRejection failure. The frozen send-limits.test.ts:345-353 attaches a then(onFulfilled, onRejected) before ticking for exactly this reason. I cannot run the tests to confirm, and an answer naming the frozen file is refu … [cut at 1000 of 1037 characters]
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-05T18:54Z by deepseek-free, run r-20261205T1831Z-8b14, task 5.1

### Context
H1 creates `const pending = settle(sendStream(...))` at line 226 and expects it to be `value` at line 232 after answering the fetch at 44999; H2 creates the same snapshot at line 256 and expects it to be `error` at line 262 after the 45000 timeout. `settle` races `done` against a `flush().then(flush).then(pending)` branch, and the test's own `await flush()` plus `await tick(...)` run that branch to completion before the answer/timeout, so the returned Promise.race is already settled to `{state:"pending"}` and can never change. This is the same defect Q-001 fixed for the two C-07d28d81 idle tests; sendStream itself does resolve with status 200 at 44999 and does reject `GATEWAY_UNAVAILABLE {stage:"header"}` at 45000, cancels the late body and spends the token (verified directly).

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/gateway/stream-timers.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-gateway-streaming`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/gateway/stream-timers.test.ts`: in H1 replace `const pending = settle(a.gateway.sendStream(a.permit, REQ, a.token, TAG));` with `const call = a.gateway.sendStream(a.permit, REQ, a.token, TAG);` and replace `const result = await pending;` with `const result = await settle(call);`; in H2 replace `const pending = settle(r.gateway.sendStream(r.permit, REQ, r.token, TAG));` with `const call = r.gateway.sendStream(r.permit, REQ, r.token, TAG);` and replace `expectError(await pending, "GATEWAY_UNAVAILABLE", { stage: "header" });` with `expectError(await settle(call), "GATEWAY_UNAVAILABLE", { stage: "header" });`.

### Clarifier suggestion
Edit `src/gateway/stream-timers.test.ts`: in H1 replace `const pending = settle(a.gateway.sendStream(a.permit, REQ, a.token, TAG));` with `const call = a.gateway.sendStream(a.permit, REQ, a.token, TAG);` and replace `const result = await pending;` with `const result = await settle(call);`; in H2 replace `const pending = settle(r.gateway.sendStream(r.permit, REQ, r.token, TAG));` with `const call = r.gateway.sendStream(r.permit, REQ, r.token, TAG);` and replace `expectError(await pending, "GATEWAY_UNAVAILABLE", { stage: "header" });` with `expectError(await settle(call), "GATEWAY_UNAVAILABLE", { stage: "header" });`.

### Answer
<!-- write below this line -->
Do not take option 1 as written; it misses one case and leaves a rejection unhandled. Edit `src/gateway/stream-timers.test.ts` in the two C-13a77ae9 tests only, in all three header-timer cases: keep the raw sendStream promise, mark it handled at once, and call `settle` on it afresh after the last tick or answer.

1. H1, line 226: replace `const pending = settle(a.gateway.sendStream(a.permit, REQ, a.token, TAG));` with `const call = a.gateway.sendStream(a.permit, REQ, a.token, TAG);` and, on the next line, `call.catch(() => {});`. Line 231: replace `const result = await pending;` with `const result = await settle(call);`.
2. The 1000 ms case, lines 237-239: replace the `const short = settle(...)` statement with `const short = b.gateway.sendStream(b.permit, REQ, b.token, TAG, { limits: { headerTimeoutMs: 1000 } });` and, on the next line, `short.catch(() => {});`. Line 245: replace `expectError(await short, "GATEWAY_UNAVAILABLE", { stage: "header" });` with `expectError(await settle(short), "GATEWAY_UNAVAILABLE", { stage: "header" });`.
3. H2, line 256: replace `const pending = settle(r.gateway.sendStream(r.permit, REQ, r.token, TAG));` with `const call = r.gateway.sendStream(r.permit, REQ, r.token, TAG);` and, on the next line, `call.catch(() => {});`. Line 262: replace `expectError(await pending, "GATEWAY_UNAVAILABLE", { stage: "header" });` with `expectError(await settle(call), "GATEWAY_UNAVAILABLE", { stage: "header" });`.

Change nothing else in the file: every assertion, value, tick and the `failed` case at lines 277-280 (it settles in microtasks after one flush) stay as they are.

Why: `settle` races the call against two setImmediate flushes, and `await flush()` plus `await tick(...)` spend both before the answer or the timer, so a snapshot taken at the call is already `{state:"pending"}` (the Q-001 defect). The 1000 ms case at 237-245 has the same defect, which option 1 leaves in place. Without an early handler, the rejection that the header timer raises inside `tick(1)` sits unhandled across the flush, and node:test fails the test as an unhandledRejection; the frozen send-limits.test.ts:345-353 attaches its handler before ticking for the same reason. The `.catch(() => {})` only marks the promise handled; `settle(call)` still sees the rejection. A late `settle` still races two flushes, so a missing timer fails by assertion, not by the test timeout. I checked this on a stand-in under node:test with mock timers (Node 24.22.2). The current lines fail 3 of 3 cases. Option 1 passes H1 and fails the other two (one by unhandledRejection). This fix passes 3 of 3.
