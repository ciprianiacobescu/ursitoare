import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

import pg from "pg";
import type { QueryResult, QueryResultRow } from "pg";

import { fixedClock } from "../../../src/core/index.ts";
import {
  DEFAULT_MIGRATIONS_DIR,
  ROLE_APP,
  ROLE_OWNER,
  createPool,
  ensureRoles,
  readMigrationFiles,
} from "../../../src/db/index.ts";
import { startCluster, type Cluster } from "../pg.ts";
import {
  ENGINE_DATABASE,
  ResetError,
  TEMPLATE_DATABASE,
  prepareTemplate,
  type ResetDeps,
} from "./reset.ts";

const OWNER_PASSWORD = "o".repeat(64);
const APP_PASSWORD = "a".repeat(64);
const WRONG_PASSWORD = "w".repeat(64);
const CLOCK = fixedClock("2026-11-25T10:00:00.000Z");
const LAST_MIGRATION = "0550_credential_scheme.sql";

type Outcome<T> = { value: T } | { thrown: unknown };

async function attempt<T>(call: () => Promise<T>): Promise<Outcome<T>> {
  try {
    return { value: await call() };
  } catch (error) {
    return { thrown: error };
  }
}

function valueOf<T>(outcome: Outcome<T>): T {
  if (!("value" in outcome)) {
    const detail =
      outcome.thrown instanceof Error
        ? `${outcome.thrown.name}: ${outcome.thrown.message}`
        : String(outcome.thrown);
    assert.fail(`expected the call to resolve, but it threw ${detail}`);
  }
  return outcome.value;
}

function thrownOf(outcome: Outcome<unknown>): unknown {
  if (!("thrown" in outcome)) {
    assert.fail("expected the call to reject");
  }
  return outcome.thrown;
}

function resetFailure(error: unknown, step: string, reason: string, secrets: readonly string[]): void {
  assert.ok(error instanceof ResetError, `expected a ResetError, got ${String(error)}`);
  assert.equal(error.step, step);
  assert.equal(error.reason, reason);
  assert.equal(error.message, `reset failed at step ${step} (${reason})`);
  for (const secret of secrets) {
    assert.equal(error.message.includes(secret), false, "the message holds no password");
  }
}

async function capturing<T>(run: () => Promise<T>): Promise<{ outcome: Outcome<T>; output: string }> {
  const chunks: string[] = [];
  const originalOut = process.stdout.write;
  const originalErr = process.stderr.write;
  const sink = ((
    chunk: string | Uint8Array,
    encoding?: BufferEncoding | ((error?: Error | null) => void),
    callback?: (error?: Error | null) => void,
  ): boolean => {
    chunks.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
    const done = typeof encoding === "function" ? encoding : callback;
    if (typeof done === "function") done();
    return true;
  }) as unknown as typeof process.stdout.write;
  process.stdout.write = sink;
  process.stderr.write = sink as unknown as typeof process.stderr.write;
  try {
    const outcome = await attempt(run);
    return { outcome, output: chunks.join("") };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}

async function oneRow<T extends QueryResultRow>(result: Promise<QueryResult<T>>): Promise<T> {
  const { rows } = await result;
  const row = rows[0];
  assert.ok(row, "the query returns one row");
  return row;
}

function adminConnection(cluster: Cluster, database: string): string {
  const url = new URL(cluster.adminUrl);
  url.pathname = `/${database}`;
  return url.toString();
}

function ownerConnection(cluster: Cluster, database: string, password: string): string {
  const url = new URL(cluster.adminUrl);
  url.username = ROLE_OWNER;
  url.password = password;
  url.pathname = `/${database}`;
  return url.toString();
}

function clusterDeps(cluster: Cluster, ownerPassword: string): ResetDeps {
  const adminPassword = decodeURIComponent(new URL(cluster.adminUrl).password);
  return {
    adminUrl: `postgres://postgres@${cluster.host}:${cluster.port}/postgres?sslmode=disable`,
    adminPassword,
    ownerUrl: `postgres://${ROLE_OWNER}@${cluster.host}:${cluster.port}/ursitoare?sslmode=disable`,
    ownerPassword,
    engineOrigin: "http://127.0.0.1:1",
    clock: CLOCK,
  };
}

interface TemplateState {
  ledger: string;
  dbos: string | null;
  authScheme: boolean;
  headerName: boolean;
}

async function templateState(
  cluster: Cluster,
  database: string,
  password: string,
): Promise<TemplateState> {
  const client = new pg.Client({ connectionString: ownerConnection(cluster, database, password) });
  await client.connect();
  try {
    const ledger = await oneRow(
      client.query<{ count: string }>("SELECT count(*)::text AS count FROM ursitoare.schema_migration"),
    );
    const dbos = await oneRow(
      client.query<{ name: string | null }>("SELECT to_regnamespace('dbos')::text AS name"),
    );
    const privileges = await oneRow(
      client.query<{ auth_scheme: boolean; header_name: boolean }>(
        `SELECT has_column_privilege($1, 'ursitoare.credential_ref', 'auth_scheme', 'UPDATE') AS auth_scheme,
                has_column_privilege($1, 'ursitoare.credential_ref', 'header_name', 'UPDATE') AS header_name`,
        [ROLE_APP],
      ),
    );
    return {
      ledger: ledger.count,
      dbos: dbos.name,
      authScheme: privileges.auth_scheme,
      headerName: privileges.header_name,
    };
  } finally {
    await client.end();
  }
}

test("C-654b40e1 prepareTemplate create repeat behind and refusals", async (t) => {
  assert.equal(typeof prepareTemplate, "function");
  assert.equal(typeof ResetError, "function");
  assert.ok(
    existsSync(join(DEFAULT_MIGRATIONS_DIR, LAST_MIGRATION)),
    `the last migration ${LAST_MIGRATION} exists`,
  );
  const files = await readMigrationFiles(DEFAULT_MIGRATIONS_DIR);
  const N = files.length;
  assert.equal(N, 28, "the default migrations directory holds 28 files");

  const cluster = await startCluster();
  t.after(async () => {
    await cluster.stop().catch(() => undefined);
    await rm(cluster.dataDir, { recursive: true, force: true });
  });

  const admin = createPool(cluster.adminUrl, { max: 2 });
  t.after(async () => {
    await admin.end().catch(() => undefined);
  });
  valueOf(
    await attempt(() =>
      ensureRoles(admin, { ownerPassword: OWNER_PASSWORD, appPassword: APP_PASSWORD }),
    ),
  );
  await admin.query(`CREATE DATABASE "ursitoare" OWNER "${ROLE_OWNER}"`);

  const deps = clusterDeps(cluster, OWNER_PASSWORD);

  const first = await capturing(() => prepareTemplate(deps));
  assert.equal(first.output, "", "prepareTemplate writes nothing to stdout or stderr");
  assert.deepEqual(valueOf(first.outcome), { created: true, applied: N });
  assert.equal(TEMPLATE_DATABASE, "ursitoare_template");
  assert.equal(ENGINE_DATABASE, "ursitoare");

  const owner = await oneRow(
    admin.query<{ owner: string }>(
      "SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname = $1",
      [TEMPLATE_DATABASE],
    ),
  );
  assert.equal(owner.owner, ROLE_OWNER, "the template is owned by ursitoare_owner");
  const sessions = await oneRow(
    admin.query<{ count: string }>(
      "SELECT count(*)::text AS count FROM pg_stat_activity WHERE datname = $1",
      [TEMPLATE_DATABASE],
    ),
  );
  assert.equal(sessions.count, "0", "prepareTemplate ends every other session on the template");

  const created = await templateState(cluster, TEMPLATE_DATABASE, OWNER_PASSWORD);
  assert.equal(created.ledger, String(N), "the template holds one ledger row per migration");
  assert.equal(created.dbos, "dbos", "the template carries the dbos schema");
  assert.equal(created.authScheme, true, "the last migration granted auth_scheme");
  assert.equal(created.headerName, true, "the last migration granted header_name");

  const second = await capturing(() => prepareTemplate(deps));
  assert.equal(second.output, "");
  assert.deepEqual(valueOf(second.outcome), { created: false, applied: 0 });

  const ownerClient = new pg.Client({
    connectionString: ownerConnection(cluster, TEMPLATE_DATABASE, OWNER_PASSWORD),
  });
  await ownerClient.connect();
  try {
    await ownerClient.query("DELETE FROM ursitoare.schema_migration WHERE version = 550");
    await ownerClient.query(
      "REVOKE UPDATE (auth_scheme, header_name) ON TABLE ursitoare.credential_ref FROM ursitoare_app",
    );
  } finally {
    await ownerClient.end();
  }

  const behind = await templateState(cluster, TEMPLATE_DATABASE, OWNER_PASSWORD);
  assert.equal(behind.ledger, String(N - 1), "the template is one migration behind");
  assert.equal(behind.authScheme, false, "the privilege was revoked");
  assert.equal(behind.headerName, false, "the privilege was revoked");

  const third = await capturing(() => prepareTemplate(deps));
  assert.equal(third.output, "");
  assert.deepEqual(valueOf(third.outcome), { created: false, applied: 1 });

  const caughtUp = await templateState(cluster, TEMPLATE_DATABASE, OWNER_PASSWORD);
  assert.equal(caughtUp.ledger, String(N), "the ledger is back at one row per migration");
  assert.equal(caughtUp.authScheme, true, "the privilege is granted again");
  assert.equal(caughtUp.headerName, true, "the privilege is granted again");

  const wrong = clusterDeps(cluster, WRONG_PASSWORD);
  const fourth = await capturing(() => prepareTemplate(wrong));
  assert.equal(fourth.output, "");
  resetFailure(thrownOf(fourth.outcome), "template", "DB_UNAVAILABLE", [
    OWNER_PASSWORD,
    WRONG_PASSWORD,
  ]);

  await admin.query(`DROP DATABASE IF EXISTS "${TEMPLATE_DATABASE}" WITH (FORCE)`);
  await admin.query(`CREATE DATABASE "${TEMPLATE_DATABASE}" OWNER "${ROLE_OWNER}"`);
  const superuser = new pg.Client({ connectionString: adminConnection(cluster, TEMPLATE_DATABASE) });
  await superuser.connect();
  try {
    await superuser.query("CREATE SCHEMA dbos");
  } finally {
    await superuser.end();
  }

  const fifth = await capturing(() => prepareTemplate(deps));
  assert.equal(fifth.output, "");
  resetFailure(thrownOf(fifth.outcome), "template", "DURABLE_UNAVAILABLE", [OWNER_PASSWORD]);

  const bare = await startCluster();
  t.after(async () => {
    await bare.stop().catch(() => undefined);
    await rm(bare.dataDir, { recursive: true, force: true });
  });
  const sixth = await capturing(() => prepareTemplate(clusterDeps(bare, OWNER_PASSWORD)));
  assert.equal(sixth.output, "");
  resetFailure(thrownOf(sixth.outcome), "template", "42704", [OWNER_PASSWORD]);

  const bareAdmin = new pg.Client({ connectionString: bare.adminUrl });
  await bareAdmin.connect();
  try {
    const missing = await oneRow(
      bareAdmin.query<{ present: boolean }>(
        "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = $1) AS present",
        [TEMPLATE_DATABASE],
      ),
    );
    assert.equal(missing.present, false, "no template database remains without the owner role");
  } finally {
    await bareAdmin.end();
  }
});
