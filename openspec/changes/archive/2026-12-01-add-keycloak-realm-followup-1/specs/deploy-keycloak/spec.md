# Spec Delta

## Purpose
Regression scenarios for the deploy-keycloak capability, found by the verifier in add-keycloak-realm.

## ADDED Requirements

### Requirement: The first user changes the init-secrets password at first sign-in — feedback FB-001
The behaviour pinned by the scenarios below SHALL hold.

#### Scenario: The first user changes the init-secrets password at first sign-in
- **WHEN** the first user signs in for the first time with the password that init-secrets wrote
- **THEN** Keycloak asks for a new password before the app opens, and afterwards the init-secrets password no longer signs in
