import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { fixedClock } from "../../../src/core/index.ts";
import { ensureRoles } from "../../../src/db/index.ts";
import { startCluster } from "../pg.ts";
import { SECRET_FILES } from "../../../src/cli/init-secrets.ts";
import { readCompose } from "../../deploy/compose.ts";
import { ResetError, resetMain, stackResetDeps } from "./reset.ts";

function asRecord(value: unknown): Record<string, unknown> {
  assert.ok(typeof value === "object" && value !== null);
  return value as Record<string, unknown>;
}

const OWNER_PASSWORD = "o".repeat(64);
const APP_PASSWORD = "a".repeat(64);
const CLOCK = fixedClock("2026-11-25T10:00:00.000Z");
const HEALTHY = '{"status":"ok","version":"x","checks":{"db":"ok"}}';

async function startHealth(status: (n: number) => number): Promise<{ origin: string; count(): number; close(): Promise<void> }> {
  let n = 0;
  const server: Server = createServer((_req, res) => {
    n += 1;
    const code = status(n);
    res.writeHead(code, { "content-type": "application/json" });
    res.end(code === 200 ? HEALTHY : '{"status":"down"}');
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://127.0.0.1:${port}`,
    count: () => n,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

test("C-a4af60ed resetMain prepare wait refuse bad input and compose", async (t) => {
  assert.equal(typeof resetMain, "function");
  assert.equal(typeof stackResetDeps, "function");
  assert.equal(typeof ResetError, "function");

  const cluster = await startCluster();
  t.after(async () => {
    await cluster.stop().catch(() => undefined);
    await rmSync(cluster.dataDir, { recursive: true, force: true });
  });

  const adminPassword = decodeURIComponent(new URL(cluster.adminUrl).password);
  const { createPool } = await import("../../../src/db/index.ts");
  const admin = createPool(cluster.adminUrl, { max: 2 });
  t.after(async () => {
    await admin.end().catch(() => undefined);
  });
  await ensureRoles(admin, { ownerPassword: OWNER_PASSWORD, appPassword: APP_PASSWORD });

  const healthy = await startHealth(() => 200);
  t.after(() => healthy.close());
  const dead = await startHealth(() => 503);
  t.after(() => dead.close());

  const dir = mkdtempSync(join(tmpdir(), "reset-main-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, "secrets"), { recursive: true });
  writeFileSync(join(dir, "secrets", "db_superuser_password"), "SUPER-fixture\n");
  writeFileSync(join(dir, "secrets", "db_owner_password"), "OWNER-fixture\n");

  const realDeps = {
    adminUrl: `postgres://postgres@${cluster.host}:${cluster.port}/postgres?sslmode=disable`,
    adminPassword,
    ownerUrl: `postgres://ursitoare_owner@${cluster.host}:${cluster.port}/ursitoare?sslmode=disable`,
    ownerPassword: OWNER_PASSWORD,
    clock: CLOCK,
    healthPollMs: 20,
  };

  async function run(argv: string[], extra: Record<string, unknown> = {}): Promise<{ code: number | { thrown: unknown }; out: string; err: string }> {
    let out = "";
    let err = "";
    let code: number | { thrown: unknown };
    try {
      code = await resetMain(argv, { stdout: (text) => { out += text; }, stderr: (text) => { err += text; } }, { dir, deps: { ...realDeps, ...extra } });
    } catch (thrown) {
      code = { thrown };
    }
    return { code, out, err };
  }

  const streams: string[] = [];

  const first = await run(["--prepare"], { engineOrigin: healthy.origin });
  assert.deepEqual(first, { code: 0, out: "template: created; migrations applied: 26\nreset: engine database recreated; the engine stayed up\n", err: "" });
  streams.push(first.out, first.err);

  const second = await run(["--prepare"], { engineOrigin: healthy.origin });
  assert.deepEqual(second, { code: 0, out: "template: present; migrations applied: 0\nreset: engine database recreated; the engine stayed up\n", err: "" });
  streams.push(second.out, second.err);

  const wait = await run(["--wait"], { engineOrigin: healthy.origin });
  assert.deepEqual(wait, { code: 0, out: "engine: healthy\n", err: "" });
  streams.push(wait.out, wait.err);

  const deadPrepare = await run(["--prepare"], { engineOrigin: dead.origin, healthTimeoutMs: 200 });
  assert.equal(deadPrepare.code, 3);
  assert.equal(deadPrepare.err, "reset failed at step health (timeout)\n");
  streams.push(deadPrepare.out, deadPrepare.err);

  const deadWait = await run(["--wait"], { engineOrigin: dead.origin, healthTimeoutMs: 200 });
  assert.equal(deadWait.code, 3);
  assert.equal(deadWait.err, "reset failed at step health (timeout)\n");
  streams.push(deadWait.out, deadWait.err);

  const wrong = await run(["--prepare"], { adminPassword: "w".repeat(64), engineOrigin: healthy.origin });
  assert.equal(wrong.code, 1);
  assert.equal(wrong.err, "reset failed at step template (28P01)\n");
  streams.push(wrong.out, wrong.err);

  const bad1 = await run(["--prepare", "--wait"]);
  assert.deepEqual(bad1, { code: 64, out: "", err: "usage: reset.ts --prepare | --wait\n" });
  streams.push(bad1.out, bad1.err);

  const bad2 = await run([]);
  assert.deepEqual(bad2, { code: 64, out: "", err: "usage: reset.ts --prepare | --wait\n" });
  streams.push(bad2.out, bad2.err);

  const missingDir = mkdtempSync(join(tmpdir(), "reset-main-missing-"));
  t.after(() => rmSync(missingDir, { recursive: true, force: true }));
  let mOut = "";
  let mErr = "";
  let missingCode: number | { thrown: unknown };
  try {
    missingCode = await resetMain(["--prepare"], { stdout: (text) => { mOut += text; }, stderr: (text) => { mErr += text; } }, { dir: missingDir, deps: { ...realDeps, engineOrigin: healthy.origin } });
  } catch (thrown) {
    missingCode = { thrown };
  }
  assert.equal(missingCode, 1);
  assert.equal(mOut, "");
  assert.equal(mErr, "reset failed: the settings could not be read\n");
  streams.push(mOut, mErr);

  for (const s of streams) {
    for (const secret of ["SUPER-fixture", "OWNER-fixture", adminPassword, OWNER_PASSWORD]) {
      assert.equal(s.includes(secret), false, `stream holds no ${secret}`);
    }
  }

  const deps = stackResetDeps(dir);
  assert.equal(deps.adminPassword, "SUPER-fixture");
  assert.equal(deps.ownerPassword, "OWNER-fixture");
  assert.equal(deps.adminUrl, "postgres://postgres@postgres:5432/postgres?sslmode=disable");
  const compose = asRecord(readCompose());
  const services = asRecord(compose.services);
  const ownerJob = asRecord(services["owner-job"]);
  const ownerEnv = asRecord(ownerJob.environment);
  assert.equal(deps.ownerUrl, ownerEnv.URSITOARE_DATABASE_OWNER_URL);
  const engine = asRecord(services.ursitoare);
  const engineEnv = asRecord(engine.environment);
  assert.equal(deps.engineOrigin, `http://ursitoare:${engineEnv.URSITOARE_PORT}`);
  assert.ok(SECRET_FILES.some((s) => s.name === "db_superuser_password"));
  assert.ok(SECRET_FILES.some((s) => s.name === "db_owner_password"));

  const emptyDir = mkdtempSync(join(tmpdir(), "reset-main-empty-"));
  t.after(() => rmSync(emptyDir, { recursive: true, force: true }));
  assert.throws(() => stackResetDeps(emptyDir), (e: unknown) => e instanceof Error);
});