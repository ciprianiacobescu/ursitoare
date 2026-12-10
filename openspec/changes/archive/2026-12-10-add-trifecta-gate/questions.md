# Questions — add-trifecta-gate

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
| Q-001 | accepted | 2.1 | technical | src/runtimes/invoke/trifecta-runs.db.test.ts:110 asserts a null permit on the allowed fetch decision |
<!-- l4:index:end -->

---

## Q-001: src/runtimes/invoke/trifecta-runs.db.test.ts:110 asserts a null permit on the allowed fetch decision

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-10T06:01Z by hy4, run r-20261210T0452Z-0c05, task 2.1

### Context
Line 110 asserts `fetch1.permit === null` for the `fetch` decision row, whose decision is `allow` on granted `acme.get@1`. A granted tool call with egress always carries a permit (src/pdp/check.ts:75,109-110), and src/runtimes/invoke/path.ts:207 requires that permit to execute the tool; the same test asserts gateway `requestToken`/`send` for the fetch (lines 131-134), which is only possible with the permit. Criterion C-f7f2f9a0 and test-plan.md row X1 attach reasons `["platform-forbid-extracted-pay"]`, errors `[]` and `permit null` only to the `pay` deny row, already asserted at line 112. A diagnostic copy with line 110 removed made both tests pass, and every other task-named test passes. The frozen test cannot be edited in the green phase.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/runtimes/invoke/trifecta-runs.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-trifecta-gate`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/runtimes/invoke/trifecta-runs.db.test.ts`: delete line 110 `assert.equal(fetch1.permit, null);`
2. Edit `src/runtimes/invoke/trifecta-runs.db.test.ts`: change line 110 to `assert.notEqual(fetch1.permit, null);` so the allow row is asserted to carry a permit.

### Clarifier suggestion
Edit `src/runtimes/invoke/trifecta-runs.db.test.ts`: delete line 110 `assert.equal(fetch1.permit, null);`

### Answer
<!-- write below this line -->
