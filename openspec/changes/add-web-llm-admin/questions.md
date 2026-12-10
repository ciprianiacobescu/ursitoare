# Questions — add-web-llm-admin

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
| Q-001 | accepted | 3.1 | technical | web/src/llm/calls.test.ts:104, 151 and 373 contradict the Interfaces and the test plan |
<!-- l4:index:end -->

---

## Q-001: web/src/llm/calls.test.ts:104, 151 and 373 contradict the Interfaces and the test plan

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-10T14:52Z by hy4, run r-20261210T1335Z-e7bd, task 3.1

### Context
The frozen red test asserts { ok: VIEW1 } (line 104), { ok: 1 } (line 132) and { ok: 2 } (line 151) as the resolved values of registerProvider/storeProviderKey/rotateProviderKey, but its settled() helper (lines 32-39) unwraps the ok field before returning, and the spec, design Interfaces (Promise<ProviderView> / Promise<number>) and test-plan-calls.md C1-C3 require the parsed view/keyVersion directly. Independently, line 373 asserts ROWS.length === 30 while the ROWS table holds 29 entries (E1-E19 plus ten E20 rows), so the E test cannot pass even once registerLlmMessages() and llmErrorMessage() are implemented.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `web/src/llm/calls.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-web-llm-admin`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `web/src/llm/calls.test.ts`: replace `{ ok: VIEW1 }` with `VIEW1` (line 104), `{ ok: 1 }` with `1` (line 132), `{ ok: 2 }` with `2` (line 151), and `assert.equal(ROWS.length, 30, "E1 to E20 hold 30 rows")` with `assert.equal(ROWS.length, 29, "E1 to E20 hold 29 rows")` (line 373).

### Clarifier suggestion
Edit `web/src/llm/calls.test.ts`: replace `{ ok: VIEW1 }` with `VIEW1` (line 104), `{ ok: 1 }` with `1` (line 132), `{ ok: 2 }` with `2` (line 151), and `assert.equal(ROWS.length, 30, "E1 to E20 hold 30 rows")` with `assert.equal(ROWS.length, 29, "E1 to E20 hold 29 rows")` (line 373).

### Answer
<!-- write below this line -->
