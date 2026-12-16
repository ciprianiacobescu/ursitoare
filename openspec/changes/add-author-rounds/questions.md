# Questions — add-author-rounds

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
| Q-001 | open | 1.1 | ambiguous | Task 1.1 (red) left a clause of C-feb24a8f unasserted: alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked |
| Q-002 | open | 1.1 | ambiguous | Task 1.1 (red) left a clause of C-eeff9479 unasserted: the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs |
<!-- l4:index:end -->

---

## Q-001: Task 1.1 (red) left a clause of C-feb24a8f unasserted: alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked

- **Status:** open
- **Blocking tasks:** 1.1
- **Kind:** ambiguous
- **Asked:** 2026-12-16T16:34Z by claude-sonnet, run r-20261216T1619Z-ad42, task 1.1
- **Criteria:** C-feb24a8f (authoring-llm › A denial or a provider failure ends the loop; alias grants govern authoring and nodes › The same alias grant governs the author call and an llm node)

### Context
The red step of task 1.1 did not assert this clause of C-feb24a8f, and listed it in `unasserted`:

> alice's author call and her `invokeLlmRequest` for node `extract` (`llm.extract`) are checked

Its reason: The rig exposes no policy engine, so a test cannot run `policy.check(invokeLlmRequest(...))` for the llm node. The test asserts only the author call's decisions: allow with the grant id as reason, then deny with empty reasons.

The step was not kept. Answer with what the clause means for this task: the value or behaviour the code must have, or that it stays unasserted. The next step of the task reads the answer, and the judge checks the code against it.

### Answer
<!-- write below this line -->
---

## Q-002: Task 1.1 (red) left a clause of C-eeff9479 unasserted: the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs

- **Status:** open
- **Blocking tasks:** 1.1
- **Kind:** ambiguous
- **Asked:** 2026-12-16T16:34Z by claude-sonnet, run r-20261216T1619Z-ad42, task 1.1
- **Criteria:** C-eeff9479 (authoring-llm › Each round reports capabilities and a lint of the deployed policy › The lint builds the run's request)

### Context
The red step of task 1.1 did not assert this clause of C-eeff9479, and listed it in `unasserted`:

> the lint's request for `a` is compared with `invokeLlmRequest` for the same inputs

Its reason: The same gap: no engine or request builder is reachable from the rig. The test asserts the LINT_LLM_DENIED findings, their messages and the `errors` outcome, but not the deep-equality of the two requests.

The step was not kept. Answer with what the clause means for this task: the value or behaviour the code must have, or that it stays unasserted. The next step of the task reads the answer, and the judge checks the code against it.

### Answer
<!-- write below this line -->
