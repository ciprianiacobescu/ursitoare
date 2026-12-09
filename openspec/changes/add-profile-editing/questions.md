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
| Q-001 | answered | 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1 | ambiguous | Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0676 stores alias grants and constrains them" conflict |
| Q-002 | answered | 1.1, 2.1, 2.2, 3.1, 4.1, 4.2, 4.3, 5.1, 6.1 | ambiguous | Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0670 stores aliases, profiles and pins and constrains them" conflict |
<!-- l4:index:end -->

---

## Q-001: Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0676 stores alias grants and constrains them" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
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
Both scenarios are wanted and neither is wrong; they do not conflict. They belong to two different capabilities, each with its own unit folder and its own test-plan.md, so the identical WHEN text refers to two different tables of rows. The profile-editing scenario's rows M1 to M6 are those of openspec/changes/add-profile-editing/test-plan.md § Migration rows, which test migration 0675_llm_confirmation.sql and table ursitoare.llm_flow_confirmation (version 675 in the ledger, primary key on tenant, flow, kind and ref, SELECT, INSERT and DELETE only). The model-grants scenario's rows M1 to M6 are those of the archived add-model-grants unit's test-plan.md § Migration rows, which test migration 0676_llm_alias_grant.sql and table ursitoare.llm_alias_grant; that migration is already on main as src/db/migrations/0676_llm_alias_grant.sql and is covered by src/llm/alias-grant-schema.db.test.ts. Implement this unit as its spec and design decision 1 say: task 1.1 writes src/llm/confirm-schema.db.test.ts for rows M1 to M6 of this unit's test-plan.md and then creates 0675_llm_confirmation.sql word for word from design.md decision 1. Do not touch migration 0676, the model-grants spec or its tests, and delete nothing from either spec; the proposal says no other capability's requirement is modified, and the design notes 0675 sorts before U67c's 0676 and the runner applies any pending file whatever its order.
---

## Q-002: Scenarios "Migration 0675 stores one held version per flow and ref, written once and deleted" and "Migration 0670 stores aliases, profiles and pins and constrains them" conflict

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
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
Both scenarios are wanted and neither is wrong; they do not conflict, for the same reason as Q-001. They belong to two different capabilities, each with its own unit folder and its own test-plan.md, so the identical WHEN text refers to two different tables of rows. The profile-editing scenario's rows M1 to M6 are those of openspec/changes/add-profile-editing/test-plan.md § Migration rows, which test migration 0675_llm_confirmation.sql and table ursitoare.llm_flow_confirmation (ledger version 675 named llm_confirmation, primary key on tenant, flow, kind and ref, SELECT, INSERT and DELETE only). The node-profiles scenario's rows M1 to M6 are those of the archived add-model-profiles unit's test-plan.md, which test migration 0670_model_profiles.sql and its four tables plus run.pins; that migration is already on main as src/db/migrations/0670_model_profiles.sql and is covered by the existing test C-0e9d2859 in src/llm/profile-schema.db.test.ts. Implement this unit as its spec, design decision 1 and task 1.1 say: write src/llm/confirm-schema.db.test.ts for rows M1 to M6 of this unit's test-plan.md, then create 0675_llm_confirmation.sql word for word from design.md decision 1. Do not touch migration 0670, the node-profiles spec or its tests, and delete nothing from either spec; the proposal says no other capability's requirement is modified.
