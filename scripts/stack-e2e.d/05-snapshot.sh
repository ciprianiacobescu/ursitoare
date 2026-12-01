#!/usr/bin/env bash
# The exit 10 and restart baseline, taken after `up` and before any reset. Only the filtered snapshot is written (docs/testing.md).
set -euo pipefail

docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/before.json"
echo "snapshot: before.json"
