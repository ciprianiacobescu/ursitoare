import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test, type TestContext } from "node:test";

import pg from "pg";

import { fixedClock } from "../../../src/core/index.ts";
import { ROLE_OWNER, createPool, ensureRoles, prepareDatabase } from "../../../src/db/index.ts";
import { prepareDurable } from "../../../src/durable/index.ts";
import { startCluster, type Cluster } from "../pg.ts";
import { ENGINE_DATABASE, TEMPLATE_DATABASE, prepareTemplate, resetEngineDatabase, type ResetDeps } from "./reset.ts";

const OWNER_PASSWORD = "o".repeat(64);
const APP_PASSWORD = "a".repeat(64);
const CLOCK = fixedClock("2026-11-25T10:00:00.000Z");
const HEALTHY = '{"status":"ok","version":"x","checks":{"db":"ok"}}';

interface Fixture {
  cluster: Cluster;
  deps: ResetDeps;
  admin: pg.Pool;
}

function ownerUrl(cluster: Cluster, database: string): string {
  return `postgres://${ROLE_OWNER}@${cluster.host}:${cluster.port}/${database}?sslmode=disable`;
}

async function startHealth(): Promise<{ origin: string; close(): Promise<void> }> {
  const server: Server = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(HEALTHY);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = (server.address() as AddressInfo).port;
  return {
    origin: `http://127.0.0.1:${port}`,
    close: () =>
      new Promise<void>((resolve) => {
        server.closeAllConnections();
        server.close(() => resolve());
      }),
  };
}

// A cluster whose engine database holds the app schema and the DBOS schema, with a prepared template, like the stack.
async function fixture(t: TestContext, withEngine: boolean): Promise<Fixture> {
  const cluster = await startCluster();
  const cleanups: (() => Promise<unknown>)[] = [];
  t.after(async () => {
    for (const cleanup of cleanups.reverse()) await cleanup().catch(() => undefined);
    await cluster.stop().catch(() => undefined);
    await rm(cluster.dataDir, { recursive: true, force: true });
  });

  const health = await startHealth();
  cleanups.push(() => health.close());

  const admin = createPool(cluster.adminUrl, { max: 2 });
  cleanups.push(() => admin.end());
  await ensureRoles(admin, { ownerPassword: OWNER_PASSWORD, appPassword: APP_PASSWORD });

  const deps: ResetDeps = {
    adminUrl: `postgres://postgres@${cluster.host}:${cluster.port}/postgres?sslmode=disable`,
    adminPassword: decodeURIComponent(new URL(cluster.adminUrl).password),
    ownerUrl: ownerUrl(cluster, ENGINE_DATABASE),
    ownerPassword: OWNER_PASSWORD,
    engineOrigin: health.origin,
    clock: CLOCK,
    healthPollMs: 20,
  };

  if (withEngine) {
    await admin.query(`CREATE DATABASE "${ENGINE_DATABASE}" OWNER "${ROLE_OWNER}"`);
    const owner = createPool(
      { url: ownerUrl(cluster, ENGINE_DATABASE), password: { reveal: () => OWNER_PASSWORD } },
      { max: 2 },
    );
    try {
      await prepareDatabase(owner, CLOCK);
    } finally {
      await owner.end();
    }
    const url = new URL(ownerUrl(cluster, ENGINE_DATABASE));
    url.password = OWNER_PASSWORD;
    await quietly(() => prepareDurable(url.toString()));
  }
  await prepareTemplate(deps);
  return { cluster, deps, admin };
}

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = { log: console.log, info: console.info, debug: console.debug, warn: console.warn };
  const silent = (): void => undefined;
  console.log = silent;
  console.info = silent;
  console.debug = silent;
  console.warn = silent;
  try {
    return await run();
  } finally {
    console.log = original.log;
    console.info = original.info;
    console.debug = original.debug;
    console.warn = original.warn;
  }
}

async function withClient<T>(
  cluster: Cluster,
  database: string,
  run: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({
    host: cluster.host,
    port: cluster.port,
    user: ROLE_OWNER,
    database,
    password: OWNER_PASSWORD,
  });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

interface QueueRow {
  name: string;
  concurrency: number | null;
  worker_concurrency: number | null;
  polling_interval_sec: number;
}

const QUEUE_COLUMNS = "name, concurrency, worker_concurrency, polling_interval_sec";

async function queuesOf(cluster: Cluster, database: string): Promise<QueueRow[]> {
  return withClient(cluster, database, async (client) => {
    const result = await client.query<QueueRow>(
      `SELECT ${QUEUE_COLUMNS} FROM "dbos"."queues" ORDER BY name`,
    );
    return result.rows;
  });
}

async function insertRuns(cluster: Cluster, database: string): Promise<void> {
  await withClient(cluster, database, async (client) => {
    await client.query(
      `INSERT INTO "dbos"."queues" (queue_id, name, worker_concurrency, polling_interval_sec)
       VALUES ('q-runs', 'runs', 4, 1)`,
    );
  });
}

test("a reset keeps the queue registration of the engine database", async (t) => {
  const { cluster, deps } = await fixture(t, true);
  await insertRuns(cluster, ENGINE_DATABASE);

  await resetEngineDatabase(deps);

  assert.deepEqual(await queuesOf(cluster, ENGINE_DATABASE), [
    { name: "runs", concurrency: null, worker_concurrency: 4, polling_interval_sec: 1 },
  ]);
  assert.deepEqual(
    await queuesOf(cluster, TEMPLATE_DATABASE),
    [{ name: "runs", concurrency: null, worker_concurrency: 4, polling_interval_sec: 1 }],
    "the template holds the registration for the next reset",
  );
});

test("a second reset leaves exactly one row for the queue", async (t) => {
  const { cluster, deps } = await fixture(t, true);
  await insertRuns(cluster, ENGINE_DATABASE);

  await resetEngineDatabase(deps);
  await resetEngineDatabase(deps);

  const rows = await queuesOf(cluster, ENGINE_DATABASE);
  assert.equal(rows.filter((row) => row.name === "runs").length, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0]?.worker_concurrency, 4);
});

test("a reset without an engine database succeeds and keeps the template rows", async (t) => {
  const { cluster, deps, admin } = await fixture(t, false);
  await insertRuns(cluster, TEMPLATE_DATABASE);
  await admin.query(`DROP DATABASE IF EXISTS "${ENGINE_DATABASE}" WITH (FORCE)`);

  await resetEngineDatabase(deps);

  const expected = [{ name: "runs", concurrency: null, worker_concurrency: 4, polling_interval_sec: 1 }];
  assert.deepEqual(await queuesOf(cluster, ENGINE_DATABASE), expected, "the new engine database has the row");
  assert.deepEqual(await queuesOf(cluster, TEMPLATE_DATABASE), expected, "the template keeps the row");
});
