import type { JsonValue } from "../../../src/authoring/index.ts";
import { Secret, loadConfig } from "../../../src/config/index.ts";
import { systemClock, systemIds } from "../../../src/core/index.ts";
import { createPool } from "../../../src/db/index.ts";
import { launchDurable } from "../../../src/durable/index.ts";
import { createGateway } from "../../../src/gateway/index.ts";
import type { Gateway } from "../../../src/gateway/index.ts";
import {
  bindInterpreter,
  registerRunWorkflow,
  startRun,
} from "../../../src/interpreter/index.ts";
import type { InterpreterDeps } from "../../../src/interpreter/index.ts";
import { createLlmJournal, defaultAdapters } from "../../../src/llm/index.ts";
import type { LlmCallDeps, LlmProviderRecord } from "../../../src/llm/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../../../src/pdp/index.ts";
import type { PolicyRequest, PrincipalEntity } from "../../../src/pdp/index.ts";
import { createRunStore } from "../../../src/runs/index.ts";
import { createEffectIntents } from "../../../src/runs/intents/gate.ts";
import { createContextPort, createLlmPort } from "../../../src/runtimes/index.ts";
import type { TenantContext } from "../../../src/tenancy/index.ts";
import { CTX_TWO, ctxVersion } from "../context-assembly/rig.ts";
import { loadTestCatalogue } from "../catalogue/loader.ts";
import { PINS } from "../llm-runtime/fixtures.ts";
import type { ScenarioStart } from "./engine.ts";

const HASH = `sha256:${"c".repeat(64)}`;

const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";

const CLAUDE: LlmProviderRecord = {
  id: "claude",
  kind: "anthropic",
  origin: "https://llm.fake.test",
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  registeredBy: "u_carol",
  registeredAt: "2026-12-01T09:00:00.000000Z",
};

const P_ALLOW = {
  id: "t-allow-llm",
  layer: "tenant" as const,
  text: '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);',
};

function databaseEnv(source: Readonly<Record<string, string>>): Record<string, string> {
  const env: Record<string, string> = {};
  const url = source["URSITOARE_DATABASE_URL"];
  if (url !== undefined) {
    env["URSITOARE_DATABASE_URL"] = url;
  }
  const passwordFile = source["URSITOARE_DATABASE_PASSWORD_FILE"];
  if (passwordFile !== undefined) {
    env["URSITOARE_DATABASE_PASSWORD_FILE"] = passwordFile;
  }
  return env;
}

function principals(
  tenant: TenantContext,
  userId: string,
): Promise<PrincipalEntity | null> {
  return Promise.resolve({
    tenantId: tenant.tenantId,
    userId,
    kind: "human",
    roles: ["author"],
    teams: ["finance"],
  });
}

export const start: ScenarioStart = async (ctx) => {
  const endpoint = loadConfig(databaseEnv(ctx.env)).database.app;
  if (endpoint === null) {
    throw new Error("the cluster provides no app database endpoint");
  }

  const runId = ctx.args["runId"];
  const brokerUrl = ctx.args["brokerUrl"];
  const proxyUrl = ctx.args["proxyUrl"];
  const brokerToken = ctx.args["brokerToken"];
  if (
    runId === undefined ||
    brokerUrl === undefined ||
    proxyUrl === undefined ||
    brokerToken === undefined
  ) {
    throw new Error("the scenario needs a runId and the egress addresses");
  }

  const tenant: TenantContext = {
    tenantId: ctx.args["tenantId"] ?? "",
    reviewProfile: (ctx.args["reviewProfile"] ?? "") as TenantContext["reviewProfile"],
  };

  const pool = createPool(endpoint, { max: 4 });
  const store = createRunStore(pool);

  const engine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: [P_ALLOW],
    clock: systemClock,
    ids: systemIds,
    logger: ctx.logger,
  });
  const realGateway = createGateway(
    {
      brokerUrl,
      proxyUrl,
      brokerToken: new Secret(brokerToken),
      agentId: "ursitoare-engine",
      vault: null,
    },
    { clock: systemClock, logger: ctx.logger },
  );
  const gateway: Gateway = {
    ...realGateway,
    async sendStream(permit, request, token, tag, sendOptions) {
      const stream =
        sendOptions === undefined
          ? await realGateway.sendStream(permit, request, token, tag)
          : await realGateway.sendStream(permit, request, token, tag, sendOptions);
      ctx.faultPoints.hit("after:llm.send");
      return stream;
    },
  };
  const call: LlmCallDeps = {
    pool,
    policy: { check: (request: PolicyRequest) => engine.check(request) },
    gateway,
    adapters: defaultAdapters(),
    services: {
      resolveProvider: async () => ({ serviceId: S1, origin: "https://llm.fake.test" }),
    },
    providers: { get: async (_ctx, id) => (id === "claude" ? CLAUDE : null) },
    clock: systemClock,
  };
  const port = createLlmPort({
    store,
    journal: createLlmJournal(pool),
    call,
    principals,
    clock: systemClock,
  });
  const context = createContextPort({
    pool,
    policy: { check: (request: PolicyRequest) => engine.check(request) },
    principals,
    clock: systemClock,
  });

  const deps: InterpreterDeps = {
    store,
    durable: null,
    loadVersion: async (_ctx, flowId, hash) =>
      flowId === "ctx-two" && hash === HASH ? ctxVersion(CTX_TWO) : null,
    catalogueFor: async () => loadTestCatalogue(),
    invokerFor: async () => {
      throw new Error("no invoker");
    },
    effects: createEffectIntents(pool),
    clock: systemClock,
    ids: systemIds,
    pinsFor: async () => PINS as unknown as JsonValue,
    llmFor: async () => port,
    context,
  };

  registerRunWorkflow();
  bindInterpreter(deps);
  ctx.ready();

  const runtime = await launchDurable({
    endpoint,
    logger: ctx.logger,
    stepObserver: ctx.stepObserver,
    pollingIntervalMs: 20,
  });

  await startRun({ ...deps, durable: runtime }, tenant, {
    flowId: "ctx-two",
    hash: HASH,
    mode: "live",
    input: { text: "Acme invoice" },
    mocks: null,
    principal: { userId: "u_alice", kind: "human" },
    actorChain: ["u_alice"],
    runId,
  });
};
