// The engine writes a credential through the real vault (criterion C-b5b4cac0).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";

import { oidcApi } from "../e2e-stack/oidc-part.ts";
import { discoverParts, startE2eStack } from "../e2e-stack/stack.ts";
import type { E2eStack } from "../e2e-stack/stack.ts";
import type { MainIo } from "./conformance.ts";
import { credentialProbe, credentialProbeMain, credentialProblems } from "./credential-probe.ts";
import type { CredentialProbeResult } from "./credential-probe.ts";
import { OVERLAY_USERS } from "./project.ts";
import type { OverlayUser } from "./project.ts";

const RUN_ID = "20261126T100000Z";

type Attempt<T> = { ok: true; value: T } | { ok: false; thrown: string };

async function attempt<T>(run: () => T | Promise<T>): Promise<Attempt<T>> {
  try {
    return { ok: true, value: await run() };
  } catch (error) {
    return { ok: false, thrown: error instanceof Error ? error.message : String(error) };
  }
}

let stack: E2eStack | undefined;

before(async () => {
  const dataDir = await mkdtemp(join(tmpdir(), "credential-probe-"));
  stack = await startE2eStack({ port: 0, controlPort: 0, dataDir, parts: await discoverParts() });
});

after(async () => {
  await stack?.close();
});

function userOf(name: string): OverlayUser {
  const running = stack;
  if (running === undefined) assert.fail("the stack started");
  const spec = OVERLAY_USERS.find((candidate) => candidate.username === name);
  if (spec === undefined) assert.fail(`${name} is not an overlay user`);
  return { ...spec, tenantName: "E2E tenant", password: oidcApi(running.handles).fake.passwordOf(name) };
}

test("C-b5b4cac0 the credential probe writes through: carol, carol again and bob", { timeout: 60000 }, async () => {
  assert.equal(typeof credentialProbe, "function");
  const running = stack;
  if (running === undefined) assert.fail("the stack started");

  const first = await attempt(() => credentialProbe({ engineOrigin: running.url, user: userOf("carol") }));
  assert.deepEqual(first, { ok: true, value: { serverStatus: 201, credentialStatus: 201, keyVersion: 1 } });
  const again = await attempt(() => credentialProbe({ engineOrigin: running.url, user: userOf("carol") }));
  assert.deepEqual(again, { ok: true, value: { serverStatus: 409, credentialStatus: 409, keyVersion: null } });
  const bob = await attempt(() => credentialProbe({ engineOrigin: running.url, user: userOf("bob") }));
  assert.deepEqual(bob, { ok: true, value: { serverStatus: 403, credentialStatus: 403, keyVersion: null } });
});

test("C-b5b4cac0 the credential probe writes through: the problems of each result", () => {
  assert.equal(typeof credentialProblems, "function");
  const cases: ReadonlyArray<[CredentialProbeResult, string[]]> = [
    [{ serverStatus: 201, credentialStatus: 201, keyVersion: 1 }, []],
    [{ serverStatus: 201, credentialStatus: 409, keyVersion: null }, ["credentials answered 409"]],
    [
      { serverStatus: 403, credentialStatus: 403, keyVersion: null },
      ["tool-servers answered 403", "credentials answered 403"],
    ],
    [
      { serverStatus: 500, credentialStatus: 201, keyVersion: 2 },
      ["tool-servers answered 500", "key version 2, not 1"],
    ],
  ];
  for (const [result, expected] of cases) {
    assert.deepEqual(
      credentialProblems(result),
      expected,
      `${result.serverStatus} ${result.credentialStatus} ${String(result.keyVersion)}`,
    );
  }
});

interface Capture {
  io: MainIo;
  out(): string;
  err(): string;
}

function capture(): Capture {
  let out = "";
  let err = "";
  return {
    io: {
      stdout: (text: string): void => {
        out += text;
      },
      stderr: (text: string): void => {
        err += text;
      },
    },
    out: () => out,
    err: () => err,
  };
}

test("C-b5b4cac0 the credential probe writes through: the entry file", async () => {
  assert.equal(typeof credentialProbeMain, "function");

  const dir = mkdtempSync(join(tmpdir(), "credential-stack-"));
  mkdirSync(join(dir, "secrets"), { recursive: true });
  const users: Record<string, OverlayUser> = {};
  for (const spec of OVERLAY_USERS) users[spec.username] = { ...spec, password: `pw-${spec.username}` };
  writeFileSync(join(dir, "users.json"), JSON.stringify(users));
  const env = { STACK_DIR: dir, STACK_RUN: RUN_ID };

  const calls: unknown[] = [];
  let result: CredentialProbeResult = { serverStatus: 201, credentialStatus: 201, keyVersion: 1 };
  const probe: typeof credentialProbe = async (opts) => {
    calls.push(opts);
    return result;
  };

  const okIo = capture();
  const ok = await attempt(() => credentialProbeMain([], okIo.io, { env, probe }));
  assert.deepEqual(ok, { ok: true, value: 0 });
  assert.equal(okIo.out(), "d16: ok (key version 1)\n");
  assert.equal(okIo.err(), "");
  assert.deepEqual(calls, [{ engineOrigin: "http://127.0.0.1:8080", user: users["carol"] }]);

  result = { serverStatus: 403, credentialStatus: 403, keyVersion: null };
  const badIo = capture();
  const bad = await attempt(() => credentialProbeMain([], badIo.io, { env, probe }));
  assert.deepEqual(bad, { ok: true, value: 1 });
  assert.equal(badIo.out() + badIo.err(), "d16: tool-servers answered 403\nd16: credentials answered 403\n");

  const failing: typeof credentialProbe = async () => {
    throw new Error("probe exploded");
  };
  const failIo = capture();
  const failed = await attempt(() => credentialProbeMain([], failIo.io, { env, probe: failing }));
  assert.deepEqual(failed, { ok: true, value: 1 });
  assert.equal(failIo.out() + failIo.err(), "d16: probe exploded\n");
  const printed = okIo.out() + badIo.out() + badIo.err() + failIo.out() + failIo.err();
  assert.ok(!printed.includes("pw-carol"), "no password is printed");

  const missing = join(mkdtempSync(join(tmpdir(), "credential-missing-")), "nope");
  const unreadableIo = capture();
  const callsBefore = calls.length;
  const unreadable = await attempt(() =>
    credentialProbeMain([], unreadableIo.io, { env: { ...env, STACK_DIR: missing }, probe }),
  );
  assert.deepEqual(unreadable, { ok: true, value: 1 });
  assert.equal(unreadableIo.err(), "d16: the state directory is unreadable\n");
  assert.equal(calls.length, callsBefore, "an unreadable state directory runs no probe");
});
