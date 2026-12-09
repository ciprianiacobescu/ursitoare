import type { Clock } from "../../../src/core/index.ts";
import { fixedClock, sequentialIds } from "../../../src/core/index.ts";
import { Secret } from "../../../src/config/index.ts";
import { createGateway, createVaultWriter, mintkeyTenantId } from "../../../src/gateway/index.ts";
import type { Gateway } from "../../../src/gateway/index.ts";
import type { LlmCall, LlmPort } from "../../../src/interpreter/index.ts";
import type {
  LlmCallDeps,
  LlmJournal,
  LlmProviderRecord,
  LlmRequest,
} from "../../../src/llm/index.ts";
import { createLlmJournal, defaultAdapters } from "../../../src/llm/index.ts";
import { createLogger } from "../../../src/observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../../../src/pdp/index.ts";
import type { PolicyRequest, PolicySource } from "../../../src/pdp/index.ts";
import type { RunRecord, RunStore, TenantContext } from "../../../src/runs/index.ts";
import { createRunStore } from "../../../src/runs/index.ts";
import type { LlmPortDeps } from "../../../src/runtimes/index.ts";
import { createLlmPort } from "../../../src/runtimes/index.ts";
import type { FakeEgress } from "../fake-egress/index.ts";
import { startFakeEgress } from "../fake-egress/index.ts";
import type { FakeLlm, FakeLlmOptions } from "../fake-llm/index.ts";
import { startFakeLlm } from "../fake-llm/index.ts";
import { PIN } from "../llm-runtime/fixtures.ts";
import type { TestDatabase } from "../pg.ts";
import { withTestDatabase } from "../pg.ts";
import { seedTwoTenants } from "../tenants.ts";

const REQUEST_SCHEMA = {
  type: "object",
  properties: { vendor: { type: "string" } },
  required: ["vendor"],
};

export const T0: string = "2026-12-01T10:00:00.000Z";

export const S1: string = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";

export const CLAUDE: LlmProviderRecord = {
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

export const CALL: LlmCall = {
  tenant: { tenantId: "tenant_a", reviewProfile: "solo" },
  runId: "r_1",
  lineageId: "r_1",
  flowId: "rf-1-core",
  ownerTeam: "finance",
  nodeId: "extract",
  kind: "llm.extract",
  mode: "stub",
  principal: { userId: "u_carol", kind: "human" },
  stepAttempt: 1,
  schemaAttempt: 1,
  pin: PIN,
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 256,
  temperature: 0,
  jsonSchema: REQUEST_SCHEMA,
  taint: ["untrusted"],
};

export const REQUEST: LlmRequest = {
  model: "claude-haiku",
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 256,
  temperature: 0,
  jsonSchema: REQUEST_SCHEMA,
};

export const D_REQ: string = "4d62c7e4d42925a5816f597a15cd5dd019edbff6cd7e51257b4f5929553f0b83";

export interface PortRigOptions {
  fake?: FakeLlmOptions;
  policies?: readonly PolicySource[];
  call?: (real: LlmCallDeps) => Partial<LlmCallDeps>;
  journal?: (real: LlmJournal) => Partial<LlmJournal>;
  store?: (real: RunStore) => Partial<RunStore>;
  principals?: LlmPortDeps["principals"];
  clock?: Clock;
}

export interface PortRig {
  db: TestDatabase;
  ctx: TenantContext;
  fake: FakeLlm;
  egress: FakeEgress;
  port: LlmPort;
  deps: LlmPortDeps;
  events: string[];
  callOf(over?: Partial<LlmCall>): LlmCall;
  runOf(runId: string): Promise<RunRecord>;
  close(): Promise<void>;
}

const P_ALLOW: PolicySource = {
  id: "t-allow-llm",
  layer: "tenant",
  text: '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);',
};

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

async function startRigServices(
  ctx: TenantContext,
  clock: Clock,
  fakeOptions: FakeLlmOptions,
): Promise<{ fake: FakeLlm; egress: FakeEgress; gateway: Gateway; policy: LlmCallDeps["policy"] }> {
  const fake = await startFakeLlm(fakeOptions);
  const egress = await startFakeEgress({ now: () => new Date(T0) });
  egress.addUpstream("llm.fake.test", fake.origin);
  const writer = createVaultWriter(
    {
      url: egress.vaultUrl,
      identity: egress.vaultAdmin.identity,
      token: new Secret(egress.vaultAdmin.token),
    },
    { logger: silentLogger() },
  );
  const credential = "kv-" + "anthropic-" + "7c" + "1d";
  await writer.putCredential({
    tenantId: mintkeyTenantId(ctx.tenantId),
    serviceId: S1,
    authScheme: "API_KEY_HEADER",
    value: new TextEncoder().encode(credential),
    headerName: "x-api-key",
    callerActorId: "u_carol",
    targetUrl: "https://llm.fake.test",
  });
  const gateway = createGateway(
    {
      brokerUrl: egress.brokerUrl,
      proxyUrl: egress.proxyUrl,
      brokerToken: new Secret(egress.brokerServiceToken),
      agentId: "ursitoare-engine",
      vault: null,
    },
    { clock, logger: silentLogger() },
  );
  const engine = await createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: [P_ALLOW],
    clock: fixedClock(T0),
    ids: sequentialIds(1),
    logger: silentLogger(),
  });
  return {
    fake,
    egress,
    gateway,
    policy: { check: (request: PolicyRequest) => engine.check(request) },
  };
}

export async function startPortRig(opts: PortRigOptions = {}): Promise<PortRig> {
  const db = await withTestDatabase();
  let fake: FakeLlm | undefined;
  let egress: FakeEgress | undefined;
  try {
    const { a: ctx } = await seedTwoTenants(db);
    const events: string[] = [];
    const clock = opts.clock ?? fixedClock(T0);
    const services = await startRigServices(
      ctx,
      clock,
      opts.fake ?? {
        fallback: {
          json: { vendor: "Acme" },
          usage: { input: 11, output: 18 },
          model: "haiku-2026-12-01-b",
        },
      },
    );
    fake = services.fake;
    egress = services.egress;

    if (opts.policies !== undefined) {
      const engine = await createPolicyEngine({
        srcDir: defaultSrcDir(),
        tenantPolicies: opts.policies,
        clock: fixedClock(T0),
        ids: sequentialIds(1),
        logger: silentLogger(),
      });
      services.policy = { check: (request: PolicyRequest) => engine.check(request) };
    }

    const realCall: LlmCallDeps = {
      pool: db.appPool,
      policy: services.policy,
      gateway: services.gateway,
      adapters: defaultAdapters(),
      services: {
        resolveProvider: async () => ({ serviceId: S1, origin: "https://llm.fake.test" }),
      },
      providers: {
        get: async (_ctx, id) => (id === "claude" ? CLAUDE : null),
      },
      clock,
    };
    const callOver: Partial<LlmCallDeps> = opts.call?.(realCall) ?? {};
    const callBase: LlmCallDeps = {
      ...realCall,
      ...callOver,
      // read at each call, so an override that answers differently over time is honoured
      get adapters(): LlmCallDeps["adapters"] {
        return callOver.adapters ?? realCall.adapters;
      },
    };

    const realJournal = createLlmJournal(db.appPool);
    const journalBase: LlmJournal = { ...realJournal, ...(opts.journal?.(realJournal) ?? {}) };
    const realStore = createRunStore(db.appPool);
    const store: RunStore = { ...realStore, ...(opts.store?.(realStore) ?? {}) };

    const policy: LlmCallDeps["policy"] = {
      async check(request: PolicyRequest) {
        events.push("check");
        return callBase.policy.check(request);
      },
    };
    const gateway: Gateway = {
      ...callBase.gateway,
      async sendStream(permit, request, token, tag, sendOptions) {
        events.push("sendStream");
        return sendOptions === undefined
          ? callBase.gateway.sendStream(permit, request, token, tag)
          : callBase.gateway.sendStream(permit, request, token, tag, sendOptions);
      },
    };
    const journal: LlmJournal = {
      ...journalBase,
      async begin(ctx, input) {
        events.push("begin");
        return journalBase.begin(ctx, input);
      },
      async complete(ctx, input) {
        events.push("complete");
        return journalBase.complete(ctx, input);
      },
      async fail(ctx, input) {
        events.push("fail");
        return journalBase.fail(ctx, input);
      },
    };
    const principals =
      opts.principals ??
      (async (principalCtx: TenantContext, userId: string) => ({
        tenantId: principalCtx.tenantId,
        userId,
        kind: "human" as const,
        roles: ["author"],
        teams: ["finance"],
      }));
    const deps: LlmPortDeps = {
      store,
      journal,
      call: {
        ...callBase,
        policy,
        gateway,
        get adapters(): LlmCallDeps["adapters"] {
          return callBase.adapters;
        },
      },
      principals,
      clock,
    };

    let closed = false;
    return {
      db,
      ctx,
      fake,
      egress,
      port: createLlmPort(deps),
      deps,
      events,
      callOf(over: Partial<LlmCall> = {}): LlmCall {
        return { ...CALL, ...over };
      },
      async runOf(runId: string): Promise<RunRecord> {
        return await realStore.createRun(
          ctx,
          {
            runId,
            lineageId: runId,
            parentRunId: null,
            flowId: "rf-1-core",
            flowHash: `sha256:${"a".repeat(64)}`,
            ownerTeam: "finance",
            mode: "stub",
            trigger: "test",
            principal: { userId: "u_carol", kind: "human" },
            actorChain: ["u_carol"],
            input: {},
            mocks: null,
          },
          new Date(T0),
        );
      },
      async close(): Promise<void> {
        if (closed) return;
        closed = true;
        await egress?.close().catch(() => undefined);
        await fake?.close().catch(() => undefined);
        await db.close();
      },
    };
  } catch (error) {
    await egress?.close().catch(() => undefined);
    await fake?.close().catch(() => undefined);
    await db.close();
    throw error;
  }
}
