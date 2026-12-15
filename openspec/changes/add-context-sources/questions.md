# Questions — add-context-sources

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
| Q-001 | accepted | 2.1 | technical | src/registry/context-store.db.test.ts:434 expects retired version 3 to have version: 2 |
<!-- l4:index:end -->

---

## Q-001: src/registry/context-store.db.test.ts:434 expects retired version 3 to have version: 2

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-15T14:24Z by deepseek-free, run r-20261215T1337Z-14be, task 2.1

### Context
The test asserts first.detail.currentVersion === 3 and that versions map to [[1,false],[2,false],[3,true]], matching the spec that retiring inserts version n + 1 = 3. Immediately after, line 434 asserts deepEqual(version3, { ...version2, retired: true }), which copies version: 2 from version2 and therefore contradicts both the spec and the test's own version list; it fails for a correct version 3.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/registry/context-store.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-context-sources`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/registry/context-store.db.test.ts`: replace `assert.deepEqual(version3, { ...version2, retired: true });` on line 434 with `assert.deepEqual(version3, { ...version2, version: 3, retired: true });`

### Clarifier suggestion
Edit `src/registry/context-store.db.test.ts`: replace `assert.deepEqual(version3, { ...version2, retired: true });` on line 434 with `assert.deepEqual(version3, { ...version2, version: 3, retired: true });`

### Answer
<!-- write below this line -->
