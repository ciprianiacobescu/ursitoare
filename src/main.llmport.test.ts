import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

import type { AppConfig, DatabaseEndpoint, EgressConfig } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import type { Database, EndpointLike } from "./db/index.ts";
import type { DurableRuntime, LaunchOptions } from "./durable/index.ts";
import { launchDurable } from "./durable/index.ts";
import { bindInterpreter, registerRunWorkflow } from "./interpreter/index.ts";
import type { InterpreterDeps, LlmPort } from "./interpreter/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import type { RunRecord } from "./runs/index.ts";
import type { TenantContext } from "./tenancy/index.ts";
import { CALL } from "../test/support/llm-port/rig.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import type { TestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

const SILENT: LogDestination = { write(): void {} };
const BROKER_TOKEN = "bt-" + "secret-" + "5e3b";

const EGRESS: EgressConfig = {
  brokerUrl: "http://127.0.0.1:1",
  proxyUrl: "http://127.0.0.1:1/v1/call",
  brokerToken: new Secret(BROKER_TOKEN),
  agentId: "ursitoare-engine",
  vault: null,
};

interface Bound {
  interpreter: InterpreterDeps;
  close(): Promise<void>;
}

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function appConfig(db: TestDatabase, egress: EgressConfig | undefined): AppConfig {
  const base: AppConfig = {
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
  return egress === undefined ? base : { ...base, egress };
}

async function bind(db: TestDatabase, egress: EgressConfig | undefined): Promise<Bound> {
  const captured: InterpreterDeps[] = [];
  const deps: Partial<MainDeps> = {
    loadConfig: () => appConfig(db, egress),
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
  const running = results[0];
  assert.ok(running !== undefined && running !== null, "main resolves a running server");
  const interpreter = captured[0];
  assert.ok(interpreter !== undefined, "main bound the interpreter");
  return {
    interpreter,
    close: async (): Promise<void> => {
      await running.close().catch(() => undefined);
    },
  };
}

function sampleRun(mode: RunRecord["mode"]): RunRecord {
  return {
    runId: "run_00000000-0000-7000-8000-000000000000",
    lineageId: "run_00000000-0000-7000-8000-000000000000",
    parentRunId: null,
    flowId: "rf-1-core",
    flowHash: `sha256:${"a".repeat(64)}`,
    ownerTeam: "finance",
    mode,
    trigger: "test",
    state: "queued",
    principal: { userId: "alice", kind: "human" },
    actorChain: ["alice"],
    inputRef: null,
    mocksRef: null,
    outputRef: null,
    error: null,
    terminalNode: null,
    runDay: "2026-12-01",
    createdAt: "2026-12-01T10:00:00.000Z",
    startedAt: null,
    endedAt: null,
  };
}

function requireLlmFor(deps: InterpreterDeps): NonNullable<InterpreterDeps["llmFor"]> {
  const llmFor = deps.llmFor;
  assert.equal(typeof llmFor, "function", "main bound an LLM port factory");
  if (llmFor === undefined) {
    assert.fail("main bound an LLM port factory");
  }
  return llmFor;
}

async function portOf(
  llmFor: NonNullable<InterpreterDeps["llmFor"]>,
  mode: RunRecord["mode"],
): Promise<LlmPort> {
  const ports: LlmPort[] = [];
  await assert.doesNotReject(async () => {
    ports.push(await llmFor(mode, sampleRun(mode)));
  }, `llmFor resolves a port for ${mode}`);
  const port = ports[0];
  assert.ok(port !== undefined, "a port was resolved");
  return port;
}

function reasonOf(code: string, reason: string): (error: unknown) => boolean {
  return (error: unknown): boolean => {
    const failure = error as { code?: unknown; details?: unknown };
    assert.equal(failure.code, code);
    assert.deepEqual(failure.details, { reason });
    return true;
  };
}

test("C-261eaeb9 with egress stub and live reach the real port and mock keeps the mock factory", async () => {
  const db = await withTestDatabase();
  let bound: Bound | null = null;
  try {
    await seedTwoTenants(db);
    bound = await bind(db, EGRESS);
    const llmFor = requireLlmFor(bound.interpreter);
    const noPin = { ...CALL, pin: null };

    for (const mode of ["stub", "live"] as const) {
      const port = await portOf(llmFor, mode);
      await assert.rejects(port.call(noPin), reasonOf("INTERPRETER_NO_LLM", "pin_missing"));
    }
    const mock = await portOf(llmFor, "mock");
    await assert.rejects(mock.call(noPin), reasonOf("INTERPRETER_LLM_FAILED", "mocks_unavailable"));
  } finally {
    await bound?.close();
    await db.close();
  }
});

test("C-261eaeb9 with egress pinsFor is bound and names the node of an unknown profile", async () => {
  const db = await withTestDatabase();
  let bound: Bound | null = null;
  try {
    const { a } = await seedTwoTenants(db);
    const ctx: TenantContext = a;
    bound = await bind(db, EGRESS);
    const pinsFor = bound.interpreter.pinsFor;
    assert.equal(typeof pinsFor, "function", "main bound pinsFor with egress");
    if (pinsFor === undefined) {
      assert.fail("main bound pinsFor with egress");
    }
    await assert.rejects(
      pinsFor(ctx, "rf-1-core", [
        { nodeId: "extract", field: "profile", text: "default@production" },
      ]),
      (error: unknown) => {
        const failure = error as { code?: unknown; details?: unknown };
        assert.equal(failure.code, "PROFILE_UNKNOWN");
        assert.deepEqual(failure.details, { nodeId: "extract", ref: "default@production" });
        return true;
      },
    );
  } finally {
    await bound?.close();
    await db.close();
  }
});

test("C-261eaeb9 without egress pinsFor is unset and stub stays refused while egress reaches the port", async () => {
  const db = await withTestDatabase();
  let withEgress: Bound | null = null;
  let without: Bound | null = null;
  try {
    await seedTwoTenants(db);
    withEgress = await bind(db, EGRESS);
    const withFor = requireLlmFor(withEgress.interpreter);
    const stubPort = await portOf(withFor, "stub");
    await assert.rejects(
      stubPort.call({ ...CALL, pin: null }),
      reasonOf("INTERPRETER_NO_LLM", "pin_missing"),
    );
    await withEgress.close();
    withEgress = null;

    without = await bind(db, undefined);
    assert.equal(without.interpreter.pinsFor, undefined, "no egress leaves pinsFor unset");
    const llmFor = requireLlmFor(without.interpreter);
    await assert.rejects(llmFor("stub", sampleRun("stub")), { code: "INTERPRETER_NO_LLM" });
    const mock = await portOf(llmFor, "mock");
    assert.equal(typeof mock.call, "function", "the mock port resolves");
  } finally {
    await withEgress?.close();
    await without?.close();
    await db.close();
  }
});
