// Every Node file the stack run starts must run its main when started as a script. A module with no entry block loads,
// does nothing and exits 0, so a step or a stack test that only checks the exit code passes without checking anything.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const PYTHON_PATH = "e2e/test_stack_conformance.py";
const EXIT11_ENTRY = "test/support/stack/exit11.ts";
const EXIT11_STEP = "scripts/stack-e2e.d/45-exit11.sh";
const ENTRY_GUARD = "process.argv[1] === fileURLToPath(import.meta.url)";

function startedFiles(): string[] {
  const sources = [SCRIPT_PATH, PYTHON_PATH];
  for (const name of readdirSync(STEP_DIR).filter((file) => file.endsWith(".sh")).sort()) {
    sources.push(join(STEP_DIR, name));
  }
  const files = new Set<string>();
  for (const source of sources) {
    for (const match of readFileSync(source, "utf8").matchAll(/(?:src|test\/support)\/[A-Za-z0-9_/.-]+\.ts/g)) {
      files.add(match[0]);
    }
  }
  return [...files].sort();
}

test("every Node file the stack run starts has an entry block", () => {
  assert.equal(existsSync(EXIT11_STEP), true, "the stack run has the exit-11 step that starts exit11.ts");
  const files = startedFiles();
  for (const file of [
    "test/support/stack/contracts.ts",
    "test/support/stack/conformance.ts",
    EXIT11_ENTRY,
  ]) {
    assert.ok(files.includes(file), `the stack run starts ${file}`);
  }
  for (const file of files) {
    assert.ok(readFileSync(file, "utf8").includes(ENTRY_GUARD), `${file} runs its main when started as a script`);
  }
});

test("the contract runner and the conformance checks answer a bad mode with their usage", () => {
  const cases: { argv: string[]; usage: string }[] = [
    { argv: ["test/support/stack/contracts.ts"], usage: "usage: contracts.ts run, flood" },
    { argv: ["test/support/stack/contracts.ts", "verdict", "nothing"], usage: "usage: contracts.ts verdict" },
    { argv: ["test/support/stack/conformance.ts", "nothing"], usage: "usage: conformance.ts snapshot" },
    { argv: [EXIT11_ENTRY], usage: "usage: exit11.ts run" },
  ];
  for (const { argv, usage } of cases) {
    const result = spawnSync(process.execPath, argv, { encoding: "utf8", timeout: 60000 });
    assert.equal(result.status, 64, `node ${argv.join(" ")} exits 64\n${result.stderr}`);
    assert.ok(result.stderr.includes(usage), `node ${argv.join(" ")} prints its usage\n${result.stderr}`);
  }
  assert.equal(existsSync(EXIT11_STEP), true, "the stack run has the exit-11 step that starts exit11.ts");
  assert.ok(startedFiles().includes(EXIT11_ENTRY), "the stack run starts exit11.ts");
});

test("a verdict with no run directory fails instead of passing", () => {
  const env = { ...process.env };
  delete env["STACK_OUT"];
  delete env["STACK_RUN"];
  for (const argv of [
    ["test/support/stack/contracts.ts", "verdict", "c4"],
    ["test/support/stack/conformance.ts", "exit10"],
    [EXIT11_ENTRY, "verdict"],
  ]) {
    const result = spawnSync(process.execPath, argv, { encoding: "utf8", timeout: 60000, env });
    assert.equal(result.status, 1, `node ${argv.join(" ")} exits 1\n${result.stderr}`);
    assert.match(result.stderr, /STACK_OUT and STACK_RUN are not set/);
  }
  assert.equal(existsSync(EXIT11_STEP), true, "the stack run has the exit-11 step that runs the verdict");
  const lines = readFileSync(EXIT11_STEP, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
  assert.equal(
    lines[lines.length - 1],
    "$COMPOSE run --rm runner node test/support/stack/exit11.ts verdict",
    "the exit-11 step ends with the verdict",
  );
});
