import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { AppConfig, DatabaseEndpoint } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import { systemClock } from "./core/index.ts";
import type { Database, EndpointLike } from "./db/index.ts";
import type { DurableRuntime, LaunchOptions } from "./durable/index.ts";
import { launchDurable } from "./durable/index.ts";
import {
  bindInterpreter,
  registerRunWorkflow,
  startRun,
  workflowIdOf,
} from "./interpreter/index.ts";
import type { InterpreterDeps, StartRunRequest } from "./interpreter/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { createRunStore } from "./runs/index.ts";
import type { RunStore, StepRecord } from "./runs/index.ts";
import type { TenantContext } from "./tenancy/index.ts";
import { createTestSession } from "../test/support/api-session.ts";
import { seedFlowActors } from "../test/support/flow-actors.ts";
import { seedMockRunFlows } from "../test/support/mock-run-seed.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import type { TestDatabase } from "../test/support/pg.ts";
import { waitForRun } from "../test/support/run-wait.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";
import { LLM_MOCKS } from "../test/support/llm-runtime/mock-fixtures.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface Captured {
  interpreter: InterpreterDeps | null;
  runtime: DurableRuntime | null;
}

const SILENT: LogDestination = { write(): void {} };
const INPUT = { invoice_id: "inv-1" };

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function appConfig(overrides: Partial<AppConfig> = {}): AppConfig {
  return {
    role: "all",
    host: "127.0.0.1",
    port: 0,
    logLevel: "silent",
    publicBaseUrl: "http://127.0.0.1",
    webDist: null,
    shutdownDrainMs: 1000,
    engineKey: null,
    database: { app: null, owner: null },
    ...overrides,
  };
}

async function resolveMain(deps: Partial<MainDeps>): Promise<RunningServer | null> {
  const results: (RunningServer | null)[] = [];
  await assert.doesNotReject(async () => {
    results.push(await main(deps));
  }, "main must resolve");
  const result = results[0];
  assert.ok(result !== undefined, "main resolved a value");
  return result;
}

function requireInterpreter(value: InterpreterDeps | null): InterpreterDeps {
  assert.ok(value !== null, "bindInterpreter received the interpreter deps");
  return value;
}

function requireRuntime(value: DurableRuntime | null): DurableRuntime {
  assert.ok(value !== null, "launchDurable returned the runtime");
  return value;
}

function requireLlmFor(deps: InterpreterDeps): NonNullable<InterpreterDeps["llmFor"]> {
  const llmFor = deps.llmFor;
  assert.equal(typeof llmFor, "function", "main bound an LLM port factory");
  if (llmFor === undefined) {
    assert.fail("main bound an LLM port factory");
  }
  return llmFor;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function waitForWorkflow(runtime: DurableRuntime, workflowId: string): Promise<string> {
  const deadline = Date.now() + 20000;
  for (;;) {
    const info = await runtime.status(workflowId);
    if (info !== null && info.state === "SUCCESS") {
      return info.state;
    }
    if (Date.now() >= deadline) {
      assert.fail(`workflow ${workflowId} did not succeed`);
    }
    await delay(20);
  }
}

async function inputOf(store: RunStore, ctx: TenantContext, row: StepRecord): Promise<unknown> {
  const ref = row.inputRef;
  assert.ok(ref !== null, `${row.nodeId} has an input payload`);
  const payload = await store.getPayload(ctx, ref);
  assert.ok(payload !== null, `${row.nodeId} input payload exists`);
  return payload.data;
}

test("C-67c24867 rf-1-core completes in mock mode through main and wires the mock LLM port", async () => {
  assert.equal(typeof main, "function");
  assert.equal(typeof startRun, "function");

  const db: TestDatabase = await withTestDatabase();
  const { a } = await seedTwoTenants(db);
  const captured: Captured = { interpreter: null, runtime: null };
  const kept: { servers?: KeptServers } = {};
  let running: RunningServer | null = null;

  try {
    await seedFlowActors(
      db,
      a,
      [{ subject: "alice", roles: ["author"], teams: ["finance"] }],
      systemClock,
    );
    const alice: Session = await createTestSession(db, a, "alice", systemClock);
    const seed = await seedMockRunFlows(db, a, systemClock);

    const deps: Partial<MainDeps> = {
      loadConfig: () => appConfig({ database: { app: endpointOf(db.appEndpoint), owner: null } }),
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
        captured.interpreter = interpreter;
        bindInterpreter(interpreter);
      },
      launchDurable: async (options: LaunchOptions): Promise<DurableRuntime> => {
        const launched = await launchDurable(options);
        captured.runtime = launched;
        return launched;
      },
      inspectServers: (servers: KeptServers): void => {
        kept.servers = servers;
      },
    };

    running = await resolveMain(deps);
    assert.ok(running !== null, "main resolves a running server");

    const servers = kept.servers;
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const response = await servers.public.inject({
      method: "POST",
      url: `/api/v1/flows/rf-1-core/versions/${seed.llm}/test`,
      headers: { cookie: alice.cookie, "x-csrf-token": alice.csrfToken },
      payload: { input: INPUT, mocks: LLM_MOCKS },
    });
    assert.equal(response.statusCode, 202, response.body);
    const runId = (response.json() as { run: { id: string } }).run.id;

    const store = createRunStore(db.appPool);
    const run = await waitForRun(store, a, runId, ["completed", "failed"]);
    assert.equal(run.state, "completed", `the mock LLM run completed: ${JSON.stringify(run.error)}`);
    assert.equal(run.terminalNode, "done", "the mock LLM run reached done");

    const listed = await store.listSteps(a, runId, { limit: 50 });
    const rows = listed.steps;
    assert.deepEqual(
      rows.map((row) => row.nodeId),
      ["fetch_invoice", "extract", "lookup_vendor", "normalize", "classify", "pay", "done"],
    );
    assert.deepEqual(rows.map((row) => row.seq), [0, 1, 2, 3, 4, 5, 6]);
    assert.equal(rows.every((row) => !Object.hasOwn(row, "llm")), true, "no step holds an llm field");
    assert.equal(
      rows.every((row) => row.policyDecisionId === null),
      true,
      "no step holds a policy decision",
    );
    assert.deepEqual(
      rows.map((row) => row.taint),
      [[], ["untrusted"], ["extracted"], ["extracted"], ["extracted"], ["extracted"], ["extracted"]],
    );

    const extract = rows[1];
    const classify = rows[4];
    assert.ok(extract !== undefined && classify !== undefined, "the LLM rows were recorded");
    assert.deepEqual(await inputOf(store, a, extract), {
      text: "Invoice inv-1 from Acme: total 120.50 USD, due 2026-12-31",
    });
    assert.equal(classify.outcome, "auto_approve");
    assert.deepEqual(await inputOf(store, a, classify), {
      amount: 120.5,
      is_large: false,
      vendor_status: "active",
    });

    const runtime = requireRuntime(captured.runtime);
    assert.equal(
      await waitForWorkflow(runtime, workflowIdOf(a.tenantId, runId)),
      "SUCCESS",
      "the launched runtime completed the workflow",
    );

    const interpreter = requireInterpreter(captured.interpreter);
    const llmFor = requireLlmFor(interpreter);
    await assert.rejects(llmFor("stub", run), { code: "INTERPRETER_NO_LLM" });

    const stubRequest: StartRunRequest = {
      flowId: "rf-1-core",
      hash: seed.llm,
      mode: "stub",
      input: INPUT,
      mocks: null,
      principal: { userId: alice.userId, kind: "human" },
      actorChain: [alice.userId],
    };
    await assert.rejects(startRun(interpreter, a, stubRequest), (error: unknown) => {
      const failure = error as { code?: unknown; details?: unknown };
      assert.equal(failure.code, "INTERPRETER_VERSION_NOT_RUNNABLE");
      assert.deepEqual(failure.details, { reason: "llm_unavailable" });
      return true;
    });
  } finally {
    await running?.close().catch(() => undefined);
    await db.close();
  }
});
