// The pinned run steps, the stack Python file and the README row (criterion C-538f6b35).
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { scriptProblems } from "./project.ts";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const PYTHON_PATH = "e2e/test_stack_conformance.py";
const README_PATH = "test/support/README.md";

const STEP_NAMES = [
  "05-snapshot.sh",
  "40-contracts.sh",
  "60-conformance.sh",
  "90-checks.sh",
] as const;

interface PythonRow {
  name: string;
  id: string;
  entries: readonly string[];
  fixtures?: readonly string[];
}

const PYTHON_ROWS: readonly PythonRow[] = [
  {
    name: "test_exit_10_six_containers_within_their_limits",
    id: "C-573d23d6",
    entries: ["test/support/stack/conformance.ts", "exit10"],
  },
  {
    name: "test_exit_12_path_b_in_production_mode",
    id: "C-61cbee8d",
    entries: ["test/support/stack/conformance.ts", "test/support/stack/contracts.ts", "exit12"],
  },
  {
    name: "test_exit_19_keycloak_side",
    id: "C-55fe75c6",
    entries: ["test/support/stack/contracts.ts", "exit19"],
  },
  {
    name: "test_oidc_contract_against_keycloak",
    id: "C-cbde6ea3",
    entries: ["test/support/stack/contracts.ts", "oidc"],
  },
  {
    name: "test_egress_contract_against_mintkey",
    id: "C-cbde6ea3",
    entries: ["test/support/stack/contracts.ts", "egress"],
  },
  {
    name: "test_d16_engine_writes_through_the_real_vault",
    id: "C-b5b4cac0",
    entries: ["test/support/stack/credential-probe.ts"],
    fixtures: ["fresh_state"],
  },
  {
    name: "test_c4_egress_refuses_loopback",
    id: "C-919bd381",
    entries: ["test/support/stack/contracts.ts", "c4", 'record_property("c4"'],
    fixtures: ["record_property"],
  },
  {
    name: "test_mintkey_events_reach_the_sink",
    id: "C-640a7f33",
    entries: ["test/support/stack/sink-probe.ts"],
    fixtures: ["fresh_state"],
  },
];

const README_PREFIX =
  "| `stack/contracts.ts`, `stack/conformance.ts`, `stack/sink-probe.ts`, `stack/credential-probe.ts` | `add-stack-conformance` |";
const README_ROW = `${README_PREFIX} The contract runner, exit checks, redacted snapshots and probes of the closing stack run |`;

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

function replaceOnce(text: string, from: string, to: string): string {
  const out = text.replace(from, to);
  assert.notEqual(out, text, `the edit found ${from}`);
  return out;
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

function importedRoot(line: string): string | undefined {
  const trimmed = line.trim();
  if (trimmed.startsWith("import ")) {
    return trimmed.slice("import ".length).trim().split(/[\s.,]/)[0];
  }
  if (trimmed.startsWith("from ")) {
    return trimmed.slice("from ".length).trim().split(/[\s.,]/)[0];
  }
  return undefined;
}

test("C-538f6b35 the committed steps pass and altered copies name their rows", () => {
  const script = readText(SCRIPT_PATH);
  const steps = committedSteps();

  for (const name of STEP_NAMES) {
    assert.equal(existsSync(join(STEP_DIR, name)), true, `${name} exists`);
  }
  assert.deepEqual(scriptProblems(script, steps), []);

  const altered: ReadonlyArray<[string, (text: string) => string, string]> = [
    [
      "40-contracts.sh",
      (text) => replaceOnce(text, "$COMPOSE run", "docker compose run"),
      "step 40-contracts.sh: S3 docker compose outside $COMPOSE: docker compose run --rm runner node test/support/stack/contracts.ts run",
    ],
    [
      "05-snapshot.sh",
      (text) => `${text}docker inspect $( $COMPOSE ps -q ) > "$RUN_OUT/raw.json"\n`,
      "step 05-snapshot.sh: S5 docker inspect is not allowed outside a pipe into the runner",
    ],
    [
      "90-checks.sh",
      (text) => replaceOnce(text, "set -euo pipefail\n", "set -euo pipefail\nset -x\n"),
      "step 90-checks.sh: S8 prints the environment or traces commands: set -x",
    ],
  ];

  for (const [name, edit, expected] of altered) {
    const text = steps[name];
    assert.notEqual(text, undefined, `${name} is in the committed step set`);
    const edited = edit(text ?? "");
    assert.deepEqual(scriptProblems(script, { ...steps, [name]: edited }), [expected], name);
  }
});

const STEP_COMMANDS: Readonly<Record<(typeof STEP_NAMES)[number], readonly string[]>> = {
  "05-snapshot.sh": [
    "set -euo pipefail",
    'docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/before.json"',
    'echo "snapshot: before.json"',
  ],
  "40-contracts.sh": [
    "set -euo pipefail",
    "$COMPOSE run --rm runner node test/support/stack/contracts.ts run",
    'docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/flood-before.json"',
    "$COMPOSE run --rm runner node test/support/stack/contracts.ts flood",
    'docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/flood-after.json"',
    "$COMPOSE run --rm runner node test/support/stack/contracts.ts bracket",
    'echo "contracts: recorded"',
  ],
  "60-conformance.sh": [
    "set -euo pipefail",
    '$COMPOSE run --rm runner uv run --project e2e --frozen pytest e2e -m stack --tb=short --junitxml="/run/stack-out/$STACK_RUN/conformance-junit.xml"',
    'echo "conformance done"',
  ],
  "90-checks.sh": [
    "set -euo pipefail",
    'docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot > "$RUN_OUT/after.json" || true',
    "$COMPOSE run --rm runner node test/support/stack/contracts.ts checks",
  ],
};

function commands(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"));
}

test("C-538f6b35 the four steps hold the commands of the data file", () => {
  const steps = committedSteps();
  for (const name of STEP_NAMES) {
    const text = steps[name];
    assert.notEqual(text, undefined, `${name} is in the committed step set`);
    assert.deepEqual(commands(text ?? ""), STEP_COMMANDS[name], name);
  }
});

test("C-538f6b35 the steps bracket the flood and run pytest with a short traceback", () => {
  const steps = committedSteps();

  const contracts = steps["40-contracts.sh"] ?? "";
  const run = contracts.indexOf("contracts.ts run");
  const flood = contracts.indexOf("contracts.ts flood");
  const bracket = contracts.indexOf("contracts.ts bracket");
  assert.ok(run >= 0, "40-contracts.sh runs the contract suites");
  assert.ok(flood >= 0, "40-contracts.sh runs contracts.ts flood");
  assert.ok(bracket >= 0, "40-contracts.sh runs contracts.ts bracket");
  assert.ok(run < flood, "40-contracts.sh runs contracts.ts run before the flood");
  assert.ok(flood < bracket, "40-contracts.sh brackets the flood with contracts.ts bracket after it");

  const conformance = steps["60-conformance.sh"] ?? "";
  assert.match(conformance, /pytest e2e -m stack/, "60-conformance.sh runs the stack pytest selection");
  assert.match(conformance, /--tb=short/, "60-conformance.sh runs pytest with --tb=short");
});

test("C-538f6b35 the Python file defines the eight stack tests and obeys its rules", () => {
  const text = readText(PYTHON_PATH);
  const lines = text.split("\n");

  assert.equal(text.includes("os.environ"), false, "the file reads no environment variable");

  const allowedImports = new Set(["os", "subprocess", "sys", "pathlib", "pytest"]);
  for (const line of lines) {
    const root = importedRoot(line);
    if (root !== undefined) {
      assert.equal(allowedImports.has(root), true, `the import of ${root} is allowed`);
    }
  }

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "" || trimmed.startsWith("#")) continue;
    if (line !== line.trimStart()) continue;
    assert.match(
      line,
      /^(?:import |from |@|def )/,
      `module level holds only imports, decorators and def: ${line}`,
    );
  }

  const nodeBlock = pythonBlock(lines, "node");
  for (const fragment of [
    "def node(*args, check=True)",
    '["node", *args]',
    "cwd=Path(__file__).resolve().parent.parent",
    "capture_output=True",
    "text=True",
    "timeout=300",
  ]) {
    assert.ok(nodeBlock.includes(fragment), `the node helper holds ${fragment}`);
  }
  assert.equal(nodeBlock.includes("env="), false, "the node helper inherits the environment");

  for (const row of PYTHON_ROWS) {
    const block = pythonBlock(lines, row.name);
    assert.ok(block.includes("@pytest.mark.stack"), `${row.name} is marked stack`);
    assert.ok(block.includes('@pytest.mark.milestone("M8")'), `${row.name} is marked milestone M8`);
    assert.ok(block.includes(`@pytest.mark.l4("${row.id}")`), `${row.name} is marked ${row.id}`);
    for (const entry of row.entries) {
      assert.ok(block.includes(entry), `${row.name} runs ${entry}`);
    }
    for (const fixture of row.fixtures ?? []) {
      assert.ok(block.includes(fixture), `${row.name} takes ${fixture}`);
    }
  }
});

test("C-538f6b35 the README names the four stack helpers once", () => {
  const readme = readText(README_PATH);
  const rows = readme.split("\n").filter((line) => line.startsWith(README_PREFIX));
  assert.equal(rows.length, 1, "exactly one README row starts with the four helpers and the change");
  assert.equal(rows[0], README_ROW, "the README row is the one test-plan-data names");
});
