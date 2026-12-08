import assert from "node:assert/strict";
import { test } from "node:test";

import type { QueryResultRow } from "pg";

import { fixedClock, sequentialIds } from "../core/index.ts";
import type { BrokerToken, Gateway, GatewayResponse, GatewayStream } from "../gateway/index.ts";
import { createLogger } from "../observability/index.ts";
import { createPolicyEngine, defaultSrcDir } from "../pdp/index.ts";
import type { Decision, Egress, PolicyRequest, PrincipalEntity } from "../pdp/index.ts";
import { withTenantTx } from "../tenancy/index.ts";
import type { TenantContext, TenantPool } from "../tenancy/index.ts";
import { withTestDatabase } from "../../test/support/pg.ts";
import type { TestDatabase } from "../../test/support/pg.ts";
import { seedTwoTenants } from "../../test/support/tenants.ts";
import { defaultAdapters } from "./adapters.ts";
import { anthropicProvider } from "./anthropic.ts";
import { LlmError } from "./errors.ts";
import type { LlmErrorCode } from "./errors.ts";
import { prepareCall } from "./egress.ts";
import type { LlmCallDeps, LlmCallInput, PreparedCall } from "./egress.ts";
import type { LlmProviderRecord } from "./providers.ts";
import type { LlmRequest } from "./types.ts";

assert.equal(typeof prepareCall, "function");

const T0 = "2026-12-01T10:00:00.000Z";
const ORIGIN = "https://llm.fake.test";
const S1 = "0b2f7e1c-5d0a-4c4e-9a51-3f2b8d6c1e11";
const D_A = "4bd2c19d39188a574e4d8ea5ac21ead4f1b891d6ebe1681ae04c061be1755e06";
const RQ_A =
  '{"model":"claude-x","max_tokens":64,"system":"S-A","messages":[{"role":"user","content":"U-A"}],"stream":true}';
const encoder = new TextEncoder();

const P_ALLOW = '@id("t-allow-llm") permit (principal, action == Action::"invoke_llm", resource);';
const P_EU =
  '@id("t-eu-only") permit (principal, action == Action::"invoke_llm", resource) when { context.region == "eu" };';
const P_NO_EXT =
  '@id("t-no-extracted") forbid (principal, action == Action::"invoke_llm", resource) when { context.taint.contains("extracted") };';
const P_NO_UNT =
  '@id("t-no-untrusted") forbid (principal, action == Action::"invoke_llm", resource) when { context.taint.contains("untrusted") };';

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

const CAROL: PrincipalEntity = {
  tenantId: "tenant_a",
  userId: "u_carol",
  kind: "human",
  roles: ["author"],
  teams: ["finance"],
};

const RQ: LlmRequest = {
  model: "claude-x",
  system: "S-A",
  messages: [{ role: "user", content: "U-A" }],
  maxTokens: 64,
};

const EG: Egress = {
  method: "POST",
  host: "llm.fake.test",
  path: "/v1/messages",
  bodyDigest: D_A,
  serviceId: S1,
  ttlSeconds: 60,
};

const EXPECTED_BUILT = {
  method: "POST" as const,
  path: "/v1/messages",
  headers: {
    "content-type": "application/json",
    accept: "text/event-stream",
    "anthropic-version": "2023-06-01",
  },
  body: encoder.encode(RQ_A),
};

interface DecisionRow extends QueryResultRow {
  decision_id: string;
  action: string;
  principal: string;
  resource: string;
  run_id: string | null;
  node_id: string | null;
  decision: string;
  reasons: string[];
  errors: string[];
  permit: Record<string, unknown> | null;
}

interface Attempt {
  value?: PreparedCall;
  error?: unknown;
  calls: string[];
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

function inputFor(ctx: TenantContext, over: Partial<LlmCallInput> = {}): LlmCallInput {
  return {
    ctx,
    principal: CAROL,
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

async function attemptPrepare(
  db: TestDatabase,
  ctx: TenantContext,
  policy: LlmCallDeps["policy"],
  inputOver: Partial<LlmCallInput> = {},
  depsOver: Partial<LlmCallDeps> = {},
): Promise<Attempt> {
  const recorder = recordingGateway();
  const deps = depsOf(db, policy, { gateway: recorder.gateway, ...depsOver });
  try {
    const value = await prepareCall(deps, inputFor(ctx, inputOver));
    return { value, calls: recorder.calls };
  } catch (error) {
    return { error, calls: recorder.calls };
  }
}

function success(attempt: Attempt): PreparedCall {
  assert.equal(attempt.error, undefined, `prepareCall failed: ${String(attempt.error)}`);
  assert.ok(attempt.value !== undefined, "prepareCall returned a value");
  assert.deepEqual(attempt.calls, [], "the gateway was not called");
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
  assert.ok(!error.message.includes("SECRET"), "the message holds no secret");
  assert.ok(!JSON.stringify(error.details).includes("SECRET"), "the details hold no secret");
  assert.deepEqual(attempt.calls, [], "the gateway was not called");
  return error;
}

function denied(attempt: Attempt, reasons: string): LlmError {
  assert.ok(
    attempt.error instanceof LlmError,
    `expected LlmError LLM_DENIED, got ${String(attempt.error)}`,
  );
  const error = attempt.error;
  assert.equal(error.code, "LLM_DENIED");
  assert.deepEqual(Object.keys(error.details).sort(), ["decisionId", "reasons"]);
  assert.equal(error.details["reasons"], reasons);
  assert.ok(!error.message.includes("SECRET"), "the message holds no secret");
  assert.deepEqual(attempt.calls, [], "the gateway was not called");
  return error;
}

async function rowsFor(
  db: TestDatabase,
  ctx: TenantContext,
  runId: string,
): Promise<DecisionRow[]> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, action, principal, resource, run_id, node_id, decision,
              reasons, errors, permit
         FROM ursitoare.policy_decision
        WHERE run_id = $1
        ORDER BY decided_at, decision_id`,
      [runId],
    );
    return result.rows;
  });
}

async function allRows(db: TestDatabase, ctx: TenantContext): Promise<DecisionRow[]> {
  return withTenantTx(db.ownerPool, ctx, async (tx) => {
    const result = await tx.query<DecisionRow>(
      `SELECT decision_id, action, principal, resource, run_id, node_id, decision,
              reasons, errors, permit
         FROM ursitoare.policy_decision
        ORDER BY decided_at, decision_id`,
    );
    return result.rows;
  });
}

test("C-c1296d29 P1 a permitted call is decided, recorded and sealed with its digest and no network call", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    const engine = await engineWith([P_ALLOW], 1);
    const seen: PolicyRequest[] = [];
    const policy = {
      check: (request: PolicyRequest) => {
        seen.push(request);
        return engine.check(request);
      },
    };
    let providerGets = 0;
    let resolutions = 0;
    const recorder = recordingGateway();
    const deps = depsOf(db, policy, {
      gateway: recorder.gateway,
      providers: {
        get: async (_ctx, id) => {
          providerGets += 1;
          return id === "claude" ? CLAUDE : null;
        },
      },
      services: {
        resolveProvider: async () => {
          resolutions += 1;
          return { serviceId: S1, origin: ORIGIN };
        },
      },
    });

    const attempt = await (async (): Promise<Attempt> => {
      try {
        const value = await prepareCall(deps, inputFor(a, { runId: "r_1" }));
        return { value, calls: recorder.calls };
      } catch (error) {
        return { error, calls: recorder.calls };
      }
    })();
    const prepared = success(attempt);

    assert.deepEqual(Object.keys(prepared).sort(), [
      "bodyDigest",
      "built",
      "decisionId",
      "provider",
    ]);
    assert.deepEqual(prepared.provider, CLAUDE);
    assert.deepEqual(prepared.built, EXPECTED_BUILT);
    assert.equal(prepared.bodyDigest, D_A);

    const rows = await rowsFor(db, a, "r_1");
    assert.equal(rows.length, 1);
    const row = rows[0];
    assert.ok(row !== undefined, "the decision row exists");
    assert.equal(prepared.decisionId, row.decision_id);
    assert.equal(row.action, "invoke_llm");
    assert.equal(row.principal, 'User::"tenant_a/u_carol"');
    assert.equal(row.resource, 'Block::"tenant_a/rf-1-core/extract"');
    assert.equal(row.run_id, "r_1");
    assert.equal(row.node_id, "extract");
    assert.equal(row.decision, "allow");
    assert.deepEqual(row.reasons, ["t-allow-llm"]);
    assert.deepEqual(row.errors, []);
    assert.deepEqual(row.permit, EG);

    assert.equal(seen.length, 1);
    const request = seen[0];
    assert.ok(request !== undefined, "the check saw one request");
    assert.equal(request.context["provider"], "claude");
    assert.equal(request.context["region"], "eu");
    assert.deepEqual(request.egress, EG);
    assert.equal(providerGets, 1);
    assert.equal(resolutions, 1);
  } finally {
    await db.close();
  }
});

test("C-c9db0a33 P2 to P18 a call that cannot be prepared stops with a named code and sends nothing", async () => {
  const db = await withTestDatabase();
  try {
    const { a } = await seedTwoTenants(db);
    let start = 100;
    const nextEngine = (texts: readonly string[]) => {
      const seed = start;
      start += 100;
      return engineWith(texts, seed);
    };

    {
      const attempt = await attemptPrepare(db, a, await nextEngine([]), { runId: "r_2" });
      const error = denied(attempt, "");
      const rows = await rowsFor(db, a, "r_2");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the deny row exists");
      assert.equal(error.details["decisionId"], row.decision_id);
      assert.equal(row.decision, "deny");
      assert.deepEqual(row.reasons, []);
      assert.equal(row.permit, null);
    }

    {
      const attempt = await attemptPrepare(db, a, await nextEngine([P_EU]), { runId: "r_3" });
      success(attempt);
      const rows = await rowsFor(db, a, "r_3");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the allow row exists");
      assert.equal(row.decision, "allow");
      assert.deepEqual(row.reasons, ["t-eu-only"]);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_EU]),
        { runId: "r_4" },
        { providers: { get: async () => ({ ...CLAUDE, region: "us" }) } },
      );
      const error = denied(attempt, "");
      const rows = await rowsFor(db, a, "r_4");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the deny row exists");
      assert.equal(error.details["decisionId"], row.decision_id);
      assert.equal(row.decision, "deny");
      assert.equal(row.permit, null);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW, P_NO_EXT, P_NO_UNT]),
        { runId: "r_5", taint: ["untrusted", "extracted"] },
      );
      const error = denied(attempt, "t-no-extracted,t-no-untrusted");
      const rows = await rowsFor(db, a, "r_5");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the deny row exists");
      assert.equal(error.details["decisionId"], row.decision_id);
      assert.equal(row.decision, "deny");
      assert.deepEqual(row.reasons, ["t-no-extracted", "t-no-untrusted"]);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        {
          runId: "r_6",
          principal: { ...CAROL, tenantId: "tenant_b", userId: "u_mal" },
        },
      );
      const error = denied(attempt, "platform-cross-tenant-forbid");
      const rows = await rowsFor(db, a, "r_6");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the deny row exists");
      assert.equal(error.details["decisionId"], row.decision_id);
      assert.equal(row.decision, "deny");
    }

    {
      let checks = 0;
      let resolutions = 0;
      const policy = {
        check: async () => {
          checks += 1;
          throw new Error("the check must not run");
        },
      };
      const attempt = await attemptPrepare(
        db,
        a,
        policy,
        { runId: "r_7", providerId: "nope" },
        {
          providers: { get: async () => null },
          services: {
            resolveProvider: async () => {
              resolutions += 1;
              return { serviceId: S1, origin: ORIGIN };
            },
          },
        },
      );
      failure(attempt, "LLM_PROVIDER_NOT_FOUND", { id: "nope" });
      assert.equal(checks, 0);
      assert.equal(resolutions, 0);
      assert.deepEqual(await rowsFor(db, a, "r_7"), []);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_8" },
        { providers: { get: async () => ({ ...CLAUDE, state: "disabled" }) } },
      );
      failure(attempt, "LLM_PROVIDER_REFUSED", { reason: "disabled" });
      assert.deepEqual(await rowsFor(db, a, "r_8"), []);
    }

    {
      const adapters = { anthropic: anthropicProvider };
      const ollama = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_9a" },
        { adapters, providers: { get: async () => ({ ...CLAUDE, kind: "ollama" }) } },
      );
      failure(ollama, "LLM_ADAPTER_MISSING", { kind: "ollama" });
      assert.deepEqual(await rowsFor(db, a, "r_9a"), []);

      const proto = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_9b" },
        {
          adapters,
          providers: {
            get: async () => ({ ...CLAUDE, kind: "constructor" as LlmProviderRecord["kind"] }),
          },
        },
      );
      failure(proto, "LLM_ADAPTER_MISSING", { kind: "constructor" });
      assert.deepEqual(await rowsFor(db, a, "r_9b"), []);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_10" },
        { services: { resolveProvider: async () => null } },
      );
      failure(attempt, "LLM_CREDENTIAL_MISSING", { id: "claude" });
      assert.deepEqual(await rowsFor(db, a, "r_10"), []);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_11" },
        {
          providers: {
            get: async () => {
              throw new Error("db down SECRET");
            },
          },
        },
      );
      failure(attempt, "LLM_UNAVAILABLE", { reason: "provider_lookup" });
      assert.deepEqual(await rowsFor(db, a, "r_11"), []);
    }

    {
      const attempt = await attemptPrepare(
        db,
        a,
        await nextEngine([P_ALLOW]),
        { runId: "r_12" },
        {
          services: {
            resolveProvider: async () => {
              throw new Error("db down SECRET");
            },
          },
        },
      );
      failure(attempt, "LLM_UNAVAILABLE", { reason: "credential_lookup" });
      assert.deepEqual(await rowsFor(db, a, "r_12"), []);
    }

    {
      let checks = 0;
      const policy = {
        check: async () => {
          checks += 1;
          throw new Error("the check must not run");
        },
      };
      const attempt = await attemptPrepare(db, a, policy, {
        runId: "r_13",
        request: { ...RQ, messages: [] },
      });
      failure(attempt, "LLM_REQUEST_INVALID", { field: "messages", reason: "empty" });
      assert.equal(checks, 0);
      assert.deepEqual(await rowsFor(db, a, "r_13"), []);
    }

    {
      const policy = {
        check: async () => {
          throw new Error("engine SECRET");
        },
      };
      const attempt = await attemptPrepare(db, a, policy, { runId: "r_14" });
      failure(attempt, "LLM_UNAVAILABLE", { reason: "policy_unavailable" });
      assert.deepEqual(await rowsFor(db, a, "r_14"), []);
    }

    {
      const decision: Decision = {
        decision: "allow",
        decisionId: "dec_x",
        decidedAt: T0,
        reasons: ["t-allow-llm"],
        errors: ["boom"],
        policySetVersion: "a".repeat(64),
        permit: EG,
      };
      const policy = { check: async () => decision };
      const attempt = await attemptPrepare(db, a, policy, { runId: "r_15" });
      failure(attempt, "LLM_DENIED", { decisionId: "dec_x", reasons: "t-allow-llm" });
      const rows = await rowsFor(db, a, "r_15");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the deny row exists");
      assert.equal(row.decision, "deny");
      assert.deepEqual(row.errors, ["boom"]);
      assert.deepEqual(row.reasons, ["t-allow-llm"]);
      assert.equal(row.permit, null);
    }

    {
      const decision: Decision = {
        decision: "allow",
        decisionId: "dec_np",
        decidedAt: T0,
        reasons: ["t-allow-llm"],
        errors: [],
        policySetVersion: "a".repeat(64),
      };
      const policy = { check: async () => decision };
      const attempt = await attemptPrepare(db, a, policy, { runId: "r_16" });
      failure(attempt, "LLM_UNAVAILABLE", { reason: "permit_missing" });
      const rows = await rowsFor(db, a, "r_16");
      assert.equal(rows.length, 1);
      const row = rows[0];
      assert.ok(row !== undefined, "the allow row stays");
      assert.equal(row.decision, "allow");
      assert.equal(row.permit, null);
    }

    {
      const decision: Decision = {
        decision: "allow",
        decisionId: "dec_17",
        decidedAt: T0,
        reasons: ["t-allow-llm"],
        errors: [],
        policySetVersion: "a".repeat(64),
        permit: EG,
      };
      const policy = { check: async () => decision };
      const broken: TenantPool = { connect: () => Promise.reject(new Error("db down SECRET")) };
      const attempt = await attemptPrepare(
        db,
        a,
        policy,
        { runId: "r_17" },
        { pool: broken },
      );
      failure(attempt, "LLM_UNAVAILABLE", { reason: "decision_unrecorded" });
      assert.deepEqual(await rowsFor(db, a, "r_17"), []);
    }

    {
      const decision: Decision = {
        decision: "allow",
        decisionId: "dec_np",
        decidedAt: T0,
        reasons: ["t-allow-llm"],
        errors: [],
        policySetVersion: "a".repeat(64),
        permit: EG,
      };
      const policy = { check: async () => decision };
      const attempt = await attemptPrepare(db, a, policy, { runId: "r_18" });
      failure(attempt, "LLM_UNAVAILABLE", { reason: "decision_unrecorded" });
      assert.deepEqual(await rowsFor(db, a, "r_18"), []);
    }

    const rows = await allRows(db, a);
    assert.deepEqual(
      rows.map((row) => row.run_id).sort(),
      ["r_15", "r_16", "r_2", "r_3", "r_4", "r_5", "r_6"],
    );
  } finally {
    await db.close();
  }
});
