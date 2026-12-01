// Exit 10: six containers run within their limits (criterion C-573d23d6).
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { STACK_LIMITS, STACK_SERVICES } from "../../deploy/compose.ts";
import { conformanceMain, exit10Problems, limitSummary } from "./conformance.ts";
import type { ContainerSnapshot } from "./conformance.ts";

const MIB = 1048576;

function limitBytes(text: string): number {
  const match = /^(\d+)m$/.exec(text);
  if (match === null) throw new Error(`bad limit ${text}`);
  return Number(match[1]) * MIB;
}

function cleanSnapshot(): ContainerSnapshot[] {
  return STACK_SERVICES.map((service) => ({
    service,
    running: true,
    memoryBytes: limitBytes(STACK_LIMITS[service] as string),
    oomKilled: false,
    restartCount: 0,
    env: {},
  }));
}

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "exit10-test-"));
}

function capture(): { io: { stdout(t: string): void; stderr(t: string): void }; out: () => string; err: () => string } {
  let out = "";
  let err = "";
  return {
    io: {
      stdout: (t: string): void => {
        out += t;
      },
      stderr: (t: string): void => {
        err += t;
      },
    },
    out: () => out,
    err: () => err,
  };
}

test("C-573d23d6 exit 10 counts six containers: clean snapshot", () => {
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(cleanSnapshot());
  });
  assert.deepEqual(problems, []);
  let summary = "";
  assert.doesNotThrow(() => {
    summary = limitSummary(cleanSnapshot());
  });
  assert.equal(summary, "limits of the six sum to 2368 MiB (limits, not usage)");
});

test("C-573d23d6 exit 10 counts six containers: ignored services", () => {
  const snap: ContainerSnapshot[] = [
    ...cleanSnapshot(),
    { service: "fakes", running: true, memoryBytes: 0, oomKilled: false, restartCount: 0, env: {} },
    { service: "runner", running: true, memoryBytes: 0, oomKilled: false, restartCount: 0, env: {} },
    { service: "owner-job", running: false, memoryBytes: 0, oomKilled: false, restartCount: 0, env: {} },
  ];
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(snap);
  });
  assert.deepEqual(problems, []);
});

test("C-573d23d6 exit 10 counts six containers: memory limit row", () => {
  const snap = cleanSnapshot().map((r) =>
    r.service === "keycloak" ? { ...r, memoryBytes: 512 * MIB } : r,
  );
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(snap);
  });
  assert.deepEqual(problems, ["keycloak: memory limit 536870912 bytes, need 805306368"]);
});

test("C-573d23d6 exit 10 counts six containers: OOM kill row", () => {
  const snap = cleanSnapshot().map((r) =>
    r.service === "ursitoare" ? { ...r, oomKilled: true } : r,
  );
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(snap);
  });
  assert.deepEqual(problems, ["ursitoare: OOM killed"]);
});

test("C-573d23d6 exit 10 counts six containers: duplicate running row", () => {
  const snap = cleanSnapshot();
  const keycloak = snap.find((r) => r.service === "keycloak");
  if (keycloak !== undefined) snap.push({ ...keycloak });
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(snap);
  });
  assert.deepEqual(problems, ["keycloak: 2 running containers, need 1"]);
});

test("C-573d23d6 exit 10 counts six containers: unknown running service", () => {
  const snap: ContainerSnapshot[] = [
    ...cleanSnapshot(),
    { service: "extra", running: true, memoryBytes: 64 * MIB, oomKilled: false, restartCount: 0, env: {} },
  ];
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems(snap);
  });
  assert.deepEqual(problems, ["extra: not one of the six services"]);
});

test("C-573d23d6 exit 10 counts six containers: empty snapshot", () => {
  let problems: string[] = [];
  assert.doesNotThrow(() => {
    problems = exit10Problems([]);
  });
  assert.deepEqual(
    problems,
    STACK_SERVICES.map((service) => `${service}: 0 running containers, need 1`),
  );
});

test("C-573d23d6 exit 10 counts six containers: conformance mode clean", async () => {
  const dir = tempDir();
  const run = "20261130T225100Z";
  const runDir = join(dir, run);
  mkdirSync(runDir, { recursive: true });
  writeFileSync(join(runDir, "before.json"), JSON.stringify(cleanSnapshot()));
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["exit10"], cap.io, { env: { STACK_OUT: dir, STACK_RUN: run } });
  });
  assert.equal(code, 0);
  assert.equal(cap.out(), "exit10: ok; limits of the six sum to 2368 MiB (limits, not usage)\n");
  assert.equal(cap.err(), "");
});

test("C-573d23d6 exit 10 counts six containers: conformance mode problem", async () => {
  const dir = tempDir();
  const run = "20261130T225100Z";
  const runDir = join(dir, run);
  mkdirSync(runDir, { recursive: true });
  const broken = cleanSnapshot().map((r) =>
    r.service === "keycloak" ? { ...r, memoryBytes: 512 * MIB } : r,
  );
  writeFileSync(join(runDir, "before.json"), JSON.stringify(broken));
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["exit10"], cap.io, { env: { STACK_OUT: dir, STACK_RUN: run } });
  });
  assert.equal(code, 1);
  assert.equal(cap.out(), "exit10: keycloak: memory limit 536870912 bytes, need 805306368\n");
  assert.equal(cap.err(), "");
});

test("C-573d23d6 exit 10 counts six containers: conformance mode no variables", async () => {
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["exit10"], cap.io, { env: {} });
  });
  assert.equal(code, 1);
  assert.equal(cap.out(), "");
  assert.equal(cap.err(), "exit10: STACK_OUT and STACK_RUN are not set\n");
});

test("C-573d23d6 exit 10 counts six containers: conformance mode no file", async () => {
  const dir = tempDir();
  const run = "20261130T225100Z";
  mkdirSync(join(dir, run), { recursive: true });
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["exit10"], cap.io, { env: { STACK_OUT: dir, STACK_RUN: run } });
  });
  assert.equal(code, 1);
  assert.equal(cap.out(), "");
  assert.equal(cap.err(), `exit10: ${join(dir, run, "before.json")}: not a readable snapshot\n`);
});

