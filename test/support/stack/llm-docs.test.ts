import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const REPO = join(import.meta.dirname, "..", "..", "..");
const DOC_FILE = join(REPO, "docs", "testing.md");
const README_FILE = join(REPO, "test", "support", "README.md");

const STACK_LLM_SENTENCE =
  "The fakes container also serves `llm.fake.test`, the fake LLM provider, behind the proxy; the leaf certificate in `.stack-e2e/tls` is issued when the state directory is first prepared, so a state directory prepared before that name joined the fake hosts needs one `--wipe` before the first run that calls it.";

const DOC_SENTENCES = [
  "`scripts/stack-e2e.sh` acts only on compose project `ursitoare-e2e` and publishes no host port; pytest and the browser run in the network from the runner.",
  "The Node journeys stay fake-only; the stack profile runs the pytest journeys.",
  "Each `scripts/stack-e2e.d/NN-*.sh` is one step: steps below 90 run in file-name order and the first failure stops the run; steps from 90 run from the exit trap, then `docker compose stop`.",
  "If `.stack-e2e/` is lost while the project's volumes remain, the run stops with exit code 2 and changes nothing; `--wipe` moves `.stack-e2e/` to `.stack-e2e.<UTC timestamp>.bak` and runs `docker compose -p ursitoare-e2e down -v`.",
  "The proxy trusts the test CA through `SSL_CERT_DIR=/etc/ursitoare-test-ca`; to use a bundle instead, set `SSL_CERT_FILE` to `/etc/ursitoare-test-ca/ca.pem` in `deploy/compose.e2e.yaml`.",
  "Run files that `scripts/stack-e2e.sh` writes under `.stack-out/` are mode 0600 and hold no secret value; `.stack-out/` is mode 0700.",
];

const README_LLM_PREFIX =
  "| `fake-llm/stack-rules.ts`, `e2e-stack/llm-part.ts` | `add-fake-llm-stack` |";
const README_STACK_ROW =
  "| `stack/` | `add-stack-overlay` | The helpers of `scripts/stack-e2e.sh` |";

test("C-14be1fc3 The documents name the stack LLM host", () => {
  const docText = readFileSync(DOC_FILE, "utf8");
  const docLines = docText.split("\n");

  const stackProfileLines = docLines.filter((line) => line === "## Stack profile");
  assert.equal(stackProfileLines.length, 1, "one ## Stack profile line");
  assert.ok(docLines.includes(STACK_LLM_SENTENCE), "the stack LLM host sentence is a line");

  for (const sentence of DOC_SENTENCES) {
    assert.ok(docLines.includes(sentence), `existing sentence present as a line: ${sentence}`);
  }

  const readme = readFileSync(README_FILE, "utf8");
  const readmeLines = readme.split("\n");

  const llmRows = readmeLines.filter((line) => line.startsWith(README_LLM_PREFIX));
  assert.equal(llmRows.length, 1, "one line starts with the fake-llm stack row");

  const stackRows = readmeLines.filter((line) => line === README_STACK_ROW);
  assert.equal(stackRows.length, 1, "one line equal to the pinned stack row");
});
