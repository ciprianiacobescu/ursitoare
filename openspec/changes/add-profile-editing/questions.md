# Questions — add-profile-editing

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
| Q-001 | open | 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1 | ambiguous | Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0676 stores alias grants and constrains them" conflict |
| Q-002 | open | 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1 | ambiguous | Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0670 stores aliases, profiles and pins and constrains them" conflict |
<!-- l4:index:end -->

---

## Q-001: Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0676 stores alias grants and constrains them" conflict

- **Status:** open
- **Blocking tasks:** 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-2d1ef7b5 (profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted), C-f3e17c00 (model-grants › An alias grant is stored per tenant and constrained › Migration 0676 stores alias grants and constrains them)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted (specs/profile-editing/spec.md:10)
  WHEN rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
  THEN M1 finds version 675 named `llm_confirmation` and `checkTenancyCatalog` `[]`; M3 fails `23505`; M4 fails `23514` five times and accepts a 100-character ref; M5 fails `23503` twice; M6 fails `42501` four times and deletes 0 rows as B and 1 as A
- model-grants › An alias grant is stored per tenant and constrained › Migration 0676 stores alias grants and constrains them (openspec/specs/model-grants/spec.md:11)
  WHEN rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
  THEN M1 finds version 676 named `llm_alias_grant`, `checkTenancyCatalog` `[]`, the nine columns and row security enabled and forced; M2 inserts a role and a user grant with state `active` and `revoked_at` null; M3 fails `23514` on the constraint each row names (an upper-case or over-long id, a state `paused`, a kind `group`, an empty, 65-character, quoted or slashed subject, a revoked row without a time, an active row with one) and inserts a revoked row with its time; M4 fails `23503` for an unknown alias and for tenant B naming an alias only tenant A holds, `23505` for a repeated id; M5 revokes as the app role (1 row) and fails `42501` for UPDATE of `alias_name`, `subject_ref`, `created_by` and for DELETE; M6 fails `42501` for another tenant's row and leaves A with 3 rows and B with 0
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
---

## Q-002: Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0670 stores aliases, profiles and pins and constrains them" conflict

- **Status:** open
- **Blocking tasks:** 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1
- **Kind:** ambiguous
- **Asked:** intake lint (L4-ODD-004)
- **Criteria:** C-2d1ef7b5 (profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted), C-0e9d2859 (node-profiles › Migration 0670 stores model alias and profile versions, their heads and the run pins › Migration 0670 stores aliases, profiles and pins and constrains them)

### Context
These two scenarios have the same GIVEN and WHEN and different THEN, so the implementer cannot satisfy both.
- profile-editing › Migration 0675 stores one held version per flow and ref, written once and deleted › Migration 0675 stores one held version per flow and ref, written once and deleted (specs/profile-editing/spec.md:10)
  WHEN rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
  THEN M1 finds version 675 named `llm_confirmation` and `checkTenancyCatalog` `[]`; M3 fails `23505`; M4 fails `23514` five times and accepts a 100-character ref; M5 fails `23503` twice; M6 fails `42501` four times and deletes 0 rows as B and 1 as A
- node-profiles › Migration 0670 stores model alias and profile versions, their heads and the run pins › Migration 0670 stores aliases, profiles and pins and constrains them (openspec/specs/node-profiles/spec.md:11)
  WHEN rows M1 to M6 of `test-plan.md` § Migration rows run on the migrated database
  THEN M1 finds version 670 named `model_profiles`, `checkTenancyCatalog` `[]`, no `region` column and `run.pins` as `jsonb` with default `'{}'::jsonb`; M2 inserts one row into each table and reads the defaults `{}`, 2, `fail`, null; M3 fails `23514` on nine named checks; M4 fails `23503` and `23505` on the five named keys; M5 moves both heads and fails `42501` for nine refused statements; M6 fails `42501` for another tenant's id and counts 1, 1, 1, 1 for A and 0, 0, 0, 0 for B
Which behaviour is wanted? Answer below and set Status to answered. If one scenario is wrong, delete it from the spec on this unit branch in the same commit; a change on the base branch does not reach this unit.

### Answer
<!-- write below this line -->
