# Questions — add-llm-decide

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
| Q-001 | accepted | 1.1 | technical | src/authoring/validate/l1-llm-tuning.test.ts:67 contradicts L2_DECIDE_ABSTAIN_UNKNOWN |
<!-- l4:index:end -->

---

## Q-001: src/authoring/validate/l1-llm-tuning.test.ts:67 contradicts L2_DECIDE_ABSTAIN_UNKNOWN

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-10T00:37Z by claude-sonnet, run r-20261209T2348Z-ccd1, task 1.1

### Context
Row L7 expects no errors for rf-1-core's classify patched with abstain_outcome "x". The classify node's outcomes do not include "x", so the node-llm requirement gives one L2_DECIDE_ABSTAIN_UNKNOWN error. This test is not in design.md's frozen-test edit list.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/authoring/validate/l1-llm-tuning.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-decide`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/authoring/validate/l1-llm-tuning.test.ts`: in row L7 replace abstain_outcome "x" with an actual outcome of classify (for example the first outcome of rf-1-core's classify node)

### Clarifier suggestion
Edit `src/authoring/validate/l1-llm-tuning.test.ts`: in row L7 replace abstain_outcome "x" with an actual outcome of classify (for example the first outcome of rf-1-core's classify node)

### Answer
<!-- write below this line -->
