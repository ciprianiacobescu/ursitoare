#!/usr/bin/env bash
# The milestone stack run: project ursitoare-e2e only, no host port, state in .stack-e2e/. Usage: bash scripts/stack-e2e.sh [--wipe]
set -euo pipefail
umask 077
export LC_ALL=C

PROJECT=ursitoare-e2e
STATE=.stack-e2e
STEP_DIR=scripts/stack-e2e.d
STATE_FILES=".env secrets/ users.json clients.json ca/ca.pem tls/cert.pem tls/key.pem"
RUNNER_IMAGE=ursitoare/stack-runner:local
WIPE=0
STARTED=0

for arg in "$@"; do
  case "$arg" in
    --wipe) WIPE=1 ;;
    *) echo "usage: bash scripts/stack-e2e.sh [--wipe]" >&2; exit 64 ;;
  esac
done

cd "$(dirname "$0")/.."
case "$PWD" in
  *[[:space:]]*) echo "run from a path without spaces" >&2; exit 64 ;;
esac

unset URSITOARE_HTTP_PORT KEYCLOAK_HTTP_PORT URSITOARE_TENANT_NAME KC_URSITOARE_ORGANIZATION COMPOSE_FILE COMPOSE_PROFILES COMPOSE_PROJECT_NAME
COMPOSE="docker compose -p $PROJECT --project-directory deploy -f deploy/compose.yaml -f deploy/compose.e2e.yaml --env-file $STATE/.env"
RUNNER="docker run --rm -i -v $PWD/$STATE:/run/stack-e2e $RUNNER_IMAGE"
RUN_OUT=".stack-out/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p "$RUN_OUT"
STACK_RUN=${RUN_OUT#.stack-out/}
export PROJECT COMPOSE RUNNER RUN_OUT STACK_RUN

wipe_project() {
  names=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT")
  echo "removing the volumes of project $PROJECT:"
  printf '%s\n' "$names"
  if [ -d "$STATE" ]; then
    backup="$STATE.$(date -u +%Y%m%dT%H%M%SZ).bak"
    if [ -e "$backup" ]; then echo "$backup exists; wait a second and rerun" >&2; exit 1; fi
    mv "$STATE" "$backup"
    echo "moved $STATE to $backup"
  fi
  docker compose -p "$PROJECT" down -v
}

finish() {
  rc=$?
  trap - EXIT
  set +e
  if [ "$STARTED" = 1 ]; then
    for step in "$STEP_DIR"/9[0-9]-*.sh; do
      [ -e "$step" ] || continue
      echo "== $(basename "$step") (exit trap)"
      bash "$step"
      code=$?
      if [ "$rc" -eq 0 ] && [ "$code" -ne 0 ]; then rc=$code; fi
    done
    $COMPOSE stop
  fi
  exit "$rc"
}

docker build -f deploy/e2e/runner.Dockerfile -t "$RUNNER_IMAGE" . >"$RUN_OUT/runner-build.log" 2>&1 \
  || { echo "the runner image did not build; see $RUN_OUT/runner-build.log" >&2; exit 1; }

docker run --rm "$RUNNER_IMAGE" node test/support/stack/project.ts steps --script scripts/stack-e2e.sh --dir "$STEP_DIR" \
  || { echo "a step breaks the step rules; nothing was run" >&2; exit 65; }

if [ "$WIPE" = 1 ]; then
  wipe_project
fi

mkdir -p "$STATE"
present=""
for file in $STATE_FILES; do
  if [ -e "$STATE/$file" ]; then present="$present${present:+,}$file"; fi
done
volumes=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT" | paste -sd, -)

status=0
verdict=$($RUNNER node test/support/stack/project.ts state --present "$present" --volumes "$volumes") || status=$?
if [ "$status" = 2 ]; then
  printf '%s\n' "$verdict"
  printf '%s\n' "$volumes" | tr , '\n'
  echo "the e2e state was lost; rerun with --wipe to remove these volumes of project $PROJECT" >&2
  exit 2
elif [ "$status" != 0 ]; then
  echo "the state check failed (exit $status)" >&2
  exit "$status"
fi
echo "state: $verdict"

trap finish EXIT

if [ "$verdict" = first-run ]; then
  $RUNNER node src/cli/main.ts init-secrets --dir /run/stack-e2e >"$RUN_OUT/init-secrets.log"
  $RUNNER node test/support/stack/project.ts prepare --dir /run/stack-e2e
fi

$COMPOSE --profile runner config --format json | $RUNNER node test/support/stack/project.ts check
$COMPOSE build
STARTED=1
$COMPOSE up -d --wait

for step in "$STEP_DIR"/[0-8][0-9]-*.sh; do
  [ -e "$step" ] || continue
  echo "== $(basename "$step")"
  bash "$step"
done
