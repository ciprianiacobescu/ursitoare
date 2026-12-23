# Questions — add-web-authoring-assist-followup-1-fix-1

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
| Q-001 | open | 1.1 | technical | Rewrite history or record the owner-delegate unfreeze to clear the red-green freeze finding |
<!-- l4:index:end -->

---

## Q-001: Rewrite history or record the owner-delegate unfreeze to clear the red-green freeze finding

- **Status:** open
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-23T06:52Z by deepseek-free, run r-20261223T0527Z-a24f, task 1.1

### Context
F-00b29178 is an integrity finding over immutable commits, not working-tree state. Task 1.1: frozen e2e/test_m10_assist_followup.py (frozen by red ed12e1b8) differs at green 86898968 because owner-delegate commit b3fbd20d repaired the broken test between them. Task 1.3: frozen web/src/assist/description-box.test.ts (frozen by red dbda22f1) differs at green 683750cf because owner-delegate commit ce76a65a fixed its folder URL. check_freeze compares the historical red and green commits and only excuses a path freed by a task.unfrozen event for the same red_sha; neither delegate commit has such an event. A fix chore cannot edit tests (the guard restores them), and production or working-tree edits cannot change this historical comparison. Both delegate commits describe fixing broken tests, and the current tests pass against the green code. A person must choose a history/ledger repair before re-verification.

Harness note: this is a fix task. It cannot unfreeze a test or test-support file (a test, `conftest.py`, a fixture), whatever the answer says: a fix step's change to one is put back. A person must commit the change on the unit branch themselves, then answer this question (`l4 questions answer Q-NNN --unit openspec:add-web-authoring-assist-followup-1-fix-1 --text "..."`).

### Options
1. Rewrite the unit branch so the delegate test repairs are part of each task's red commit (or after its green commit), with the run ledger's recorded red/green SHAs updated to match, then force-push and re-verify.
2. Record task.unfrozen{reason: human_answer or delegate_answer, red_sha: ed12e1b8/dbda22f1} for the two files in the parent run ledger, then re-verify.
3. Approve an owner restart/rebuilt follow-up whose base already contains the repaired test files before the red steps run.

### Answer
<!-- write below this line -->
