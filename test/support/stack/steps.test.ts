import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { RESERVED_HOST_PORTS, scriptProblems } from "./project.ts";

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const OVERLAY_STEP = "10-overlay.sh";
const RESET_STEP = "20-reset.sh";
const README_PATH = "test/support/README.md";

function committedScript(): string {
  assert.equal(existsSync(SCRIPT_PATH), true, `${SCRIPT_PATH} exists`);
  return readFileSync(SCRIPT_PATH, "utf8");
}

function committedSteps(): Record<string, string> {
  assert.equal(existsSync(STEP_DIR), true, `${STEP_DIR} exists`);
  const steps: Record<string, string> = {};
  for (const name of readdirSync(STEP_DIR).filter((file) => file.endsWith(".sh")).sort()) {
    steps[name] = readFileSync(path.join(STEP_DIR, name), "utf8");
  }
  return steps;
}

test("C-9a0e988e: the committed steps, two altered copies and the README row", () => {
  const script = committedScript();
  const steps = committedSteps();

  assert.equal(existsSync(path.join(STEP_DIR, OVERLAY_STEP)), true, `${OVERLAY_STEP} exists`);
  assert.equal(existsSync(path.join(STEP_DIR, RESET_STEP)), true, `${RESET_STEP} exists`);
  assert.deepEqual(scriptProblems(script, steps), []);

  const alteredOverlay = {
    ...steps,
    [OVERLAY_STEP]: (steps[OVERLAY_STEP] ?? "").replace("$COMPOSE run", "docker compose run"),
  };
  assert.notEqual(alteredOverlay[OVERLAY_STEP], steps[OVERLAY_STEP]);
  assert.deepEqual(scriptProblems(script, alteredOverlay), [
    `step ${OVERLAY_STEP}: S3 docker compose outside $COMPOSE: docker compose run --rm runner node test/support/stack/keycloak-overlay.ts`,
  ]);

  const alteredReset = {
    ...steps,
    [RESET_STEP]: `${steps[RESET_STEP] ?? ""}$COMPOSE down -v\n`,
  };
  assert.deepEqual(scriptProblems(script, alteredReset), [
    `step ${RESET_STEP}: S4 down outside the wipe command: $COMPOSE down -v`,
  ]);

  const reset = steps[RESET_STEP] ?? "";
  const prepare = "$COMPOSE run --rm runner node test/support/stack/reset.ts --prepare";
  const restart = "$COMPOSE restart ursitoare";
  const wait = "$COMPOSE run --rm runner node test/support/stack/reset.ts --wait";
  assert.equal((reset.match(new RegExp(prepare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length, 1);
  assert.equal((reset.match(new RegExp(restart.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length, 1);
  assert.equal((reset.match(new RegExp(wait.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g")) ?? []).length, 1);
  assert.ok(reset.indexOf(prepare) < reset.indexOf(restart));
  assert.ok(reset.indexOf(restart) < reset.indexOf(wait));
  assert.match(reset, /\[ "\$status" = 3 \]/);

  for (const text of Object.values(steps)) {
    for (const port of RESERVED_HOST_PORTS) {
      assert.equal(new RegExp(`(?<!\\d)${port}(?!\\d)`).test(text), false, `no reserved port ${port}`);
    }
  }

  const readme = readFileSync(README_PATH, "utf8");
  const rowPrefix = "| `stack/keycloak-overlay.ts`, `stack/reset.ts`, `stack/fake-admin.ts` | `add-stack-realm-reset` |";
  const rows = readme.split("\n").filter((line) => line.startsWith(rowPrefix));
  assert.equal(rows.length, 1, "exactly one README row for this change");
  assert.equal(
    rows[0],
    "| `stack/keycloak-overlay.ts`, `stack/reset.ts`, `stack/fake-admin.ts` | `add-stack-realm-reset` | The realm overlay through Keycloak's admin API, the engine-database reset from a template, and the in-process fake admin server that tests them |",
  );
  const stackRows = readme.split("\n").filter((line) => line.startsWith("| `stack/` |"));
  assert.equal(stackRows.length, 1, "U61's stack row remains once");
});
