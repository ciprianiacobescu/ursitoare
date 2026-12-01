#!/usr/bin/env bash
# Runs the pytest journeys on the stack profile inside the compose network (docs/testing.md).
set -euo pipefail

$COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m "not fake_only and not stack" --tb=short --junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml"
echo "journeys done"
