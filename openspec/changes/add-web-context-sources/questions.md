# Questions — add-web-context-sources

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
| Q-001 | accepted | 6.1 | technical | e2e/test_m10_context.py:505 clips the retire dialog uri to 80 characters, but V5 fixes 79 plus an ellipsis |
<!-- l4:index:end -->

---

## Q-001: e2e/test_m10_context.py:505 clips the retire dialog uri to 80 characters, but V5 fixes 79 plus an ellipsis

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-21T02:12Z by claude-sonnet, run r-20261220T2357Z-99b6, task 6.1

### Context
Line 504-506 asserts the dialog contains "Retire " + LONGURI[:80] + "…?". `retireDialogText` is frozen by `views.test.ts` V5, which clips a long uri to 79 characters plus `…`, so the description is 144 characters. The spec scenario for C-98dea1f4 says the same and so does `panelHeading`, which uses [:79] at line 490. The dialog text can only be 79 plus `…`, so line 505 can never pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/test_m10_context.py`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_m10_context.py`: at line 505 change `"Retire " + LONGURI[:80] + "…?"` to `"Retire " + LONGURI[:79] + "…?"`.
2. Change `views.test.ts` V5 to clip to 80 plus an ellipsis. This is not recommended, because the spec states 144 characters.

### Harness notes
Harness note: the previous attempt of this task was rejected: the task's browser tests do not pass: test_m10_context::test_bad_form_sends_nothing_and_a_good_one_registers[chromium], test_m10_context::test_long_values_lay_out_at_both_sizes[chromium]
E       AssertionError: Locator expected to have text '['resource://policies/ap-limits', 'AP approval limits', 'finance', 'Private', '1', 'Active']'
E       Actual value: ['AP approval limits', 'finance', 'Private', '1', 'Active']
E       Call log:
E         - Expect "to_have_text" get_by_role("row").filter(has_text="resource://policies/ap-limits").get_by_role("cell") with timeout 5000ms
E         - waiting for get_by_role("row").filter(has_text="resource://policies/ap-limits").get_by_role("cell")
E           14 × locator resolved to 5 elements
E           Assertion
e2e/test_m10_context.py:504

### Clarifier suggestion
Edit `e2e/test_m10_context.py`: at line 505 change `"Retire " + LONGURI[:80] + "…?"` to `"Retire " + LONGURI[:79] + "…?"`.

### Answer
<!-- write below this line -->
