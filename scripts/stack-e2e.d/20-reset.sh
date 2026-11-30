#!/usr/bin/env bash
# Refreshes the engine database template, recreates the engine database from it and waits for the engine (docs/testing.md).
set -euo pipefail

status=0
$COMPOSE run --rm runner node test/support/stack/reset.ts --prepare || status=$?
if [ "$status" = 3 ]; then
  echo "the engine did not answer after the reset; restarting ursitoare once"
  $COMPOSE restart ursitoare
  $COMPOSE run --rm runner node test/support/stack/reset.ts --wait
elif [ "$status" != 0 ]; then
  exit "$status"
fi
echo "reset step done"
