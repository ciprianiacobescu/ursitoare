# Questions — add-llm-base-path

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
| Q-001 | accepted | 1.1 | technical | src/llm/provider-schema.db.test.ts:119 (C-297bfcb9) asserts ten columns; migration 0645 makes eleven |
| Q-002 | accepted | 5.1 | technical | src/llm/provider-region.db.test.ts line 48: regionOf queries nonexistent column id |
<!-- l4:index:end -->

---

## Q-001: src/llm/provider-schema.db.test.ts:119 (C-297bfcb9) asserts ten columns; migration 0645 makes eleven

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 1.1
- **Kind:** technical
- **Asked:** 2026-12-10T09:00Z by deepseek-free, run r-20261210T0811Z-51ea, task 1.1

### Context
The frozen test `src/llm/provider-schema.db.test.ts::C-297bfcb9 migration 0630 stores providers and constrains them` asserts at lines 119-130 that the `llm_provider` column list is exactly `kind`..`tenant_id` (ten columns). Task 1.1 requires creating `src/db/migrations/0645_llm_provider_settings.sql`, which adds `base_path`, and the new red test `C-af06918b` asserts eleven columns with `base_path` first. The red step could not edit the old test in place because the task named it `Migration 0630...` (capital M) while the actual test name is lowercase `migration 0630...`; the red ledger records it was left unedited and must change in green. Green may not modify test files, so with the migration either this frozen test fails (ten vs eleven) or the new test fails. The file must be unfrozen so the expected list can gain `base_path`.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/provider-schema.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-base-path`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/provider-schema.db.test.ts`: at line 120 add `"base_path",` as the first element of the expected column list, making it `["base_path", "kind", "llm_provider_id", "local", "no_key_needed", "origin", "region", "registered_at", "registered_by", "state", "tenant_id"]`.
2. Unfreeze `src/llm/provider-schema.db.test.ts` for this task so green may add `base_path` to its expected column list.

### Harness notes
Harness note: the previous attempt of this task was rejected: green broke existing tests: src.llm.provider-schema.db.test.ts::C-297bfcb9 migration 0630 stores providers and constrains them, test.support.crash.counter.test.ts::C-ffd3df2c: a fault kills the counter child once and the workflow completes after restart; failed again on a re-run (L4-IMP-105): src.ll
AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
E2eStackError: Part failed: database

### Clarifier suggestion
Edit `src/llm/provider-schema.db.test.ts`: at line 120 add `"base_path",` as the first element of the expected column list, making it `["base_path", "kind", "llm_provider_id", "local", "no_key_needed", "origin", "region", "registered_at", "registered_by", "state", "tenant_id"]`.

### Answer
<!-- write below this line -->

---

## Q-002: src/llm/provider-region.db.test.ts line 48: regionOf queries nonexistent column id

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-10T11:22Z by claude-sonnet, run r-20261210T0903Z-8d10, task 5.1

### Context
regionOf runs `SELECT region FROM ursitoare.llm_provider WHERE id = 'fake_llm'`. The column is `llm_provider_id` (migration 0630), so the query fails with 42703 before any G1 assertion about the region can pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/llm/provider-region.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-llm-base-path`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/llm/provider-region.db.test.ts`: in `regionOf` (line 48) change `WHERE id = 'fake_llm'` to `WHERE llm_provider_id = 'fake_llm'`

### Clarifier suggestion
Edit `src/llm/provider-region.db.test.ts`: in `regionOf` (line 48) change `WHERE id = 'fake_llm'` to `WHERE llm_provider_id = 'fake_llm'`

### Answer
<!-- write below this line -->
