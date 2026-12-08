// The real-provider step, its entry guard, the Python test and the documents (criteria C-ad4a292a, C-19f604c7).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { scriptProblems } from "./project.ts";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const STEP_NAME = "46-real-provider.sh";
const ENTRY_PATH = "test/support/stack/real-provider.ts";
const PYTHON_PATH = "e2e/test_stack_conformance.py";
const DOC_PATH = "docs/testing.md";
const RUN_LINE = "$COMPOSE run --rm runner node test/support/stack/real-provider.ts run || status=$?";

function committedSteps(): Record<string, string> {
  const steps: Record<string, string> = {};
  for (const name of readdirSync(STEP_DIR).filter((file) => file.endsWith(".sh")).sort()) {
    steps[name] = readFileSync(join(STEP_DIR, name), "utf8");
  }
  return steps;
}

function commands(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

function replaceOnce(text: string, from: string, to: string): string {
  const out = text.replace(from, to);
  assert.notEqual(out, text, `the edit found ${from}`);
  return out;
}

test("C-ad4a292a the committed steps are clean and the step has its three lines", () => {
  const script = readFileSync(SCRIPT_PATH, "utf8");
  const steps = committedSteps();
  assert.equal(steps[STEP_NAME] !== undefined, true, `${STEP_NAME} exists`);
  assert.deepEqual(scriptProblems(script, steps), []);
  const lines = commands(steps[STEP_NAME] ?? "");
  assert.equal(lines[0], "set -euo pipefail");
  assert.equal(lines[1], "status=0");
  assert.ok(lines.includes(RUN_LINE), "the step runs the entry through $COMPOSE");
  assert.equal(lines[lines.length - 1], 'echo "real-provider: recorded, exit $status"');
});

test("C-ad4a292a each altered step copy names its problem", () => {
  const script = readFileSync(SCRIPT_PATH, "utf8");
  const steps = committedSteps();
  const text = steps[STEP_NAME];
  assert.equal(text !== undefined, true, `${STEP_NAME} exists`);
  const base = text ?? "";
  const prefix = `step ${STEP_NAME}: `;

  const noSet = replaceOnce(base, "set -euo pipefail\n", "");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: noSet }), [
    `${prefix}first command is not set -euo pipefail`,
  ]);

  const docker = "docker compose run --rm runner node test/support/stack/real-provider.ts run || status=$?";
  const dockerRun = replaceOnce(base, RUN_LINE, docker);
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: dockerRun }), [
    `${prefix}S3 docker compose outside $COMPOSE: ${docker}`,
  ]);

  const reads = replaceOnce(base, "status=0\n", "status=0\ncat .stack-e2e/secrets/x\n");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: reads }), [
    `${prefix}S18 reads a state or secret path`,
  ]);
});

test("C-ad4a292a the entry answers no argument with its usage and holds its guard", () => {
  assert.equal(existsSync(join(STEP_DIR, STEP_NAME)), true, `${STEP_NAME} starts the entry`);
  const bare = spawnSync(process.execPath, [ENTRY_PATH], { encoding: "utf8", timeout: 60000 });
  assert.equal(bare.status, 64, `no argument exits 64\n${bare.stderr}`);
  assert.ok(bare.stderr.includes("usage: real-provider.ts run"), bare.stderr);

  const env = { ...process.env };
  delete env["STACK_OUT"];
  delete env["STACK_RUN"];
  const verdict = spawnSync(process.execPath, [ENTRY_PATH, "verdict"], { encoding: "utf8", timeout: 60000, env });
  assert.equal(verdict.status, 1, `verdict without a run directory exits 1\n${verdict.stderr}`);
  assert.match(verdict.stderr, /STACK_OUT and STACK_RUN are not set/);

  assert.ok(readFileSync(ENTRY_PATH, "utf8").includes("process.argv[1] === fileURLToPath(import.meta.url)"));
});

test("C-ad4a292a the Python file holds the stack test with its marks", () => {
  const text = readFileSync(PYTHON_PATH, "utf8");
  assert.ok(
    text.includes(
      '@pytest.mark.stack\n@pytest.mark.milestone("M9")\n@pytest.mark.l4("C-51b29798")\ndef test_real_provider_legs() -> None:\n',
    ),
    "the marks sit above test_real_provider_legs",
  );
  for (const part of [
    'node("test/support/stack/real-provider.ts", "verdict")',
    'if "real-provider: skipped (no leg configured)" in result.stdout:',
    "return",
    'ok(result, "real-provider")',
  ]) {
    assert.ok(text.includes(part), `the test holds ${part}`);
  }
  assert.equal(text.includes("os.environ"), false);
  assert.equal(existsSync(join(STEP_DIR, STEP_NAME)), true, "the step the Python test judges exists");
});

test("C-19f604c7 the documents name the real-provider legs", () => {
  const lines = readFileSync(DOC_PATH, "utf8").split("\n");
  const heading = lines.filter((line) => line === "## Real-provider legs");
  assert.equal(heading.length, 1, "one heading");
  const at = lines.indexOf("## Real-provider legs");
  assert.ok(lines.indexOf("## Stack profile") < at, "after the stack profile heading");
  assert.ok(at < lines.indexOf("## Run the gates locally"), "before the gates heading");

  const expected = [
    "A real-provider leg is optional: `.stack-e2e/real-llm.json` names the legs (`openai_chat`, `ollama`, `anthropic`), each with an `origin`, a `model` and, for a local server, `local: true`.",
    "The required leg is an OpenAI-compatible free model through the Chat Completions adapter; a local Ollama with `qwen3:0.6b` and Anthropic with an owner-supplied, spend-capped key are optional.",
    "A leg's key is read from `.stack-e2e/secrets/real_llm_<leg>_key` at run time and put into the stack vault for that run; it is never committed, printed or written to a run file or an `.env`, and a local Ollama leg needs none because it uses the placeholder credential.",
    "Step `46-real-provider.sh` sends one request of at most 16 output tokens (`max_tokens` 16) per configured leg, so a run makes at most three provider calls, and with no leg configured it prints `real-provider: skipped (no leg configured)` and calls no provider.",
    "An origin is a host with no path and each adapter uses its provider's standard path (`/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/api/chat`); providers under a path (OpenRouter, Groq, OpenCode Zen) arrive with `add-llm-base-path`, and the required leg may use one once it lands.",
  ];
  for (const line of expected) {
    assert.ok(lines.includes(line), `a whole line: ${line.slice(0, 40)}`);
  }
});
