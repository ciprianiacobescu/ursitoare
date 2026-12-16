import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

import type { AppConfig, DatabaseEndpoint } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import type { Database, EndpointLike } from "./db/index.ts";
import type { DurableRuntime, LaunchOptions } from "./durable/index.ts";
import { launchDurable } from "./durable/index.ts";
import { bindInterpreter, registerRunWorkflow } from "./interpreter/index.ts";
import type { InterpreterDeps } from "./interpreter/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import type { TestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

const SILENT: LogDestination = { write(): void {} };

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function appConfig(db: TestDatabase): AppConfig {
  return {
    role: "all",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database: { app: endpointOf(db.appEndpoint), owner: null },
  };
}

test("C-5ce05261 main binds the context port over the database pool", async () => {
  const db = await withTestDatabase();
  let running: RunningServer | null = null;
  try {
    await seedTwoTenants(db);
    const captured: InterpreterDeps[] = [];
    const deps: Partial<MainDeps> = {
      loadConfig: () => appConfig(db),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      openDatabase: async (): Promise<Database> => ({
        appPool: db.appPool,
        close: async (): Promise<void> => undefined,
      }),
      registerRunWorkflow: (): void => {
        registerRunWorkflow();
      },
      bindInterpreter: (interpreter: InterpreterDeps): void => {
        captured.push(interpreter);
        bindInterpreter(interpreter);
      },
      launchDurable: async (options: LaunchOptions): Promise<DurableRuntime> =>
        launchDurable(options),
      checkEgress: () => Promise.resolve({ broker: "closed" as const }),
    };
    const results: (RunningServer | null)[] = [];
    await assert.doesNotReject(async () => {
      results.push(await main(deps));
    }, "main must resolve");
    const result = results[0];
    assert.ok(result !== undefined && result !== null, "main resolves a running server");
    running = result;
    const interpreter = captured[0];
    assert.ok(interpreter !== undefined, "main bound the interpreter");
    assert.equal(typeof interpreter.context?.assemble, "function", "context has assemble");
    assert.equal(typeof interpreter.context?.render, "function", "context has render");
  } finally {
    await running?.close().catch(() => undefined);
    await db.close();
  }
});
