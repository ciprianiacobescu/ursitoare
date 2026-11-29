import assert from "node:assert/strict";
import { readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";

import pg from "pg";

import { fixedClock } from "../../../src/core/index.ts";
import {
  ROLE_OWNER,
  createPool,
  ensureRoles,
  prepareDatabase,
  readMigrationFiles,
  DEFAULT_MIGRATIONS_DIR,
} from "../../../src/db/index.ts";
import { startCluster, type Cluster } from "../pg.ts";
import { ResetError, prepareTemplate, resetEngineDatabase, type ResetDeps } from "./reset.ts";

const OWNER_PASSWORD = "o".repeat(64);
const APP_PASSWORD = "a".repeat(64);
const CLOCK = fixedClock("2026-11-25T10:00:00.000Z");
const HEALTHY = '{"status":"ok","version":"x","checks":{"db":"ok"}}';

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

interface Health {
  origin: string;
  count(): number;
  close(): Promise<void>;
}

async function startHealth(status: (n: number) => number): Promise<Health> {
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

function clusterDeps(cluster: Cluster, engineOrigin: string): ResetDeps {
  return {
    adminUrl: `postgres://postgres@${cluster.host}:${cluster.port}/postgres?sslmode=disable`,
    adminPassword: decodeURIComponent(new URL(cluster.adminUrl).password),
    ownerUrl: `postgres://${ROLE_OWNER}@${cluster.host}:${cluster.port}/ursitoare?sslmode=disable`,
    ownerPassword: OWNER_PASSWORD,
    engineOrigin,
    clock: CLOCK,
    healthPollMs: 20,
  };
}

function connection(cluster: Cluster, database: string): string {
  const url = new URL(cluster.adminUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

test("C-e7afc0a8 resetEngineDatabase recreates restarts times out and refuses", async (t) => {
  const N = (await readMigrationFiles(DEFAULT_MIGRATIONS_DIR)).length;
  const cluster = await startCluster();
  const cleanups: (() => Promise<unknown>)[] = [];
  t.after(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup().catch(() => undefined);
    await cluster.stop().catch(() => undefined);
    await rm(cluster.dataDir, { recursive: true, force: true });
  });

  const admin = createPool(cluster.adminUrl, { max: 2 });
  cleanups.push(() => admin.end());
  await ensureRoles(admin, { ownerPassword: OWNER_PASSWORD, appPassword: APP_PASSWORD });
  await admin.query(`CREATE DATABASE "ursitoare" OWNER "${ROLE_OWNER}"`);

  const owner = createPool(
    {
      url: `postgres://${ROLE_OWNER}@${cluster.host}:${cluster.port}/ursitoare?sslmode=disable`,
      password: { reveal: () => OWNER_PASSWORD },
    },
    { max: 2 },
  );
  cleanups.push(() => owner.end());
  await prepareDatabase(owner, CLOCK);
  await owner.query("CREATE TABLE ursitoare.reset_marker (id int)");

  await admin.query('CREATE DATABASE "keycloak"');
  const keycloak = new pg.Client({ connectionString: connection(cluster, "keycloak") });
  await keycloak.connect();
  cleanups.push(() => keycloak.end());
  await keycloak.query("CREATE TABLE kc_row (v text)");
  await keycloak.query("INSERT INTO kc_row VALUES ('kept')");
  const oidBefore = (
    await admin.query<{ oid: string }>("SELECT oid::text AS oid FROM pg_database WHERE datname = 'keycloak'")
  ).rows[0]?.oid;
  assert.ok(oidBefore, "the keycloak database exists");

  const base = clusterDeps(cluster, "http://127.0.0.1:1");
  const prepared = await attempt(() => prepareTemplate(base));
  assert.deepEqual(answerOf(prepared), { created: true, applied: N });

  // 1: a healthy engine
  const healthy = await startHealth(() => 200);
  cleanups.push(() => healthy.close());
  const first = await attempt(() => resetEngineDatabase({ ...base, engineOrigin: healthy.origin }));
  assert.deepEqual(answerOf(first), { engineRestarted: false });
  assert.equal(healthy.count(), 1, "one health request");

  const fresh = new pg.Client({ connectionString: connection(cluster, "ursitoare") });
  await fresh.connect();
  try {
    const gone = await fresh.query<{ marker: string | null }>(
      "SELECT to_regclass('ursitoare.reset_marker')::text AS marker",
    );
    assert.equal(gone.rows[0]?.marker, null, "the marker table is gone");
    const ledger = await fresh.query<{ n: string }>(
      "SELECT count(*)::text AS n FROM ursitoare.schema_migration",
    );
    assert.equal(ledger.rows[0]?.n, String(N), "the ledger has one row per migration");
  } finally {
    await fresh.end();
  }
  const identity = await attempt(async () => {
    try {
      return (await owner.query<{ u: string }>("SELECT current_user AS u")).rows[0]?.u;
    } catch {
      return (await owner.query<{ u: string }>("SELECT current_user AS u")).rows[0]?.u;
    }
  });
  assert.equal(answerOf(identity), ROLE_OWNER, "the owner pool works again");
  const oidAfter = (
    await admin.query<{ oid: string }>("SELECT oid::text AS oid FROM pg_database WHERE datname = 'keycloak'")
  ).rows[0]?.oid;
  assert.equal(oidAfter, oidBefore, "the keycloak database is the same");
  assert.deepEqual((await keycloak.query("SELECT v FROM kc_row")).rows, [{ v: "kept" }]);
  assert.equal((await keycloak.query("SELECT 1 AS one")).rows[0]?.one, 1, "its session still answers");

  // 2: a restart
  const flaky = await startHealth((n) => (n <= 2 ? 503 : 200));
  cleanups.push(() => flaky.close());
  const second = await attempt(() => resetEngineDatabase({ ...base, engineOrigin: flaky.origin }));
  assert.deepEqual(answerOf(second), { engineRestarted: true });
  assert.equal(flaky.count(), 3, "three health requests");

  // 3: a silent engine
  const down = await startHealth(() => 503);
  cleanups.push(() => down.close());
  const third = await attempt(() =>
    resetEngineDatabase({ ...base, engineOrigin: down.origin, healthTimeoutMs: 300 }),
  );
  const timeout = refusalOf(third);
  assert.ok(timeout instanceof ResetError, "a ResetError");
  assert.equal(timeout.step, "health");
  assert.equal(timeout.reason, "timeout");
  assert.equal(timeout.message, "reset failed at step health (timeout)");
  assert.ok(down.count() >= 2, "two or more health requests");

  // 4: a wrong superuser password
  const fourth = await attempt(() =>
    resetEngineDatabase({ ...base, engineOrigin: healthy.origin, adminPassword: "w".repeat(64) }),
  );
  const refused = refusalOf(fourth);
  assert.ok(refused instanceof ResetError, "a ResetError");
  assert.equal(refused.step, "drop");
  assert.equal(refused.reason, "28P01");

  // the source
  const source = (await readFile(new URL("./reset.ts", import.meta.url), "utf8")).toLowerCase();
  for (const word of ["keycloak", "vault", "docker"]) {
    assert.equal(source.includes(word), false, `reset.ts holds no ${word}`);
  }
});
