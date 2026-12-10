# Questions — add-web-llm-models-fix-1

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
| Q-001 | answered | 1.1 | ambiguous | Update stale e2e test for the two-table Models page |
<!-- l4:index:end -->

---

## Q-001: Update stale e2e test for the two-table Models page

- **Status:** answered
- **Escalated by:** the delegate (claude-fable-5-1 via claude-code): The failing test e2e/test_l4_c_3f0f69a0.py is a harness-generated frozen test of the base unit (add-web-llm-admin, criterion C-3f0f69a0). Its step 2 asserts for edit_profile alone one visible table (strict get_by_role("table")), zero textboxes and zero comboboxes. This unit's spec (specs/web-llm/spec.md line 36) requires, with edit_profile, the table "Model alias list" and the form "Add model alias" with text fields and a Provider select, so no production-code change can make both hold. design.md § Frozen tests claims no frozen test changes and that U70's browser tests stay byte-equal, which this failure shows is wrong. Resolving it means a person editing another unit's frozen test (or re-scoping the spec); an answer cannot name a frozen path and no clarifier suggestion is attached to accept, so only a person can decide which of the two implementer options (or another) to commit.
- **Blocking tasks:** 1.1
- **Kind:** ambiguous
- **Asked:** 2026-12-10T20:19Z by claude-sonnet, run r-20261210T1755Z-ca55, task 1.1

### Context
e2e/test_l4_c_3f0f69a0.py (base unit) expects one table and no textboxes for edit_profile alone. This unit adds the alias table and the alias form (edit_profile), so the test no longer matches the spec. A person must commit the test change.

### Options
1. Scope the table locator to name='Provider list' and relax the textbox/combobox count-0 assertions
2. Scope those assertions to the Providers section only

### Harness notes
Harness note: the verifier recorded these failures for the tests of this task's findings:
test_l4_c_3f0f69a0::test_models_follows_capabilities[chromium] (assertion, e2e):
  >       expect(page.get_by_role("table")).to_be_visible()
  E       AssertionError: Locator expected to be visible
  E       Actual value: None
  E       Error: strict mode violation: get_by_role("table") resolved to 2 elements:
  E           1) <table class="ui-table">…</table> aka get_by_role("table", name="Provider list")
  E           2) <table class="ui-table">…</table> aka get_by_role("table", name="Model alias list")
  E       Call log:
  e2e/test_l4_c_3f0f69a0.py:51: AssertionError

Harness note: the previous attempt of this task was rejected: nothing changed: the guard put back every edit (e2e/test_l4_c_3f0f69a0.py)

### Answer
<!-- write below this line -->
Resolved by a person commit, 7ce9ff86 on this branch (the owner's delegate): option 2, scoped to the Providers section. The generated browser test of C-3f0f69a0 now looks inside the region "Providers" for its step 1 textbox and its step 2 checks (the table "Provider list" visible, no textbox and no combobox in that region). That is what C-3f0f69a0 asks ("the provider controls only for manage_credentials"); the alias table and the "Add model alias" form that this unit adds for edit_profile (specs/web-llm/spec.md:36) are outside that region. No assertion was removed. Checked on a private e2e stack at 76721750: as frozen the test fails at line 51 (strict mode, 2 tables) as in CI; edited it passes; with the register form forced on for edit_profile alone it fails (4 textboxes in Providers); the M9 models and aliases browser files pass (11 passed). Task 1.1 needs no code or test edit: run the gates, and change no file unless a gate still fails.
