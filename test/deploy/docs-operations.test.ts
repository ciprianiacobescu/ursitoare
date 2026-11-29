// docs/operations.md: backup, restore, upgrade and rotation, read against the compose file.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { readCompose } from "./compose.ts";

const REPO = join(import.meta.dirname, "..", "..");
const DOC_FILE = join(REPO, "docs", "operations.md");

const HEADINGS = [
  "Back up",
  "Restore",
  "Upgrade",
  "Change a live realm",
  "Rotate a credential",
];

const ITEMS = [
  "kek",
  "signing_seed",
  "engine_key",
  "deploy/.env",
  "ursitoare_vault-data",
  "ursitoare",
  "keycloak",
];

const SENTENCES = [
  "No automated test exercises a restore",
  "Never run init-secrets against an existing vault volume with new files",
  "The owner job sets both role passwords from the files at every start, so a file edited without the database changes the database password.",
  "only when realm `ursitoare` does not exist",
  "have no rotation procedure in this release",
];

test("C-a6706721 docs operations names backup restore upgrade and rotation", () => {
  assert.ok(existsSync(DOC_FILE), "docs/operations.md exists");
  const text = readFileSync(DOC_FILE, "utf8");

  const headings = [...text.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
  assert.deepEqual(headings, HEADINGS);

  for (const item of ITEMS) assert.ok(text.includes(item), `${item} is named`);
  for (const sentence of SENTENCES) assert.ok(text.includes(sentence), sentence);

  assert.ok(text.includes("pg_dump"), "pg_dump is shown");
  assert.ok(text.includes("pg_restore"), "pg_restore is shown");

  for (const name of ["ursitoare_vault-data", "ursitoare_broker-wal", "ursitoare_proxy-wal"]) {
    assert.ok(text.includes(name), `${name} is named`);
  }

  const compose = readCompose() as { volumes?: Record<string, unknown> };
  const volumes = Object.keys(compose.volumes ?? {});
  for (const name of ["vault-data", "broker-wal", "proxy-wal"]) {
    assert.ok(volumes.includes(name), `${name} is a compose volume`);
  }

  const composeLines = text.split("\n").filter((line) => line.includes("docker compose"));
  for (const line of composeLines) {
    if (!line.includes("docker compose ")) continue;
    assert.ok(line.includes("-f deploy/compose.yaml"), `-f deploy/compose.yaml in: ${line}`);
  }

  assert.ok(!/[0-9a-f]{64}/i.test(text), "no 64-hex string");
});
