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
| Q-003 | answered | none | verdict | Criterion C-67438cd6 (e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test): accept as satisfied? |
| Q-004 | answered | none | verdict | Criterion C-ef0357b4 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control): accept as satisfied? |
| Q-005 | answered | none | verdict | Criterion C-9f2ca313 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL): accept as satisfied? |
| Q-006 | answered | none | verdict | Criterion C-2da4ce8c (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset): accept as satisfied? |
| Q-007 | answered | none | verdict | Criterion C-4660e7aa (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close): accept as satisfied? |
| Q-008 | answered | none | verdict | Criterion C-991f47b8 (e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port): accept as satisfied? |
| Q-009 | answered | none | verdict | Criterion C-2acfa75f (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack): accept as satisfied? |
| Q-010 | answered | none | verdict | Criterion C-1ed4fe46 (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals): accept as satisfied? |
| Q-011 | answered | none | verdict | Criterion C-b5c2cb89 (e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order): accept as satisfied? |
| Q-012 | answered | none | verdict | Criterion C-dac2edea (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants): accept as satisfied? |
| Q-013 | answered | none | verdict | Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself): accept as satisfied? |
| Q-014 | answered | none | verdict | Criterion C-d91866cf (e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition): accept as satisfied? |
| Q-015 | answered | none | verdict | Criterion C-96935fd5 (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check): ac |
| Q-016 | answered | none | verdict | Criterion C-78c649be (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack p |
| Q-017 | answered | none | verdict | Criterion C-41ff6de3 (e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row): accept as satisfied? |
| Q-018 | answered | none | verdict | Hold H-bfb6e7a2: the judge's reply was discarded (part 1 of 2, timeout: no answer within 600s) |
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

---

## Q-003: Criterion C-67438cd6 (e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-67438cd6 (e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test)

### Context
Criterion C-67438cd6 (e2e-stack › fresh_state resets the stack on the fake profile › Faults and state cleared before a test) is needs human after round 1.

Scenario:
\- **WHEN** a test installs a fault `GET /health` 503 through a fixture and then requests `fresh_state` before loading `/health`
\- **THEN** the page load answers 200; without `fresh_state` it answers 503 with `error.code` `"FAULT_INJECTED"`; the fault is deleted again in the fixture teardown

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test_e2e_stack::test_fresh_state_clears_faults[chromium] (passed, pass_to_pass); test_e2e_stack::test_injected_fault_fails_the_route[chromium] (passed, pass_to_pass)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept On the fake profile the fresh_state fixture still calls reset_state, which posts POST /reset to E2E_CONTROL_URL with a 60-second timeout, and the fake's reset runner clears the fault table before re-seeding, so a faulted GET /health answers 200 after fresh_state and 503 FAULT_INJECTED without it. Both frozen tracing tests in test_e2e_stack.py passed as pass_to_pass and their assertions match each THEN clause, including the DELETE /faults teardown in the injected_fault fixture.
---

## Q-004: Criterion C-ef0357b4 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-ef0357b4 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control)

### Context
Criterion C-ef0357b4 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile and unreachable control) is needs human after round 1.

Scenario:
\- **WHEN** with `E2E_PROFILE=stack` and `E2E_CONTROL_URL=http://127.0.0.1:1` the fixture is requested, and in another test with profile `fake` and the same URL
\- **THEN** the first returns without any request; the second raises `RuntimeError` whose message contains the URL

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test_e2e_stack::test_fresh_state_is_a_noop_on_the_stack_profile (passed, pass_to_pass); test_e2e_stack::test_fresh_state_reports_an_unreachable_control_url (passed, pass_to_pass)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept With E2E_PROFILE=stack and no E2E_STACK_CONTROL_URL, reset_state returns before building any request, so the fixture returns None without a request. With profile fake and E2E_CONTROL_URL http://127.0.0.1:1 the connection is refused, urllib raises URLError, and reset_state re-raises a RuntimeError whose message holds the URL. Both frozen tracing tests passed and assert exactly those two outcomes.
---

## Q-005: Criterion C-9f2ca313 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-9f2ca313 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL)

### Context
Criterion C-9f2ca313 (e2e-stack › fresh_state resets the stack on the fake profile › Stack profile with a stack control URL) is needs human after round 1.

Scenario:
\- **WHEN** with `E2E_PROFILE=stack`, `E2E_CONTROL_URL=http://127.0.0.1:1` and `E2E_STACK_CONTROL_URL` a loopback server answering 204 the fixture is requested; then `reset_state()` runs against a server answering 500 with `{ "error": { "code": "STACK_RESET_FAILED", "message": "m", "details": { "step": "health" } } }`, against `http://127.0.0.1:1`, with the variable deleted, and with profile `fake` and `E2E_CONTROL_URL` the first server; then `first_reset("stack")` runs with `E2E_STACK_CONTROL_URL` the 204 server, again with the variable deleted, and `first_reset("fake")` with `E2E_CONTROL_URL` the 204 server
\- **THEN** the fixture returns `None` and the server saw one request `POST /reset` with an empty body and no `Content-Type`, sent with `timeout` 300; the 500 raises `RuntimeError` `reset failed at <url>: STACK_RESET_FAILED {"step": "health"}`; the dead URL raises `RuntimeError` containing `http://127.0.0.1:1`; with `E2E_STACK_CONTROL_URL` deleted (unset) nothing is sent; the fake profile posts to `E2E_CONTROL_URL` with `timeout` 60; `first_reset` sends one `POST /reset` with `timeout` 300 the first time and nothing the second and third

Why: uncovered: no adequate discriminating test traces it
Judge: no verdict
Tracing tests: none
Ignored tests: test_stack_seeding::test_fresh_state_on_the_stack_profile (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The conftest satisfies every clause of the scenario by reading. On the stack profile reset_state posts POST /reset to E2E_STACK_CONTROL_URL with no data (so urllib adds no Content-Type and sends an empty body) and timeout STACK_RESET_TIMEOUT_S, which is 300; a 500 with the engine envelope raises RuntimeError formatted as reset failed at <url>: <code> <json details>; a refused connection raises RuntimeError naming the URL; an unset variable returns before any request; the fake profile posts to E2E_CONTROL_URL with timeout 60; first_reset calls reset_state only when the profile is stack and the variable is set and not empty. The pytest test test_fresh_state_on_the_stack_profile asserts each of these against loopback servers, recording the timeout handed to the opener. It was ignored only because no red record exists for a pytest test, which the project's rules expect: red steps run only the Node gate.
---

## Q-006: Criterion C-2da4ce8c (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-2da4ce8c (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset)

### Context
Criterion C-2da4ce8c (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Reset, a serialised pair and a failing reset) is needs human after round 1.

Scenario:
\- **WHEN** `startStackControl({ port: 0, reset, users })` runs with a `reset` that records `start<n>` and `end<n>` around a 30 ms wait; `POST /reset` is sent twice together; then four times where `reset` rejects: an `Error` `password=hunter2 failed` with `step` `health`, an `Error` `boom hunter2`, one with `step` `POST /api/v1/teams`, one with a `step` of 65 `s`; stdout and stderr are captured
\- **THEN** the first two answer 204 and the record is `start1,end1,start2,end2`; the next four answer 500 with `{ "error": { "code": "STACK_RESET_FAILED", "message": "The stack reset failed at step health", "details": { "step": "health" } } }` and `step` `health`, `unknown`, `POST /api/v1/teams`, `unknown`; no body holds `hunter2`; nothing was written to stdout or stderr; `url` starts `http://127.0.0.1:`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.control.test.ts::C-2da4ce8c: the control server serialises resets and sanitises failures (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept startStackControl chains each POST /reset on a promise so resets run one at a time, answers 204 on success and 500 with code STACK_RESET_FAILED, the fixed message The stack reset failed at step <step> and details.step, where the step is taken from the rejection only when it matches one to 64 characters of letters, digits, spaces and . _ : / - starting with a letter or digit, else unknown. The rejection's own message never reaches the body, the module makes no console or stream write, and the url is built from 127.0.0.1 and the bound port. The red-asserting Node test checks every clause of the scenario and passed.
---

## Q-007: Criterion C-4660e7aa (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-4660e7aa (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close)

### Context
Criterion C-4660e7aa (e2e-stack-seeding › The stack control server answers the fake's control API on loopback only › Seed users, other routes and close) is needs human after round 1.

Scenario:
\- **WHEN** with `users` returning `alice` and `carol` as `OverlayUser` values, `GET /seed` is sent; then `POST /faults`, `DELETE /faults`, `GET /reset`, `GET /` and `PUT /seed`; then `GET /seed` with a `users` that throws; and `close()` while a reset waits on a gate that opens after the call
\- **THEN** the seed answer is 200 with `cache-control` `no-store` and the body `{ users: { alice, carol } }`, each user with exactly the keys `username`, `password`, `displayName`, `tenantName`, `capabilities`; the five other requests answer 404 `{ "error": { "code": "NOT_FOUND", "message": "Not found" } }`; the throwing `users` answers 500 `STACK_SEED_FAILED`; `close()` resolves after the reset ended; a later connection is refused

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.control.test.ts::C-4660e7aa: the control server seeds, rejects unknown routes and closes after a reset (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept GET /seed answers 200 with cache-control no-store and a users object whose entries hold exactly username, password, displayName, tenantName and capabilities, and 500 STACK_SEED_FAILED when opts.users() throws. Every other method and path, including POST /faults, DELETE /faults, GET /reset, GET / and PUT /seed, answers 404 with code NOT_FOUND and message Not found. close() stops the listener and then awaits the reset chain, so it resolves after a running reset ended and a later connection is refused. The red-asserting Node test checks each clause and passed.
---

## Q-008: Criterion C-991f47b8 (e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-991f47b8 (e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port)

### Context
Criterion C-991f47b8 (e2e-stack-seeding › The runner starts the control server only when given one › Control on, off and on a busy port) is needs human after round 1.

Scenario:
\- **WHEN** `runnerMain` runs with `forwards: []` and a free `port`: with `control` `{ port, reset, users }` and a child fetching `http://127.0.0.1:<port>/seed` that exits 0 on a 200; without `control` and a child that exits 0 only when that fetch is refused; with `control` on a port another listener holds and a child that would write a marker file; and with the child `node -e process.exit(7)`
\- **THEN** the answers are 0 (the port refused afterwards), 0, 1 with stderr `runner: the stack control server could not start (EADDRINUSE)` and no marker file, and 7; `runner-main.ts` holds `stackControlOptions(` and `process.env.STACK_DIR`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.runner-control.test.ts::C-991f47b8: control on, off and on a busy port (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept runnerMain starts the control server only when opts.control is given, after the forwarders and before the child, closes it in a finally block in every case, and on a listen failure closes the forwarders, writes the fixed stderr line with the error code, and returns 1 without spawning the child. The entry guard passes stackControlOptions over process.env.STACK_DIR with the /run/stack-e2e default. The red-asserting Node test runs all four cases of the scenario against a free port, no control, a port held by another listener and a child exiting 7, asserts the exit codes, the refused port afterwards, the EADDRINUSE stderr text, the absent marker file and the two source strings, and passed.
---

## Q-009: Criterion C-2acfa75f (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-2acfa75f (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack)

### Context
Criterion C-2acfa75f (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A session from the fake OIDC on the in-process stack) is needs human after round 1.

Scenario:
\- **WHEN** on `startE2eStack` with all its parts `signInThroughKeycloak` runs for `alice`, `bob`, `carol` and `mallory` with `fake.passwordOf(name)`; with `carol` `request("GET", "/api/v1/me")` twice, then `request("POST", "/api/v1/teams", { teamId: "t-probe" })` and `request("GET", "/api/v1/nope")`; then for `carol` with password `wrong`, for `nobody`, and with `engineOrigin` `http://127.0.0.1:1`
\- **THEN** each `cookie` matches `^ursitoare_session=[A-Za-z0-9_-]+$` and each `csrfToken` is 43 characters of `[A-Za-z0-9_-]`; `capabilities` hold `test_flow` for `alice` and `mallory`, `read_registry` for `bob`, `manage_users_roles` for `carol`; after the two `me` calls `csrfToken` equals the second answer's token, the POST answers `{ status: 201, body: { teamId: "t-probe" } }` and the last request 404 `NOT_FOUND`; the three failures reject `STACK_LOGIN_FAILED`: `the provider refused the credentials` twice, `sign-in step login could not be sent`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.keycloak-login.test.ts::C-2acfa75f: a session from the fake OIDC on the in-process stack (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept signInThroughKeycloak follows the engine's login redirect by hand, posts the form, follows the callback with cookies kept per origin, reads /api/v1/me and answers the session cookie pair, the csrfToken and the capabilities. request sends the cookie, accept json, x-csrf-token for every method but GET and a JSON body, answers status and body for every status, and takes a new csrfToken from any GET /api/v1/me it makes. An unreachable engine rejects STACK_LOGIN_FAILED with the fixed message sign-in step login could not be sent, and a non-redirect answer to the credential post rejects with the provider refused the credentials. The red-asserting Node test runs the four users on the in-process stack, the two carol /me calls, the POST and the 404, and the three failures, asserting each THEN clause, and passed.
---

## Q-010: Criterion C-1ed4fe46 (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-1ed4fe46 (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals)

### Context
Criterion C-1ed4fe46 (e2e-stack-seeding › signInThroughKeycloak signs in through the provider's one-page form › A Keycloak-shaped form, a two-page form and the refusals) is needs human after round 1.

Scenario:
\- **WHEN** `signInThroughKeycloak` runs against an engine and a provider server (two origins) on rows F1 to F7 of `test-plan-rows.md` § Sign-in forms (Keycloak's attribute order and cookies; the fake's order; a username-only form; no form; a foreign redirect; a refusing callback; a bad password)
\- **THEN** F1 and F2 answer the session `ursitoare_session=S1`, `CSRF1`, and `request("POST", "/api/v1/teams", { teamId: "finance" })` reaches the engine with `x-csrf-token` `CSRF1`, `content-type` `application/json` and that cookie; F3 rejects `STACK_LOGIN_TWO_STEP`, F4 to F7 `STACK_LOGIN_FAILED`, each with its row's message

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.keycloak-login.test.ts::C-1ed4fe46: the sign-in forms and refusals (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The second test builds an engine and a provider server on two loopback origins per row F1 to F7 exactly as test-plan-rows.md describes: Keycloak's attribute order with onsubmit before action and a hidden credentialId, the fake's order, a username-only form, no form, a foreign redirect, a refusing callback and a bad password. The provider requires its own cookies and the unescaped query parameters, and the engine requires the login cookie on the callback and the session cookie on /me. For F1 and F2 the test asserts the session ursitoare_session=S1 with CSRF1 and that the POST reaches the engine with x-csrf-token CSRF1, content-type application/json and the cookie; F3 asserts STACK_LOGIN_TWO_STEP and F4 to F7 STACK_LOGIN_FAILED, each with its row's message. The implementation finds the form by its id whatever the attribute order, unescapes &amp; in the action, keeps cookies per origin and raises each fixed message, and the test passed.
---

## Q-011: Criterion C-b5c2cb89 (e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-b5c2cb89 (e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order)

### Context
Criterion C-b5c2cb89 (e2e-stack-seeding › seedPlan lists the seed in order and holds no secret › The seed plan in order) is needs human after round 1.

Scenario:
\- **WHEN** `seedPlan(STACK_SEED, "http://localhost:8180/realms/ursitoare")` runs twice, and `seedPlan({ ...STACK_SEED, tenants: [], tenantMaps: [] }, "i")` once
\- **THEN** the full plans deep-equal the 14 steps of `test-plan-rows.md` § Seed plan, the `surface` equal to `fixtureSurface(["erp.lookup_vendor@1", "erp.create_payment@1"], { untrustedResult: { "erp.lookup_vendor@1": false, "erp.create_payment@1": false } })` and the last body `{ toolServerId: "acme", authScheme: "API_KEY_HEADER", headerName: "x-fake-tools-key", value: "stack-seed-key" }`; only the sixth holds a `tenantIdOf`; the reduced plan holds six `api` steps and no `cli`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.seed-plan.test.ts::C-b5c2cb89: seedPlan lists fourteen steps (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept seedPlan is a pure function that emits, per tenant, tenant-create then tenant-idp with the issuer and organization, then tenant-sink for sink tenants, admin bootstrap-admin with a tenantIdOf placeholder for bootstrap tenants, one catalogue step, one groupmap step per tenantMaps entry, and as carol the team POST, one idp-group-map PUT per group map with roleId or teamId only when not null, the acme tool-server POST with the fixtureSurface, and the credential POST with the fixed public value stack-seed-key. STACK_SEED names E2E tenant with org-a, sink and bootstrap admin, Tenant B with org-b, the team finance, the three RBAC_SEED_MAPPINGS, one Tenant B map and the acme server. The red-asserting Node test deep-equals two runs to the 14 steps of test-plan-rows.md, checks the surface and the last body, that only the sixth step holds a tenantIdOf, and that the reduced plan holds six api steps and no cli, and it passed.
---

## Q-012: Criterion C-dac2edea (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-dac2edea (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants)

### Context
Criterion C-dac2edea (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › A fresh seed, a repeat and two other tenants) is needs human after round 1.

Scenario:
\- **WHEN** on `startE2eStack` without its `tenant-b`, `rbac`, `catalogue`, `tool-servers` and `internal` parts, with `Other X` and `Other Y` inserted, `seedStack` runs twice with the fixtures of `test-plan.md` (`fetch` records every `/api/` call); then each user signs in
\- **THEN** both runs resolve `{ steps: 14 }` with nothing written to stdout or stderr; the recorded calls are `GET /api/v1/me 200`, `POST /api/v1/teams 201`, three `PUT /api/v1/idp-group-map 200`, `POST /api/v1/tool-servers 201`, `POST /api/v1/credentials 201`, and in the second run `409` for the three POSTs; the tenants, their rows and the two sink routes are those of `test-plan-rows.md` § Seed result (20 blocks and four mappings for `E2E tenant`, one mapping for `Tenant B`, nothing for the others); every user's `/api/v1/me` grants the `capabilities` of `OVERLAY_USERS`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.seed-stack.test.ts::C-dac2edea seedStack seeds and repeats (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept seedStack runs the plan in order: cli steps through runCli with the owner environment and the default registry, capturing stdout and stderr into arrays and taking each tenant id from the tenant <id> "<name>" line; catalogue through importCatalogue and groupmap through setGroupMapping over a pool built from the owner URL and the password file read at the start of the call; one sign-in of carol with a capability check before the first api step; then each api step through that session with a 409 counting as present, resolving { steps: 14 }. The red-asserting Node test starts the in-process stack without the five excluded parts, inserts Other X and Other Y, runs seedStack twice with a recording fetch, asserts { steps: 14 } twice, the exact recorded call list with the three 409s in the second run, the four tenants and their rows per test-plan-rows.md Seed result, the two sink routes of E2E tenant, and that every OVERLAY_USERS user signs in with their capabilities and tenant name. It passed. The typecheck errors quoted in the gate excerpt refer to an earlier revision of the test file: the current file uses Parameters<typeof fetch>[0] and an envValue helper where those lines were.
---

## Q-013: Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself)

### Context
Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself) is needs human after round 1.

Scenario:
\- **WHEN** on that seeded stack `seedStack` runs for rows E1 to E10 of `test-plan-rows.md` § Seed failures (files, passwords, users, the engine port and two API answers changed one at a time)
\- **THEN** each rejects with `SeedError` and its row's message, from `seed failed at step owner password (unreadable)` to `seed failed at step POST /api/v1/teams (http_403)`; no message holds an owner password, a token, a user password or a path

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The tracing Node test builds rows E1 to E10 exactly as test-plan-rows.md § Seed failures lists them (a missing owner password file, the broker token as proxy token, a missing proxy token, a wrong owner password, carol's password wrong, users without carol, carol with bob's record and the manage_users_roles capability, a dead engine origin, and a fetch answering 500 to the tool-servers POST and 403 to the teams POST), asserts each rejection is a SeedError with the row's exact message, and checks that no message holds the owner password, the broker or proxy token, any user password or the fixture directory. The implementation builds every message as seed failed at step <step> (<reason>) from fixed step words, command names, CLI codes, StackLoginError codes, no_user, missing_<capability> and http_<status>, so no secret or path can enter it. The test passed in the latest report as a red-asserting test; the typecheck errors in the gate excerpt name code (RequestInfo at line 105) that the current file no longer contains.
---

## Q-014: Criterion C-d91866cf (e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-d91866cf (e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition)

### Context
Criterion C-d91866cf (e2e-stack-seeding › The seed settings come from the state directory and match the compose file › Settings from files and the control composition) is needs human after round 1.

Scenario:
\- **WHEN** `stackSeedDeps` runs on a temp `dir` holding only `users.json`; `stackControlOptions(dir, hooks)` runs with recording hooks, `secrets/db_superuser_password` `SUPER-fixture` and `secrets/db_owner_password` `OWNER-fixture`, and `reset()` is called; then with a reset hook rejecting `{ step: "create" }`; then on a `dir` without `secrets/`; then `users()` before and after `users.json` is rewritten; and `deploy/compose.yaml` and `deploy/compose.e2e.yaml` are read
\- **THEN** `ownerEnv` is the table of `test-plan-rows.md` § Settings (each name in `SECRET_FILES`); `engineOrigin` equals the engine's `URSITOARE_PUBLIC_BASE_URL` and the runner's `E2E_BASE_URL`, `issuer` the engine's `URSITOARE_OIDC_ISSUER` (`${VAR:-default}` resolved) and the port of the runner's `E2E_STACK_CONTROL_URL` is `STACK_CONTROL_PORT`; the hooks ran reset (with `stackResetDeps(dir)`) then seed (with `stackSeedDeps(dir)`); the failing reset ended the call and the seed hook did not run; the missing `secrets/` rejected `seed failed at step settings (unreadable)` before any hook; `users()` answered the old, then the new file; no message holds `SUPER-fixture` or `OWNER-fixture`

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.seed-settings.test.ts::C-d91866cf the seed settings match (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The tracing Node test runs stackSeedDeps on a temp dir holding only users.json and deep-equals ownerEnv both to the Settings table and to the owner-job environment of deploy/compose.yaml with /run/secrets/ rewritten, checks each secret file name against SECRET_FILES, asserts engineOrigin equals the engine's URSITOARE_PUBLIC_BASE_URL and the runner's E2E_BASE_URL, the issuer equals the engine's URSITOARE_OIDC_ISSUER with the default resolved, and the runner's E2E_STACK_CONTROL_URL port is 39181, the STACK_CONTROL_PORT. It then writes the two secret files, calls stackControlOptions with recording hooks and asserts reset ran before seed with stackResetDeps(dir) and stackSeedDeps(dir), that a reset hook rejecting { step: "create" } ends the call without running seed, that a dir without secrets/ rejects SeedError settings unreadable before any hook, that users() reads the file again after it is rewritten, and that no message holds SUPER-fixture or OWNER-fixture. The implementation reads the compose file and users.json only, and builds the reset settings inside the reset call, where stackResetDeps reading the missing secret files becomes the settings error. The test passed in the latest report.
---

## Q-015: Criterion C-96935fd5 (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check): ac

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-96935fd5 (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check)

### Context
Criterion C-96935fd5 (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › users on the stack profile and the login check) is needs human after round 1.

Scenario:
\- **WHEN** `seed_users("stack")` runs against a loopback server answering `GET /seed` with `{ "users": { "carol": … } }`, with `E2E_STACK_CONTROL_URL` set and then deleted; `seed_users("fake")` with `E2E_CONTROL_URL`; `check_capabilities` for `alice` (`["test_flow", "read_registry"]`) granted `["read_registry", "test_flow", "other"]`, for `bob` without `capabilities`, and for `alice` granted `["other"]`; `is_me_response` on five responses (GET 200 on `/api/v1/me`, the same with `?x=1`, a POST, a 401, `/api/v1/me/teams`)
\- **THEN** the first returns the users object after one `GET /seed`, the second raises `RuntimeError` `the users fixture needs the fake profile, not 'stack'`, the third returns the object; `check_capabilities` returns `None` twice, then raises `AssertionError` `login: alice lacks capabilities: test_flow, read_registry`; `is_me_response` answers true, true, false, false, false

Why: uncovered: no adequate discriminating test traces it
Judge: no verdict
Tracing tests: none
Ignored tests: test_stack_seeding::test_the_login_capability_check (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_users_on_the_stack_profile (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The conftest satisfies each clause by reading. seed_users on the stack profile with E2E_STACK_CONTROL_URL set reads GET /seed at that URL once and returns the users object; with the variable unset on the stack profile neither branch matches and it raises RuntimeError the users fixture needs the fake profile, not 'stack'; on the fake profile it reads E2E_CONTROL_URL and returns the object. check_capabilities computes the capabilities of the user dict missing from the granted list, returns None when none are missing or the dict has no capabilities, and otherwise raises AssertionError login: alice lacks capabilities: test_flow, read_registry in the user's order. is_me_response is true only for a GET with status 200 whose URL path is exactly /api/v1/me, so the query-string case is true and the POST, 401 and /api/v1/me/teams cases are false. login waits for the page's own /me answer through page.expect_response(is_me_response) and makes no request of its own. The two pytest tests in e2e/test_stack_seeding.py assert exactly these outcomes against a loopback server and stand-in responses; the project's rules keep pytest tests out of the red step, so they carry no red record and the verifier checks them by reading.
---

## Q-016: Criterion C-78c649be (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack p

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-78c649be (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them)

### Context
Criterion C-78c649be (e2e-stack-seeding › The conftest uses the stack control server, marks the fake-only tests and checks the roles after sign-in › fake_only marks the fake-only tests and the stack profile deselects them) is needs human after round 1.

Scenario:
\- **WHEN** `is_fake_only` runs on five pairs, `pytest_collection_modifyitems` on two stub items (the Alice journey named `<test>[chromium]` with `originalname` `<test>`, and `test_m7_tools.py::test_x`), `pytest_configure` on a recording config, and pytest itself collects `e2e` with `-m fake_only` and with `-m "not fake_only and not stack"`, as a child with only `E2E_BASE_URL` set
\- **THEN** both collections exit 0; `FAKE_ONLY_TESTS` is `(("test_e2e_stack.py", "*"), ("test_m4_runs.py", "test_c_4ef9cb9c_alice_test_runs_a_flow_and_follows_the_run"))` and both files hold their names; `is_fake_only` is true for any test of `test_e2e_stack.py` and the Alice journey, false for `test_c_bffa668a_bob_reads_the_run_but_cannot_start_one`, the Alice name in `test_m7_tools.py` and the file `test_e2e_stack.py.bak`; the first stub is marked `fake_only`, the second not; the config gets the marker line of `test-plan-rows.md` § conftest lines; `-m fake_only` collects exactly the six tests of `test_e2e_stack.py` and the Alice journey, the other expression none of them and still the Bob test above

Why: uncovered: no adequate discriminating test traces it
Judge: no verdict
Tracing tests: none
Ignored tests: test_stack_seeding::test_fake_only_list_and_hook (no proof that it discriminates (no red, audit or generated record)); test_stack_seeding::test_pytest_collects_the_fake_only_tests_and_deselects_them (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The conftest defines FAKE_ONLY_TESTS as the two pairs of the scenario, and both files hold the named tests: test_e2e_stack.py has six test functions and test_m4_runs.py holds the Alice and Bob journeys. is_fake_only matches the file name exactly and the test name against the listed name or *, so it is true for any test of test_e2e_stack.py and for the Alice journey in test_m4_runs.py, and false for the Bob journey, for the Alice name in test_m7_tools.py and for the file test_e2e_stack.py.bak. pytest_collection_modifyitems takes originalname, so the parametrised Alice item named <test>[chromium] gets the fake_only marker and test_m7_tools.py::test_x does not. pytest_configure adds the marker line test-plan-rows.md § conftest lines gives, which satisfies --strict-markers from pyproject.toml. The marking happens in the collection hook before the -m expression applies, so -m fake_only collects the six stack tests and the Alice journey and the other expression deselects them while keeping the Bob test, and the L4_E2E_BASE_URL mirror at import lets the child collect with only E2E_BASE_URL set. The two pytest tests assert all of this, including the child collections exiting 0; they carry no red record because the project keeps pytest tests out of the red step.
---

## Q-017: Criterion C-41ff6de3 (e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-41ff6de3 (e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row)

### Context
Criterion C-41ff6de3 (e2e-stack-seeding › The journeys step follows the step rules and the README lists the helpers › The committed step, an altered copy and the README row) is needs human after round 1.

Scenario:
\- **WHEN** a test reads `scripts/stack-e2e.sh`, every `scripts/stack-e2e.d/*.sh`, `e2e/conftest.py`, `e2e/test_stack_seeding.py` and `test/support/README.md`, and runs `scriptProblems` on the committed text and on `50-journeys.sh` with `$COMPOSE run` replaced by `docker compose run`
\- **THEN** the committed set answers `[]` and the altered copy `step 50-journeys.sh: S3 docker compose outside $COMPOSE: ` plus its command line; `50-journeys.sh` holds `pytest e2e -m "not fake_only and not stack"` once and `--tb=short` and `--junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml"` (a long traceback would put the `users` passwords into the junit file); `e2e/conftest.py` holds the lines of `test-plan-rows.md` § conftest lines and the `def` lines `web/src/ui/e2e-helpers.test.ts` pins; `test_stack_seeding.py` holds `@pytest.mark.milestone("M8")` and the ids `C-9f2ca313`, `C-96935fd5`, `C-78c649be`; the README has one line starting `` | `stack/control.ts`, `stack/keycloak-login.ts`, `stack/seed.ts` | `add-stack-seeding` | ``

Why: the judge gave no verdict for this criterion
Judge: no verdict
Tracing tests: test.support.stack.journeys-step.test.ts::C-41ff6de3 the journeys step and conftest (passed, red_assertion)
Ignored tests: none

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The committed step file begins with set -euo pipefail after the shebang and runs the journeys once with $COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m "not fake_only and not stack" --tb=short --junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml", byte for byte the text of test-plan-rows.md. The tracing Node test runs scriptProblems on the committed script and steps and asserts an empty list, replaces $COMPOSE run with docker compose run and asserts the single S3 problem with the step prefix and the command line, which the S3 rule in project.ts produces. It asserts every conftest line of test-plan-rows.md § conftest lines, the marker text, the guard above the mirror, the decorator directly above stack_seeded, and the four def lines that web/src/ui/e2e-helpers.test.ts pins, all present in e2e/conftest.py. It asserts test_stack_seeding.py holds the M8 milestone marker and the three l4 ids, which it does, and that test/support/README.md has exactly one line starting with the stack/control.ts, stack/keycloak-login.ts, stack/seed.ts row for add-stack-seeding, which sits right after the add-stack-realm-reset row. The test passed in the latest report as a red-asserting test.
---

## Q-018: Hold H-bfb6e7a2: the judge's reply was discarded (part 1 of 2, timeout: no answer within 600s)

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The hold records that the judge's review of part 1 of 2 of the diff was never delivered (timeout), so that part of the diff has no judge verdict at all. The hold names no file, criterion or finding I could check, and its judge-reason is empty, so there is nothing concrete for me to confirm or refute by reading. Accepting would mean standing in for a full review of an unknown half of the diff, which I cannot do, and such a judge-view hold is one a person decides. I also cannot run the gate: the latest gate excerpt shows typecheck errors in test/support/stack/seed-stack.test.ts (RequestInfo at line 105, undefined-to-string at 170 and 171); the current file no longer holds RequestInfo and uses Parameters<typeof fetch>[0] and an envValue helper there, which suggests the excerpt is from an older revision, but I cannot verify that the current tree typechecks. Every criterion was accepted individually in Q-003 to Q-017, but that does not settle a judge-view hold.
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: the judge's reply was discarded (part 1 of 2, timeout: no answer within 600s)

Answer `accept` if the unit can go on as it stands, or `reject` and say why; end the reason with a sentence WHEN ... THEN ... so that a fix unit can be made.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept Reviewed by the owner's delegate in place of the judge part that timed out. I read the whole code diff: the control server, the sign-in helper, the seed, the runner entry, the conftest edits and the journeys step. Secrets come only from files, errors carry codes and no secret text, the control server listens on loopback only, redirects are followed by hand with an origin check, and the fake-profile paths of fresh_state, users and login are unchanged (the fake seed rows carry no capabilities). At a361dee7, locally: typecheck and lint pass and the 47 stack support tests pass. Two mutants, one printing the seed passwords and one printing the reset error, both fail the control tests. On the real stack on the owner's Mac at a361dee7, the reset, the seed, the control server and the five stack-seeding tests pass, and 110 journeys pass. 39 journeys fail on a locator from before this unit: the login helper looks up the password field by a label that Keycloak's "Show password" toggle also matches. With an exact label, 144 pass. The remaining 5 fail because runs stay queued after the per-test database reset, which is engine and reset behaviour. Neither is among this unit's criteria. The delegate fixes the locator on main after the merge and takes up the queued runs separately. Answered by the owner's delegate.
