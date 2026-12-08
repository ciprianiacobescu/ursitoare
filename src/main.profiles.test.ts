import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";

import type { FastifyInstance } from "fastify";

import { listDefinedRoutes } from "./api/route.ts";
import type { AppConfig, DatabaseEndpoint } from "./config/index.ts";
import { Secret } from "./config/index.ts";
import { fixedClock, systemClock } from "./core/index.ts";
import type { Database, EndpointLike } from "./db/index.ts";
import type { DurableRuntime } from "./durable/index.ts";
import type { InterpreterDeps } from "./interpreter/index.ts";
import {
  createModelAliasTx,
  createProfileVersionTx,
  moveProfileAliasTx,
  registerLlmProviderTx,
} from "./llm/index.ts";
import type { LlmProviderInput, ModelAliasInput, Price } from "./llm/index.ts";
import type { LogDestination } from "./observability/index.ts";
import type { MainDeps, RunningServer } from "./main.ts";
import { main } from "./main.ts";
import { createFlow, saveFlowVersion } from "./registry/index.ts";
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

const SILENT: LogDestination = { write(): void {} };
const VALIDATE_URL = "/api/v1/flows/:flowId/versions/:hash/validate";
const CLOCK = fixedClock("2026-12-01T10:00:00.000Z");
const CAROL = { kind: "user", id: "u_carol" } as const;

const PRICE: Price = {
  inputMicrosPerMtok: 1000000,
  outputMicrosPerMtok: 5000000,
  currency: "USD",
};

const CLAUDE: LlmProviderInput = {
  id: "claude",
  kind: "anthropic",
  origin: "https://api.anthropic.com",
  region: "eu",
};

const HAIKU: ModelAliasInput = {
  providerId: "claude",
  model: "claude-haiku",
  snapshot: "haiku-2026-12-01",
  price: PRICE,
};

const SCHEMA = {
  type: "object",
  properties: { summary: { type: "string" } },
  required: ["summary"],
};

const EXTRACT = {
  kind: "llm.extract",
  input: { text: "${{ inputs.text }}" },
  instructions: "Extract.",
  output_schema: SCHEMA,
  next: "done",
};

const UNKNOWN_ERROR = {
  layer: "L2",
  code: "L2_UNKNOWN_MODEL_PROFILE",
  node: "n",
  path: "/nodes/n/profile",
  message: 'profile "nope@production" does not exist',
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

function flowText(fields: Record<string, unknown>): string {
  return JSON.stringify({
    ursitoare: "0.1",
    flow: "profiled",
    version: "1.0.0",
    inputs: {
      type: "object",
      properties: { text: { type: "string" } },
      required: ["text"],
    },
    start: "n",
    nodes: {
      n: { ...EXTRACT, ...fields },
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

async function seedProfileAndFlows(
  db: TestDatabase,
  ctx: TenantContext,
  alice: Session,
): Promise<{ known: string; unknown: string; legacy: string }> {
  const hashes = { known: "", unknown: "", legacy: "" };
  await withTenantTx(db.appPool, ctx, async (tx) => {
    await registerLlmProviderTx(tx, ctx, CLAUDE, CAROL, { clock: CLOCK });
    await createModelAliasTx(tx, ctx, "haiku-fast", HAIKU, CAROL, { clock: CLOCK });
    await createProfileVersionTx(tx, ctx, "default", { modelAlias: "haiku-fast" }, CAROL, {
      clock: CLOCK,
    });
    await moveProfileAliasTx(tx, ctx, "default", "production", 1, CAROL, { clock: CLOCK });

    const actor = { kind: "user", userId: alice.userId } as const;
    await createFlow(tx, ctx, { name: "profiled", ownerTeam: "finance" }, actor, {
      clock: CLOCK,
    });
    const known = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "profiled", format: "json", text: flowText({ profile: "default@production" }) },
      actor,
      { clock: CLOCK },
    );
    const unknown = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "profiled", format: "json", text: flowText({ profile: "nope@production" }) },
      actor,
      { clock: CLOCK },
    );
    const legacy = await saveFlowVersion(
      tx,
      ctx,
      { flowId: "profiled", format: "json", text: flowText({ model_profile: "default" }) },
      actor,
      { clock: CLOCK },
    );
    hashes.known = known.version.hash;
    hashes.unknown = unknown.version.hash;
    hashes.legacy = legacy.version.hash;
  });
  return hashes;
}

test("C-ef6ebf5f A1 A2 the validate route and the interpreter resolve a profile through the same extension", async () => {
  const bareKept: KeptServers[] = [];
  const bareExits: number[] = [];
  let bare: RunningServer | null = null;
  try {
    bare = await main({
      loadConfig: () => appConfig(),
      destination: SILENT,
      signals: new EventEmitter(),
      exit: (code) => {
        bareExits.push(code);
      },
      inspectServers: (servers) => {
        bareKept.push(servers);
      },
    });
    assert.ok(bare !== null, "main resolves a running server without a database");
    assert.deepEqual(bareExits, [], "main without a database did not fail");
    const bareServers = bareKept[0];
    assert.ok(bareServers !== undefined, "inspectServers kept both servers");
    const bareRoute = listDefinedRoutes(bareServers.public).find(
      (route) => route.method === "POST" && route.url === VALIDATE_URL,
    );
    assert.ok(bareRoute !== undefined, `main without a database defines POST ${VALIDATE_URL}`);
  } finally {
    await bare?.close().catch(() => undefined);
  }

  const db = await withTestDatabase();
  const captured: { interpreter: InterpreterDeps | null } = { interpreter: null };
  const kept: { servers?: KeptServers } = {};
  let running: RunningServer | null = null;
  try {
    const { a } = await seedTwoTenants(db);
    await seedFlowActors(
      db,
      a,
      [{ subject: "alice", roles: ["author"], teams: ["finance"] }],
      CLOCK,
    );
    const alice = await createTestSession(db, a, "alice", systemClock);
    const hashes = await seedProfileAndFlows(db, a, alice);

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
        url: `/api/v1/flows/profiled/versions/${hash}/validate`,
        headers: { cookie: alice.cookie, "x-csrf-token": alice.csrfToken },
      });

    const known = await validate(hashes.known);
    assert.equal(known.statusCode, 200, known.body);
    const knownBody = known.json() as ValidateBody;
    assert.equal(knownBody.version.state, "validated", known.body);
    assert.equal(knownBody.version.validationOk, true, known.body);
    assert.equal(knownBody.result.ok, true, known.body);
    assert.deepEqual(knownBody.result.errors, [], known.body);

    const legacy = await validate(hashes.legacy);
    assert.equal(legacy.statusCode, 200, legacy.body);
    const legacyBody = legacy.json() as ValidateBody;
    assert.equal(legacyBody.version.state, "validated", legacy.body);
    assert.equal(legacyBody.result.ok, true, legacy.body);

    const unknown = await validate(hashes.unknown);
    assert.equal(unknown.statusCode, 200, unknown.body);
    const unknownBody = unknown.json() as ValidateBody;
    assert.equal(unknownBody.version.state, "draft", unknown.body);
    assert.equal(unknownBody.result.ok, false, unknown.body);
    assert.deepEqual(unknownBody.result.errors, [UNKNOWN_ERROR], unknown.body);

    const interpreter = captured.interpreter;
    assert.ok(interpreter !== null, "bindInterpreter received the interpreter deps");
    const catalogue = await interpreter.catalogueFor(a);
    assert.deepEqual(catalogue.modelProfile("default@production"), {
      ref: "default@production",
    });
    assert.deepEqual(catalogue.modelProfile("default"), { ref: "default" });
    assert.equal(catalogue.modelProfile("nope@production"), undefined);
    assert.equal(catalogue.modelProfile("default@candidate"), undefined);
  } finally {
    await running?.close().catch(() => undefined);
    await db.close();
  }
});
