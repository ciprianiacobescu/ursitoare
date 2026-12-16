import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import type { Catalogue } from "./authoring/index.ts";
import type { AppConfig, DatabaseEndpoint } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import { fixedClock, sequentialIds, systemClock } from "./core/index.ts";
import type { Database, EndpointLike } from "./db/index.ts";
import type { DurableRuntime } from "./durable/index.ts";
import type { InterpreterDeps } from "./interpreter/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import {
  createFlow,
  registerContextSourceTx,
  retireContextSourceTx,
  saveFlowVersion,
} from "./registry/index.ts";
import type { WorkerSandbox } from "./sandbox/index.ts";
import { withTenantTx } from "./tenancy/index.ts";
import type { TenantContext } from "./tenancy/index.ts";
import { createTestSession } from "../test/support/api-session.ts";
import { seedFlowActors } from "../test/support/flow-actors.ts";
import { withTestDatabase } from "../test/support/pg.ts";
import type { TestDatabase } from "../test/support/pg.ts";
import { seedTwoTenants } from "../test/support/tenants.ts";

interface KeptServers {
  public: FastifyInstance;
  internal: FastifyInstance;
}

interface Session {
  cookie: string;
  userId: string;
  csrfToken: string;
}

interface ValidateBody {
  version: { state: string; validationOk: boolean | null };
  result: {
    ok: boolean;
    errors: { layer: string; code: string; node: string | null; path: string; message: string }[];
    warnings: unknown[];
  };
}

type ContextCatalogue = Catalogue & {
  contextSource?(uri: string): unknown;
};

const SILENT: LogDestination = { write(): void {} };
const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL = { kind: "user", id: "u_carol" } as const;
const URI = "resource://policies/ap-limits";

const SCHEMA = {
  type: "object",
  properties: { summary: { type: "string" } },
  required: ["summary"],
};

const UNKNOWN_ERROR = {
  layer: "L2",
  code: "L2_UNKNOWN_CONTEXT_SOURCE",
  node: "n",
  path: "/nodes/n/context/0/source",
};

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

function endpointOf(source: EndpointLike): DatabaseEndpoint {
  const revealed = source.password === null ? null : source.password.reveal();
  return { url: source.url, password: revealed === null ? null : new Secret(revealed) };
}

function flowText(source: string): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "ctxflow",
    version: "1.0.0",
    inputs: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
    },
    start: "n",
    nodes: {
      n: {
        kind: "llm.extract",
        input: { text: "${{ inputs.text }}" },
        instructions: "Extract.",
        output_schema: SCHEMA,
        context: [{ source, tier: "approved" }],
        next: "done",
      },
      done: { kind: "end", status: "completed" },
    },
  });
}

function fakeSandbox(): WorkerSandbox {
  return {
    size: 1,
    respawns: 0,
    async run(): Promise<never> {
      throw new Error("the sandbox is not used by this test");
    },
    async close(): Promise<void> {},
  };
}

function fakeDurable(): DurableRuntime {
  return {
    applicationVersion: "test",
    async enqueue(): Promise<void> {},
    async status(): Promise<null> {
      return null;
    },
    async cancel(): Promise<void> {},
    async shutdown(): Promise<void> {},
  };
}

async function seedSourceAndFlows(
  db: TestDatabase,
  ctx: TenantContext,
  alice: Session,
): Promise<{ known: string; unknown: string; sourceId: string }> {
  const out = { known: "", unknown: "", sourceId: "" };
  await withTenantTx(db.appPool, ctx, async (tx) => {
    const detail = await registerContextSourceTx(
      tx,
      ctx,
      {
        uri: URI,
        title: "AP limits",
        ownerTeam: "finance",
        dataClass: "private",
        text: "Invoices above 10000 need two approvals.",
      },
      CAROL,
      { clock: CLOCK, ids: sequentialIds() },
    );
    out.sourceId = detail.id;
    const actor = { kind: "user", userId: alice.userId } as const;
    await createFlow(tx, ctx, { name: "ctxflow", ownerTeam: "finance" }, actor, {
      clock: CLOCK,
    });
    const known = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "ctxflow", format: "json", text: flowText(URI) },
      actor,
      { clock: CLOCK },
    );
    const unknown = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "ctxflow", format: "json", text: flowText("resource://policies/none") },
      actor,
      { clock: CLOCK },
    );
    out.known = known.version.hash;
    out.unknown = unknown.version.hash;
  });
  return out;
}

test("C-d261db15 M1 the validate route and the interpreter answer from the registered sources", async () => {
  const db = await withTestDatabase();
  const captured: { interpreter: InterpreterDeps | null } = { interpreter: null };
  const kept: { servers?: KeptServers } = {};
  let running: RunningServer | null = null;
  try {
    const { a, b } = await seedTwoTenants(db);
    await seedFlowActors(
      db,
      a,
      [{ subject: "alice", roles: ["author"], teams: ["finance"] }],
      CLOCK,
    );
    const alice = await createTestSession(db, a, "alice", systemClock);
    const seeded = await seedSourceAndFlows(db, a, alice);

    const deps: Partial<MainDeps> = {
      loadConfig: () =>
        appConfig({ database: { app: endpointOf(db.appEndpoint), owner: null } }),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (): void => undefined,
      openDatabase: async (): Promise<Database> => ({
        appPool: db.appPool,
        close: async (): Promise<void> => undefined,
      }),
      registerRunWorkflow: (): void => undefined,
      bindInterpreter: (interpreter: InterpreterDeps): void => {
        captured.interpreter = interpreter;
      },
      createSandbox: fakeSandbox,
      launchDurable: async (): Promise<DurableRuntime> => fakeDurable(),
      inspectServers: (servers: KeptServers): void => {
        kept.servers = servers;
      },
    };

    running = await main(deps);
    assert.ok(running !== null, "main resolves a running server with the database");
    const servers = kept.servers;
    assert.ok(servers !== undefined, "inspectServers kept both servers");

    const validate = (hash: string) =>
      servers.public.inject({
        method: "POST",
        url: `/api/v1/flows/ctxflow/versions/${hash}/validate`,
        headers: { cookie: alice.cookie, "x-csrf-token": alice.csrfToken },
      });

    const known = await validate(seeded.known);
    assert.equal(known.statusCode, 200, known.body);
    const knownBody = known.json() as ValidateBody;
    assert.equal(knownBody.version.state, "validated", known.body);
    assert.equal(knownBody.result.ok, true, known.body);
    assert.deepEqual(knownBody.result.errors, [], known.body);

    const unknown = await validate(seeded.unknown);
    assert.equal(unknown.statusCode, 200, unknown.body);
    const unknownBody = unknown.json() as ValidateBody;
    assert.equal(unknownBody.version.state, "draft", unknown.body);
    assert.equal(unknownBody.result.ok, false, unknown.body);
    assert.deepEqual(
      unknownBody.result.errors.map((e) => ({
        layer: e.layer,
        code: e.code,
        node: e.node,
        path: e.path,
      })),
      [UNKNOWN_ERROR],
      unknown.body,
    );

    const interpreter = captured.interpreter;
    assert.ok(interpreter !== null, "bindInterpreter received the interpreter deps");
    const catalogueA = (await interpreter.catalogueFor(a)) as ContextCatalogue;
    assert.equal(typeof catalogueA.contextSource, "function");
    assert.deepEqual(catalogueA.contextSource?.(URI), {
      uri: URI,
      tier: "approved",
      dataClass: "private",
    });
    assert.equal(catalogueA.contextSource?.("resource://other"), undefined);
    const catalogueB = (await interpreter.catalogueFor(b)) as ContextCatalogue;
    assert.equal(typeof catalogueB.contextSource, "function");
    assert.equal(catalogueB.contextSource?.(URI), undefined);

    await withTenantTx(db.appPool, a, (tx) =>
      retireContextSourceTx(tx, a, { sourceId: seeded.sourceId }, CAROL, { clock: CLOCK }),
    );

    const again = await validate(seeded.known);
    assert.equal(again.statusCode, 200, again.body);
    const againBody = again.json() as ValidateBody;
    assert.equal(againBody.version.state, "draft", again.body);
    assert.deepEqual(
      againBody.result.errors.map((e) => ({
        layer: e.layer,
        code: e.code,
        node: e.node,
        path: e.path,
      })),
      [UNKNOWN_ERROR],
      again.body,
    );
  } finally {
    await running?.close().catch(() => undefined);
    await db.close();
  }
});
