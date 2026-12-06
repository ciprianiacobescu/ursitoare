import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const REPO = join(import.meta.dirname, "..", "..", "..");
const DOC_FILE = join(REPO, "docs", "testing.md");
const README_FILE = join(REPO, "test", "support", "README.md");

const EXIT11_SENTENCE =
  "Step `45-exit11.sh` runs the exit-11 ladder: 1, 2, 4, 8 and 16 concurrent streaming calls through the real broker, vault and proxy to the fake LLM `llm.fake.test`, and records the highest rung that ends with no restart, no OOM kill and no 5xx answer; the run needs rung 4 or higher.";

const DOC_SENTENCES = [
  "`scripts/stack-e2e.sh` acts only on compose project `ursitoare-e2e` and publishes no host port; pytest and the browser run in the network from the runner.",
  "The Node journeys stay fake-only; the stack profile runs the pytest journeys.",
  "Each `scripts/stack-e2e.d/NN-*.sh` is one step: steps below 90 run in file-name order and the first failure stops the run; steps from 90 run from the exit trap, then `docker compose stop`.",
  "If `.stack-e2e/` is lost while the project's volumes remain, the run stops with exit code 2 and changes nothing; `--wipe` moves `.stack-e2e/` to `.stack-e2e.<UTC timestamp>.bak` and runs `docker compose -p ursitoare-e2e down -v`.",
  "The proxy trusts the test CA through `SSL_CERT_DIR=/etc/ursitoare-test-ca`; to use a bundle instead, set `SSL_CERT_FILE` to `/etc/ursitoare-test-ca/ca.pem` in `deploy/compose.e2e.yaml`.",
  "Run files that `scripts/stack-e2e.sh` writes under `.stack-out/` are mode 0600 and hold no secret value; `.stack-out/` is mode 0700.",
];

const README_EXIT11_PREFIX = "| `stack/exit11.ts` | `add-exit11-ladder` |";
const README_STACK_ROW =
  "| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |";

test("C-40e8b728 The documents name the exit-11 step", () => {
  const docText = readFileSync(DOC_FILE, "utf8");
  const docLines = docText.split("\n");

  const stackProfileLines = docLines.filter((line) => line === "## Stack profile");
  assert.equal(stackProfileLines.length, 1, "one ## Stack profile line");
  assert.ok(docLines.includes(EXIT11_SENTENCE), "the exit-11 step sentence is a line");

  for (const sentence of DOC_SENTENCES) {
    assert.ok(docLines.includes(sentence), `existing sentence present as a line: ${sentence}`);
  }

  const readme = readFileSync(README_FILE, "utf8");
  const readmeLines = readme.split("\n");

  const exit11Rows = readmeLines.filter((line) => line.startsWith(README_EXIT11_PREFIX));
  assert.equal(exit11Rows.length, 1, "one line starts with the exit-11 row");

  const stackRows = readmeLines.filter((line) => line === README_STACK_ROW);
  assert.equal(stackRows.length, 1, "one line equal to the pinned stack row");
});
