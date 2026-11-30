// Container snapshots, run files and the conformance.ts snapshot mode (criterion C-fc6a3269).
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { readSnapshot, runDirectory, snapshotOf, writeRunFile, conformanceMain } from "./conformance.ts";
import type { ContainerSnapshot } from "./conformance.ts";

const MIB = 1048576;
const KEEP = [
  "MINTKEY_ENV",
  "MINTKEY_BROKER_SIGNING_KEY_FILE",
  "MINTKEY_VAULT_KEK_FILE",
  "MINTKEY_AUD_ENFORCEMENT",
];

const secretValue = (name: string): string => `sec-${name}-x7f3`;
const secretValues = SECRET_FILES.map((f) => secretValue(f.name));

interface Spec {
  service: string;
  mib: number;
  running: boolean;
  kept: string[];
}

const SPECS: Spec[] = [
  { service: "fakes", mib: 0, running: true, kept: ["MINTKEY_ENV=not production"] },
  { service: "keycloak", mib: 768, running: true, kept: [] },
  {
    service: "mintkey-broker",
    mib: 128,
    running: true,
    kept: ["MINTKEY_ENV=production", "MINTKEY_BROKER_SIGNING_KEY_FILE=/run/secrets/signing_seed"],
  },
  { service: "mintkey-proxy", mib: 128, running: true, kept: ["MINTKEY_ENV=production"] },
  {
    service: "mintkey-vault",
    mib: 320,
    running: true,
    kept: [
      "MINTKEY_ENV=production",
      "MINTKEY_VAULT_KEK_FILE=/run/secrets/kek",
      "MINTKEY_AUD_ENFORCEMENT=strict",
    ],
  },
  { service: "owner-job", mib: 0, running: false, kept: [`MINTKEY_AUD_ENFORCEMENT=${"a".repeat(121)}`] },
  { service: "postgres", mib: 512, running: true, kept: [] },
  { service: "ursitoare", mib: 512, running: true, kept: [] },
];

function inspectFixture(): unknown[] {
  const entries = SPECS.map((spec, position) => {
    const env = ["PATH=/usr/bin", ...spec.kept];
    SECRET_FILES.forEach((f, i) => {
      if (i % 8 === position) env.push(`S${i}_SECRET=${secretValue(f.name)}`);
    });
    const labels: Record<string, string> = { "com.docker.compose.service": spec.service };
    const hostConfig: Record<string, unknown> = { Memory: spec.mib * MIB };
    let cmd: string[] = ["run"];
    if (spec.service === "keycloak") {
      env.push(`KC_DB_PASSWORD=${secretValue("db_keycloak_password")}`);
      cmd = ["start", `--secret=${secretValues[0]}`];
    }
    if (spec.service === "mintkey-broker") labels["note"] = secretValues[1] ?? "";
    if (spec.service === "mintkey-vault") hostConfig["Binds"] = [`/x:/y:ro#${secretValues[2]}`];
    return {
      Id: `id-${spec.service}`,
      State: { Running: spec.running, OOMKilled: false },
      RestartCount: 0,
      HostConfig: hostConfig,
      Config: { Env: env, Cmd: cmd, Labels: labels },
    };
  });
  return entries.reverse();
}

function record(spec: Spec, env: Record<string, string>): ContainerSnapshot {
  return {
    service: spec.service,
    running: spec.running,
    memoryBytes: spec.mib * MIB,
    oomKilled: false,
    restartCount: 0,
    env,
  };
}

const DEFAULT_ENVS: Record<string, Record<string, string>> = {
  "mintkey-broker": {
    MINTKEY_ENV: "production",
    MINTKEY_BROKER_SIGNING_KEY_FILE: "/run/secrets/signing_seed",
  },
  "mintkey-proxy": { MINTKEY_ENV: "production" },
  "mintkey-vault": {
    MINTKEY_ENV: "production",
    MINTKEY_VAULT_KEK_FILE: "/run/secrets/kek",
    MINTKEY_AUD_ENFORCEMENT: "strict",
  },
  fakes: { MINTKEY_ENV: "[redacted]" },
  "owner-job": { MINTKEY_AUD_ENFORCEMENT: "[redacted]" },
};

function expected(extra: Record<string, Record<string, string>> = {}): ContainerSnapshot[] {
  return SPECS.map((spec) => record(spec, { ...(DEFAULT_ENVS[spec.service] ?? {}), ...(extra[spec.service] ?? {}) }));
}

function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "snapshot-test-"));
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

test("C-fc6a3269 a snapshot keeps six fields", () => {
  assert.equal(SECRET_FILES.length, 15);
  let got: ContainerSnapshot[] = [];
  assert.doesNotThrow(() => {
    got = snapshotOf(inspectFixture());
  });
  assert.deepEqual(got, expected());
  const text = JSON.stringify(got);
  for (const value of secretValues) assert.ok(!text.includes(value), "a secret value is in the records");
});

test("C-fc6a3269 a snapshot with a wider keep list redacts a secret name", () => {
  let got: ContainerSnapshot[] = [];
  assert.doesNotThrow(() => {
    got = snapshotOf(inspectFixture(), { keep: [...KEEP, "KC_DB_PASSWORD", "MINTKEY_VAULT_KEK_FILE"] });
  });
  assert.deepEqual(got, expected({ keycloak: { KC_DB_PASSWORD: "[redacted]" } }));
  const text = JSON.stringify(got);
  for (const value of secretValues) assert.ok(!text.includes(value), "a secret value is in the records");
});

test("C-fc6a3269 odd inputs give no record", () => {
  let real: ContainerSnapshot[] = [];
  assert.doesNotThrow(() => {
    real = snapshotOf(inspectFixture());
  });
  assert.equal(real.length, 8);
  assert.deepEqual(snapshotOf("x"), []);
  assert.deepEqual(snapshotOf([1, {}]), []);
  assert.deepEqual(snapshotOf([]), []);
});

test("C-fc6a3269 readSnapshot names the file it cannot read", () => {
  const dir = tempDir();
  const missing = join(dir, "missing.json");
  assert.throws(() => readSnapshot(missing), { message: `${missing}: not a readable snapshot` });
  const wrong = join(dir, "wrong.json");
  writeFileSync(wrong, "[{}]");
  assert.throws(() => readSnapshot(wrong), { message: `${wrong}: not a snapshot` });
  const good = join(dir, "good.json");
  writeFileSync(good, JSON.stringify(expected()));
  assert.deepEqual(readSnapshot(good), expected());
});

test("C-fc6a3269 conformance snapshot prints the records as JSON", async () => {
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["snapshot"], cap.io, { stdin: JSON.stringify(inspectFixture()) });
  });
  assert.equal(code, 0);
  assert.ok(cap.out().endsWith("\n"));
  assert.deepEqual(JSON.parse(cap.out()), expected());
  for (const value of secretValues) assert.ok(!cap.out().includes(value));
  assert.equal(cap.err(), "");
});

test("C-fc6a3269 conformance snapshot refuses empty and broken input", async () => {
  const empty = capture();
  let emptyCode = -1;
  const broken = capture();
  let brokenCode = -1;
  await assert.doesNotReject(async () => {
    emptyCode = await conformanceMain(["snapshot"], empty.io, { stdin: "[]" });
    brokenCode = await conformanceMain(["snapshot"], broken.io, { stdin: "nope" });
  });
  assert.equal(emptyCode, 1);
  assert.equal(empty.err(), "snapshot: no container in the input\n");
  assert.equal(empty.out(), "");
  assert.equal(brokenCode, 1);
  assert.equal(broken.err(), "snapshot: the input is not JSON\n");
});

test("C-fc6a3269 conformance with another mode prints the usage", async () => {
  const cap = capture();
  let code = -1;
  await assert.doesNotReject(async () => {
    code = await conformanceMain(["other"], cap.io);
  });
  assert.equal(code, 64);
  assert.equal(cap.err(), "usage: conformance.ts snapshot, exit10 or exit12\n");
});

test("C-fc6a3269 writeRunFile leaves mode 0600 on a new and an old file", () => {
  const dir = tempDir();
  const fresh = join(dir, "fresh.json");
  assert.doesNotThrow(() => {
    writeRunFile(fresh, "one\n");
  });
  assert.equal(readFileSync(fresh, "utf8"), "one\n");
  assert.equal(statSync(fresh).mode & 0o777, 0o600);
  const old = join(dir, "old.json");
  writeFileSync(old, "old");
  chmodSync(old, 0o644);
  assert.doesNotThrow(() => {
    writeRunFile(old, "two\n");
  });
  assert.equal(readFileSync(old, "utf8"), "two\n");
  assert.equal(statSync(old).mode & 0o777, 0o600);
});

test("C-fc6a3269 runDirectory joins the two run variables", () => {
  let dir: string | null = null;
  assert.doesNotThrow(() => {
    dir = runDirectory({ STACK_OUT: "/tmp/out", STACK_RUN: "20261130T225100Z" });
  });
  assert.equal(dir, "/tmp/out/20261130T225100Z");
  assert.equal(runDirectory({ STACK_OUT: "/tmp/out" }), null);
  assert.equal(runDirectory({ STACK_RUN: "20261130T225100Z" }), null);
  assert.equal(runDirectory({ STACK_OUT: "/tmp/out", STACK_RUN: "../x" }), null);
});
