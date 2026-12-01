#!/usr/bin/env bash
# Runs from the exit trap after any outcome: restarts and OOM kills over the whole run, and the summary of every row.
set -euo pipefail

docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/after.json" || true
$COMPOSE run --rm runner node test/support/stack/contracts.ts checks
