#!/usr/bin/env bash
# The contract suites against the real services: one row each, a failed row is data and not a failed step. The wrong-token flood is bracketed by its own two snapshots.
set -euo pipefail

$COMPOSE run --rm runner node test/support/stack/contracts.ts run
docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/flood-before.json"
$COMPOSE run --rm runner node test/support/stack/contracts.ts flood
docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/flood-after.json"
$COMPOSE run --rm runner node test/support/stack/contracts.ts bracket
echo "contracts: recorded"
