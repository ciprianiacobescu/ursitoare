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
| Q-001 | answered | 3.1 | technical | Allow file writes for the red step |
| Q-002 | accepted | 3.1 | technical | test/support/stack/contracts-target.test.ts:257 — the missing-secret case never removes mk_issue_token |
| Q-003 | accepted | 6.1 | technical | e2e/test_stack_conformance.py is missing and frozen from the green step (test/support/stack/conformance-steps.test.ts:220) |
<!-- l4:index:end -->

---

## Q-001: Allow file writes for the red step

- **Status:** answered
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
File writes inside the worktree are allowed; nothing needs granting. The implementer runs with --permission-mode dontAsk and the allow rules Read, Glob, Grep, Edit(./**) and Bash(<gate command>:*) (l4 agents/claude_code.py at the pinned 50573ea5, lines 154-158). Edit(./**) also covers the Write tool for any path under the worktree, and claude-sonnet has written red test files under these same rules in add-stack-overlay (7.1) and add-stack-realm-reset. A Write is denied only when its path is outside the worktree, for example a scratch file under /tmp or an absolute path that does not start at the worktree root. Bash is denied for anything but the gate commands. So: create the new test file of task 3.1 with Write, using a path relative to the worktree root and no scratch files elsewhere. Run only pnpm run test <that file>, pnpm run lint and pnpm run typecheck. The earlier attempt of this task failed only on lint: 3:10 'randomUUID' is defined but never used, and 13:15 'EgressContractTarget' is defined but never used (@typescript-eslint/no-unused-vars). Import only what the test uses, and check pnpm run lint passes before finishing.

---

## Q-002: test/support/stack/contracts-target.test.ts:257 — the missing-secret case never removes mk_issue_token

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-01T03:19Z by claude-sonnet, run r-20261201T0247Z-327d, task 3.1

### Context
The scenario says `stackContractTarget` runs 'with secrets/mk_issue_token missing' and must throw an Error naming mk_issue_token. The test builds `dirNoToken = secretsDir()`, which writes all four secret files including mk_issue_token (lines 66-77). The loop at lines 250-256 then re-writes only oidc_client_secret, mk_vault_writer_token and mk_vault_proxy_token. mk_issue_token is therefore still present, `stackContractTarget` rightly does not throw, and `assert.ok(isThrown(noToken), ...)` fails at line 258. The implementation reads each file from `<dir>/secrets/<name>` and throws `stackContractTarget: cannot read secrets/<name>` when one is missing, with no secret in the message.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/stack/contracts-target.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-stack-conformance`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/support/stack/contracts-target.test.ts`: import `unlinkSync` from node:fs and call `unlinkSync(join(dirNoToken, "secrets", "mk_issue_token"))` before the `attempt(() => stackContractTarget(dirNoToken, all))` call at line 257, replacing the redundant re-write loop.

### Clarifier suggestion
Edit `test/support/stack/contracts-target.test.ts`: import `unlinkSync` from node:fs and call `unlinkSync(join(dirNoToken, "secrets", "mk_issue_token"))` before the `attempt(() => stackContractTarget(dirNoToken, all))` call at line 257, replacing the redundant re-write loop.

### Answer
<!-- write below this line -->

---

## Q-003: e2e/test_stack_conformance.py is missing and frozen from the green step (test/support/stack/conformance-steps.test.ts:220)

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-01T12:41Z by deepseek-free, run r-20261201T1100Z-a907, task 6.1

### Context
The frozen red test 'C-538f6b35 the Python file defines the eight stack tests and obeys its rules' calls readText('e2e/test_stack_conformance.py') at conformance-steps.test.ts:220 and asserts the file exists. Task 6.1 says this step creates the Python file from test-plan.md § Python rows and test-plan-data.md, and the spec's 'The four steps, the Python file and the README row are pinned' requires the eight tests. But the harness removed e2e/test_stack_conformance.py during green with guard.test_tamper rule 'test path freeze' (ledger seq 68), because test files belong to the red step, and red commit 10922cf5 added only test/support/stack/conformance-steps.test.ts. The other four tests of that file pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/stack/conformance-steps.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-stack-conformance`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `e2e/test_stack_conformance.py`: create it with the `node(*args, check=True)` helper (subprocess.run(["node", *args], cwd=Path(__file__).resolve().parent.parent, capture_output=True, text=True, timeout=300)) and the eight tests from `test-plan.md` § Python rows, each marked `@pytest.mark.stack`, `@pytest.mark.milestone("M8")` and `@pytest.mark.l4("<id>")`, importing only `subprocess`, `pathlib` and `pytest`, with module level holding only imports/decorators/defs, no `os.environ`, and the `record_property("c4", ...)` call in the C4 test.
2. Defer the Python-file assertion to a later task whose red step creates `e2e/test_stack_conformance.py`.
3. Other: state the exact file change you want for `e2e/test_stack_conformance.py`.

### Harness notes
Harness note: the previous attempt of this task was rejected: red tests still failing: test.support.stack.conformance-steps.test.ts::C-538f6b35 the Python file defines the eight stack tests and obeys its rules
AssertionError [ERR_ASSERTION]: e2e/test_stack_conformance.py exists

### Clarifier suggestion
Edit `e2e/test_stack_conformance.py`: create it with the `node(*args, check=True)` helper (subprocess.run(["node", *args], cwd=Path(__file__).resolve().parent.parent, capture_output=True, text=True, timeout=300)) and the eight tests from `test-plan.md` § Python rows, each marked `@pytest.mark.stack`, `@pytest.mark.milestone("M8")` and `@pytest.mark.l4("<id>")`, importing only `subprocess`, `pathlib` and `pytest`, with module level holding only imports/decorators/defs, no `os.environ`, and the `record_property("c4", ...)` call in the C4 test.

### Answer
<!-- write below this line -->
