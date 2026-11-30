#!/bin/sh
# The owner job: runs to completion on every `up` and holds the only owner credentials. Every step is safe to repeat.
set -eu

node src/cli/main.ts db-roles
node src/cli/main.ts db-prepare
line=$(node src/cli/main.ts tenant-create --name "$OWNER_JOB_TENANT_NAME")
printf '%s\n' "$line"
tenant_id=${line#tenant }
tenant_id=${tenant_id%% *}
node src/cli/main.ts tenant-idp --tenant-name "$OWNER_JOB_TENANT_NAME" --issuer "$OWNER_JOB_ISSUER" --organization "$OWNER_JOB_ORGANIZATION"
node src/cli/main.ts tenant-sink --tenant-name "$OWNER_JOB_TENANT_NAME"
node src/cli/main.ts admin bootstrap-admin --tenant "$tenant_id" --issuer "$OWNER_JOB_ISSUER" --operator owner-job
exit 0
