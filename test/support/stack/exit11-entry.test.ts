// The exit-11 entry, its step and the Python test (criterion C-8053bc93).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { scriptProblems } from "./project.ts";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const STEP_NAME = "45-exit11.sh";
const STEP_PATH = join(STEP_DIR, STEP_NAME);
const ENTRY_PATH = "test/support/stack/exit11.ts";
const PYTHON_PATH = "e2e/test_stack_conformance.py";
const PYTHON_TEST = "test_exit_11_streaming_ladder";
const USAGE = "usage: exit11.ts run <rung>, verdict";

interface EntryResult {
  status: number | null;
  stdout: string;
  stderr: string;
}

function readText(path: string): string {
  assert.equal(existsSync(path), true, `${path} exists`);
  return readFileSync(path, "utf8");
}

function committedSteps(): Record<string, string> {
  assert.equal(existsSync(STEP_DIR), true, `${STEP_DIR} exists`);
  const steps: Record<string, string> = {};
  for (const name of readdirSync(STEP_DIR).filter((file) => file.endsWith(".sh")).sort()) {
    steps[name] = readFileSync(join(STEP_DIR, name), "utf8");
  }
  return steps;
}

function runEntry(args: readonly string[], env: NodeJS.ProcessEnv = process.env): EntryResult {
  const result = spawnSync(process.execPath, [ENTRY_PATH, ...args], {
    encoding: "utf8",
    timeout: 60000,
    env,
  });
  return { status: result.status, stdout: result.stdout, stderr: result.stderr };
}

function replaceOnce(text: string, from: string, to: string): string {
  const out = text.replace(from, to);
  assert.notEqual(out, text, `the edit found ${from}`);
  return out;
}

function editLine(text: string, needle: string, edit: (line: string) => string): string {
  const lines = text.split("\n");
  const index = lines.findIndex((line) => line.includes(needle));
  assert.notEqual(index, -1, `the step holds ${needle}`);
  const line = lines[index] ?? "";
  const next = edit(line);
  assert.notEqual(next, line, `the edit changes ${needle}`);
  lines[index] = next;
  return lines.join("\n");
}

function commands(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

function pythonBlock(lines: readonly string[], name: string): string {
  const index = lines.findIndex((line) => line.startsWith(`def ${name}(`));
  assert.notEqual(index, -1, `${name} is defined`);
  let start = index;
  while (start > 0 && (lines[start - 1] ?? "").trimStart().startsWith("@")) start -= 1;
  let end = index + 1;
  while (end < lines.length) {
    const line = lines[end] ?? "";
    if (line.startsWith("def ") || line.startsWith("@")) break;
    end += 1;
  }
  return lines.slice(start, end).join("\n");
}

test("C-8053bc93 the entry answers a bad mode and its step is clean", () => {
  for (const argv of [[], ["run", "3"], ["run", "1", "2"], ["verdict", "extra"], ["nothing"]]) {
    const result = runEntry(argv);
    const command = [ENTRY_PATH, ...argv].join(" ");
    assert.equal(result.status, 64, `node ${command} exits 64\n${result.stderr}`);
    assert.equal(result.stdout, "", `node ${command} prints nothing\n${result.stdout}`);
    assert.ok(result.stderr.includes(USAGE), `node ${command} prints its usage\n${result.stderr}`);
  }

  const env = { ...process.env };
  delete env["STACK_OUT"];
  delete env["STACK_RUN"];
  const verdict = runEntry(["verdict"], env);
  assert.equal(verdict.status, 1, `node ${ENTRY_PATH} verdict exits 1\n${verdict.stderr}`);
  assert.equal(verdict.stdout, "", "the verdict without a run directory prints no line");
  assert.match(verdict.stderr, /STACK_OUT and STACK_RUN are not set/);

  const script = readText(SCRIPT_PATH);
  const steps = committedSteps();
  assert.equal(steps[STEP_NAME] !== undefined, true, `${STEP_NAME} exists`);
  assert.deepEqual(scriptProblems(script, steps), []);
});

test("C-8053bc93 each altered step copy names its row", () => {
  const script = readText(SCRIPT_PATH);
  const steps = committedSteps();
  const committed = steps[STEP_NAME];
  assert.equal(committed !== undefined, true, `${STEP_NAME} exists`);
  const text = committed ?? "";
  const prefix = `step ${STEP_NAME}: `;

  const noSet = replaceOnce(text, "set -euo pipefail\n", "");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: noSet }), [
    `${prefix}first command is not set -euo pipefail`,
  ]);

  const assigned = replaceOnce(text, "set -euo pipefail\n", "set -euo pipefail\nRUN_OUT=x\n");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: assigned }), [
    `${prefix}S18 assigns a script variable`,
  ]);

  const escaped = replaceOnce(text, "set -euo pipefail\n", "set -euo pipefail\neval true\n");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: escaped }), [
    `${prefix}S18 shell escape (eval, source, exec, xargs, unset, trap)`,
  ]);

  const second = editLine(text, "exit11-$rung-after.json", (line) =>
    line.replace("$COMPOSE run --rm -T runner", "$COMPOSE exec -T runner"),
  );
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: second }), [
    `${prefix}S5 docker inspect is not allowed outside a pipe into the runner`,
  ]);

  const dockerRun = editLine(text, 'exit11.ts run "$rung"', (line) =>
    line.replace("$COMPOSE run", "docker compose run"),
  );
  const altered = commands(dockerRun).find(
    (line) => line.startsWith("docker compose run") && line.includes("exit11.ts run"),
  );
  assert.notEqual(altered, undefined, "the altered step holds the docker compose line");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: dockerRun }), [
    `${prefix}S3 docker compose outside $COMPOSE: ${altered ?? ""}`,
  ]);
});

test("C-8053bc93 the step loops over the rungs between its snapshots", () => {
  const lines = commands(readText(STEP_PATH));

  const loop = lines.findIndex((line) => line.startsWith("for rung in "));
  assert.notEqual(loop, -1, "the step loops over the rungs");
  assert.equal(lines[loop], "for rung in 1 2 4 8 16; do", "the loop list is EXIT11_RUNGS");

  const before = lines.findIndex(
    (line) => line.includes("conformance.ts snapshot") && line.includes("exit11-$rung-before.json"),
  );
  const run = lines.findIndex((line) => line.includes('exit11.ts run "$rung"'));
  const after = lines.findIndex(
    (line) => line.includes("conformance.ts snapshot") && line.includes("exit11-$rung-after.json"),
  );
  const failed = lines.findIndex((line) => line === 'if [ "$status" != 0 ]; then');
  const stop = lines.findIndex((line, index) => index > failed && line === "break");

  assert.ok(before > loop, "the before snapshot is inside the loop");
  assert.ok(run > before, "the run follows the before snapshot");
  assert.ok(after > run, "the after snapshot follows the run");
  assert.ok(failed > after, "the status check follows the after snapshot");
  assert.ok(stop > failed, "the loop leaves after a failed run");
  assert.ok(
    (lines[before] ?? "").startsWith("docker inspect $( $COMPOSE ps -q ) | "),
    "the before snapshot inspects the containers",
  );
  assert.ok(
    (lines[after] ?? "").startsWith("docker inspect $( $COMPOSE ps -q ) | "),
    "the after snapshot inspects the containers",
  );
  assert.equal(
    lines[lines.length - 1],
    "$COMPOSE run --rm runner node test/support/stack/exit11.ts verdict",
    "the step ends with the verdict",
  );
});

test("C-8053bc93 the Python file holds the ladder test that asserts the verdict line", () => {
  assert.equal(existsSync(STEP_PATH), true, `${STEP_PATH} exists`);
  const lines = readText(PYTHON_PATH).split("\n");
  const block = pythonBlock(lines, PYTHON_TEST);
  assert.ok(block.includes("@pytest.mark.stack"), `${PYTHON_TEST} is marked stack`);
  assert.ok(block.includes('@pytest.mark.milestone("M9")'), `${PYTHON_TEST} is marked milestone M9`);
  assert.ok(block.includes('@pytest.mark.l4("C-7df7325c")'), `${PYTHON_TEST} is marked C-7df7325c`);
  assert.ok(
    block.includes('ok(node("test/support/stack/exit11.ts", "verdict"), "exit11")'),
    `${PYTHON_TEST} asserts the exit11 ok line`,
  );
});
