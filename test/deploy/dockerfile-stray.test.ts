// Stray lines in the Dockerfile and .dockerignore: a line that docker build would reject must fail a test.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const REPO = join(import.meta.dirname, "..", "..");

const INSTRUCTIONS = new Set([
  "FROM",
  "RUN",
  "CMD",
  "LABEL",
  "MAINTAINER",
  "EXPOSE",
  "ENV",
  "ADD",
  "COPY",
  "ENTRYPOINT",
  "VOLUME",
  "USER",
  "WORKDIR",
  "ARG",
  "ONBUILD",
  "STOPSIGNAL",
  "HEALTHCHECK",
  "SHELL",
]);

function strayDockerfileLines(text: string): string[] {
  const stray: string[] = [];
  let continued = false;
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") {
      continue;
    }
    if (trimmed.startsWith("#")) {
      continue;
    }
    const wasContinued = continued;
    continued = trimmed.endsWith("\\");
    if (wasContinued) {
      continue;
    }
    const word = trimmed.split(/\s+/)[0] ?? "";
    if (!INSTRUCTIONS.has(word.toUpperCase())) {
      stray.push(line);
    }
  }
  return stray;
}

function strayIgnoreLines(text: string): string[] {
  return text.split("\n").filter((line) => line.includes('"') || line.includes("filePath="));
}

test("the committed Dockerfile holds no stray line", () => {
  const dockerfile = readFileSync(join(REPO, "Dockerfile"), "utf8");
  assert.deepEqual(strayDockerfileLines(dockerfile), []);
});

test("the committed dockerignore holds no stray line", () => {
  const dockerignore = readFileSync(join(REPO, ".dockerignore"), "utf8");
  assert.deepEqual(strayIgnoreLines(dockerignore), []);
});

test("a stray Dockerfile line is found and valid lines are not", () => {
  const good = "# syntax=docker/dockerfile:1\nFROM node:24 AS a\n\nRUN a \\\n  && b\nCMD [\"x\"]\n";
  assert.deepEqual(strayDockerfileLines(good), []);
  const bad = `${good}" filePath="/tmp/Dockerfile\n`;
  assert.deepEqual(strayDockerfileLines(bad), ['" filePath="/tmp/Dockerfile']);
});

test("a stray dockerignore line is found and valid lines are not", () => {
  assert.deepEqual(strayIgnoreLines("seed\n**/*.test.ts\n!a/b\n"), []);
  assert.deepEqual(strayIgnoreLines('seed\n"\nfilePath=/x\n'), ['"', "filePath=/x"]);
});
