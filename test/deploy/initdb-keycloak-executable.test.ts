import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { test } from "node:test";

const REPO_ROOT = join(import.meta.dirname, "..", "..");

test("10-keycloak.sh is executable in git (mode 100755)", () => {
  const out = execFileSync(
    "git",
    ["ls-files", "-s", "deploy/postgres/initdb/10-keycloak.sh"],
    { cwd: REPO_ROOT, encoding: "utf8" },
  ).trim();
  const mode = out.split(/\s+/)[0];
  assert.equal(mode, "100755", `expected git mode 100755, got ${mode} (${out})`);
});
