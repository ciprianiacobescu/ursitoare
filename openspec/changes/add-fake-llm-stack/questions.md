# Questions — add-fake-llm-stack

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
| Q-001 | answered | none | verdict | Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself): accept as satisfied? |
| Q-002 | answered | none | verdict | Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean): accept as satisfied? |
| Q-003 | answered | none | verdict | Criterion C-82c6f077 (stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close): accept as satisfied? |
<!-- l4:index:end -->

---

## Q-001: Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself)

### Context
Criterion C-5f0e0f91 (e2e-stack-seeding › seedStack seeds through the owner commands, the owner pool and the API › Each failing step names itself) is needs human after round 1.

Scenario:
\- **WHEN** on that seeded stack `seedStack` runs for rows E1 to E10 of `test-plan-rows.md` § Seed failures of that change (files, passwords, users, the engine port and two API answers changed one at a time)
\- **THEN** each rejects with `SeedError` and its row's message, from `seed failed at step owner password (unreadable)` to `seed failed at step POST /api/v1/teams (http_403)`; no message holds an owner password, a token, a user password or a path

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test.support.stack.seed-stack.test.ts::C-5f0e0f91 seedStack failures name steps (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is a restated scenario of the archived change add-stack-seeding and is held by the frozen test C-5f0e0f91 seedStack failures name steps, which the gate ran and passed. That test runs seedStack over the ten rows E1 to E10 with one dependency changed each time, asserts that each attempt rejects with a SeedError, asserts that the message equals the row's text from seed failed at step owner password (unreadable) to seed failed at step POST /api/v1/teams (http_403), and checks through assertNoSecret that no message holds the owner password, the broker or proxy token, any user password or the fixture directory path. Every clause of the THEN is asserted, so the criterion is satisfied as it stands; the missing red record is explained by the test being frozen, not written by this unit.
---

## Q-002: Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean)

### Context
Criterion C-5e7430ac (stack-overlay › The e2e overlay changes only what the stack run needs › The committed overlay merged over the committed base is clean) is needs human after round 1.

Scenario:
\- **WHEN** `mergeCompose(readCompose(), readOverlay())` runs on the committed files (`test-plan-data.md` of the archived change `add-stack-overlay`)
\- **THEN** `overlayProblems` answers `[]`; `name` is `ursitoare-e2e`; the services are `ursitoare`, `owner-job`, `postgres`, `keycloak`, `mintkey-broker`, `mintkey-proxy`, `mintkey-vault`, `fakes`, `runner`; no service has `ports`; the 15 `secrets` equal `SECRET_FILES.map((f) => f.name)` in order, each `file` `../.stack-e2e/secrets/<name>`

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test.support.stack.overlay.test.ts::C-5e7430ac the committed overlay merged (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-5e7430ac the committed overlay merged, which the gate ran and passed. That test merges the committed overlay over the committed base, asserts that overlayProblems answers an empty list, that name is ursitoare-e2e, that the services are the nine named in order, that no service has a ports key, and that the secrets keys equal SECRET_FILES names in order with each file at ../.stack-e2e/secrets/<name>. Every clause of the THEN is asserted, so the criterion is satisfied as it stands; the missing red record is explained by the test being frozen, not written by this unit.
---

## Q-003: Criterion C-82c6f077 (stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close): accept as satisfied?

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier
- **Criteria:** C-82c6f077 (stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close)

### Context
Criterion C-82c6f077 (stack-overlay › The fakes sit behind one TLS front that routes by Host or server name › Routing, streaming, a dead upstream and close) is needs human after round 1.

Scenario:
\- **WHEN** `fakeRoute` runs on the 9 rows of `test-plan.md` § fakeRoute, and `startStackFakes({ certFile, keyFile, port: 0 })` with a leaf for `FAKE_HOSTS` receives the calls of rows F1 to F6 (both plans are those of the archived change `add-stack-overlay`), then `close()` runs
\- **THEN** each row answers as its cell says (F1 200 with `headers.host` `echo.fake.test`; F2 404 `{"error":"not_found"}`; F3 421 `{"error":"misdirected_request"}`; F4 `bodySha256` `ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad`; F5 `one` before `two`; F6 502 `{"error":"bad_gateway"}`); after `close()` a connection to the port is refused

Why: uncovered: no adequate discriminating test traces it
Judge: pass
Tracing tests: none
Ignored tests: test.support.stack.fakes-main.test.ts::C-82c6f077 the fakes sit behind one TLS front (no proof that it discriminates (no red, audit or generated record))

Answer `accept` if the criterion is satisfied as it stands, or `reject` and say why.
To set the check the fix must pass, end the reason with one sentence WHEN <the situation> THEN <the behaviour you expect>, with WHEN and THEN in capitals: it becomes a scenario of the fix unit. Without one, the fix is checked against the scenario above as it is written.

### Options
1. accept
2. reject: <reason>, then WHEN ... THEN ... to set the check

### Answer
<!-- write below this line -->
accept The criterion is a restated scenario of the archived change add-stack-overlay and is held by the frozen test C-82c6f077 the fakes sit behind one TLS front, which the gate ran and passed. That test runs fakeRoute on the nine rows, starts startStackFakes with a leaf for FAKE_HOSTS on port 0 and checks F1 (200 with headers.host echo.fake.test), F2 (404 not_found), F3 (421 misdirected_request), F4 (the bodySha256 of abc), F5 (one streamed before two) and F6 (502 bad_gateway), then closes the front and asserts that a connection to its port is refused. Every clause of the THEN is asserted, so the criterion is satisfied as it stands; the missing red record is explained by the test being frozen, not written by this unit.
