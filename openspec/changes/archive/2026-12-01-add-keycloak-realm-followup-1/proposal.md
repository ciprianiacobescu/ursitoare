# Proposal: follow-up 1 for add-keycloak-realm

## Why
Requested by CiprianSpot, 2026-11-29T12:38:28Z in FB-001 (behaviour): The first user must change the password that init-secrets wrote. The realm template gives the first user a password credential with `temporary: true`, but Keycloak's realm import does not turn that flag into a required action. On the hobbyist stack (deploy/compose.yaml, 2026-11-29), the imported user had `requiredActions: []` and a credential without the flag. The first sign-in asked only for the profile (email, first and last name), and the same password signed in again later. docs/deploy.md says Keycloak asks you to change the password. Give the template's first user `"requiredActions": ["UPDATE_PASSWORD"]`, keep `temporary: true`, and update the spec text that fixes the template so the two stay deeply equal.

Requested by CiprianSpot, 2026-11-29T12:38:29Z in FB-002 (tests): Add a test that deploy/postgres/initdb/10-keycloak.sh is executable in git (mode 100755). On Docker Desktop the bind mount reports a 0644 file as executable to root, so the Postgres entrypoint runs the script instead of sourcing it. exec then fails ("/bin/bash: bad interpreter: Permission denied"), the role and database `keycloak` are never created, and Keycloak cannot start. 906476e5 made the file executable by hand. Keep every existing test and assertion as it is.

`add-keycloak-realm` was merged, and a person asked for the changes above in its `feedback.md`. This change carries them out; each task names the finding it answers.

## What Changes
- F-a155c1b1: Feedback FB-001 (behaviour): The first user changes the init-secrets password at first sign-in
- F-0d4d3580: Feedback FB-002 (tests): 10-keycloak.sh stays executable

## Impact
The code and the tests of `add-keycloak-realm`.
