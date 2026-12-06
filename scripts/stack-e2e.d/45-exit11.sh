#!/usr/bin/env bash
# The exit-11 streaming ladder: each rung runs between its own snapshot pair, and the loop leaves at the first rung whose run fails. The verdict reads the rung files and the pairs.
set -euo pipefail

for rung in 1 2 4 8 16; do
  docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/exit11-$rung-before.json"
  status=0
  $COMPOSE run --rm runner node test/support/stack/exit11.ts run "$rung" || status=$?
  docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/exit11-$rung-after.json"
  if [ "$status" != 0 ]; then
    break
  fi
done
$COMPOSE run --rm runner node test/support/stack/exit11.ts verdict
