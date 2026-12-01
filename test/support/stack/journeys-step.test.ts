// The journeys step, the conftest names it edits and the README row (criterion C-41ff6de3).
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { scriptProblems } from "./project.ts";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const STEP_NAME = "50-journeys.sh";
const STEP_PREFIX = `step ${STEP_NAME}: `;
const README_PATH = "test/support/README.md";
const PYTEST_COMMAND = 'pytest e2e -m "not fake_only and not stack"';
const README_ROW_PREFIX =
  "| `stack/control.ts`, `stack/keycloak-login.ts`, `stack/seed.ts` | `add-stack-seeding` |";
const MARKER_TEXT =
  "fake_only: needs the fake stack's control listener; deselected on the stack profile";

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

function occurrences(text: string, part: string): number {
  return text.split(part).length - 1;
}

function lineIndexOf(text: string, part: string): number {
  return text.split("\n").findIndex((line) => line.includes(part));
}

test("C-41ff6de3 the journeys step and conftest", () => {
  const script = readText(SCRIPT_PATH);
  const steps = committedSteps();
  assert.equal(steps[STEP_NAME] !== undefined, true, `${STEP_NAME} exists`);
  const committed = steps[STEP_NAME] ?? "";

  assert.deepEqual(scriptProblems(script, steps), []);

  const altered = committed.replace("$COMPOSE run", "docker compose run");
  assert.notEqual(altered, committed, "the edit changes the step");
  const commandLine = altered
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("docker compose run"));
  assert.notEqual(commandLine, undefined, "the altered step holds the docker compose line");
  assert.deepEqual(scriptProblems(script, { ...steps, [STEP_NAME]: altered }), [
    `${STEP_PREFIX}S3 docker compose outside $COMPOSE: ${commandLine ?? ""}`,
  ]);

  assert.equal(occurrences(committed, PYTEST_COMMAND), 1, "the step runs the journeys once");
  assert.equal(committed.includes("--tb=short"), true, "the step asks for a short traceback");
  assert.equal(
    committed.includes('--junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml"'),
    true,
    "the step writes the junit file under the run directory",
  );

  const conftest = readText("e2e/conftest.py");
  const conftestLines = [
    'if "E2E_BASE_URL" in os.environ and "L4_E2E_BASE_URL" not in os.environ:',
    'os.environ["L4_E2E_BASE_URL"] = os.environ["E2E_BASE_URL"]',
    "def reset_state() -> None:",
    "def first_reset(profile: str) -> None:",
    "@pytest.fixture(scope=\"session\", autouse=True)",
    "def stack_seeded(e2e_profile: str) -> None:",
    "def seed_users(",
    "def is_fake_only(",
    "def is_me_response(",
    "def check_capabilities(",
    "STACK_RESET_TIMEOUT_S = 300",
    "config.addinivalue_line(",
  ];
  for (const line of conftestLines) {
    assert.equal(conftest.includes(line), true, `conftest holds ${line}`);
  }
  assert.equal(conftest.includes(MARKER_TEXT), true, "conftest registers the fake_only marker text");

  const guardLine = lineIndexOf(conftest, conftestLines[0] ?? "");
  const mirrorLine = lineIndexOf(conftest, conftestLines[1] ?? "");
  assert.ok(guardLine >= 0 && guardLine < mirrorLine, "the mirror guard sits above the assignment");
  const decoratorLine = lineIndexOf(conftest, conftestLines[4] ?? "");
  const seededLine = lineIndexOf(conftest, conftestLines[5] ?? "");
  assert.equal(
    decoratorLine >= 0 && decoratorLine + 1 === seededLine,
    true,
    "the session fixture decorator is directly above stack_seeded",
  );

  for (const def of [
    "def watch_csp(page) -> list[str]:",
    "def assert_layout(page, max_banner_px: int = 72) -> None:",
    "def login(",
    "def assert_accessible(",
  ]) {
    assert.equal(conftest.includes(def), true, `conftest keeps ${def}`);
  }

  const python = readText("e2e/test_stack_seeding.py");
  assert.equal(python.includes('@pytest.mark.milestone("M8")'), true, "the Python tests carry M8");
  for (const id of ["C-9f2ca313", "C-96935fd5", "C-78c649be"]) {
    assert.equal(
      python.includes(`@pytest.mark.l4("${id}")`),
      true,
      `the Python tests tag ${id}`,
    );
  }

  const readme = readText(README_PATH);
  const rows = readme.split("\n").filter((line) => line.startsWith(README_ROW_PREFIX));
  assert.equal(rows.length, 1, "the README has one row for the stack seeding helpers");
});
