import type { Clock } from "../../../src/core/index.ts";
import { systemClock } from "../../../src/core/index.ts";
import { ROLE_OWNER, createPool, prepareDatabase } from "../../../src/db/index.ts";
import { prepareDurable } from "../../../src/durable/index.ts";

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

export async function resetEngineDatabase(deps: ResetDeps): Promise<{ engineRestarted: boolean }> {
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

export function stackResetDeps(_dir: string): ResetDeps {
  throw new Error("not implemented");
}

export async function resetMain(
  _argv: readonly string[],
  _io: { stdout(text: string): void; stderr(text: string): void },
  _opts?: { dir?: string; deps?: Partial<ResetDeps> },
): Promise<number> {
  throw new Error("not implemented");
}
