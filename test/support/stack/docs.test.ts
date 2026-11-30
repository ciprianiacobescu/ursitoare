import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const REPO = join(import.meta.dirname, "..", "..", "..");
const DOC_FILE = join(REPO, "docs", "testing.md");
const README_FILE = join(REPO, "test", "support", "README.md");

const SENTENCES = [
  "`scripts/stack-e2e.sh` acts only on compose project `ursitoare-e2e` and publishes no host port; pytest and the browser run in the network from the runner.",
  "The Node journeys stay fake-only; the stack profile runs the pytest journeys.",
  "Each `scripts/stack-e2e.d/NN-*.sh` is one step: steps below 90 run in file-name order and the first failure stops the run; steps from 90 run from the exit trap, then `docker compose stop`.",
  "If `.stack-e2e/` is lost while the project's volumes remain, the run stops with exit code 2 and changes nothing; `--wipe` moves `.stack-e2e/` to `.stack-e2e.<UTC timestamp>.bak` and runs `docker compose -p ursitoare-e2e down -v`.",
  "The proxy trusts the test CA through `SSL_CERT_DIR=/etc/ursitoare-test-ca`; to use a bundle instead, set `SSL_CERT_FILE` to `/etc/ursitoare-test-ca/ca.pem` in `deploy/compose.e2e.yaml`.",
  "Run files that `scripts/stack-e2e.sh` writes under `.stack-out/` are mode 0600 and hold no secret value; `.stack-out/` is mode 0700.",
];

const README_ROW = "| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |";

test("C-7dc9fe91 The documents", () => {
  assert.ok(existsSync(DOC_FILE), "docs/testing.md exists");
  const text = readFileSync(DOC_FILE, "utf8");
  const lines = text.split("\n");

  const stackProfileLines = lines.filter((line) => line === "## Stack profile");
  assert.equal(stackProfileLines.length, 1, "one ## Stack profile line");

  for (const sentence of SENTENCES) {
    assert.ok(lines.includes(sentence), `sentence present as a line: ${sentence}`);
  }

  assert.equal(text.includes("never `down -v`"), false, "never down -v is gone");

  const resetOccurrences = text.split("A reset discards every durable workflow").length - 1;
  assert.equal(resetOccurrences, 1, "A reset discards every durable workflow once");

  assert.ok(existsSync(README_FILE), "README exists");
  const readme = readFileSync(README_FILE, "utf8");
  const stackRows = readme.split("\n").filter((line) => line.startsWith("| `stack/` |"));
  assert.equal(stackRows.length, 1, "one stack row");
  assert.equal(stackRows[0], README_ROW, "stack row pinned");
});
