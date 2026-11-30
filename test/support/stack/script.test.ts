// The rules of scriptProblems on scripts/stack-e2e.sh and its steps (criteria C-5b8e7067, C-b94918a8).
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { projectMain, scriptProblems } from "./project.ts";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: unknown };

const SCRIPT_PATH = "scripts/stack-e2e.sh";
const STEP_DIR = "scripts/stack-e2e.d";
const STEP_NAME = "30-proxy-smoke.sh";
const PREFIX = `step ${STEP_NAME}: `;
const STATE_FILES = [
  ".env",
  "secrets/",
  "users.json",
  "clients.json",
  "ca/ca.pem",
  "tls/cert.pem",
  "tls/key.pem",
];

function attempt<T>(call: () => T): Attempt<T> {
  try {
    return { ok: true, value: call() };
  } catch (error) {
    return { ok: false, thrown: error };
  }
}

function valueOf<T>(result: Attempt<T>): T {
  if (!result.ok) {
    assert.fail(`the call threw: ${String(result.thrown)}`);
  }
  return result.value;
}

function committedScript(): string {
  assert.equal(existsSync(SCRIPT_PATH), true, `${SCRIPT_PATH} exists`);
  return readFileSync(SCRIPT_PATH, "utf8");
}

function committedSteps(): Record<string, string> {
  assert.equal(existsSync(STEP_DIR), true, `${STEP_DIR} exists`);
  const steps: Record<string, string> = {};
  for (const name of readdirSync(STEP_DIR).filter((file) => file.endsWith(".sh")).sort()) {
    steps[name] = readFileSync(join(STEP_DIR, name), "utf8");
  }
  return steps;
}

function committedStep(): string {
  const text = committedSteps()[STEP_NAME];
  assert.notEqual(text, undefined, `${STEP_NAME} exists`);
  return text ?? "";
}

function problems(script: string, steps: Record<string, string>): string[] {
  return valueOf(attempt(() => scriptProblems(script, steps)));
}

function replaceOnce(text: string, from: string | RegExp, to: string): string {
  const out = text.replace(from, to);
  assert.notEqual(out, text, `the edit found ${String(from)}`);
  return out;
}

const SCRIPT_ROWS: ReadonlyArray<[string, (s: string) => string, string]> = [
  ["S1", (s) => replaceOnce(s, "umask 077\n", ""), "S1 set -euo pipefail and umask 077 are not the first two commands"],
  ["S2", (s) => replaceOnce(s, "PROJECT=ursitoare-e2e\n", "PROJECT=ursitoare\n"), "S2 PROJECT is not ursitoare-e2e"],
  [
    "S3",
    (s) => replaceOnce(s, "$COMPOSE build", "docker compose build"),
    "S3 docker compose outside $COMPOSE: docker compose build",
  ],
  [
    "S4",
    (s) => replaceOnce(s, "$COMPOSE stop", "$COMPOSE down -v"),
    "S4 down outside the wipe command: $COMPOSE down -v",
  ],
  [
    "S5",
    (s) =>
      replaceOnce(
        s,
        '  docker compose -p "$PROJECT" down -v\n',
        '  docker compose -p "$PROJECT" down -v\n  docker volume rm "$names"\n',
      ),
    "S5 docker volume rm is not allowed",
  ],
  [
    "S5b",
    (s) => replaceOnce(s, 'mkdir -p "$RUN_OUT"\n', 'mkdir -p "$RUN_OUT"\ndocker system prune -f\n'),
    "S5 docker system is not allowed",
  ],
  [
    "S6",
    (s) =>
      replaceOnce(
        s,
        'names=$(docker volume ls -q --filter "label=com.docker.compose.project=$PROJECT")',
        "names=$(docker volume ls -q)",
      ),
    "S6 docker volume ls without the project label",
  ],
  [
    "S7",
    (s) => replaceOnce(s, 'RUNNER="docker run --rm -i -v', 'RUNNER="docker run --rm -i -p 8080:8080 -v'),
    "S7 names reserved port 8080",
  ],
  [
    "S8",
    (s) => replaceOnce(s, "set -euo pipefail\n", "set -euo pipefail\nset -x\n"),
    "S8 prints the environment or traces commands: set -x",
  ],
  [
    "S9",
    (s) => replaceOnce(s, "config --format json | $RUNNER", "config --format json | tee x | $RUNNER"),
    "S9 config is not piped straight into the runner",
  ],
  [
    "S10",
    (s) => replaceOnce(s, "\ntrap finish EXIT\n", "\n"),
    "S10 trap is not set between the state check and the build",
  ],
  [
    "S11",
    (s) => replaceOnce(s, "    $COMPOSE stop\n", ""),
    "S11 finish must run the 9N steps, then stop, when STARTED is 1",
  ],
  ["S12", (s) => replaceOnce(s, "STARTED=1\n", ""), "S12 STARTED=1 is not set right before up"],
  [
    "S13",
    (s) => replaceOnce(s, "[0-8][0-9]-*.sh", "*.sh"),
    "S13 steps below 90 do not run in file-name order",
  ],
  [
    "S14",
    (s) => replaceOnce(s, ".env secrets/ users.json", ".env users.json"),
    "S14 STATE_FILES differs from STACK_STATE_FILES",
  ],
  [
    "S15",
    (s) => replaceOnce(s, '    mv "$STATE" "$backup"\n', ""),
    "S15 wipe_project must move the state aside before down",
  ],
  [
    "S16",
    (s) => replaceOnce(s, 'if [ "$WIPE" = 1 ]; then\n  wipe_project\nfi\n', "wipe_project\n"),
    "S16 wipe_project is not called once under --wipe",
  ],
  [
    "S17",
    (s) => replaceOnce(s, 'mv "$STATE" "$backup"', 'rm -rf "$STATE"'),
    'S17 rm is used: rm -rf "$STATE"',
  ],
  [
    "S19",
    (s) => replaceOnce(s, "$COMPOSE build", "$COMPOSE -p ursitoare build"),
    "S19 a flag changes the project or files after $COMPOSE",
  ],
  [
    "S20",
    (s) => replaceOnce(s, /docker run --rm "\$RUNNER_IMAGE" node [^\n]*steps --script[^\n]*\n[^\n]*\n/, ""),
    "S20 the steps check is not between the build and the wipe",
  ],
  [
    "S21",
    (s) => replaceOnce(s, /unset [^\n]*\n/, ""),
    "S21 compose and URL variables are not unset before COMPOSE=",
  ],
];

const RUN = "$COMPOSE run --rm runner";
const HEADER = "#!/usr/bin/env bash\nset -euo pipefail\n\n";
const SNAPSHOT_PIPE =
  "docker inspect $( $COMPOSE ps -q ) | $COMPOSE run --rm -T runner node test/support/stack/conformance.ts snapshot";

const T9 = "S18 names a compose project";
const T10 = "S18 assigns a script variable";
const T12 = "S18 $COMPOSE subcommand is not run --rm runner, ps, restart or stop";
const T14 = "S18 shell escape (eval, source, exec, xargs, unset, trap)";
const T15 = "S18 reads a state or secret path";

const ADDED_LINE_ROWS: ReadonlyArray<[string, string, string]> = [
  ["T9", "$COMPOSE -p ursitoare stop", T9],
  ["T10", "COMPOSE=${COMPOSE/ursitoare-e2e/ursitoare}", T10],
  ["T11", 'docker run --rm -v "$HOME":/h alpine true', "S18 docker outside the inspect pipe into the runner"],
  ["T12", "$COMPOSE config", T12],
  ["T13", "x=$(docker volume prune -f)", "S5 docker volume prune is not allowed"],
  ["T14", 'eval "$COMPOSE stop"', T14],
  ["T15", "cat .stack-e2e/secrets/kek", T15],
  ["T16", "$COMPOSE run --rm -v /:/h runner true", T12],
  ["T17", "bash -c '$COMPOSE stop'", "S18 sh -c or bash -c"],
  ["T18", "true && docker system prune -af", "S5 docker system is not allowed"],
  [
    "T19",
    "docker run --rm -v /var/run/docker.sock:/var/run/docker.sock alpine true",
    "S18 names the Docker socket",
  ],
  ["T20", "echo x | xargs true", T14],
  ["T21", "$COMPOSE --project-name ursitoare stop", T9],
  ["T22", "x=`$COMPOSE ps -q`", "S18 backtick substitution"],
  ["T23", "cat $STATE/.env", T15],
  ["T24", "$(echo docker) volume prune -f", "S18 substitution other than $COMPOSE ps"],
  ["T25", "( $COMPOSE -p ursitoare stop )", T9],
];

const SCRIPT_VARIABLES = [
  "PROJECT",
  "COMPOSE",
  "RUNNER",
  "RUN_OUT",
  "STATE",
  "STEP_DIR",
  "STATE_FILES",
  "PATH",
  "STACK_RUN",
];

test("C-5b8e7067 the committed script and step are clean", () => {
  const script = committedScript();
  const steps = committedSteps();
  assert.deepEqual(Object.keys(steps).includes(STEP_NAME), true, "the step map holds 30-proxy-smoke.sh");
  assert.deepEqual(problems(script, steps), []);
  const line = /^STATE_FILES="([^"]*)"$/m.exec(script);
  assert.equal(line?.[1], STATE_FILES.join(" "));
  for (const text of ["8080", "8180", "39080", "39081", "prune", "set -x", "tee"]) {
    assert.equal(script.includes(text), false, `the script holds no ${text}`);
  }
});

test("C-b94918a8 scriptProblems names the broken script rules", () => {
  const script = committedScript();
  const step = committedStep();
  assert.deepEqual(problems(script, { [STEP_NAME]: step }), []);
  for (const [row, edit, text] of SCRIPT_ROWS) {
    const list = problems(edit(script), { [STEP_NAME]: step });
    assert.equal(list.includes(text), true, `${row} answers ${text}; got ${JSON.stringify(list)}`);
  }
});

test("C-b94918a8 scriptProblems names the broken step rules", () => {
  const script = committedScript();
  const step = committedStep();
  const fixed: ReadonlyArray<[string, string, string, string[]]> = [
    [
      "T1",
      STEP_NAME,
      replaceOnce(step, "$COMPOSE run", "docker compose run"),
      [`${PREFIX}S3 docker compose outside $COMPOSE: docker compose run --rm runner node test/support/stack/smoke.ts`],
    ],
    [
      "T2",
      STEP_NAME,
      `${step}$COMPOSE down -v\n`,
      [`${PREFIX}S4 down outside the wipe command: $COMPOSE down -v`],
    ],
    [
      "T3",
      STEP_NAME,
      replaceOnce(step, "set -euo pipefail", "set -eu"),
      [`${PREFIX}first command is not set -euo pipefail`],
    ],
    ["T4", "proxy.sh", step, ["step proxy.sh: name is not NN-words.sh"]],
    [
      "T5",
      STEP_NAME,
      `${step}docker volume prune -f\n`,
      [`${PREFIX}S5 docker volume prune is not allowed`],
    ],
    [
      "T6",
      STEP_NAME,
      `${step}env\n`,
      [`${PREFIX}S8 prints the environment or traces commands: env`],
    ],
    [
      "T7",
      STEP_NAME,
      `${step}docker inspect $( $COMPOSE ps -q ) > "$RUN_OUT/raw.json"\n`,
      [`${PREFIX}S5 docker inspect is not allowed outside a pipe into the runner`],
    ],
    [
      "T8",
      "05-snapshot.sh",
      `${HEADER}${SNAPSHOT_PIPE} > "$RUN_OUT/before.json"\n`,
      [],
    ],
  ];
  for (const [row, name, text, expected] of fixed) {
    assert.deepEqual(problems(script, { [name]: text }), expected, row);
  }
  for (const [row, line, cell] of ADDED_LINE_ROWS) {
    assert.deepEqual(
      problems(script, { [STEP_NAME]: `${step}${line}\n` }),
      [`${PREFIX}${cell}`],
      row,
    );
  }
  for (const name of SCRIPT_VARIABLES) {
    assert.deepEqual(
      problems(script, { [STEP_NAME]: `${step}${name}=x\n` }),
      [`${PREFIX}${T10}`],
      `T26 ${name}`,
    );
  }
  assert.deepEqual(
    problems(script, { [STEP_NAME]: `${step}export STACK_RUN=x\n` }),
    [`${PREFIX}${T10}`],
    "T26 export",
  );
});

test("C-b94918a8 scriptProblems accepts the carded steps and the status idiom", () => {
  const script = committedScript();
  const step = committedStep();
  const accepted: Record<string, string> = {
    "10-overlay.sh": `${HEADER}${RUN} node test/support/stack/keycloak-overlay.ts\n`,
    "20-reset.sh": `${HEADER}status=0\n${RUN} node test/support/stack/reset.ts --prepare || status=$?\n$COMPOSE restart ursitoare\n${RUN} node test/support/stack/reset.ts --wait\nexit "$status"\n`,
    "50-journeys.sh": `${HEADER}${RUN} uv run --project e2e --frozen pytest e2e -m "not fake_only and not stack" --tb=short --junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml"\n`,
    "60-conformance.sh": `${HEADER}${RUN} uv run --project e2e --frozen pytest e2e -m stack --tb=short --junitxml="/run/stack-out/$STACK_RUN/e2e-junit.xml"\n`,
    "05-snapshot.sh": `${HEADER}${SNAPSHOT_PIPE} > "$RUN_OUT/before.json"\n`,
    "40-contracts.sh": `${HEADER}${RUN} node test/support/stack/contracts.ts run\n${SNAPSHOT_PIPE} > "$RUN_OUT/mid.json"\n${RUN} node test/support/stack/contracts.ts flood\n${RUN} node test/support/stack/contracts.ts bracket\n`,
    "90-checks.sh": `${HEADER}${SNAPSHOT_PIPE} > "$RUN_OUT/after.json" || true\n${RUN} node test/support/stack/contracts.ts checks\n`,
    "95-runner-pipe.sh": `${HEADER}docker inspect $( $COMPOSE ps -q ) | $RUNNER node test/support/stack/conformance.ts snapshot > "$RUN_OUT/x.json"\n`,
    "96-status.sh": `${HEADER}status=0\n${RUN} true || status=$?\ncontainers=$($COMPOSE ps --format json)\n`,
  };
  for (const [name, text] of Object.entries(accepted)) {
    assert.deepEqual(problems(script, { [name]: text }), [], name);
  }
  assert.deepEqual(problems(script, { [STEP_NAME]: `${step}status=0\n` }), [], "status is not a script variable");
  assert.notDeepEqual(problems(script, { [STEP_NAME]: `${step}PATH=x\n` }), [], "PATH is");
});

test("C-b94918a8 projectMain steps reads a directory of steps", () => {
  const script = committedScript();
  const step = committedStep();
  const dir = mkdtempSync(join(tmpdir(), "stack-steps-"));
  writeFileSync(join(dir, STEP_NAME), step);
  const scriptFile = join(mkdtempSync(join(tmpdir(), "stack-script-")), "stack-e2e.sh");
  writeFileSync(scriptFile, script);
  const run = (): { code: number; out: string; err: string } => {
    let out = "";
    let err = "";
    const code = valueOf(
      attempt(() =>
        projectMain(["steps", "--script", scriptFile, "--dir", dir], {
          stdin: "",
          stdout: (text: string) => {
            out += text;
          },
          stderr: (text: string) => {
            err += text;
          },
        }),
      ),
    );
    return { code, out, err };
  };
  const clean = run();
  assert.deepEqual({ code: clean.code, out: clean.out, err: clean.err }, { code: 0, out: "", err: "" });
  writeFileSync(join(dir, "40-x.sh"), `${step}$COMPOSE -p ursitoare stop\n`);
  const broken = run();
  assert.equal(broken.code, 1);
  assert.equal(broken.out.trim(), `step 40-x.sh: ${T9}`);
});
