#!/usr/bin/env bash
# TLS to echo.fake.test through the real proxy, and nothing published on the host (docs/testing.md).
set -euo pipefail

$COMPOSE run --rm runner node test/support/stack/smoke.ts
containers=$($COMPOSE ps --format json)
if grep -Eq '"PublishedPort":[1-9]' <<<"$containers"; then
  echo "a container of project $PROJECT publishes a host port" >&2
  exit 1
fi
echo "proxy smoke ok; no published port"
