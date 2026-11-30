#!/usr/bin/env bash
# Adds the test realm overlay through Keycloak's admin API: the journey users, groups, organizations and the two caller clients (docs/testing.md).
set -euo pipefail

$COMPOSE run --rm runner node test/support/stack/keycloak-overlay.ts
