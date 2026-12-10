import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { fixedClock, sequentialIds } from "../core/index.ts";
import type {
  BrokerToken,
  Gateway,
  GatewayResponse,
  GatewayStream,
  OutboundRequest,
} from "../gateway/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { Egress, Permit, PolicyRequest, PrincipalEntity } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { defaultAdapters } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import type { LlmErrorCode } from "./errors.ts";
import { callProvider, prepareCall } from "./egress.ts";
import type { LlmCallDeps, LlmCallInput, PreparedCall } from "./egress.ts";
import type { LlmProviderRecord } from "./providers.ts";
import type { LlmRequest } from "./types.ts";

const T0 = "2026-12-01T10:00:00.000Z";
const ORIGIN = "https://llm.fake.test";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const P_ALLOW = '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);';

const RQ: LlmRequest = {
  model: "claude-x",
  system: "S",
  messages: [{ role: "user", content: "contract ping" }],
  maxTokens: 16,
};

const PRINCIPAL: PrincipalEntity = {
  tenantId: "tenant_a",
  userId: "u_carol",
  kind: "human",
  roles: ["tenant_admin"],
  teams: ["finance"],
};

const CLAUDE: LlmProviderRecord = {
  id: "claude",
  kind: "anthropic",
  origin: ORIGIN,
  local: false,
  region: "eu",
  state: "active",
  noKeyNeeded: false,
  registeredBy: "u_carol",
  registeredAt: "2026-12-01T09:00:00.000000Z",
};

const OAI: LlmProviderRecord = {
  ...CLAUDE,
  id: "oai",
  kind: "openai_chat",
  basePath: "/openai",
};

const BAD_STORED: readonly unknown[] = [
  "/a/../b",
  "/..",
  "/a//b",
  "/a/",
  "",
  "/" + "a".repeat(129),
  "/a b",
  7,
];

function withPath(basePath: string): LlmProviderRecord {
  return { ...CLAUDE, basePath };
}

function withRawPath(basePath: unknown): LlmProviderRecord {
  return { ...CLAUDE, basePath } as unknown as LlmProviderRecord;
}

function digestOf(body: Uint8Array): string {
  return createHash("sha256").update(body).digest("hex");
}

function silentLogger() {
  return createLogger({ level: "silent", destination: { write(_line: string): void {} } });
}

function engineWith(texts: readonly string[], start: number) {
  return createPolicyEngine({
    srcDir: defaultSrcDir(),
    tenantPolicies: texts.map((text, index) => ({
      id: `t-${start}-${index}`,
      layer: "tenant" as const,
      text,
    })),
    clock: fixedClock(T0),
    ids: sequentialIds(start),
    logger: silentLogger(),
  });
}

function recordingGateway(): { gateway: Gateway; calls: string[] } {
  const calls: string[] = [];
  const gateway: Gateway = {
    async requestToken(): Promise<BrokerToken> {
      calls.push("requestToken");
      throw new Error("offline");
    },
    async send(): Promise<GatewayResponse> {
      calls.push("send");
      throw new Error("offline");
    },
    async sendStream(): Promise<GatewayStream> {
      calls.push("sendStream");
      throw new Error("offline");
    },
  };
  return { gateway, calls };
}

function argsGateway(): {
  gateway: Gateway;
  sent: { permit: Permit; request: OutboundRequest }[];
} {
  const sent: { permit: Permit; request: OutboundRequest }[] = [];
  const gateway: Gateway = {
    async requestToken(): Promise<BrokerToken> {
      return { serviceId: S1, expiresAt: 1800000000 };
    },
    async send(): Promise<GatewayResponse> {
      throw new Error("unused");
    },
    async sendStream(permit, request): Promise<GatewayStream> {
      sent.push({ permit, request });
      throw new Error("offline");
    },
  };
  return { gateway, sent };
}

function inputFor(ctx: TenantContext, over: Partial<LlmCallInput> = {}): LlmCallInput {
  return {
    ctx,
    principal: PRINCIPAL,
    flow: { id: "rf-1-core", ownerTeam: "finance" },
    nodeId: "extract",
    nodeKind: "llm.extract",
    providerId: "claude",
    modelAlias: "production",
    modelProfile: null,
    taint: ["untrusted"],
    runId: "r_1",
    request: RQ,
    ...over,
  };
}

function depsOf(
  db: TestDatabase,
  policy: LlmCallDeps["policy"],
  over: Partial<LlmCallDeps> = {},
): LlmCallDeps {
  return {
    pool: db.appPool,
    policy,
    gateway: recordingGateway().gateway,
    adapters: defaultAdapters(),
    services: {
      resolveProvider: async () => ({ serviceId: S1, origin: ORIGIN }),
    },
    providers: {
      get: async (_ctx, id) => (id === "claude" ? CLAUDE : null),
    },
    clock: fixedClock(T0),
    ...over,
  };
}

interface Attempt {
  value?: PreparedCall;
  error?: unknown;
}

async function attemptPrepare(deps: LlmCallDeps, input: LlmCallInput): Promise<Attempt> {
  try {
    return { value: await prepareCall(deps, input) };
  } catch (error) {
    return { error };
  }
}

function success(attempt: Attempt): PreparedCall {
  assert.equal(attempt.error, undefined, `prepareCall failed: ${String(attempt.error)}`);
  assert.ok(attempt.value !== undefined, "prepareCall returned a value");
  return attempt.value;
}

function failure(attempt: Attempt, code: LlmErrorCode, details: Record<string, string>): LlmError {
  assert.ok(
    attempt.error instanceof LlmError,
    `expected LlmError ${code}, got ${String(attempt.error)}`,
  );
  const error = attempt.error;
  assert.equal(error.code, code);
  assert.deepEqual(error.details, details);
  return error;
}

interface PermitRow extends QueryResultRow {
  decision: string;
  permit: Record<string, unknown> | null;
}

async function rowsFor(
  db: TestDatabase,
  ctx: TenantContext,
  runId: string,
): Promise<PermitRow[]> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const result = await tx.query<PermitRow>(
      `SELECT decision, permit
         FROM ursitoare.policy_decision
        WHERE run_id = $1
        ORDER BY decided_at, decision_id`,
      [runId],
    );
    return result.rows;
  });
}

test("C-6482728e C1 and C2 a leg without a base path keeps its path and a leg under /zen composes it", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 1);
    const seen: PolicyRequest[] = [];
    const policy: LlmCallDeps["policy"] = {
      check: (request) => {
        seen.push(request);
        return engine.check(request);
      },
    };

    const recorder1 = recordingGateway();
    const c1 = success(
      await attemptPrepare(
        depsOf(db, policy, { gateway: recorder1.gateway }),
        inputFor(a, { runId: "r_1" }),
      ),
    );
    const built1 = anthropicProvider.build(RQ);
    const egress1: Egress = {
      method: "POST",
      host: "llm.fake.test",
      path: "/v1/messages",
      bodyDigest: digestOf(built1.body),
      serviceId: S1,
      ttlSeconds: 60,
    };
    assert.equal(c1.built.path, "/v1/messages");
    assert.deepEqual(c1.built, built1);
    assert.equal(c1.bodyDigest, egress1.bodyDigest);
    const request1 = seen[0];
    assert.ok(request1 !== undefined, "the check saw the first request");
    assert.deepEqual(request1.egress, egress1);
    const rows1 = await rowsFor(db, a, "r_1");
    assert.equal(rows1.length, 1);
    assert.equal(rows1[0]?.decision, "allow");
    assert.deepEqual(rows1[0]?.permit, egress1);
    assert.deepEqual(recorder1.calls, []);

    const recorder2 = recordingGateway();
    const c2 = success(
      await attemptPrepare(
        depsOf(db, policy, {
          gateway: recorder2.gateway,
          providers: { get: async (_ctx, id) => (id === "claude" ? withPath("/zen") : null) },
        }),
        inputFor(a, { runId: "r_2" }),
      ),
    );
    const built2 = anthropicProvider.build(RQ);
    const egress2: Egress = { ...egress1, path: "/zen/v1/messages" };
    assert.equal(c2.built.path, "/zen/v1/messages");
    assert.equal(c2.built.method, built2.method);
    assert.deepEqual(c2.built.headers, built2.headers);
    assert.deepEqual(c2.built.body, built2.body);
    assert.equal(c2.bodyDigest, egress1.bodyDigest);
    const request2 = seen[1];
    assert.ok(request2 !== undefined, "the check saw the second request");
    assert.deepEqual(request2.egress, egress2);
    const rows2 = await rowsFor(db, a, "r_2");
    assert.equal(rows2.length, 1);
    assert.deepEqual(rows2[0]?.permit, egress2);
    assert.equal(anthropicProvider.build(RQ).path, "/v1/messages");
    assert.deepEqual(recorder2.calls, []);
  } finally {
    await db.close();
  }
});

test("C-6482728e C3 and C8 an openai leg composes its path and a valid path still needs its adapter", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 101);
    const seen: PolicyRequest[] = [];
    const policy: LlmCallDeps["policy"] = {
      check: (request) => {
        seen.push(request);
        return engine.check(request);
      },
    };
    const recorder = recordingGateway();

    const c3 = success(
      await attemptPrepare(
        depsOf(db, policy, {
          gateway: recorder.gateway,
          providers: { get: async (_ctx, id) => (id === "oai" ? OAI : null) },
        }),
        inputFor(a, { runId: "r_3", providerId: "oai" }),
      ),
    );
    assert.equal(c3.built.path, "/openai/v1/chat/completions");
    assert.equal(c3.bodyDigest, digestOf(c3.built.body));
    const request3 = seen[0];
    assert.ok(request3 !== undefined, "the check saw the openai request");
    assert.equal(request3.egress?.path, "/openai/v1/chat/completions");

    const c8 = await attemptPrepare(
      depsOf(db, policy, {
        gateway: recorder.gateway,
        adapters: {},
        providers: { get: async () => withPath("/zen") },
      }),
      inputFor(a, { runId: "r_8" }),
    );
    failure(c8, "LLM_ADAPTER_MISSING", { kind: "anthropic" });
    assert.deepEqual(await rowsFor(db, a, "r_8"), []);
    assert.deepEqual(recorder.calls, []);
  } finally {
    await db.close();
  }
});

test("C-6482728e C4 the send receives a permit and a request that both carry the composed path", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 201);
    const args = argsGateway();
    const deps = depsOf(db, engine, {
      gateway: args.gateway,
      providers: { get: async () => withPath("/zen") },
    });

    await assert.rejects(
      callProvider(deps, inputFor(a, { runId: "r_4" }), {
        callId: "run1:n1:1:1",
        attempt: 1,
      }),
      (error: unknown) => {
        assert.ok(error instanceof LlmError, "the send failure is an LlmError");
        assert.equal(error.code, "LLM_UNAVAILABLE");
        assert.deepEqual(error.details, { stage: "send" });
        return true;
      },
    );

    assert.equal(args.sent.length, 1, "the gateway stream saw one call");
    const sent = args.sent[0];
    assert.ok(sent !== undefined, "the sent record exists");
    const built = anthropicProvider.build(RQ);
    assert.equal(sent.permit.path, "/zen/v1/messages");
    assert.deepEqual(sent.request, {
      method: "POST",
      origin: ORIGIN,
      path: "/zen/v1/messages",
      headers: built.headers,
      body: built.body,
    });
    assert.equal(sent.request.path, sent.permit.path);
  } finally {
    await db.close();
  }
});

test("C-6482728e C5 a bad stored base path stops the call before any lookup, check or row", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 301);
    const recorder = recordingGateway();
    let checks = 0;
    let resolutions = 0;
    const policy: LlmCallDeps["policy"] = {
      check: (request) => {
        checks += 1;
        return engine.check(request);
      },
    };

    for (const value of BAD_STORED) {
      checks = 0;
      resolutions = 0;
      const deps = depsOf(db, policy, {
        gateway: recorder.gateway,
        providers: { get: async () => withRawPath(value) },
        services: {
          resolveProvider: async () => {
            resolutions += 1;
            return { serviceId: S1, origin: ORIGIN };
          },
        },
      });
      const attempt = await attemptPrepare(deps, inputFor(a, { runId: "r_5" }));
      failure(attempt, "LLM_REQUEST_INVALID", { field: "basePath", reason: "bad_value" });
      assert.equal(checks, 0, "the policy was not checked");
      assert.equal(resolutions, 0, "the service was not resolved");
      assert.deepEqual(await rowsFor(db, a, "r_5"), []);
    }
    assert.deepEqual(recorder.calls, []);
  } finally {
    await db.close();
  }
});

test("C-6482728e C6 and C7 a disabled leg is refused first and a bad stored path before the missing adapter", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 401);
    const recorder = recordingGateway();

    const c6 = await attemptPrepare(
      depsOf(db, engine, {
        gateway: recorder.gateway,
        providers: { get: async () => ({ ...withPath("/a/../b"), state: "disabled" }) },
      }),
      inputFor(a, { runId: "r_6" }),
    );
    failure(c6, "LLM_PROVIDER_REFUSED", { reason: "disabled" });
    assert.deepEqual(await rowsFor(db, a, "r_6"), []);

    const c7 = await attemptPrepare(
      depsOf(db, engine, {
        gateway: recorder.gateway,
        adapters: {},
        providers: { get: async () => withPath("/a/../b") },
      }),
      inputFor(a, { runId: "r_7" }),
    );
    failure(c7, "LLM_REQUEST_INVALID", { field: "basePath", reason: "bad_value" });
    assert.deepEqual(await rowsFor(db, a, "r_7"), []);
    assert.deepEqual(recorder.calls, []);
  } finally {
    await db.close();
  }
});
