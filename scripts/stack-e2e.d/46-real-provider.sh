#!/usr/bin/env bash
# The optional real-provider legs: one brokered streaming call per configured leg; the exit code is recorded, the verdict is judged by the stack test.
set -euo pipefail

status=0
$COMPOSE run --rm runner node test/support/stack/real-provider.ts run || status=$?
echo "real-provider: recorded, exit $status"
