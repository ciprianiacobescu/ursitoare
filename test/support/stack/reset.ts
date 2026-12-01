import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import type { Clock } from "../../../src/core/index.ts";
import { systemClock } from "../../../src/core/index.ts";
import { ROLE_OWNER, createPool, prepareDatabase } from "../../../src/db/index.ts";
import { DBOS_SCHEMA, prepareDurable } from "../../../src/durable/index.ts";

export const ENGINE_DATABASE: string = "ursitoare";

export const TEMPLATE_DATABASE: string = "ursitoare_template";

export interface ResetDeps {
  adminUrl: string;
  adminPassword: string;
  ownerUrl: string;
  ownerPassword: string;
  engineOrigin: string;
  clock?: Clock;
  healthTimeoutMs?: number;
  healthPollMs?: number;
}

export class ResetError extends Error {
  readonly step: "template" | "drop" | "create" | "health";
  readonly reason: string;

  constructor(step: ResetError["step"], reason: string) {
    super(`reset failed at step ${step} (${reason})`);
    this.name = "ResetError";
    this.step = step;
    this.reason = reason;
  }
}

function reasonOf(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string") {
      return code;
    }
  }
  return "unknown";
}

function databaseUrl(base: string, database: string): string {
  const url = new URL(base);
  url.pathname = `/${database}`;
  return url.toString();
}

function withPassword(url: string, password: string): string {
  const parsed = new URL(url);
  parsed.password = password;
  return parsed.toString();
}

async function quietly<T>(run: () => Promise<T>): Promise<T> {
  const original = {
    log: console.log,
    info: console.info,
    debug: console.debug,
    warn: console.warn,
    error: console.error,
  };
  const silent = (): void => undefined;
  console.log = silent;
  console.info = silent;
  console.debug = silent;
  console.warn = silent;
  console.error = silent;
  try {
    return await run();
  } finally {
    console.log = original.log;
    console.info = original.info;
    console.debug = original.debug;
    console.warn = original.warn;
    console.error = original.error;
  }
}

export async function prepareTemplate(
  deps: ResetDeps,
): Promise<{ created: boolean; applied: number }> {
  const admin = createPool(
    { url: deps.adminUrl, password: { reveal: () => deps.adminPassword } },
    { max: 2, applicationName: "ursitoare-stack-reset" },
  );
  let created = false;
  let applied: number;
  const owner = createPool(
    {
      url: databaseUrl(deps.ownerUrl, TEMPLATE_DATABASE),
      password: { reveal: () => deps.ownerPassword },
    },
    { max: 2, applicationName: "ursitoare-stack-reset" },
  );
  try {
    try {
      const found = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [
        TEMPLATE_DATABASE,
      ]);
      if (found.rowCount === 0) {
        try {
          await admin.query(`CREATE DATABASE "${TEMPLATE_DATABASE}" OWNER "${ROLE_OWNER}"`);
        } catch (error) {
          await admin
            .query(`DROP DATABASE IF EXISTS "${TEMPLATE_DATABASE}" WITH (FORCE)`)
            .catch(() => undefined);
          throw new ResetError("template", reasonOf(error));
        }
        created = true;
      }
    } catch (error) {
      throw error instanceof ResetError ? error : new ResetError("template", reasonOf(error));
    }

    try {
      const prepared = await prepareDatabase(owner, deps.clock ?? systemClock);
      applied = prepared.applied.length;
    } catch (error) {
      throw new ResetError("template", reasonOf(error));
    }

    try {
      await quietly(() =>
        prepareDurable(withPassword(databaseUrl(deps.ownerUrl, TEMPLATE_DATABASE), deps.ownerPassword)),
      );
    } catch (error) {
      throw new ResetError("template", reasonOf(error));
    }
  } finally {
    await owner.end().catch(() => undefined);
    await admin
      .query(
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
        [TEMPLATE_DATABASE],
      )
      .catch(() => undefined);
    await admin.end().catch(() => undefined);
  }

  return { created, applied };
}

const HEALTH_REQUEST_TIMEOUT_MS = 5000;

const NO_DATABASE = "3D000";
const NO_TABLE = "42P01";

function quoteIdent(name: string): string {
  return `"${name.replaceAll('"', '""')}"`;
}

// The running engine registers its queues in the DBOS queues table once, at launch. A queue whose row disappears
// is treated as deleted and is never dispatched again for the life of the process, so a reset that recreates the
// engine database from a template without that row leaves every new run queued. Copy the rows into the template
// before the drop, so the recreated database already holds them. Both pools close before the drop, because a
// session on the template blocks CREATE DATABASE ... TEMPLATE.
async function carryQueueRegistrations(deps: ResetDeps): Promise<void> {
  const queues = `${quoteIdent(DBOS_SCHEMA)}."queues"`;
  const engine = createPool(
    { url: databaseUrl(deps.ownerUrl, ENGINE_DATABASE), password: { reveal: () => deps.ownerPassword } },
    { max: 1, applicationName: "ursitoare-stack-reset" },
  );
  let fields: string[] = [];
  let rows: Record<string, unknown>[] = [];
  try {
    const result = await engine.query(`SELECT * FROM ${queues}`);
    fields = result.fields.map((field) => field.name);
    rows = result.rows as Record<string, unknown>[];
  } catch (error) {
    const reason = reasonOf(error);
    if (reason !== NO_DATABASE && reason !== NO_TABLE) {
      throw new ResetError("template", reason);
    }
  } finally {
    await engine.end().catch(() => undefined);
  }
  if (rows.length === 0) {
    return;
  }

  const columns = fields.map(quoteIdent).join(", ");
  const values = fields.map((_, index) => `$${index + 1}`).join(", ");
  const updates = fields
    .filter((field) => field !== "queue_id" && field !== "name")
    .map((field) => `${quoteIdent(field)} = EXCLUDED.${quoteIdent(field)}`)
    .join(", ");
  const upsert =
    `INSERT INTO ${queues} (${columns}) VALUES (${values}) ` +
    (updates === "" ? `ON CONFLICT ("name") DO NOTHING` : `ON CONFLICT ("name") DO UPDATE SET ${updates}`);
  const template = createPool(
    { url: databaseUrl(deps.ownerUrl, TEMPLATE_DATABASE), password: { reveal: () => deps.ownerPassword } },
    { max: 1, applicationName: "ursitoare-stack-reset" },
  );
  try {
    for (const row of rows) {
      await template.query(
        upsert,
        fields.map((field) => row[field]),
      );
    }
  } catch (error) {
    throw new ResetError("template", reasonOf(error));
  } finally {
    await template.end().catch(() => undefined);
  }
}

export async function resetEngineDatabase(deps: ResetDeps): Promise<{ engineRestarted: boolean }> {
  await carryQueueRegistrations(deps);
  const admin = createPool(
    { url: deps.adminUrl, password: { reveal: () => deps.adminPassword } },
    { max: 2, applicationName: "ursitoare-stack-reset" },
  );
  try {
    try {
      await admin.query(`DROP DATABASE IF EXISTS "${ENGINE_DATABASE}" WITH (FORCE)`);
    } catch (error) {
      throw new ResetError("drop", reasonOf(error));
    }
    const create = `CREATE DATABASE "${ENGINE_DATABASE}" OWNER "${ROLE_OWNER}" TEMPLATE "${TEMPLATE_DATABASE}"`;
    try {
      await admin.query(create);
    } catch (error) {
      if (reasonOf(error) !== "55006") {
        throw new ResetError("create", reasonOf(error));
      }
      try {
        await admin.query(
          "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()",
          [TEMPLATE_DATABASE],
        );
        await admin.query(create);
      } catch (retry) {
        throw new ResetError("create", reasonOf(retry));
      }
    }
  } finally {
    await admin.end().catch(() => undefined);
  }
  const { sawFailure } = await waitForEngine(deps);
  return { engineRestarted: sawFailure };
}

async function engineHealthy(origin: string): Promise<boolean> {
  try {
    const response = await fetch(`${origin}/health`, {
      signal: AbortSignal.timeout(HEALTH_REQUEST_TIMEOUT_MS),
    });
    if (response.status !== 200) {
      await response.body?.cancel().catch(() => undefined);
      return false;
    }
    const body = (await response.json()) as { checks?: { db?: unknown } };
    return body.checks?.db === "ok";
  } catch {
    return false;
  }
}

export async function waitForEngine(deps: ResetDeps): Promise<{ sawFailure: boolean }> {
  const timeoutMs = deps.healthTimeoutMs ?? 180000;
  const pollMs = deps.healthPollMs ?? 1000;
  const started = Date.now();
  let sawFailure = false;
  for (;;) {
    if (await engineHealthy(deps.engineOrigin)) {
      return { sawFailure };
    }
    sawFailure = true;
    if (Date.now() - started >= timeoutMs) {
      throw new ResetError("health", "timeout");
    }
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

export function stackResetDeps(dir: string): ResetDeps {
  const adminPassword = readFileSync(join(dir, "secrets", "db_superuser_password"), "utf8").replace(/\r?\n$/, "");
  const ownerPassword = readFileSync(join(dir, "secrets", "db_owner_password"), "utf8").replace(/\r?\n$/, "");
  return {
    adminUrl: "postgres://postgres@postgres:5432/postgres?sslmode=disable",
    adminPassword,
    ownerUrl: "postgres://ursitoare_owner@postgres:5432/ursitoare?sslmode=disable",
    ownerPassword,
    engineOrigin: "http://ursitoare:8080",
  };
}

export async function resetMain(
  argv: readonly string[],
  io: { stdout(text: string): void; stderr(text: string): void },
  opts?: { dir?: string; deps?: Partial<ResetDeps> },
): Promise<number> {
  if (argv.length !== 1 || (argv[0] !== "--prepare" && argv[0] !== "--wait")) {
    io.stderr("usage: reset.ts --prepare | --wait\n");
    return 64;
  }

  const dir = opts?.dir ?? process.env.STACK_DIR ?? "/run/stack-e2e";
  let base: ResetDeps;
  try {
    base = stackResetDeps(dir);
  } catch {
    io.stderr("reset failed: the settings could not be read\n");
    return 1;
  }
  const deps: ResetDeps = { ...base, ...(opts?.deps ?? {}) };

  try {
    if (argv[0] === "--wait") {
      await waitForEngine(deps);
      io.stdout("engine: healthy\n");
      return 0;
    }

    const template = await prepareTemplate(deps);
    const engine = await resetEngineDatabase(deps);
    io.stdout(`template: ${template.created ? "created" : "present"}; migrations applied: ${template.applied}\n`);
    io.stdout(`reset: engine database recreated; the engine ${engine.engineRestarted ? "restarted" : "stayed up"}\n`);
    return 0;
  } catch (error) {
    if (error instanceof ResetError) {
      io.stderr(`${error.message}\n`);
      return error.step === "health" ? 3 : 1;
    }
    io.stderr("reset failed: the settings could not be read\n");
    return 1;
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  process.exitCode = await resetMain(process.argv.slice(2), {
    stdout: (text) => process.stdout.write(text),
    stderr: (text) => process.stderr.write(text),
  });
}
