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
| Q-002 | answered | 7.1 | technical | e2e/conftest.py: green must edit existing fixture bodies for task 7.1 |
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

---

## Q-002: e2e/conftest.py: green must edit existing fixture bodies for task 7.1

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): the answer would unfreeze e2e/conftest.py of task 7.1, a test-support file: a person's change (delegate.unfreeze opens test files only)
- **Blocking tasks:** 7.1
- **Kind:** technical
- **Asked:** 2026-11-30T12:44Z by deepseek-free, run r-20261130T1230Z-2172, task 7.1

### Context
`e2e/test_stack_seeding.py` requires `fresh_state` to post `/reset` to `E2E_STACK_CONTROL_URL` with a 300 s timeout on the stack profile, `seed_users`, `first_reset`, `is_me_response`, `check_capabilities`, `FAKE_ONLY_TESTS`, `is_fake_only`, `pytest_configure` and `pytest_collection_modifyitems`; `test/support/stack/journeys-step.test.ts` also requires the `L4_E2E_BASE_URL` mirror, `STACK_RESET_TIMEOUT_S`, `reset_state` and the session `stack_seeded` fixture. The current conftest `fresh_state` returns early on the stack profile and its `users`/`login` are fake-only, so these existing bodies must change. The task names `e2e/conftest.py`, but the green contract keeps existing statements and the note says changes to `fresh_state`, `users` or `login` and additions of the two pytest hooks are always put back. Please open `e2e/conftest.py` for this task.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `e2e/conftest.py`, `e2e/test_stack_seeding.py`, `test/support/stack/journeys-step.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-stack-seeding`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/conftest.py`: allow task 7.1 to change the existing `fresh_state`, `users` and `login` bodies and to add the `L4_E2E_BASE_URL` mirror, `STACK_RESET_TIMEOUT_S`, `FAKE_ONLY_TESTS`, `is_fake_only`, `pytest_configure`, `pytest_collection_modifyitems`, `reset_state`, `first_reset`, `stack_seeded`, `seed_users`, `is_me_response` and `check_capabilities`, exactly as tasks.md 7.1 describes.
2. Edit `e2e/conftest.py`: allow task 7.1 to change only `fresh_state` and to add all the new names and hooks above, leaving `users` and `login` untouched; the marker and sign-in capability check then apply only to new code.

### Clarifier suggestion
Edit `e2e/conftest.py`: allow task 7.1 to change the existing `fresh_state`, `users` and `login` bodies and to add the `L4_E2E_BASE_URL` mirror, `STACK_RESET_TIMEOUT_S`, `FAKE_ONLY_TESTS`, `is_fake_only`, `pytest_configure`, `pytest_collection_modifyitems`, `reset_state`, `first_reset`, `stack_seeded`, `seed_users`, `is_me_response` and `check_capabilities`, exactly as tasks.md 7.1 describes.

### Answer
<!-- write below this line -->
Option 1: open `e2e/conftest.py` for task 7.1, exactly as tasks.md 7.1 describes. Change the bodies of fresh_state, users and login, and add the L4_E2E_BASE_URL mirror, STACK_RESET_TIMEOUT_S, FAKE_ONLY_TESTS, is_fake_only, pytest_configure, pytest_collection_modifyitems, reset_state, first_reset, stack_seeded, seed_users, is_me_response and check_capabilities. Keep every existing name and signature, and keep the fake-profile behaviour unchanged: on the fake profile fresh_state still resets through the control listener, and users and login still return and sign in the fake users, so the existing journeys stay green. Only the stack profile takes the new paths. Change no test file. Answered by the owner's delegate (Claude Code) after checking l4/implementer/opened.py: a file opened only by the task text may only grow, so 7.1 cannot pass without this answer.
