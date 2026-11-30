import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { buildContext } from "../../deploy/compose.ts";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const DOCKERFILE = join(ROOT, "deploy", "e2e", "runner.Dockerfile");
const IGNORE = join(ROOT, "deploy", "e2e", "runner.Dockerfile.dockerignore");

const IGNORE_LINES = [
  ".git",
  ".github",
  ".l4",
  ".l4-out",
  ".orchestration",
  ".serena",
  ".stack-e2e",
  ".stack-e2e.*.bak",
  ".stack-out",
  ".env",
  ".env.*",
  "**/.env",
  "**/.env.*",
  "**/node_modules",
  "**/dist",
  "**/.venv",
  "**/__pycache__",
  "coverage",
  "test-results",
  "deploy/secrets",
];

const SENT = [
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "web/package.json",
  "src/main.ts",
  "src/cli/main.ts",
  "test/support/stack/project.ts",
  "e2e/conftest.py",
  "e2e/pyproject.toml",
  "e2e/uv.lock",
  "deploy/compose.yaml",
  "deploy/e2e/runner.Dockerfile",
  "src/db/migrations/0001_base.sql",
  "e2e/test_m7_tools.py",
];

const NOT_SENT = [
  ".stack-e2e/.env",
  ".stack-e2e/secrets/kek",
  ".stack-e2e.20261125T180000Z.bak/.env",
  ".stack-out/x/y.log",
  "deploy/secrets/kek",
  "deploy/.env",
  ".env",
  ".env.local",
  ".git/config",
  "node_modules/a/b.js",
  "web/node_modules/a/b.js",
  "e2e/.venv/bin/python",
  "web/dist/index.html",
  ".l4-out/junit.xml",
  ".orchestration/x",
];

test("C-355519d4 the committed runner Dockerfile and ignore file", () => {
  assert.ok(existsSync(DOCKERFILE), "deploy/e2e/runner.Dockerfile exists");
  assert.ok(existsSync(IGNORE), "deploy/e2e/runner.Dockerfile.dockerignore exists");
  const dockerfile = readFileSync(DOCKERFILE, "utf8");
  const ignore = readFileSync(IGNORE, "utf8");

  const froms = dockerfile.split("\n").filter((line) => /^FROM /.test(line));
  assert.deepEqual(froms, [
    "FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS node",
    "FROM mcr.microsoft.com/playwright/python:v1.63.0-noble@sha256:72bd171a9ffc2b4b59532aaa6210e21014d07093120dc25528870c0b840da1f0 AS runner",
  ]);
  assert.ok(!/latest/.test(dockerfile));
  let at = -1;
  for (const needle of [
    "corepack enable",
    "uv==0.13.5",
    "COPY . .",
    "pnpm install --frozen-lockfile",
    "uv sync --project e2e --frozen",
  ]) {
    const next = dockerfile.indexOf(needle, at + 1);
    assert.ok(next > at, `${needle} comes in order`);
    at = next;
  }

  const lines = ignore.split("\n").filter((line) => line.length > 0);
  assert.deepEqual(lines, IGNORE_LINES);
  assert.ok(!lines.some((line) => line.startsWith("!")));

  const sent = buildContext(ignore, [...SENT, ...NOT_SENT]);
  assert.deepEqual([...sent].sort(), [...SENT].sort());
});
