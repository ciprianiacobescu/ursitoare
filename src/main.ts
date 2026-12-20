import { availableParallelism } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import type { FastifyInstance } from "fastify";
import pino from "pino";

import type { Catalogue } from "./authoring/index.ts";
import type { HealthRegistry, PepDeps, SignalSource } from "./api/index.ts";
import {
  buildInternalServer,
  buildServer,
  createHealthRegistry,
  DEFAULT_WEB_DIST,
  definePublicRoutes,
  installAuditSink,
  installGracefulShutdown,
  installPep,
  isWebBuilt,
  listDefinedRoutes,
  registerAdminRoutes,
  registerAuditRoutes,
  registerAuthorRoutes,
  registerBlockRoutes,
  registerCodeBlockRoutes,
  registerContextSourceRoutes,
  createPrincipalLoader,
  registerCredentialRoutes,
  registerConfirmationRoutes,
  registerModelGrantRoutes,
  registerModelRoutes,
  registerProfileRoutes,
  registerProviderRegionRoute,
  registerDryRunRoutes,
  registerFlowRoutes,
  registerGrantRoutes,
  registerLlmCallRoutes,
  registerLlmProviderRoutes,
  registerMeRoute,
  registerOpenApiRoute,
  registerOpenApiToolRoutes,
  registerMcpToolRoutes,
  registerPeopleRoutes,
  registerPolicyRoutes,
  registerRunDecisionRoutes,
  registerRunRoutes,
  registerTestRunRoutes,
  registerToolServerRoutes,
  registerWebApp,
  registryVersionLoader,
} from "./api/index.ts";
import type { AppConfig } from "./config/index.ts";
import { ConfigError, loadConfigFromProcess, parseInternalPort } from "./config/index.ts";
import { systemClock, systemIds } from "./core/index.ts";
import type { Database } from "./db/index.ts";
import { openDatabase } from "./db/index.ts";
import type { DurableRuntime } from "./durable/index.ts";
import { launchDurable } from "./durable/index.ts";
import { registerOidcRoutes } from "./identity/index.ts";
import {
  aliasGrantSources,
  createConfirmationReader,
  createLlmJournal,
  defaultAdapters,
  getLlmProvider,
  profileCatalogueExtension,
} from "./llm/index.ts";
import type { LlmCallDeps } from "./llm/index.ts";
import {
  bindInterpreter,
  registerRunWorkflow,
  testRunInvokers,
  testRunLlm,
} from "./interpreter/index.ts";
import type { InterpreterDeps } from "./interpreter/index.ts";
import { createServiceResolver } from "./credentials/index.ts";
import { checkEgress, createGateway, createVaultWriter, mintkeyTenantId } from "./gateway/index.ts";
import { createPolicyRuntime } from "./grants/index.ts";
import type { PolicyRuntime } from "./grants/index.ts";
import {
  createCodeRunner,
  createContextPort,
  createInvokePath,
  createLlmPort,
  createPinsFor,
  dryRunInvokers,
} from "./runtimes/index.ts";
import { createToolDirectory, httpCallAdapter, mcpCallAdapter } from "./tools/index.ts";
import type { LogDestination, Logger } from "./observability/index.ts";
import { createLogger, noopTracer } from "./observability/index.ts";
import { defaultSrcDir } from "./pdp/index.ts";
import {
  composeCatalogueExtensions,
  contextCatalogueExtension,
  loadRegistryCatalogue,
} from "./registry/index.ts";
import { createEffectIntents, createRunStore } from "./runs/index.ts";
import { createWorkerSandbox, poolSize } from "./sandbox/index.ts";
import type { WorkerSandbox } from "./sandbox/index.ts";
import type { TenantContext, TenantPool } from "./tenancy/index.ts";

export const VERSION = "0.0.0";

export interface RunningServer {
  url: string;
  close(): Promise<void>;
}

function formatHost(host: string): string {
  return host.includes(":") ? `[${host}]` : host;
}

async function listen(server: FastifyInstance, port: number, host: string): Promise<number> {
  await server.listen({ port, host });
  const address = server.server.address();
  if (address === null || typeof address === "string") {
    return port;
  }
  return address.port;
}

function fatalFields(error: unknown): Record<string, unknown> {
  const fields: Record<string, unknown> = {};
  const code = (error as { code?: unknown } | null)?.code;
  fields["code"] = typeof code === "string" ? code : "STARTUP_FAILED";
  if (error instanceof ConfigError) {
    fields["variable"] = error.variable;
  }
  const reason = (error as { details?: { reason?: unknown } } | null)?.details?.reason;
  if (typeof reason === "string") {
    fields["reason"] = reason;
  }
  return fields;
}

function fatalMessage(error: unknown): string {
  if (error instanceof ConfigError) {
    return `startup failed: ${error.message}`;
  }
  return "startup failed";
}

function profileAwareCatalogue(pool: TenantPool): (ctx: TenantContext) => Promise<Catalogue> {
  const extension = composeCatalogueExtensions(profileCatalogueExtension, contextCatalogueExtension);
  return (ctx) => loadRegistryCatalogue(pool, ctx, extension);
}

async function closePool(sandbox: WorkerSandbox | null, logger: Logger): Promise<void> {
  if (sandbox === null) return;
  try {
    await sandbox.close();
  } catch {
    logger.warn("sandbox.close failed");
  }
}

export function startServer(port: number, host = "127.0.0.1"): Promise<RunningServer> {
  return (async () => {
    const logger = createLogger({ level: "silent" });
    const server = await buildServer({
      version: VERSION,
      ids: systemIds,
      logger,
      tracer: noopTracer,
    });
    try {
      const bound = await listen(server, port, host);
      return {
        url: `http://${formatHost(host)}:${bound}`,
        close: async () => {
          await server.close();
        },
      };
    } catch (error) {
      await server.close().catch(() => undefined);
      throw error;
    }
  })();
}

// Signature of the composition root. The optional members belong to later units: openDatabase
// (add-db-foundation), configureServer (add-e2e-stack); main keeps and ignores them.
export interface MainDeps {
  loadConfig: () => AppConfig;
  destination: LogDestination;
  signals: SignalSource;
  exit: (code: number) => void;
  openDatabase?: typeof openDatabase;
  launchDurable?: typeof launchDurable;
  registerRunWorkflow?: typeof registerRunWorkflow;
  bindInterpreter?: typeof bindInterpreter;
  createSandbox?: typeof createWorkerSandbox;
  checkEgress?: typeof checkEgress;
  configureServer?: (server: FastifyInstance) => void | Promise<void>;
  inspectServers?: (s: {
    public: FastifyInstance;
    internal: FastifyInstance;
  }) => void | Promise<void>;
}

export async function main(deps: Partial<MainDeps> = {}): Promise<RunningServer | null> {
  const destination = deps.destination ?? pino.destination(1);
  const bootstrap: Logger = createLogger({ level: "error", destination });
  const loadConfig = deps.loadConfig ?? loadConfigFromProcess;
  const signals = deps.signals ?? process;
  const exit = deps.exit ?? process.exit;

  let config: AppConfig;
  try {
    config = loadConfig();
  } catch (error) {
    bootstrap.fatal(fatalFields(error), fatalMessage(error));
    exit(1);
    return null;
  }

  const logger = createLogger({ level: config.logLevel, destination });
  const health: HealthRegistry = createHealthRegistry();

  if (config.egress !== undefined) {
    try {
      const selfCheck = await (deps.checkEgress ?? checkEgress)(config.egress, {
        clock: systemClock,
        logger,
      });
      if (selfCheck.broker === "unreachable") {
        logger.warn(
          { code: "EGRESS_BROKER_UNREACHABLE", brokerUrl: config.egress.brokerUrl },
          "egress broker unreachable; tool calls fail until it answers",
        );
      }
    } catch (error) {
      bootstrap.fatal(fatalFields(error), fatalMessage(error));
      exit(1);
      return null;
    }
  }

  let database: Database | null;
  try {
    database = await (deps.openDatabase ?? openDatabase)(config, { health, logger });
  } catch (error) {
    bootstrap.fatal(fatalFields(error), fatalMessage(error));
    exit(1);
    return null;
  }

  let server: FastifyInstance;
  try {
    server = await buildServer({
      version: VERSION,
      ids: systemIds,
      logger,
      tracer: noopTracer,
      health,
    });
  } catch (error) {
    await database?.close().catch(() => undefined);
    bootstrap.fatal(fatalFields(error), fatalMessage(error));
    exit(1);
    return null;
  }

  const distDir = resolve(config.webDist ?? DEFAULT_WEB_DIST);
  try {
    registerWebApp(server, { distDir });
  } catch (error) {
    await server.close().catch(() => undefined);
    await database?.close().catch(() => undefined);
    const code = (error as { code?: unknown } | null)?.code;
    bootstrap.fatal(
      { code: typeof code === "string" ? code : "STARTUP_FAILED" },
      "startup failed",
    );
    exit(1);
    return null;
  }

  if (!(await isWebBuilt(distDir))) {
    logger.warn(
      { code: "WEB_NOT_BUILT" },
      "web app is not built; run pnpm run build or set URSITOARE_WEB_DIST",
    );
  }

  if (deps.configureServer !== undefined) {
    try {
      await deps.configureServer(server);
    } catch (error) {
      await server.close().catch(() => undefined);
      await database?.close().catch(() => undefined);
      const code = (error as { code?: unknown } | null)?.code;
      bootstrap.fatal(
        { code: typeof code === "string" ? code : "SERVER_HOOK_FAILED" },
        "startup failed",
      );
      exit(1);
      return null;
    }
  }

  let internal: FastifyInstance | undefined;
  let runtime: PolicyRuntime | null;
  const aliasSources = aliasGrantSources();
  try {
    runtime = database
      ? await createPolicyRuntime({
          extraSources: aliasSources,
          pool: database.appPool,
          srcDir: defaultSrcDir(),
          clock: systemClock,
          ids: systemIds,
          logger,
        })
      : null;
    const pep: PepDeps = {
      pool: database?.appPool ?? null,
      engine: runtime?.engine ?? null,
      clock: systemClock,
      publicBaseUrl: config.publicBaseUrl,
    };
    installPep(server, pep);
    registerMeRoute(server, pep);
    registerPeopleRoutes(server, pep);
    registerAdminRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      ids: systemIds,
      engineKey: config.engineKey,
    });
    registerAuditRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      engineKey: config.engineKey,
    });
    registerBlockRoutes(server, { pool: pep.pool, engineKey: config.engineKey });
    registerContextSourceRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      ids: systemIds,
      engineKey: config.engineKey,
    });
    registerToolServerRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey });
    registerCodeBlockRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey });
    registerOpenApiToolRoutes(server, { pool: pep.pool, clock: pep.clock, engineKey: config.engineKey });
    registerMcpToolRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      ids: systemIds,
      engineKey: config.engineKey,
      policy: runtime?.engine ?? null,
      gateway: config.egress === undefined ? null : createGateway(config.egress, { clock: systemClock, logger }),
      services: pep.pool === null ? null : createServiceResolver(pep.pool),
    });
    const egress =config.egress;
    const vault = egress !== undefined && egress.vault !== null
      ? createVaultWriter(egress.vault, { logger })
      : null;
    registerCredentialRoutes(server, {
      pool: pep.pool,
      vault,
      ids: systemIds,
      clock: pep.clock,
      engineKey: config.engineKey,
    });
    registerLlmProviderRoutes(server, {
      pool: pep.pool,
      vault,
      ids: systemIds,
      clock: pep.clock,
      engineKey: config.engineKey,
    });
    registerGrantRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      ids: systemIds,
      engineKey: config.engineKey,
    });
    registerModelGrantRoutes(server, {
      pool: pep.pool,
      clock: pep.clock,
      ids: systemIds,
      engineKey: config.engineKey,
    });
    registerPolicyRoutes(server, {
      pool: pep.pool,
      runtime,
      clock: pep.clock,
      extraSources: aliasSources,
    });
  let authorLlm: LlmCallDeps | null = null;
  if (config.egress !== undefined && runtime !== null && pep.pool !== null) {
    const pool = pep.pool;
    authorLlm = {
      pool,
      policy: runtime.engine,
      gateway: createGateway(config.egress, { clock: systemClock, logger }),
      adapters: defaultAdapters(),
      services: createServiceResolver(pool),
      providers: { get: (ctx, id) => getLlmProvider(pool, ctx, id) },
      clock: systemClock,
    };
  }
  registerAuthorRoutes(server, {
    pool: pep.pool,
    clock: pep.clock,
    ids: systemIds,
    engineKey: config.engineKey,
    policy: runtime?.engine ?? null,
    llm: authorLlm,
    catalogueFor:
      pep.pool === null
        ? async () => {
            throw new Error("database unavailable");
          }
        : profileAwareCatalogue(pep.pool),
    authorAlias: config.author?.modelAlias ?? "author",
  });
  registerFlowRoutes(server, {
    pool: pep.pool,
    clock: pep.clock,
    engineKey: config.engineKey,
    catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool),
  });
  registerModelRoutes(server, {
    pool: pep.pool,
    clock: pep.clock,
    engineKey: config.engineKey,
    catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool),
  });
  registerProfileRoutes(server, {
    pool: pep.pool,
    clock: pep.clock,
    engineKey: config.engineKey,
    catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool),
  });
  registerProviderRegionRoute(server, {
    pool: pep.pool,
    clock: pep.clock,
    engineKey: config.engineKey,
    catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool),
  });
  registerConfirmationRoutes(server, {
    pool: pep.pool,
    clock: pep.clock,
    engineKey: config.engineKey,
    catalogueFor: pep.pool === null ? undefined : profileAwareCatalogue(pep.pool),
  });
  registerOpenApiRoute(server, { version: VERSION });
    await definePublicRoutes(server, "oidc", (scoped) =>
      registerOidcRoutes(scoped, {
        config: config.oidc ?? null,
        publicBaseUrl: config.publicBaseUrl,
        pool: database?.appPool ?? null,
        engineKey: config.engineKey,
        clock: systemClock,
      }),
    );
    internal = await buildInternalServer({
      version: VERSION,
      ids: systemIds,
      logger,
      tracer: noopTracer,
      pep,
    });
    if (
      config.auditSink !== undefined &&
      database !== null &&
      (config.role === "all" || config.role === "api")
    ) {
      installAuditSink(internal, {
        pool: database.appPool,
        clock: systemClock,
        mintkeyTenantId,
      });
    }
    await deps.inspectServers?.({ public: server, internal });
  } catch (error) {
    await internal?.close().catch(() => undefined);
    await server.close().catch(() => undefined);
    await database?.close().catch(() => undefined);
    bootstrap.fatal(fatalFields(error), fatalMessage(error));
    exit(1);
    return null;
  }

  let durable: DurableRuntime | null = null;
  let interpreter: InterpreterDeps | null = null;
  let sandbox: WorkerSandbox | null = null;
  const appEndpoint = config.database.app;
  if (
    database !== null &&
    appEndpoint !== null &&
    (config.role === "all" || config.role === "worker")
  ) {
    try {
      const store = createRunStore(database.appPool);
      const loadVersion = registryVersionLoader(database.appPool);
      const catalogueFor: InterpreterDeps["catalogueFor"] = profileAwareCatalogue(database.appPool);
      let invokerFor: InterpreterDeps["invokerFor"] = testRunInvokers(store);
      let llmFor: NonNullable<InterpreterDeps["llmFor"]> = testRunLlm(store);
      let pinsFor: InterpreterDeps["pinsFor"];
      if (config.egress !== undefined && runtime !== null) {
        const path = createInvokePath({
          pool: database.appPool,
          policy: runtime,
          gateway: createGateway(config.egress, { clock: systemClock, logger }),
          tools: createToolDirectory(database.appPool),
          calls: { http: httpCallAdapter, mcp: mcpCallAdapter },
           services: createServiceResolver(database.appPool),
           principals: createPrincipalLoader(database.appPool),
           code: createCodeRunner(() => sandbox),
          loadVersion,
          catalogueFor,
          clock: systemClock,
          logger,
        });
        invokerFor = dryRunInvokers(path, store, invokerFor);
        const mock = testRunLlm(store);
        const port = createLlmPort({
          store,
          journal: createLlmJournal(database.appPool),
          call: {
            pool: database.appPool,
            policy: runtime.engine,
            gateway: createGateway(config.egress, { clock: systemClock, logger }),
            adapters: defaultAdapters(),
            services: createServiceResolver(database.appPool),
            providers: { get: (ctx, id) => getLlmProvider(database.appPool, ctx, id) },
            clock: systemClock,
          },
          principals: createPrincipalLoader(database.appPool),
          clock: systemClock,
        });
        llmFor = async (mode, run) => (mode === "mock" ? mock(mode, run) : port);
        pinsFor = createPinsFor({
          pool: database.appPool,
          confirmations: createConfirmationReader(database.appPool),
        });
      }
      const base: InterpreterDeps = {
        store,
        durable: null,
        loadVersion,
        catalogueFor,
        invokerFor,
        llmFor,
        effects: createEffectIntents(database.appPool),
        clock: systemClock,
        ids: systemIds,
        ...(runtime === null
          ? {}
          : {
              context: createContextPort({
                pool: database.appPool,
                policy: runtime.engine,
                principals: createPrincipalLoader(database.appPool),
                clock: systemClock,
              }),
            }),
      };
      if (pinsFor !== undefined) {
        base.pinsFor = pinsFor;
      }
      (deps.registerRunWorkflow ?? registerRunWorkflow)();
      sandbox = (deps.createSandbox ?? createWorkerSandbox)({
        size: poolSize(availableParallelism()),
      });
      base.sandbox = sandbox;
      (deps.bindInterpreter ?? bindInterpreter)(base);
      durable = await (deps.launchDurable ?? launchDurable)({
        endpoint: appEndpoint,
        logger,
      });
      interpreter = { ...base, durable };
    } catch (error) {
      await internal?.close().catch(() => undefined);
      await server.close().catch(() => undefined);
      await durable?.shutdown().catch(() => undefined);
      await closePool(sandbox, logger);
      await database.close().catch(() => undefined);
      bootstrap.fatal(fatalFields(error), fatalMessage(error));
      exit(1);
      return null;
    }
  }

  try {
    registerRunRoutes(server, {
      pool: database?.appPool ?? null,
      clock: systemClock,
      ids: systemIds,
      engineKey: config.engineKey,
      durable,
    });

    registerTestRunRoutes(server, {
      pool: database?.appPool ?? null,
      clock: systemClock,
      ids: systemIds,
      interpreter,
    });
    registerDryRunRoutes(server, {
      pool: database?.appPool ?? null,
      clock: systemClock,
      ids: systemIds,
      interpreter,
      enabled: config.egress !== undefined,
    });
    registerRunDecisionRoutes(server, {
      pool: database?.appPool ?? null,
      engineKey: config.engineKey,
    });
    registerLlmCallRoutes(server, {
      pool: database?.appPool ?? null,
      engineKey: config.engineKey,
    });
  } catch (error) {
    await internal?.close().catch(() => undefined);
    await server.close().catch(() => undefined);
    await durable?.shutdown().catch(() => undefined);
    await closePool(sandbox, logger);
    await database?.close().catch(() => undefined);
    bootstrap.fatal(fatalFields(error), fatalMessage(error));
    exit(1);
    return null;
  }

  const closeAll = async (): Promise<void> => {
    await server.close().catch(() => undefined);
    await internal?.close().catch(() => undefined);
    await durable?.shutdown().catch(() => undefined);
    await closePool(sandbox, logger);
    await database?.close().catch(() => undefined);
  };

  let bound: number;
  try {
    bound = await listen(server, config.port, config.host);
  } catch (error) {
    await closeAll();
    bootstrap.fatal(
      { ...fatalFields(error), host: config.host, port: config.port },
      "startup failed",
    );
    exit(1);
    return null;
  }

  const internalPort = config.internalPort ?? parseInternalPort({}, config.port);
  if (listDefinedRoutes(internal).length > 0) {
    let internalBound: number;
    try {
      internalBound = await listen(internal, internalPort, config.host);
    } catch (error) {
      await closeAll();
      bootstrap.fatal(
        { ...fatalFields(error), host: config.host, port: internalPort },
        "startup failed",
      );
      exit(1);
      return null;
    }
    logger.info(
      { role: config.role, host: config.host, port: internalBound },
      "internal listener listening",
    );
  }

  const url = `http://${formatHost(config.host)}:${bound}`;
  logger.info({ url, role: config.role, host: config.host, port: bound }, "ursitoare listening");

  installGracefulShutdown({
    close: closeAll,
    drainTimeoutMs: config.shutdownDrainMs,
    exit,
    logger,
    signals,
  });

  return {
    url,
    close: closeAll,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  await main();
}
