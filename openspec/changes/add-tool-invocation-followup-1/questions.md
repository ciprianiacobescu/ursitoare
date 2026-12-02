# Questions — add-tool-invocation-followup-1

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
| Q-001 | accepted | 1.1 | technical | src/interpreter/failed-decision-rows.test.ts:251-286 replay test cannot pass: positional replay feeds pay run:finish |
<!-- l4:index:end -->

---

## Q-001: src/interpreter/failed-decision-rows.test.ts:251-286 replay test cannot pass: positional replay feeds pay run:finish

- **Status:** accepted
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-01T21:28Z by claude-sonnet, run r-20261201T2006Z-219c, task 1.1

### Context
The test records the first run with recordingOps, which pushes a value only when a step returns. The failed pay step is not pushed, so recorded is [run:load, run:start, lookup, run:finish]. memoryWorkflowOps replays by position, so on replay pay's first step receives the run:finish RunRecord and never runs its function. authorize is not called, the test's expected authorized list ["pay"] cannot hold, and the pay row stays 'started'. Making authorize run live in the replay would need either recordingOps to record failures, or the effect step to return a failure marker value and throw after the step. The marker option also leaves authorize uncalled on replay, contradicting the expected ["pay"].

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/interpreter/failed-decision-rows.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-tool-invocation-followup-1`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/interpreter/failed-decision-rows.test.ts`: in the replay test, replay only the values recorded before the failed step (recorded.values.slice(0, 3)), so pay runs live and authorizes once
2. Edit `src/interpreter/failed-decision-rows.test.ts`: change the expected replayInvoker.authorized to [] and drive the replay so the recorded failure is rethrown without a live call

### Clarifier suggestion
Edit `src/interpreter/failed-decision-rows.test.ts`: in the replay test, replay only the values recorded before the failed step (recorded.values.slice(0, 3)), so pay runs live and authorizes once

### Answer
<!-- write below this line -->
