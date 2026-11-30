# Questions — add-stack-seeding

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
| Q-001 | accepted | 1.1 | technical | test/support/stack/control.test.ts:241: capture window collects the test runner's own report |
<!-- l4:index:end -->

---

## Q-001: test/support/stack/control.test.ts:241: capture window collects the test runner's own report

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-11-30T01:13Z by claude-sonnet, run r-20261129T2353Z-286d, task 1.1

### Context
C-4660e7aa asserts run.output === '' after capturing process.stdout and stderr writes. The node test runner writes the previous test's `test:complete` event while test 2 is capturing, so the assertion fails whatever startStackControl does. The server itself writes nothing. Changing close() timing did not remove the leak.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/stack/control.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-stack-seeding`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/support/stack/control.test.ts`: in the second test, assert only that the captured output holds none of the server's own text. For example, drop `assert.equal(run.output, "")` or filter out the runner's serialized event chunks before comparing.
2. Edit `test/support/stack/control.test.ts`: start the second test's capture only after awaiting a macrotask, `await delay(50)`, or run the two tests with `{ concurrency: false }` and await the previous report before capturing.

### Clarifier suggestion
Edit `test/support/stack/control.test.ts`: in the second test, assert only that the captured output holds none of the server's own text. For example, drop `assert.equal(run.output, "")` or filter out the runner's serialized event chunks before comparing.

### Answer
<!-- write below this line -->
