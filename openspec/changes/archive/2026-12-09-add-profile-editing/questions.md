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
| Q-003 | accepted | 3.1 | technical | src/api/profile-diff.db.test.ts line 330: D9 flow document has no `flow` member, so saveFlowVersion refuses it |
| Q-004 | accepted | 5.1 | technical | src/api/profile-editing-race.db.test.ts line 276-279: X1 event filter ignores events written by the seed |
| Q-005 | accepted | 6.1 | technical | src/main.profile-editing.test.ts:169 rejects the route's implied auth errors |
| Q-006 | answered | none | verdict | Hold H-eb222278: judge view: the diff of `docs/api/openapi.json` is longer than one part (120000 characters): the judge saw only its s... |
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

---

## Q-003: src/api/profile-diff.db.test.ts line 330: D9 flow document has no `flow` member, so saveFlowVersion refuses it

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 3.1
- **Kind:** technical
- **Asked:** 2026-12-09T03:07Z by claude-sonnet, run r-20261209T0136Z-31d7, task 3.1

### Context
In D9 the local `document()` builds `{ ursitoare, version, inputs, start, nodes }` for flow `split-residency`. `saveFlowVersion` (`src/registry/flows/versions.ts:114`) requires `doc.flow === flowId` and throws `FlowError FLOW_TEXT_INVALID` (`name_mismatch`) otherwise. So D9 fails inside its own setup before `usedBy` is called. The unit's own seed documents carry `flow`. The differ is not at fault: D1 to D8 pass.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/profile-diff.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-profile-editing`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/profile-diff.db.test.ts`: in the `document` helper of D9 (line 330), add `flow: "split-residency",` right after `ursitoare: "0.1",` in the `JSON.stringify` object.

### Clarifier suggestion
Edit `src/api/profile-diff.db.test.ts`: in the `document` helper of D9 (line 330), add `flow: "split-residency",` right after `ursitoare: "0.1",` in the `JSON.stringify` object.

### Answer
<!-- write below this line -->

---

## Q-004: src/api/profile-editing-race.db.test.ts line 276-279: X1 event filter ignores events written by the seed

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 5.1
- **Kind:** technical
- **Asked:** 2026-12-09T04:43Z by claude-sonnet, run r-20261209T0310Z-fb13, task 5.1

### Context
X1 expects `(await moveEvents(rig)).filter(type => type !== "llm.model_alias_created")` to equal `["llm.model_alias_moved", "llm.confirmation_held", "llm.confirmation_held"]`. `seedEditingWorld` (test/support/profile-editing-seed.ts) calls `addModelAliasVersionTx` 4 times, `createProfileVersionTx` 5 times and `moveProfileAliasTx` twice. Each appends an `llm.*` audit event, so the actual list begins with 4 `llm.model_alias_version_added`, 5 `llm.profile_version_created` and 2 `llm.profile_alias_moved`. The lock itself works (the move waits and answers as T1). The test assertion is the only failure, and the seed cannot avoid those events without bypassing the stores. Audit rows are append-only.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/api/profile-editing-race.db.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-profile-editing`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/api/profile-editing-race.db.test.ts`: at line 277 also filter out `llm.model_alias_version_added`, `llm.profile_version_created` and `llm.profile_alias_moved` (or take the event count before the move and compare only the events after it).
2. Edit `test/support/profile-editing-seed.ts`: write the seeded versions and profile aliases with direct SQL so that no `llm.*` event other than `llm.model_alias_created` is appended.

### Clarifier suggestion
Edit `src/api/profile-editing-race.db.test.ts`: at line 277 also filter out `llm.model_alias_version_added`, `llm.profile_version_created` and `llm.profile_alias_moved` (or take the event count before the move and compare only the events after it).

### Answer
<!-- write below this line -->

---

## Q-005: src/main.profile-editing.test.ts:169 rejects the route's implied auth errors

- **Status:** accepted
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** 6.1
- **Kind:** technical
- **Asked:** 2026-12-09T05:29Z by deepseek-free, run r-20261209T0446Z-8087, task 6.1

### Context
The red test's `assert.deepEqual([...(errors as string[])].sort(), [six codes], ...)` at line 169 requires `post_api_v1_models`'s `x-ursitoare-errors` to be exactly the six authored codes. But `impliedErrors` in src/api/route.ts:264-277 always adds AUTHZ_UNAVAILABLE, FORBIDDEN, UNAUTHENTICATED and (for a session write) CSRF_INVALID, so the operation actually carries ten codes. The existing frozen test src/main.model-grants.test.ts:144-154 asserts that same implied superset for its routes, so changing openapi generation globally would break it; the spec row Q1 in test-plan-routes.md only says the six codes are 'hold' (present), not that they are the whole list. No production change can satisfy both assertions, so this red-test expectation appears wrong.

Harness note: the red tests and test-support files of this task are frozen. To let the next green change `src/main.model-grants.test.ts`, `src/main.profile-editing.test.ts`, set **Status** to `accepted` or `answered` to take option 1, which names the file, or write an answer that names its path or run `l4 questions accept Q-NNN --unit add-profile-editing`, then commit and push. An ignore file is never unfrozen by an answer, whatever it says. An answer that does not name the file leaves it frozen, and an answer edited after a run has used it counts as an override and unfreezes nothing.

### Options
1. Edit `src/main.profile-editing.test.ts`: at line 169 replace the `assert.deepEqual([...(errors as string[])].sort(), ["ALREADY_EXISTS", "IDEMPOTENCY_IN_PROGRESS", "IDEMPOTENCY_KEY_REUSED", "NOT_FOUND", "OPERATION_REFUSED", "VALIDATION_FAILED"], "post_api_v1_models lists its six errors")` block with a loop over those six codes that asserts `assert.ok((errors as string[]).includes(code), ...)`, so the six must be present and the implied auth codes are allowed
2. Edit `src/main.profile-editing.test.ts`: at line 169 change the expected array to the actual ten-code set `["ALREADY_EXISTS", "AUTHZ_UNAVAILABLE", "CSRF_INVALID", "FORBIDDEN", "IDEMPOTENCY_IN_PROGRESS", "IDEMPOTENCY_KEY_REUSED", "NOT_FOUND", "OPERATION_REFUSED", "UNAUTHENTICATED", "VALIDATION_FAILED"]` and update the message accordingly

### Clarifier suggestion
Edit `src/main.profile-editing.test.ts`: at line 169 replace the `assert.deepEqual([...(errors as string[])].sort(), ["ALREADY_EXISTS", "IDEMPOTENCY_IN_PROGRESS", "IDEMPOTENCY_KEY_REUSED", "NOT_FOUND", "OPERATION_REFUSED", "VALIDATION_FAILED"], "post_api_v1_models lists its six errors")` block with a loop over those six codes that asserts `assert.ok((errors as string[]).includes(code), ...)`, so the six must be present and the implied auth codes are allowed

### Answer
<!-- write below this line -->

---

## Q-006: Hold H-eb222278: judge view: the diff of `docs/api/openapi.json` is longer than one part (120000 characters): the judge saw only its s...

- **Status:** answered
- **Answered by:** the delegate (claude-fable-5-1 via claude-code)
- **Blocking tasks:** none
- **Kind:** verdict
- **Asked:** round 1, verifier

### Context
After round 1 the verifier cannot decide on its own: judge view: the diff of `docs/api/openapi.json` is longer than one part (120000 characters): the judge saw only its start

The files the judge did not see (1):
- docs/api/openapi.json

The judge could not see all of the diff, so it could not judge the files this hold names. Answer `accept` if you checked those files yourself and the unit can go on as it stands. A fix unit cannot shrink the diff, so `reject` stops the unit (escalated with judge_view_rejected): then split the change into smaller units.

### Options
1. accept
2. reject: <reason>

### Answer
<!-- write below this line -->
accept I read docs/api/openapi.json myself. It lists the four new path keys /api/v1/flows/{flowId}/llm-confirmations, /api/v1/models, /api/v1/models/{alias}/current and /api/v1/models/{alias}/versions, giving 68 top-level paths as design.md § Frozen tests expects. The six operations carry the actions of design.md decision 6: GET and POST llm-confirmations are read_flow and edit_flow, GET models is read_registry, and the two POSTs and the PUT are edit_profile. post_api_v1_models lists ALREADY_EXISTS, IDEMPOTENCY_IN_PROGRESS, IDEMPOTENCY_KEY_REUSED, NOT_FOUND, OPERATION_REFUSED and VALIDATION_FAILED; the confirmation POST also lists IN_USE and the PUT body is { version, minimum 1 }. No property named prompt, value, serviceId, secret or token appears inside the four new paths; the matches for those names in the file all lie in other, pre-existing paths. The test C-50ab184f in src/main.profile-editing.test.ts asserts the committed document equals the served text, so a regeneration drift would fail the gate. The document matches the specification and the unit can go on.
