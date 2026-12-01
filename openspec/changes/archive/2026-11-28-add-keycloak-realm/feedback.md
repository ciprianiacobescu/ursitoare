# Feedback — add-keycloak-realm

<!-- l4:feedback v1
Ask for changes here while the unit's branch is open. The easy way is `l4 feedback add` (see `l4 feedback --help`).
An item is read only when its **Status** is `submitted`; `draft` items wait and `withdrawn` items are ignored.
Kinds: refactor · duplication · tests · config · behaviour (see docs/feedback.md).
Do not change item IDs. Commit and push to the l4/… branch: the harness takes submitted items at its next
verification round, turns them into a fix unit and checks that each one was addressed. -->

<!-- l4:feedback-index:start -->
| ID | Status | Kind | Where | Feedback |
|----|--------|------|-------|----------|
| FB-001 | addressed | behaviour |  | The first user changes the init-secrets password at first sign-in |
| FB-002 | addressed | tests |  | 10-keycloak.sh stays executable |
<!-- l4:feedback-index:end -->

---

## FB-001: The first user changes the init-secrets password at first sign-in

- **Status:** addressed
- **Kind:** behaviour
- **Lesson:** no
- **By:** CiprianSpot, 2026-11-29T12:38:28Z

### Feedback
The first user must change the password that init-secrets wrote. The realm template gives the first user a password credential with `temporary: true`, but Keycloak's realm import does not turn that flag into a required action. On the hobbyist stack (deploy/compose.yaml, 2026-11-29), the imported user had `requiredActions: []` and a credential without the flag. The first sign-in asked only for the profile (email, first and last name), and the same password signed in again later. docs/deploy.md says Keycloak asks you to change the password. Give the template's first user `"requiredActions": ["UPDATE_PASSWORD"]`, keep `temporary: true`, and update the spec text that fixes the template so the two stay deeply equal.

### When / Then
- **When:** the first user signs in for the first time with the password that init-secrets wrote
- **Then:** Keycloak asks for a new password before the app opens, and afterwards the init-secrets password no longer signs in

### Outcome
<!-- written by the harness -->
Addressed in round 1 at 75b67d6365: deploy/keycloak/import/ursitoare-realm.json:104 adds "requiredActions": ["UPDATE_PASSWORD"] while temporary: true is kept; test.deploy.realm-first-password.test.ts::C-834fdff6 passed.

---

## FB-002: 10-keycloak.sh stays executable

- **Status:** addressed
- **Kind:** tests
- **Lesson:** no
- **By:** CiprianSpot, 2026-11-29T12:38:29Z

### Feedback
Add a test that deploy/postgres/initdb/10-keycloak.sh is executable in git (mode 100755). On Docker Desktop the bind mount reports a 0644 file as executable to root, so the Postgres entrypoint runs the script instead of sourcing it. exec then fails ("/bin/bash: bad interpreter: Permission denied"), the role and database `keycloak` are never created, and Keycloak cannot start. 906476e5 made the file executable by hand. Keep every existing test and assertion as it is.

### Outcome
<!-- written by the harness -->
Addressed in round 1 at 75b67d6365: test/deploy/initdb-keycloak-executable.test.ts added, asserting git mode 100755; gate test "10-keycloak.sh is executable in git (mode 100755)" passed; existing tests and assertions unchanged.
