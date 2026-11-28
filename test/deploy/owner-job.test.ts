// The owner job script: its rules on the committed text and nine edits (rows O1 to O9), and its calls against the registry.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { createDefaultRegistry } from "../../src/cli/builtin.ts";
import { ownerJobProblems, readCompose } from "./compose.ts";

type Row = { name: string; edit: (s: string) => string; problems: string[] };

const REPO = join(import.meta.dirname, "..", "..");
const SCRIPT_FILE = join(REPO, "deploy", "owner-job.sh");

const STEPS = [
  "db-roles",
  "db-prepare",
  "tenant-create",
  "tenant-idp",
  "tenant-sink",
  "admin bootstrap-admin",
];

function committedScript(): string {
  assert.ok(existsSync(SCRIPT_FILE), "deploy/owner-job.sh exists");
  return readFileSync(SCRIPT_FILE, "utf8");
}

function callLines(script: string): string[] {
  return script.split("\n").filter((line) => line.includes("node src/cli/main.ts "));
}

function wordsOf(line: string): string[] {
  const after = line.slice(line.indexOf("node src/cli/main.ts ") + "node src/cli/main.ts ".length);
  return after.split(/\s+/).filter((word) => word.length > 0);
}

const BASE_STEPS = `[${STEPS.join(", ")}]`;

const ROWS: Row[] = [
  {
    name: "O1 steps swapped",
    edit: (s) =>
      s.replace("db-roles", "XX").replace("db-prepare", "db-roles").replace("XX", "db-prepare"),
    problems: [
      `owner-job: steps are [db-prepare, db-roles, tenant-create, tenant-idp, tenant-sink, admin bootstrap-admin], expected ${BASE_STEPS}`,
    ],
  },
  {
    name: "O2 the sink step removed",
    edit: (s) => s.replace(/.*tenant-sink.*\n/, ""),
    problems: [
      `owner-job: steps are [db-roles, db-prepare, tenant-create, tenant-idp, admin bootstrap-admin], expected ${BASE_STEPS}`,
      "owner-job: tenant-sink does not name the tenant",
    ],
  },
  {
    name: "O3 tenant-sink without the name",
    edit: (s) =>
      s.replace(
        'node src/cli/main.ts tenant-sink --tenant-name "$OWNER_JOB_TENANT_NAME"',
        "node src/cli/main.ts tenant-sink",
      ),
    problems: ["owner-job: tenant-sink does not name the tenant"],
  },
  {
    name: "O4 tenant-idp without the issuer",
    edit: (s) => s.replace(' --issuer "$OWNER_JOB_ISSUER" --organization', " --organization"),
    problems: ["owner-job: tenant-idp lacks --issuer or --organization"],
  },
  {
    name: "O5 bootstrap without the issuer",
    edit: (s) => s.replace(' --issuer "$OWNER_JOB_ISSUER" --operator', " --operator"),
    problems: ["owner-job: bootstrap-admin does not pass --issuer"],
  },
  {
    name: "O6 bootstrap without the tenant",
    edit: (s) => s.replace('--tenant "$tenant_id"', ""),
    problems: ["owner-job: bootstrap-admin does not pass --tenant"],
  },
  {
    name: "O7 no set -eu",
    edit: (s) => s.replace("set -eu\n", ""),
    problems: ["owner-job: first command is not set -eu"],
  },
  {
    name: "O8 a failure ignored",
    edit: (s) => s.replace("db-prepare\n", "db-prepare || true\n"),
    problems: ["owner-job: a failure is ignored"],
  },
  {
    name: "O9 bash instead of sh",
    edit: (s) => s.replace("#!/bin/sh", "#!/bin/bash"),
    problems: ["owner-job: first line is not #!/bin/sh"],
  },
];

test("C-60c735b0 the committed owner job answers no problem and holds the six calls in order", () => {
  const script = committedScript();
  assert.ok(script.startsWith("#!/bin/sh\n"), "starts with #!/bin/sh");
  assert.equal(script.includes("/run/secrets"), false);
  const steps = callLines(script).map((line) => {
    const words = wordsOf(line);
    return words[0] === "admin" ? words.slice(0, 2).join(" ") : (words[0] ?? "");
  });
  assert.deepEqual(steps, STEPS);
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = ownerJobProblems(script);
  });
  assert.deepEqual(problems, []);
});

test("C-60c735b0 each edited owner job answers exactly its row's problems", () => {
  const script = committedScript();
  for (const row of ROWS) {
    const edited = row.edit(script);
    assert.notEqual(edited, script, `${row.name} changes the script`);
    let problems: string[] = [];
    assert.doesNotThrow(() => {
      problems = ownerJobProblems(edited);
    });
    assert.deepEqual(problems, row.problems, row.name);
  }
});

test("C-4dad21c6 the script uses only registered commands, their options and compose variables", () => {
  const script = committedScript();
  const registry = createDefaultRegistry();
  const calls = callLines(script);
  assert.equal(calls.length, STEPS.length);
  for (const [index, line] of calls.entries()) {
    const words = wordsOf(line);
    const found = registry.find(words);
    assert.ok(found, `call ${index} names a registered command`);
    assert.equal(found.name, STEPS[index]);
    const used = words
      .filter((word) => word.startsWith("--"))
      .map((word) => word.slice(2));
    for (const option of used) {
      assert.ok(Object.hasOwn(found.command.options, option), `${found.name} declares --${option}`);
    }
    for (const [option, spec] of Object.entries(found.command.options)) {
      if (spec.required === true) {
        assert.ok(used.includes(option), `${found.name} passes --${option}`);
      }
    }
  }
  assert.equal(registry.find(["db-roles"])?.command.database, false);
  assert.equal(registry.find(["db-prepare"])?.command.database, true);

  const variables = [...new Set(script.match(/OWNER_JOB_[A-Z_]+/g) ?? [])].sort();
  assert.deepEqual(variables, [
    "OWNER_JOB_ISSUER",
    "OWNER_JOB_ORGANIZATION",
    "OWNER_JOB_TENANT_NAME",
  ]);
  const doc = readCompose() as { services?: Record<string, { environment?: Record<string, unknown> }> };
  const environment = doc.services?.["owner-job"]?.environment ?? {};
  for (const variable of variables) {
    assert.ok(Object.hasOwn(environment, variable), `owner-job sets ${variable}`);
  }
});
