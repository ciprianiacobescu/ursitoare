# Questions — add-stack-conformance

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
| Q-001 | open | 3.1 | technical | Allow file writes for the red step |
<!-- l4:index:end -->

---

## Q-001: Allow file writes for the red step

- **Status:** open
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The question asks the harness to grant Write/Edit (and Bash) permission so the red step of task 3.1 can create its test file. Nothing in the repository settles a tool-permission mode; I cannot verify the denial, cannot change the permission mode, and no answer from the code would unblock the implementer. The only repository-checkable fact is that the lint-failing file named in the harness note (test/support/stack/contracts-target.test.ts) is absent from the unit's head, consistent with the rejected attempt having been restored, so the file still has to be written. Granting tool permissions is a harness operator decision, so a person must handle it.
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-01T02:19Z by claude-sonnet, run r-20261201T0109Z-83d4, task 3.1

### Context
Write and Bash tool calls are denied in don't-ask mode, so no test file can be created. Grant Write/Edit permission or tell me how to proceed.

### Harness notes
Harness note: the previous attempt of this task was rejected: lint gate `pnpm run lint` failed (exit code 1):
> ursitoare@0.0.0 lint /home/runner/.cache/l4/worktrees/ursitoare-302fad6a21/openspec/add-stack-conformance
> eslint --max-warnings=0 .


/home/runner/.cache/l4/worktrees/ursitoare-302fad6a21/openspec/add-stack-conformance/test/support/stack/contracts-

### Answer
<!-- write below this line -->
