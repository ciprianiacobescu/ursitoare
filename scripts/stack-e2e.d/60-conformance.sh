#!/usr/bin/env bash
# The stack-marked conformance tests (e2e/test_stack_conformance.py), against the files of steps 05 and 40.
set -euo pipefail

$COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m stack --tb=short --junitxml="/run/stack-out/$STACK_RUN/conformance-junit.xml"
echo "conformance done"
