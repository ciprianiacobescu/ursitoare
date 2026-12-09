import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import pg from "pg";

import { createDefaultRegistry } from "../../../src/cli/builtin.ts";
import { runCli } from "../../../src/cli/run.ts";
import type { Env } from "../../../src/config/index.ts";
import { fixedClock } from "../../../src/core/index.ts";
import { startCluster } from "../pg.ts";
import { ResetError, prepareTemplate, resetEngineDatabase, type ResetDeps } from "./reset.ts";

const OWNER_PASSWORD = "OW";
const CLOCK = fixedClock("2026-11-25T10:00:00.000Z");
const HEALTHY = '{"status":"ok","version":"x","checks":{"db":"ok"}}';

interface Run {
  code: number;
  stdout: string;
  stderr: string;
}

type Outcome<T> = { value: T } | { thrown: unknown };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await call() };
  } catch (error) {
    return { thrown: error };
  }
}

function answerOf<T>(outcome: Outcome<T>): T | undefined {
  return "value" in outcome ? outcome.value : undefined;
}

function refusalOf(outcome: Outcome<unknown>): unknown {
  return "thrown" in outcome ? outcome.thrown : undefined;
}

test("C-fe275e04 an interrupted reset recovers at the next start", async (t) => {
  const cluster = await startCluster();
  const dir = await mkdtemp(join(tmpdir(), "reset-recovery-"));
  const health = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(HEALTHY);
  });
  await new Promise<void>((resolve) => health.listen(0, "127.0.0.1", resolve));
  const healthPort = (health.address() as AddressInfo).port;
  t.after(async () => {
    health.closeAllConnections();
    await new Promise<void>((resolve) => health.close(() => resolve()));
    await cluster.stop().catch(() => undefined);
    await rm(cluster.dataDir, { recursive: true, force: true });
    await rm(dir, { recursive: true, force: true });
  });

  const adminPassword = decodeURIComponent(new URL(cluster.adminUrl).password);
  await writeFile(join(dir, "admin"), `${adminPassword}\n`);
  await writeFile(join(dir, "owner"), `${OWNER_PASSWORD}\n`);
  await writeFile(join(dir, "app"), `${"a".repeat(64)}\n`);
  const base = `127.0.0.1:${cluster.port}/ursitoare`;
  const env: Env = {
    URSITOARE_DATABASE_ADMIN_URL: `postgres://postgres@${base}`,
    URSITOARE_DATABASE_ADMIN_PASSWORD_FILE: join(dir, "admin"),
    URSITOARE_DATABASE_OWNER_PASSWORD_FILE: join(dir, "owner"),
    URSITOARE_DATABASE_PASSWORD_FILE: join(dir, "app"),
    URSITOARE_DATABASE_OWNER_URL: `postgres://ursitoare_owner@${base}`,
    URSITOARE_DATABASE_URL: `postgres://ursitoare_app@${base}`,
  };
  const registry = createDefaultRegistry();
  const step = async (name: string): Promise<Run> => {
    let stdout = "";
    let stderr = "";
    const code = await runCli([name], {
      env,
      stdout: { write: (text) => void (stdout += text) },
      stderr: { write: (text) => void (stderr += text) },
      registry,
      clock: CLOCK,
    });
    return { code, stdout, stderr };
  };

  const deps: ResetDeps = {
    adminUrl: `postgres://postgres@127.0.0.1:${cluster.port}/postgres?sslmode=disable`,
    adminPassword,
    ownerUrl: `postgres://ursitoare_owner@127.0.0.1:${cluster.port}/ursitoare?sslmode=disable`,
    ownerPassword: OWNER_PASSWORD,
    engineOrigin: `http://127.0.0.1:${healthPort}`,
    clock: CLOCK,
    healthPollMs: 20,
  };

  const superuser = (database: string): pg.Client => {
    const url = new URL(cluster.adminUrl);
    url.pathname = `/${database}`;
    return new pg.Client({ connectionString: url.toString() });
  };

  const roles = await step("db-roles");
  const prepare = await step("db-prepare");
  assert.deepEqual(
    [roles.code, roles.stdout, roles.stderr],
    [0, "database: created\nroles: created ursitoare_owner ursitoare_app\n", ""],
  );
  const counts = /^migrations: 28 applied; partitions: (\d+); dbos: ready\n$/.exec(prepare.stdout);
  assert.ok(counts !== null, `db-prepare prints its counts: ${prepare.stdout}`);
  assert.equal(prepare.code, 0);
  assert.equal(prepare.stderr, "");

  const template = await attempt(() => prepareTemplate(deps));
  assert.deepEqual(answerOf(template), { created: true, applied: 28 });
  const reset = await attempt(() => resetEngineDatabase(deps));
  assert.deepEqual(answerOf(reset), { engineRestarted: false });

  const killer = superuser("postgres");
  await killer.connect();
  try {
    await killer.query('DROP DATABASE "ursitoare_template" WITH (FORCE)');
  } finally {
    await killer.end();
  }
  const failed = await attempt(() => resetEngineDatabase(deps));
  const error = refusalOf(failed);
  assert.ok(error instanceof ResetError, "the reset without a template fails with a ResetError");
  assert.equal(error.step, "create");
  assert.equal(error.reason, "3D000");

  const inspector = superuser("postgres");
  await inspector.connect();
  try {
    const left = await inspector.query("SELECT 1 FROM pg_database WHERE datname = 'ursitoare'");
    assert.equal(left.rowCount, 0, "no ursitoare database is left");
  } finally {
    await inspector.end();
  }

  const rolesAgain = await step("db-roles");
  const prepareAgain = await step("db-prepare");
  assert.deepEqual(
    [rolesAgain.code, rolesAgain.stdout, rolesAgain.stderr],
    [0, "database: created\nroles: updated\n", ""],
  );
  assert.deepEqual([prepareAgain.code, prepareAgain.stdout, prepareAgain.stderr], [0, prepare.stdout, ""]);

  const rebuilt = await attempt(() => prepareTemplate(deps));
  assert.deepEqual(answerOf(rebuilt), { created: true, applied: 28 });

  const marker = new pg.Client({
    host: "127.0.0.1",
    port: cluster.port,
    user: "ursitoare_owner",
    password: OWNER_PASSWORD,
    database: "ursitoare",
  });
  await marker.connect();
  try {
    await marker.query("CREATE TABLE ursitoare.reset_marker (id int)");
  } finally {
    await marker.end();
  }
  const last = await attempt(() => resetEngineDatabase(deps));
  assert.deepEqual(answerOf(last), { engineRestarted: false });

  const check = new pg.Client({
    host: "127.0.0.1",
    port: cluster.port,
    user: "ursitoare_owner",
    password: OWNER_PASSWORD,
    database: "ursitoare",
  });
  await check.connect();
  try {
    const gone = await check.query<{ marker: string | null }>(
      "SELECT to_regclass('ursitoare.reset_marker')::text AS marker",
    );
    assert.equal(gone.rows[0]?.marker, null, "the marker table is gone");
  } finally {
    await check.end();
  }
});
