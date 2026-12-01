# Questions — add-keycloak-realm-followup-1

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
| Q-001 | accepted | 1.1 | technical | test/deploy/realm-template.test.ts:198 expected first user lacks requiredActions |
<!-- l4:index:end -->

---

## Q-001: test/deploy/realm-template.test.ts:198 expected first user lacks requiredActions

- **Status:** accepted
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-11-30T18:43Z by deepseek-free, run r-20261130T1738Z-fc58, task 1.1

### Context
At line 217 C-998a2d20 asserts `JSON.parse(readRealmTemplate())` is strictly deep-equal to an `expected` object whose `users[0]` (lines 198-203) has no `requiredActions`. The new red test test/deploy/realm-first-password.test.ts (C-834fdff6) and the proposal require the committed deploy/keycloak/import/ursitoare-realm.json first user to carry `requiredActions: ["UPDATE_PASSWORD"]`. No template can satisfy both assertions, and green may not change test files, so the existing expected object is stale and must be updated in this task.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/deploy/realm-first-password.test.ts`, `test/deploy/realm-template.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-keycloak-realm-followup-1`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/deploy/realm-template.test.ts`: in the `expected` object's `users[0]` (line 198), add `requiredActions: ["UPDATE_PASSWORD"],` after `enabled: true,` (line 200).
2. Keep the existing expected object unchanged and leave C-834fdff6 unimplemented.

### Harness notes
Harness note: the previous attempt of this task was rejected: green broke existing tests: test.deploy.realm-template.test.ts::C-998a2d20 the committed template is the realm of the test plan; failed again on a re-run (L4-IMP-105): test.deploy.realm-template.test.ts::C-998a2d20 the committed template is the realm of the test plan
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:

### Clarifier suggestion
Edit `test/deploy/realm-template.test.ts`: in the `expected` object's `users[0]` (line 198), add `requiredActions: ["UPDATE_PASSWORD"],` after `enabled: true,` (line 200).

### Answer
<!-- write below this line -->
