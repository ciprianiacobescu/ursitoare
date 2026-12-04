# Questions — add-fake-llm-cassettes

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
| Q-001 | open | 2.1 | technical | test/support/fake-llm/sanitise.test.ts:47 |
<!-- l4:index:end -->

---

## Q-001: test/support/fake-llm/sanitise.test.ts:47

- **Status:** open
- **Blocking tasks:** 2.1
- **Kind:** technical
- **Asked:** 2026-12-04T21:56Z by deepseek-free, run r-20261204T2050Z-22ab, task 2.1

### Context
Line 47 asserts sanitise(S1, []) === S1, but S1 contains id/request_id/organization/account keys with string values and msg_/req_/chatcmpl-/resp_ tokens. The requirement says sanitise replaces those string values and id-shaped tokens regardless of secrets, and Z2 in the same file asserts that sanitise('{"id" : 5, "id":null, "id": "x\\"y", "account":{"id":"z"}}', []) does redact ids with empty secrets. The plan's Z3 says sanitise(text, []) (an undefined plain text), not sanitise(S1, []). So a spec-compliant implementation returns S1_SANITISED here, not S1, and line 47 can never pass alongside Z1/Z2.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `test/support/fake-llm/sanitise.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-fake-llm-cassettes`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised(S1, []), S1_SANITISED);`
2. Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised('{"a":"b"}', []), '{"a":"b"}');`
3. Edit `test/support/fake-llm/sanitise.test.ts`: delete line 47 `assert.equal(sanitised(S1, []), S1);`

### Clarifier suggestion
Edit `test/support/fake-llm/sanitise.test.ts`: replace line 47 `assert.equal(sanitised(S1, []), S1);` with `assert.equal(sanitised(S1, []), S1_SANITISED);`

### Answer
<!-- write below this line -->
