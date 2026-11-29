// The engine image: its Dockerfile and .dockerignore rules (rows D1 to D10) and the build context.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

import { buildContext, dockerfileProblems } from "./compose.ts";

type Row = { name: string; edit: (dockerfile: string, dockerignore: string) => [string, string]; problem: string };

const REPO = join(import.meta.dirname, "..", "..");
const DOCKERFILE = join(REPO, "Dockerfile");
const DOCKERIGNORE = join(REPO, ".dockerignore");

const NODE_DIGEST = "sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530";
const FROM_BUILD = `FROM node:24-bookworm-slim@${NODE_DIGEST} AS build`;
const FROM_DEPS = `FROM node:24-bookworm-slim@${NODE_DIGEST} AS deps`;
const FROM_RUNTIME = `FROM node:24-bookworm-slim@${NODE_DIGEST} AS runtime`;

function walkFiles(root: string, dir: string, prefix: string, out: string[]): void {
  let entries;
  try {
    entries = readdirSync(join(root, dir), { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    const rel = prefix === "" ? entry.name : `${prefix}/${entry.name}`;
    if (entry.isDirectory()) {
      walkFiles(root, `${dir}/${entry.name}`, rel, out);
    } else if (entry.isFile()) {
      out.push(rel);
    }
  }
}

function collectPaths(): string[] {
  const out: string[] = [];
  for (const top of ["src", "web", "test", "e2e", "seed", "tools", "docs", "deploy", "openspec"]) {
    walkFiles(REPO, top, top, out);
  }
  out.push("package.json", "pnpm-lock.yaml", ".env", "deploy/.env", "deploy/secrets/kek", ".stack-e2e/.env");
  return out;
}

const ROWS: Row[] = [
  {
    name: "D1 a base image by tag",
    edit: (d, i) => [d.replace(`node:24-bookworm-slim@${NODE_DIGEST} AS build`, "node:24-bookworm-slim AS build"), i],
    problem: "Dockerfile: base image node:24-bookworm-slim is not pinned by digest",
  },
  {
    name: "D2 test code copied into the runtime",
    edit: (d, i) => [d.replace("COPY --chown=node:node src ./src", "COPY --chown=node:node src ./src\nCOPY --chown=node:node test ./test"), i],
    problem: "Dockerfile: the runtime stage copies test",
  },
  {
    name: "D3 a root runtime",
    edit: (d, i) => [d.replace("USER node\n", ""), i],
    problem: "Dockerfile: the runtime user is root",
  },
  {
    name: "D4 an install without the lockfile",
    edit: (d, i) => [d.replace("RUN pnpm install --frozen-lockfile --prod", "RUN pnpm install --prod"), i],
    problem: "Dockerfile: pnpm install without --frozen-lockfile",
  },
  {
    name: "D5 development dependencies in the runtime layer",
    edit: (d, i) => [d.replace("pnpm install --frozen-lockfile --prod", "pnpm install --frozen-lockfile"), i],
    problem: "Dockerfile: the deps stage installs development dependencies",
  },
  {
    name: "D6 the whole context copied",
    edit: (d, i) => [d.replace("USER node\n", "COPY --chown=node:node . .\nUSER node\n"), i],
    problem: "Dockerfile: the runtime stage copies .",
  },
  {
    name: "D7 another start command",
    edit: (d, i) => [d.replace('CMD ["node", "src/main.ts"]', 'CMD ["node", "test/support/e2e-stack/main.ts"]'), i],
    problem: 'Dockerfile: the runtime CMD is not ["node", "src/main.ts"]',
  },
  {
    name: "D8 seed not ignored",
    edit: (d, i) => [d, i.replace("seed\n", "")],
    problem: ".dockerignore: seed is not excluded",
  },
  {
    name: "D9 tests not ignored",
    edit: (d, i) => [d, i.replace("**/*.test.ts\n", "")],
    problem: ".dockerignore: **/*.test.ts is not excluded",
  },
  {
    name: "D10 a re-included path",
    edit: (d, i) => [d, `${i}!test/support\n`],
    problem: ".dockerignore: !test/support re-includes a path",
  },
];

test("C-c9d7cf88 the committed Dockerfile and ignore file", () => {
  assert.equal(typeof dockerfileProblems, "function");
  assert.equal(existsSync(DOCKERFILE), true, "Dockerfile exists");
  assert.equal(existsSync(DOCKERIGNORE), true, ".dockerignore exists");

  const dockerfile = readFileSync(DOCKERFILE, "utf8");
  const dockerignore = readFileSync(DOCKERIGNORE, "utf8");

  const fromLines = dockerfile
    .split("\n")
    .filter((line) => /^FROM /.test(line));
  assert.deepEqual(fromLines, [FROM_BUILD, FROM_DEPS, FROM_RUNTIME]);

  let committedProblems: string[] = [];
  assert.doesNotThrow(() => {
    committedProblems = dockerfileProblems(dockerfile, dockerignore);
  });
  assert.deepEqual(committedProblems, []);

  for (const row of ROWS) {
    const [editedDockerfile, editedIgnore] = row.edit(dockerfile, dockerignore);
    let problems: string[] = [];
    assert.doesNotThrow(() => {
      problems = dockerfileProblems(editedDockerfile, editedIgnore);
    });
    assert.deepEqual(problems, [row.problem], row.name);
  }
});

test("C-e52bd0c8 the build context holds the engine sources and nothing else", () => {
  assert.equal(typeof buildContext, "function");
  assert.equal(existsSync(DOCKERIGNORE), true, ".dockerignore exists");

  const dockerignore = readFileSync(DOCKERIGNORE, "utf8");

  // fixtures
  assert.deepEqual(buildContext("a\n!a/b\n", ["a/c", "a/b", "d"]), ["a/b", "d"]);
  assert.deepEqual(buildContext("**/*.test.ts\n/x/\n", ["a/b.test.ts", "b.test.ts", "x/y", "a/x/y"]), ["a/x/y"]);

  const paths = collectPaths();
  let kept: string[] = [];
  assert.doesNotThrow(() => {
    kept = buildContext(dockerignore, paths);
  });

  for (const p of kept) {
    assert.ok(!p.startsWith("test/"), `kept ${p} under test/`);
    assert.ok(!p.startsWith("e2e/"), `kept ${p} under e2e/`);
    assert.ok(!p.startsWith("seed/"), `kept ${p} under seed/`);
    assert.ok(!p.startsWith("tools/"), `kept ${p} under tools/`);
    assert.ok(!p.startsWith("docs/"), `kept ${p} under docs/`);
    assert.ok(!p.startsWith("openspec/"), `kept ${p} under openspec/`);
    assert.ok(!p.startsWith("deploy/secrets/"), `kept ${p} under deploy/secrets/`);
    assert.ok(!p.startsWith(".stack-"), `kept ${p} under .stack-`);
    assert.ok(!p.endsWith(".test.ts"), `kept ${p} ending .test.ts`);
    assert.ok(!p.endsWith(".test.tsx"), `kept ${p} ending .test.tsx`);
  }
  assert.ok(!kept.includes(".env"), "kept .env");
  assert.ok(!kept.includes("deploy/.env"), "kept deploy/.env");

  for (const required of [
    "src/main.ts",
    "src/cli/main.ts",
    "src/db/migrations/0001_base.sql",
    "web/package.json",
    "web/src/main.tsx",
    "deploy/owner-job.sh",
    "package.json",
    "pnpm-lock.yaml",
  ]) {
    assert.ok(kept.includes(required), `missing ${required}`);
  }
  assert.ok(kept.some((p) => p.startsWith("src/") && p.endsWith(".cedar")), "a .cedar under src");
});
